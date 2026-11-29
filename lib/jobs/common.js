// Shared helpers for all job sources (server-only).

const UA = "Mozilla/5.0 (compatible; MailMint job search)";

export function decodeEntities(s = "") {
    return String(s)
        .replace(/&nbsp;/g, " ")
        .replace(/&#x27;|&#39;/g, "'")
        .replace(/&#x2F;/g, "/")
        .replace(/&quot;/g, '"')
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
        .replace(/&amp;/g, "&");
}

export function stripHtml(html = "") {
    return decodeEntities(String(html).replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

export function formatCompanyName(slug = "") {
    if (!slug) return "Company";
    return slug
        .replace(/[-_]/g, " ")
        .replace(/([a-z])([A-Z])/g, "$1 $2")
        .replace(/\d+$/, "")
        .split(" ")
        .filter(Boolean)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ");
}

// Small in-memory cache so warm serverless instances don't re-download big feeds.
const memCache = new Map();

/**
 * fetch + JSON with a timeout. Uses an in-memory cache instead of the Next.js
 * data cache, which refuses responses over 2MB (most job feeds are bigger).
 */
export async function fetchJson(url, { timeoutMs = 8000, cacheMs = 5 * 60 * 1000, headers = {} } = {}) {
    const hit = memCache.get(url);
    if (hit && hit.expires > Date.now()) return hit.data;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetch(url, {
            signal: controller.signal,
            headers: { Accept: "application/json", "User-Agent": UA, ...headers },
            cache: "no-store",
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (cacheMs > 0) memCache.set(url, { data, expires: Date.now() + cacheMs });
        if (memCache.size > 200) memCache.delete(memCache.keys().next().value);
        return data;
    } finally {
        clearTimeout(timer);
    }
}

export function envList(name, fallback) {
    return (process.env[name] || fallback)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
}

const STOP_WORDS = new Set(["and", "the", "for", "with", "in", "at", "of", "a", "an", "to", "or", "job", "jobs", "role"]);
// Job-type words are handled by the type filter, not by keyword matching.
const TYPE_WORDS = /^(intern|interns|internship|internships|co-?op|fulltime|full-time|parttime|part-time|contract|contractor|remote|new|grad|graduate|entry|level|junior|jr)$/i;

/** Meaningful role keywords in a query: "software engineer intern" -> ["software", "engineer"]. */
export function roleWords(query = "") {
    return query
        .toLowerCase()
        .split(/[\s,/]+/)
        .map((w) => w.replace(/[^a-z0-9+#.]/g, ""))
        .filter((w) => w.length > 1 && !STOP_WORDS.has(w) && !TYPE_WORDS.test(w));
}

/**
 * Does this title (or, more leniently, the body text) match the query?
 * Title must contain most role words; "engineer" also matches "engineering".
 */
export function matchesQuery(title = "", query = "", body = "") {
    const words = roleWords(query);
    if (words.length === 0) return true;
    const t = title.toLowerCase();
    const stem = (w) => w.replace(/(ing|er|ers|s)$/, "");
    const inTitle = words.filter((w) => t.includes(w) || t.includes(stem(w))).length;
    const needed = Math.min(words.length, 2);
    if (inTitle >= needed) return true;
    // Fallback: one title hit plus the full query phrase in the body.
    return inTitle >= 1 && body.toLowerCase().includes(words.join(" "));
}

export const INTERN_RE = /\b(intern(ship)?s?|co-?op|apprentice(ship)?|trainee)\b/i;

const normType = (t) => String(t || "").toUpperCase().replace(/[^A-Z]/g, "");

export function isInternJob(job) {
    return normType(job.type).includes("INTERN") || INTERN_RE.test(job.title || "");
}

/** jobType: "" | INTERN | FULLTIME | PARTTIME | CONTRACTOR */
export function matchesJobType(job, jobType) {
    const want = normType(jobType);
    if (!want) return true;
    const intern = isInternJob(job);
    if (want === "INTERN") return intern;
    if (intern) return false;
    // Prefix match so CONTRACTOR ~ "Contract", FULLTIME ~ "Full time".
    return normType(job.type).includes(want.slice(0, 6));
}

// ─── Location / region ────────────────────────────────────────────────────────
const INDIA_RE =
    /\b(india|bengaluru|bangalore|hyderabad|mumbai|pune|delhi|new delhi|delhi ncr|ncr|gurgaon|gurugram|noida|chennai|kolkata|ahmedabad|jaipur|kochi|cochin|chandigarh|indore|thiruvananthapuram|trivandrum|coimbatore|mysuru|mysore|bhubaneswar|nagpur|lucknow|vadodara|visakhapatnam|surat|mohali|goa)\b/i;

export const isIndiaLocation = (loc = "") => INDIA_RE.test(loc);

const REMOTE_WORDS = "remote|anywhere|worldwide|world wide|globally|global|work from home|wfh|distributed";
const REMOTE_TEST_RE = new RegExp(REMOTE_WORDS, "i"); // non-global: .test() stays stateless
const REMOTE_STRIP_RE = new RegExp(REMOTE_WORDS, "gi");

/**
 * Remote with no country restriction: "Remote", "Remote (anywhere)", "Worldwide".
 * "Remote - US" / "Remote in Canada" are restricted. Remote-in-India also counts.
 */
export function isUnrestrictedRemote(job) {
    const loc = String(job.location || "");
    if (!job.isRemote && !REMOTE_TEST_RE.test(loc)) return false;
    if (isIndiaLocation(loc)) return true;
    const leftover = loc
        .toLowerCase()
        .replace(REMOTE_STRIP_RE, " ")
        .replace(/\b(see posting|not specified|fully|first|only|friendly|ok|position|role|in|or|and|the|of|world|earth)\b/g, " ")
        .replace(/[()[\]\-–—,;:/|+.]/g, " ")
        .trim();
    return leftover === "";
}

/**
 * region: "" (anywhere) | "india" (India on-site/hybrid + unrestricted remote)
 * location: optional free text, e.g. "Bengaluru" or "remote".
 */
export function matchesLocation(job, { region = "", location = "" } = {}) {
    if (region === "india" && !isIndiaLocation(job.location) && !isUnrestrictedRemote(job)) return false;
    const loc = location.trim().toLowerCase();
    if (loc) {
        const jobLoc = (job.location || "").toLowerCase();
        const wantsRemote = loc.includes("remote") && job.isRemote;
        if (!jobLoc.includes(loc) && !wantsRemote && !isUnrestrictedRemote(job)) return false;
    }
    return true;
}

/**
 * Fetchers apply query, type AND location filters BEFORE limiting, so the
 * per-source cap keeps relevant roles instead of the first N postings.
 */
export function pickJobs(jobs, { query, jobType, region, location, limit = 15, bodyOf = () => "" }) {
    return jobs
        .filter(
            (j) =>
                matchesQuery(j.title, query, bodyOf(j)) &&
                matchesJobType(j, jobType) &&
                matchesLocation(j, { region, location })
        )
        .slice(0, limit);
}

export const toIso = (v) => {
    if (v === null || v === undefined || v === "") return null;
    const n = typeof v === "number" ? (v < 1e12 ? v * 1000 : v) : Date.parse(v);
    return Number.isFinite(n) ? new Date(n).toISOString() : null;
};
