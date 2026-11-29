// Company career boards with public JSON APIs (no keys needed).
// Override the company lists with env vars, e.g. GREENHOUSE_COMPANIES=stripe,figma
import { envList, fetchJson, formatCompanyName, isIndiaLocation, pickJobs, stripHtml, toIso, INTERN_RE } from "./common";

const PER_COMPANY = 15;
const remoteIn = (...parts) => parts.some((p) => /remote/i.test(p || ""));

// Defaults verified to return jobs (Nov 2026); several chosen for India offices.
// Dead slugs just return [].
const DEFAULTS = {
    GREENHOUSE_COMPANIES:
        "stripe,databricks,mongodb,rubrik,inmobi,hackerrank,groww,druva,coinbase,airbnb,samsara,figma,reddit,datadog,discord,scaleai,robinhood,pinterest,anthropic,duolingo,cloudflare",
    LEVER_COMPANIES: "paytm,meesho,zeta,cred,palantir,spotify,zoox,binance",
    ASHBY_COMPANIES: "sarvam,atlan,composio,openai,notion,ramp,perplexity,cursor,replit,linear,supabase,vanta,clickhouse,posthog",
    SMARTRECRUITERS_COMPANIES: "BoschGroup,ServiceNow,NielsenIQ,Ubisoft2",
    WORKABLE_COMPANIES: "huggingface",
    RECRUITEE_COMPANIES: "bunq",
};

// ─── Greenhouse ─── list endpoint without ?content=true: ~20x smaller, and the
// title/location/department are enough for filtering and AI ranking.
async function greenhouse(slug, opts) {
    const data = await fetchJson(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(slug)}/jobs`);
    const company = formatCompanyName(slug);
    const jobs = (data.jobs || []).map((j) => ({
        id: `gh-${slug}-${j.id}`,
        title: j.title || "Untitled Role",
        company,
        location: j.location?.name || "Not specified",
        type: INTERN_RE.test(j.title) ? "INTERN" : "FULLTIME",
        source: "Greenhouse",
        postedAt: toIso(j.first_published || j.updated_at),
        applyUrl: j.absolute_url || "#",
        description: `${j.title} at ${company} — ${j.location?.name || ""}`,
        salary: null,
        isRemote: remoteIn(j.location?.name, j.title),
    }));
    return pickJobs(jobs, { ...opts, limit: PER_COMPANY });
}

// ─── Lever ───
async function lever(slug, opts) {
    const data = await fetchJson(`https://api.lever.co/v0/postings/${encodeURIComponent(slug)}?mode=json`);
    const company = formatCompanyName(slug);
    const jobs = (Array.isArray(data) ? data : []).map((j) => {
        const location = j.categories?.location || "Not specified";
        const commitment = j.categories?.commitment || "";
        return {
            id: `lever-${slug}-${j.id}`,
            title: j.text || "Untitled Role",
            company,
            location,
            type: INTERN_RE.test(`${j.text} ${commitment}`) ? "INTERN" : commitment.toUpperCase() || "FULLTIME",
            source: "Lever",
            postedAt: toIso(j.createdAt),
            applyUrl: j.hostedUrl || j.applyUrl || "#",
            description: (j.descriptionPlain || "").substring(0, 1500),
            salary: null,
            isRemote: j.workplaceType === "remote" || remoteIn(location),
        };
    });
    return pickJobs(jobs, { ...opts, limit: PER_COMPANY, bodyOf: (j) => j.description });
}

// ─── Ashby ───
async function ashby(slug, opts) {
    const data = await fetchJson(`https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(slug)}?includeCompensation=true`);
    const company = formatCompanyName(slug);
    const jobs = (data.jobs || []).map((j) => {
        // Include secondary offices (often where the India location is), India first.
        const locs = [j.location, ...(j.secondaryLocations || []).map((l) => l.location)]
            .filter(Boolean)
            .sort((a, b) => Number(isIndiaLocation(b)) - Number(isIndiaLocation(a)));
        return {
        id: `ashby-${slug}-${j.id}`,
        title: j.title || "Untitled Role",
        company,
        location: locs.slice(0, 3).join("; ") || "Not specified",
        type: INTERN_RE.test(`${j.title} ${j.employmentType || ""}`) ? "INTERN" : j.employmentType || "FULLTIME",
        source: "Ashby",
        postedAt: toIso(j.publishedAt),
        applyUrl: j.jobUrl || j.applyUrl || "#",
        description: stripHtml(j.descriptionHtml || j.descriptionPlain || "").substring(0, 1500),
        salary: j.compensation?.compensationTierSummary || null,
        isRemote: Boolean(j.isRemote) || remoteIn(j.location),
        };
    });
    return pickJobs(jobs, { ...opts, limit: PER_COMPANY, bodyOf: (j) => j.description });
}

