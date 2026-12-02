import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ redis: { client: null }, convexMutation: vi.fn() }));

vi.mock("@/lib/redis", () => ({
    get redis() {
        return mocks.redis.client;
    },
}));
vi.mock("@/lib/convexServer", () => ({ api: { rateLimit: { consume: "rateLimit:consume" } }, convexMutation: mocks.convexMutation }));
vi.mock("@/lib/auth", () => ({
    HttpError: class HttpError extends Error {
        constructor(status, message, code) {
            super(message);
            this.status = status;
            this.code = code;
        }
    },
}));

const { rateLimit, LIMITS } = await import("@/lib/rateLimit");

beforeEach(() => {
    mocks.redis.client = null;
    mocks.convexMutation.mockReset();
});

describe("rateLimit", () => {
    it("uses Redis when configured and passes the bucket config to the script", async () => {
        const evalFn = vi.fn().mockResolvedValue([1, 29, 0]);
        mocks.redis.client = { eval: evalFn };

        const res = await rateLimit("u1", "ai");

        expect(res).toEqual({ ok: true, remaining: 29, retryAfterSec: 0 });
        const [, keys, args] = evalFn.mock.calls[0];
        expect(keys).toEqual(["ratelimit:u1:ai"]);
        expect(args.slice(0, 3)).toEqual([LIMITS.ai.capacity, LIMITS.ai.refillPerMinute, 1]);
        expect(mocks.convexMutation).not.toHaveBeenCalled();
    });

    it("throws a 429 with retryAfter when the bucket is empty", async () => {
        mocks.redis.client = { eval: vi.fn().mockResolvedValue([0, 0, 45]) };

        await expect(rateLimit("u1", "search")).rejects.toMatchObject({ status: 429, code: "RATE_LIMITED", retryAfter: 45 });
    });

    it("falls back to Convex when Redis is not configured", async () => {
        mocks.convexMutation.mockResolvedValue({ ok: true, remaining: 9 });

        await rateLimit("u1", "upload", 2);

        expect(mocks.convexMutation).toHaveBeenCalledWith("rateLimit:consume", { userId: "u1", bucket: "upload", ...LIMITS.upload, cost: 2 });
    });

    it("falls back to Convex when Redis errors", async () => {
        mocks.redis.client = { eval: vi.fn().mockRejectedValue(new Error("ECONNRESET")) };
        mocks.convexMutation.mockResolvedValue({ ok: true, remaining: 5 });
        vi.spyOn(console, "warn").mockImplementation(() => {});

        await expect(rateLimit("u1", "email", 3)).resolves.toMatchObject({ ok: true });
        expect(mocks.convexMutation).toHaveBeenCalledOnce();
    });
});
