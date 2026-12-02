import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ client: null }));
vi.mock("@/lib/redis", () => ({
    get redis() {
        return mocks.client;
    },
}));

const { fetchAllCached, jobCacheKey, JOB_CACHE_TTL_SEC, JOB_CACHE_MAX_BYTES } = await import("@/lib/jobs/cache");

const opts = { query: "Software Engineer", location: "Remote", datePosted: "week", jobType: "", region: "", rapidApiKey: "secret" };
const leverJobs = [{ id: "l1", title: "SWE" }];
const ashbyJobs = [{ id: "a1", title: "Backend" }];
const run = (s) => s.fetch(opts);

function fakeRedis(stored = null) {
    return { get: vi.fn().mockResolvedValue(stored), set: vi.fn().mockResolvedValue("OK") };
}

beforeEach(() => {
    mocks.client = null;
});

describe("jobCacheKey", () => {
    it("ignores case and surrounding whitespace in the search inputs", () => {
        expect(jobCacheKey(opts)).toBe(jobCacheKey({ ...opts, query: "  software engineer ", location: "remote" }));
    });

    it("differs per filter", () => {
        expect(jobCacheKey(opts)).not.toBe(jobCacheKey({ ...opts, datePosted: "today" }));
    });

    it("never includes the user's API key", () => {
        expect(jobCacheKey(opts)).toBe(jobCacheKey({ ...opts, rapidApiKey: "other" }));
        expect(jobCacheKey(opts)).not.toContain("secret");
    });
});

describe("fetchAllCached", () => {
    it("calls every source directly when Redis is not configured", async () => {
        const lever = { name: "Lever", fetch: vi.fn().mockResolvedValue(leverJobs) };
        const [r] = await fetchAllCached([lever], opts, run);
        expect(r.value).toEqual({ jobs: leverJobs, cached: false });
    });

    it("serves a full hit with one GET and no SET or source calls", async () => {
        mocks.client = fakeRedis({ Lever: leverJobs, Ashby: ashbyJobs });
        const lever = { name: "Lever", fetch: vi.fn() };
        const ashby = { name: "Ashby", fetch: vi.fn() };

        const res = await fetchAllCached([lever, ashby], opts, run);

        expect(res.map((r) => r.value)).toEqual([
            { jobs: leverJobs, cached: true },
            { jobs: ashbyJobs, cached: true },
        ]);
        expect(mocks.client.get).toHaveBeenCalledOnce();
        expect(mocks.client.set).not.toHaveBeenCalled();
        expect(lever.fetch).not.toHaveBeenCalled();
    });

    it("fetches what's missing and writes everything back in one SET", async () => {
        mocks.client = fakeRedis({ Lever: leverJobs });
        const lever = { name: "Lever", fetch: vi.fn() };
        const ashby = { name: "Ashby", fetch: vi.fn().mockResolvedValue(ashbyJobs) };

        await fetchAllCached([lever, ashby], opts, run);

        expect(mocks.client.set).toHaveBeenCalledOnce();
        expect(mocks.client.set).toHaveBeenCalledWith(jobCacheKey(opts), { Lever: leverJobs, Ashby: ashbyJobs }, { ex: JOB_CACHE_TTL_SEC });
    });

    it("does not cache empty or failed sources", async () => {
        mocks.client = fakeRedis();
        const empty = { name: "Empty", fetch: vi.fn().mockResolvedValue([]) };
        const broken = { name: "Broken", fetch: vi.fn().mockRejectedValue(new Error("HTTP 500")) };
        const lever = { name: "Lever", fetch: vi.fn().mockResolvedValue(leverJobs) };

        const res = await fetchAllCached([empty, broken, lever], opts, run);

        expect(res[1].status).toBe("rejected");
        expect(mocks.client.set).toHaveBeenCalledWith(jobCacheKey(opts), { Lever: leverJobs }, expect.anything());
    });

    it("never caches or serves sources that use the user's own key", async () => {
        mocks.client = fakeRedis({ JSearch: [{ id: "someone-else" }] });
        const jsearch = { name: "JSearch", enabled: () => true, fetch: vi.fn().mockResolvedValue(leverJobs) };

        const [r] = await fetchAllCached([jsearch], opts, run);

        expect(r.value).toEqual({ jobs: leverJobs, cached: false });
        expect(mocks.client.set).not.toHaveBeenCalled();
    });

    it("skips writing payloads over the size cap", async () => {
        mocks.client = fakeRedis();
        const huge = [{ id: "x", description: "a".repeat(JOB_CACHE_MAX_BYTES) }];
        await fetchAllCached([{ name: "Lever", fetch: vi.fn().mockResolvedValue(huge) }], opts, run);
        expect(mocks.client.set).not.toHaveBeenCalled();
    });

    it("still returns results when Redis errors", async () => {
        mocks.client = { get: vi.fn().mockRejectedValue(new Error("limit exceeded")), set: vi.fn().mockRejectedValue(new Error("limit exceeded")) };
        vi.spyOn(console, "warn").mockImplementation(() => {});
        const [r] = await fetchAllCached([{ name: "Lever", fetch: vi.fn().mockResolvedValue(leverJobs) }], opts, run);
        expect(r.value).toEqual({ jobs: leverJobs, cached: false });
    });
});