// ─── SmartRecruiters ───
async function smartRecruiters(slug, opts) {
    const q = opts.query ? `?q=${encodeURIComponent(opts.query.replace(INTERN_RE, "").trim())}&limit=100` : "?limit=100";
    const data = await fetchJson(`https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(slug)}/postings${q}`);
    const company = formatCompanyName(slug);
    const jobs = (data.content || []).map((j) => {
        const loc = [j.location?.city, j.location?.region, j.location?.country].filter(Boolean).join(", ") || "Not specified";
        return {
            id: `sr-${slug}-${j.id}`,
            title: j.name || "Untitled Role",
            company: j.company?.name || company,
            location: loc,
            type: INTERN_RE.test(`${j.name} ${j.typeOfEmployment?.label || ""} ${j.experienceLevel?.label || ""}`)
                ? "INTERN"
                : j.typeOfEmployment?.label || "FULLTIME",
            source: "SmartRecruiters",
            postedAt: toIso(j.releasedDate),
            applyUrl: `https://jobs.smartrecruiters.com/${encodeURIComponent(slug)}/${j.id}`,
            description: `${j.name} at ${j.company?.name || company} — ${loc}`,
            salary: null,
            isRemote: Boolean(j.location?.remote),
        };
    });
    return pickJobs(jobs, { ...opts, limit: PER_COMPANY });
}

// ─── Workable ───
async function workable(slug, opts) {
    const data = await fetchJson(`https://apply.workable.com/api/v1/widget/accounts/${encodeURIComponent(slug)}`);
    const company = data.name || formatCompanyName(slug);
    const jobs = (data.jobs || []).map((j) => {
        const loc = [j.city, j.state, j.country].filter(Boolean).join(", ") || "Not specified";
        return {
            id: `workable-${slug}-${j.shortcode}`,
            title: j.title || "Untitled Role",
            company,
            location: loc,
            type: INTERN_RE.test(`${j.title} ${j.employment_type || ""}`) ? "INTERN" : j.employment_type || "FULLTIME",
            source: "Workable",
            postedAt: toIso(j.published_on || j.created_at),
            applyUrl: j.url || j.application_url || "#",
            description: `${j.title} at ${company} — ${loc}`,
            salary: null,
            isRemote: Boolean(j.telecommuting) || remoteIn(loc),
        };
    });
    return pickJobs(jobs, { ...opts, limit: PER_COMPANY });
}

// ─── Recruitee ───
async function recruitee(slug, opts) {
    const data = await fetchJson(`https://${encodeURIComponent(slug)}.recruitee.com/api/offers/`);
    const jobs = (data.offers || []).map((j) => ({
        id: `recruitee-${slug}-${j.id}`,
        title: j.title || j.position || "Untitled Role",
        company: j.company_name || formatCompanyName(slug),
        location: j.location || [j.city, j.country].filter(Boolean).join(", ") || "Not specified",
        type: INTERN_RE.test(`${j.title} ${j.employment_type_code || ""}`) ? "INTERN" : j.employment_type_code || "FULLTIME",
        source: "Recruitee",
        postedAt: toIso(j.published_at || j.created_at),
        applyUrl: j.careers_url || j.careers_apply_url || "#",
        description: stripHtml(j.description || "").substring(0, 1500),
        salary: null,
        isRemote: Boolean(j.remote) || remoteIn(j.location),
    }));
    return pickJobs(jobs, { ...opts, limit: PER_COMPANY, bodyOf: (j) => j.description });
}

const PROVIDERS = [
    { name: "Greenhouse", env: "GREENHOUSE_COMPANIES", fn: greenhouse },
    { name: "Lever", env: "LEVER_COMPANIES", fn: lever },
    { name: "Ashby", env: "ASHBY_COMPANIES", fn: ashby },
    { name: "SmartRecruiters", env: "SMARTRECRUITERS_COMPANIES", fn: smartRecruiters },
    { name: "Workable", env: "WORKABLE_COMPANIES", fn: workable },
    { name: "Recruitee", env: "RECRUITEE_COMPANIES", fn: recruitee },
];

/** One source entry per ATS provider; each fans out over its companies in parallel. */
export const ATS_SOURCES = PROVIDERS.map(({ name, env, fn }) => ({
    name,
    fetch: async (opts) => {
        const companies = envList(env, DEFAULTS[env]);
        const settled = await Promise.allSettled(companies.map((c) => fn(c, opts)));
        const jobs = settled.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
        if (jobs.length === 0 && settled.every((r) => r.status === "rejected")) {
            throw new Error(settled[0]?.reason?.message || "all companies failed");
        }
        return jobs;
    },
}));
