// Shared Redis cache for job search results.
//
// A search fans out to ~13 job boards. Each search's per-board results are
// stored together under ONE key for a few minutes, so a repeat search by any
// user costs a single Redis command instead of 13 external API calls.
// Kept deliberately cheap to stay inside Upstash's free plan (500K commands /
// month): at most 1 GET + 1 SET per search. Without Redis this is a no-op.
import "server-only";
import { createHash } from "node:crypto";
import { redis } from "@/lib/redis";

export const JOB_CACHE_TTL_SEC = 10 * 60;
// Don't store unusually large payloads (protects the free plan's storage/bandwidth).
export const JOB_CACHE_MAX_BYTES = 1_000_000;

// Only the search inputs go into the key, never credentials.
export function jobCacheKey({ query, location, datePosted, jobType, region }) {
    const norm = [query, location, datePosted, jobType, region].map((v) => String(v || "").trim().toLowerCase());
    const hash = createHash("sha256").update(JSON.stringify(norm)).digest("hex").slice(0, 24);
    return `jobs:v2:${hash}`;
}

// Sources that use a user's own API key (they declare `enabled`) are never shared.
export const isShareable = (source) => !source.enabled;

/** Returns { [sourceName]: jobs[] } for a previous identical search, or {}. */
export async function readSearchCache(opts) {
    if (!redis) return {};
    try {
        const hit = await redis.get(jobCacheKey(opts));
        return hit && typeof hit === "object" ? hit : {};
    } catch (err) {
        console.warn("[jobs cache] read failed:", err?.message);
        return {};
    }
}

/** Stores { [sourceName]: jobs[] }. Empty results (often a transient upstream failure) are dropped. */
export async function writeSearchCache(opts, bySource) {
    if (!redis) return;
    const entries = Object.entries(bySource).filter(([, jobs]) => Array.isArray(jobs) && jobs.length);
    if (!entries.length) return;
    const value = Object.fromEntries(entries);
    if (Buffer.byteLength(JSON.stringify(value)) > JOB_CACHE_MAX_BYTES) return;
    try {
        await redis.set(jobCacheKey(opts), value, { ex: JOB_CACHE_TTL_SEC });
    } catch (err) {
        console.warn("[jobs cache] write failed:", err?.message);
    }
}

/**
 * Runs every source, serving shareable ones from the cache when possible.
 * Returns Promise.allSettled-style results in `sources` order, each fulfilled
 * value being { jobs, cached }.
 */
export async function fetchAllCached(sources, opts, runSource) {
    const cached = await readSearchCache(opts);
    const settled = await Promise.allSettled(
        sources.map(async (s) => {
            if (isShareable(s) && Array.isArray(cached[s.name])) return { jobs: cached[s.name], cached: true };
            return { jobs: await runSource(s), cached: false };
        })
    );

    // Write back only if something shareable was fetched fresh.
    const fresh = sources.some((s, i) => isShareable(s) && settled[i].status === "fulfilled" && !settled[i].value.cached);
    if (fresh) {
        const bySource = {};
        sources.forEach((s, i) => {
            if (isShareable(s) && settled[i].status === "fulfilled") bySource[s.name] = settled[i].value.jobs;
        });
        await writeSearchCache(opts, bySource);
    }
    return settled;
}
