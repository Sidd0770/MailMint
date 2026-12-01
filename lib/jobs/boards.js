// Aggregator job boards (server-only). All free; only JSearch needs a key (each user's own, saved in Settings).
import { decodeEntities, fetchJson, INTERN_RE, isIndiaLocation, pickJobs, roleWords, stripHtml, toIso } from "./common";

const remoteIn = (...p) => p.some((x) => /remote|anywhere|worldwide/i.test(x || ""));
const typeFromText = (text, fallback = "FULLTIME") =>
    INTERN_RE.test(text) ? "INTERN" : /contract/i.test(text) ? "CONTRACTOR" : /part[\s-]?time/i.test(text) ? "PARTTIME" : fallback;

// ─── Hacker News job ads ─── Only YC-backed companies can post these.
async function hnYcJobs(opts) {
    const ids = await fetchJson("https://hacker-news.firebaseio.com/v0/jobstories.json", { cacheMs: 15 * 60 * 1000 });
    const items = await Promise.all(
        (ids || []).slice(0, 80).map((id) =>
            fetchJson(`https://hacker-news.firebaseio.com/v0/item/${id}.json`, { timeoutMs: 5000, cacheMs: 60 * 60 * 1000 }).catch(() => null)
        )
    );
    const jobs = items.filter(Boolean).map((it) => {
        const title = decodeEntities(it.title || "");
        // "Weave (YC W25) is hiring ML engineers" / "Hazel (YC W24) Is Hiring a Product Designer"
        // or "Head of Software Engineering – NOX Metals" (role first, company after the dash)
        const roleFirst = !/\(YC|is hiring/i.test(title) && /\s[–-]\s/.test(title);
        const company = roleFirst
            ? title.split(/\s[–-]\s/).pop().trim()
            : title.split(/\s+\(YC|\s+is hiring|\s+–\s+|\s+-\s+/i)[0].trim() || "YC startup";
        const batch = title.match(/\((YC [A-Z]\d{2})\)/)?.[1];
        const body = stripHtml(it.text || "");
        return {
            id: `hn-${it.id}`,
            title,
            company: batch ? `${company} (${batch})` : company,
            location: remoteIn(title, body) ? "Remote" : "See posting",
            type: typeFromText(`${title} ${body}`),
            source: "Y Combinator (HN)",
            postedAt: toIso(it.time),
            applyUrl: it.url || `https://news.ycombinator.com/item?id=${it.id}`,
            description: (body || title).substring(0, 1500),
            salary: null,
            isRemote: remoteIn(title, body),
        };
    });
    // Many YC titles are generic ("X is hiring"), so also match on the post body.
    return pickJobs(jobs, { ...opts, limit: 25, bodyOf: (j) => j.description });
}

// ─── HN "Ask HN: Who is hiring?" ─── Monthly thread, hundreds of startups.
async function hnWhoIsHiring(opts) {
    const stories = await fetchJson(
        "https://hn.algolia.com/api/v1/search_by_date?tags=story,author_whoishiring&hitsPerPage=10",
        { cacheMs: 60 * 60 * 1000 }
    );
    const thread = (stories.hits || []).find((h) => /who is hiring/i.test(h.title));
    if (!thread) return [];

    const data = await fetchJson(
        `https://hn.algolia.com/api/v1/search?tags=comment,story_${thread.objectID}&hitsPerPage=1000`,
        { cacheMs: 30 * 60 * 1000 }
    );
    const words = roleWords(opts.query);
    const jobs = (data.hits || [])
        .filter((h) => String(h.parent_id) === String(thread.objectID) && h.comment_text)
        .map((h) => {
            const firstLine = stripHtml(h.comment_text.split(/<p>/i)[0]);
            const parts = firstLine.split("|").map((p) => p.trim()).filter(Boolean);
            const text = stripHtml(h.comment_text);
            const role = parts.find((p, i) => i > 0 && /engineer|developer|intern|scientist|designer|manager|sre|devops|ml|ai/i.test(p)) || parts[1] || "Multiple roles";
            const location = parts.find((p, i) => i > 0 && p !== role && /remote|onsite|on-site|hybrid|,|usa|us\b|uk|eu|india|new york|sf|london|berlin/i.test(p)) || "See posting";
            return {
                id: `hnwho-${h.objectID}`,
                title: role.substring(0, 120),
                company: (parts[0] || "Startup").substring(0, 80),
                location: location.substring(0, 100),
                type: typeFromText(firstLine),
                source: "HN Who is Hiring",
                postedAt: toIso(h.created_at),
                applyUrl: `https://news.ycombinator.com/item?id=${h.objectID}`,
                description: text.substring(0, 1500),
                salary: null,
                isRemote: remoteIn(firstLine),
                _text: text.toLowerCase(),
            };
        })
        // Posts often list several roles; match the role words anywhere in the post.
        .filter((j) => words.length === 0 || words.every((w) => j._text.includes(w.replace(/(ing|er|ers|s)$/, ""))));
    return pickJobs(jobs, { ...opts, query: "", limit: 25 }).map(({ _text, ...j }) => j);
}

// ─── SimplifyJobs GitHub lists ─── Thousands of curated internships / new-grad roles.
const SIMPLIFY_INTERN_URL =
    process.env.SIMPLIFY_INTERNSHIPS_URL ||
    "https://raw.githubusercontent.com/SimplifyJobs/Summer2027-Internships/dev/.github/scripts/listings.json";
const SIMPLIFY_NEWGRAD_URL =
    process.env.SIMPLIFY_NEWGRAD_URL ||
    "https://raw.githubusercontent.com/SimplifyJobs/New-Grad-Positions/dev/.github/scripts/listings.json";

async function simplify(opts) {
    const wantIntern = !opts.jobType || opts.jobType === "INTERN";
    const wantNewGrad = !opts.jobType || opts.jobType === "FULLTIME";
    const lists = await Promise.all([
        wantIntern ? fetchJson(SIMPLIFY_INTERN_URL, { timeoutMs: 15000, cacheMs: 30 * 60 * 1000 }).then((d) => ({ d, intern: true })) : null,
        wantNewGrad ? fetchJson(SIMPLIFY_NEWGRAD_URL, { timeoutMs: 15000, cacheMs: 30 * 60 * 1000 }).then((d) => ({ d, intern: false })) : null,
    ]);

    const jobs = lists
        .filter(Boolean)
        .flatMap(({ d, intern }) =>
            (Array.isArray(d) ? d : [])
                .filter((x) => x.active && x.is_visible !== false && x.url)
                .map((x) => {
                    // Indian locations first so they survive the 3-location display cut.
                    const locs = (Array.isArray(x.locations) ? x.locations : []).sort(
                        (a, b) => Number(isIndiaLocation(b)) - Number(isIndiaLocation(a))
                    );
                    return {
                        id: `simplify-${x.id}`,
                        title: x.title || "Untitled Role",
                        company: x.company_name || "Company",
                        location: locs.slice(0, 3).join("; ") || "Not specified",
                        type: intern ? "INTERN" : "FULLTIME",
                        source: intern ? "Simplify Internships" : "Simplify New Grad",
                        postedAt: toIso(x.date_posted),
                        applyUrl: x.url,
                        description: [
                            `${x.title} at ${x.company_name}.`,
                            x.category && `Category: ${x.category}.`,
                            Array.isArray(x.terms) && x.terms.length && `Term: ${x.terms.join(", ")}.`,
                            x.sponsorship && `Sponsorship: ${x.sponsorship}.`,
                        ].filter(Boolean).join(" "),
                        salary: null,
                        isRemote: remoteIn(...locs),
                        _posted: Number(x.date_posted) || 0,
                    };
                })
        )
        .sort((a, b) => b._posted - a._posted);
    return pickJobs(jobs, { ...opts, limit: 60 }).map(({ _posted, ...j }) => j);
}

// ─── Himalayas (remote) ───
async function himalayas(opts) {
    const q = roleWords(opts.query).join(" ") || "software";
    const data = await fetchJson(`https://himalayas.app/jobs/api/search?q=${encodeURIComponent(q)}&page=1`);
    const jobs = (data.jobs || []).map((j) => ({
        id: `himalayas-${j.guid || j.applicationLink || j.title}`.slice(0, 200),
        title: j.title || "Untitled Role",
        company: j.companyName || "Company",
        location: (j.locationRestrictions || []).join(", ") || "Remote (anywhere)",
        type: typeFromText(`${j.title} ${j.employmentType || ""} ${(j.seniority || []).join(" ")}`, j.employmentType || "FULLTIME"),
        source: "Himalayas",
        postedAt: toIso(j.pubDate),
        applyUrl: j.applicationLink || j.guid || "#",
        description: stripHtml(j.description || j.excerpt || "").substring(0, 1500),
        salary: j.minSalary ? `${j.currency || "USD"} ${j.minSalary}–${j.maxSalary || ""} / ${j.salaryPeriod || "year"}` : null,
        isRemote: true,
    }));
    return pickJobs(jobs, { ...opts, limit: 20, bodyOf: (j) => j.description });
}

// ─── Remote OK ─── ToS requires linking back to Remote OK, so applyUrl is their page.
async function remoteOk(opts) {
    const data = await fetchJson("https://remoteok.com/api?tag=dev", { cacheMs: 15 * 60 * 1000 });
    const jobs = (Array.isArray(data) ? data.slice(1) : []).map((j) => ({
        id: `remoteok-${j.id}`,
        title: j.position || "Untitled Role",
        company: j.company || "Company",
        location: j.location || "Remote (anywhere)",
        type: typeFromText(`${j.position} ${(j.tags || []).join(" ")}`),
        source: "Remote OK",
        postedAt: toIso(j.date || j.epoch),
        applyUrl: j.url || `https://remoteok.com/remote-jobs/${j.id}`,
        description: stripHtml(j.description || "").substring(0, 1500),
        salary: j.salary_min ? `USD ${j.salary_min}–${j.salary_max || ""} / year` : null,
        isRemote: true,
    }));
    return pickJobs(jobs, { ...opts, limit: 20, bodyOf: (j) => j.description });
}

// ─── Jobicy (remote) ───
async function jobicy(opts) {
    const data = await fetchJson("https://jobicy.com/api/v2/remote-jobs?count=50&industry=dev", { cacheMs: 15 * 60 * 1000 });
    const jobs = (data.jobs || []).map((j) => ({
        id: `jobicy-${j.id}`,
        title: decodeEntities(j.jobTitle || "Untitled Role"),
        company: j.companyName || "Company",
        location: j.jobGeo || "Remote (anywhere)",
        type: typeFromText(`${j.jobTitle} ${(j.jobType || []).join(" ")} ${j.jobLevel || ""}`),
        source: "Jobicy",
        postedAt: toIso(j.pubDate),
        applyUrl: j.url || "#",
        description: stripHtml(j.jobDescription || j.jobExcerpt || "").substring(0, 1500),
        salary: j.salaryMin ? `${j.salaryCurrency || "USD"} ${j.salaryMin}–${j.salaryMax || ""}` : null,
        isRemote: true,
    }));
    return pickJobs(jobs, { ...opts, limit: 15, bodyOf: (j) => j.description });
}

// ─── Remotive (remote) ───
async function remotive(opts) {
    const q = roleWords(opts.query).join(" ") || "software";
    const data = await fetchJson(`https://remotive.com/api/remote-jobs?search=${encodeURIComponent(q)}&limit=50`);
    const jobs = (data.jobs || []).map((j) => ({
        id: `remotive-${j.id}`,
        title: j.title || "Untitled",
        company: j.company_name || "Company",
        location: j.candidate_required_location || "Remote",
        type: typeFromText(`${j.title} ${j.job_type || ""}`, j.job_type ? j.job_type.toUpperCase() : "FULLTIME"),
        source: "Remotive",
        postedAt: toIso(j.publication_date),
        applyUrl: j.url || "#",
        description: stripHtml(j.description || "").substring(0, 1500),
        salary: j.salary || null,
        isRemote: true,
    }));
    return pickJobs(jobs, { ...opts, limit: 20, bodyOf: (j) => j.description });
}

// ─── Arbeitnow (mostly Europe) ───
async function arbeitnow(opts) {
    const data = await fetchJson("https://www.arbeitnow.com/api/job-board-api");
    const jobs = (data.data || []).map((j) => ({
        id: "arbeitnow-" + (j.slug || `${j.company_name}-${j.title}`.toLowerCase().replace(/[^a-z0-9]+/g, "-")),
        title: j.title || "Untitled",
        company: j.company_name || "Company",
        location: j.location || (j.remote ? "Remote" : "Europe"),
        type: typeFromText(`${j.title} ${(j.job_types || []).join(" ")}`),
        source: "Arbeitnow",
        postedAt: toIso(j.created_at),
        applyUrl: j.url || "#",
        description: stripHtml(j.description || "").substring(0, 1500),
        salary: null,
        isRemote: Boolean(j.remote),
    }));
    return pickJobs(jobs, { ...opts, limit: 15, bodyOf: (j) => j.description });
}

const JSEARCH_HOST = "jsearch.p.rapidapi.com";
// New RapidAPI subscriptions only get /search-v2; older ones may still only have /search.
const JSEARCH_PATHS = ["/search-v2", "/search"];

/** One JSearch search. Returns { res, body }; tries the next path when the gateway says an endpoint doesn't exist. */
async function jsearchRequest(key, params, timeoutMs = 12000) {
    let last;
    for (const path of JSEARCH_PATHS) {
        const res = await fetch(`https://${JSEARCH_HOST}${path}?${params}`, {
            headers: { "X-RapidAPI-Key": key, "X-RapidAPI-Host": JSEARCH_HOST, Accept: "application/json" },
            signal: AbortSignal.timeout(timeoutMs),
            cache: "no-store",
        });
        const body = await res.json().catch(() => ({}));
        last = { res, body };
        if (!/does not exist/i.test(String(body.message || ""))) return last;
    }
    return last;
}

// v2 returns { data: { jobs: [...] } }, v1 returns { data: [...] }.
const jsearchJobs = (body) => (Array.isArray(body?.data) ? body.data : body?.data?.jobs || []);

/** Checks a RapidAPI key against JSearch with one small search (uses one request of the user's quota). */
export async function verifyJSearchKey(key) {
    let res, body;
    try {
        ({ res, body } = await jsearchRequest(key, new URLSearchParams({ query: "developer", page: "1", num_pages: "1" })));
    } catch {
        return { ok: false, error: "Couldn't reach JSearch. Try again in a moment." };
    }
    if (res.ok) return { ok: true };
    const msg = String(body.message || body.error?.message || "");
    if (res.status === 429) return { ok: true, warning: "Key saved, but you've used up your JSearch quota for now." };
    if (/not subscribed/i.test(msg)) {
        return { ok: false, error: "This key isn't subscribed to JSearch yet. Open JSearch on RapidAPI and subscribe to the free Basic plan." };
    }
    if (res.status === 401 || res.status === 403) return { ok: false, error: "RapidAPI rejected this key. Copy it again from the JSearch page." };
    return { ok: false, error: msg || `JSearch returned ${res.status}` };
}

// ─── JSearch (RapidAPI: LinkedIn, Indeed, Glassdoor) ─── only when the user saved a RapidAPI key.
async function jsearch(opts) {
    const where = opts.location || (opts.region === "india" ? "India" : "");
    const fullQuery = where ? `${opts.query} in ${where}` : opts.query;
    const params = new URLSearchParams({
        query: fullQuery,
        page: "1",
        num_pages: "2",
        date_posted: !opts.datePosted || opts.datePosted === "any" ? "all" : opts.datePosted,
        ...(opts.jobType && { employment_types: opts.jobType }),
    });
    const { res, body } = await jsearchRequest(opts.rapidApiKey, params);
    if (!res.ok) throw new Error(body.message || body.error?.message || `HTTP ${res.status}`);
    return jsearchJobs(body).map((job) => ({
        id: job.job_id,
        title: job.job_title || "Untitled",
        company: job.employer_name || "Company",
        location: job.job_location || [job.job_city, job.job_state, job.job_country].filter(Boolean).join(", ") || "Remote",
        type: INTERN_RE.test(job.job_title || "") ? "INTERN" : job.job_employment_types?.[0] || job.job_employment_type || "FULLTIME",
        source: job.job_publisher || "JSearch",
        postedAt: toIso(job.job_posted_at_datetime_utc),
        applyUrl: job.job_apply_link || job.apply_options?.[0]?.apply_link || "#",
        description: (job.job_description || "").substring(0, 1500),
        salary: job.job_min_salary
            ? `${job.job_salary_currency || "USD"} ${job.job_min_salary}–${job.job_max_salary} / ${job.job_salary_period || "YEAR"}`
            : null,
        isRemote: Boolean(job.job_is_remote),
    }));
}

export const BOARD_SOURCES = [
    { name: "Simplify", fetch: simplify },
    { name: "Y Combinator (HN)", fetch: hnYcJobs },
    { name: "HN Who is Hiring", fetch: hnWhoIsHiring },
    { name: "Himalayas", fetch: himalayas },
    { name: "Remote OK", fetch: remoteOk },
    { name: "Remotive", fetch: remotive },
    { name: "Jobicy", fetch: jobicy },
    { name: "Arbeitnow", fetch: arbeitnow },
    { name: "LinkedIn/Indeed (JSearch)", fetch: jsearch, enabled: (opts) => Boolean(opts.rapidApiKey) },
];
