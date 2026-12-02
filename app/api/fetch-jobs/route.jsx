import { NextResponse } from "next/server";
import { withUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { ATS_SOURCES } from "@/lib/jobs/ats";
import { BOARD_SOURCES } from "@/lib/jobs/boards";
import { matchesJobType, matchesLocation } from "@/lib/jobs/common";
import { getRapidApiKey } from "@/lib/userCredentials";
import { fetchAllCached } from "@/lib/jobs/cache";

export const maxDuration = 30;

const SOURCE_TIMEOUT_MS = 20000;
const MAX_RESULTS = 150; // paginated client-side, 20 per page
const DATE_WINDOWS_DAYS = { today: 1, "3days": 3, week: 7, month: 30 };

function withTimeout(promise, ms) {
    return Promise.race([promise, new Promise((_, rej) => setTimeout(() => rej(new Error("timed out")), ms))]);
}

// Safety net: sources already filter before capping, this re-applies the same
// rules (plus the date window) uniformly to everything.
function applyFilters(jobs, { jobType, location, region, datePosted }) {
    const maxAgeDays = DATE_WINDOWS_DAYS[datePosted];
    const cutoff = maxAgeDays ? Date.now() - maxAgeDays * 24 * 60 * 60 * 1000 : null;

    return jobs.filter((j) => {
        if (!matchesJobType(j, jobType)) return false;
        if (!matchesLocation(j, { region, location })) return false;
        if (cutoff && j.postedAt) {
            const t = new Date(j.postedAt).getTime();
            if (Number.isFinite(t) && t < cutoff) return false;
        }
        return true;
    });
}

// Newest first; jobs without a usable date go last. Array.sort is stable, so
// jobs with equal dates keep their round-robin order across sources.
const postedTime = (j) => {
    const t = j.postedAt ? new Date(j.postedAt).getTime() : NaN;
    return Number.isFinite(t) ? t : 0;
};
const byNewest = (a, b) => postedTime(b) - postedTime(a);

// Round-robin across sources so one big source can't crowd out the rest.
function interleave(groups) {
    const out = [];
    const queues = groups.map((g) => [...g]);
    while (queues.some((q) => q.length)) {
        for (const q of queues) if (q.length) out.push(q.shift());
    }
    return out;
}

export const GET = withUser(async (req, user) => {
    await rateLimit(user.id, "search");
    try {
        const { searchParams } = new URL(req.url);
        const opts = {
            query: (searchParams.get("query") || "software engineer intern").trim(),
            location: searchParams.get("location") || "",
            datePosted: searchParams.get("datePosted") || "any",
            jobType: searchParams.get("jobType") || "",
            region: searchParams.get("region") === "india" ? "india" : "",
            rapidApiKey: await getRapidApiKey(user.id).catch(() => null),
        };

        const sources = [...ATS_SOURCES, ...BOARD_SOURCES].filter((s) => !s.enabled || s.enabled(opts));
        const settled = await fetchAllCached(sources, opts, (s) => withTimeout(s.fetch(opts), SOURCE_TIMEOUT_MS));

        const seen = new Set();
        const report = [];
        const groups = [];
        let unfilteredTotal = 0;
        let cacheHits = 0;

        settled.forEach((r, i) => {
            const name = sources[i].name;
            if (r.status === "rejected") {
                console.warn(`[fetch-jobs] ${name} failed:`, r.reason?.message);
                report.push({ name, count: 0, error: r.reason?.message || "failed" });
                return;
            }
            const { jobs: fetched, cached } = r.value;
            if (cached) cacheHits++;
            // Deduplicate across sources by company + title.
            const unique = fetched.filter((j) => {
                const key = `${(j.company || "").toLowerCase().replace(/\s*\(yc.*\)$/, "").trim()}|${(j.title || "").toLowerCase().trim()}`;
                if (seen.has(key)) return false;
                seen.add(key);
                return true;
            });
            unfilteredTotal += unique.length;
            const kept = applyFilters(unique, opts).map((j) => ({ ...j, sourceGroup: name }));
            report.push({ name, count: kept.length });
            groups.push(kept);
        });

        const jobs = interleave(groups).sort(byNewest).slice(0, MAX_RESULTS);
        const active = report.filter((s) => s.count > 0).map((s) => s.name);

        return NextResponse.json({
            success: true,
            jobs,
            total: jobs.length,
            unfilteredTotal,
            sources: report,
            source: active.join(", ") || "no sources returned matches",
            query: opts.query,
            cacheHits,
        });
    } catch (error) {
        console.error("Fetch jobs error:", error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
});
