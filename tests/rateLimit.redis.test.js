// Runs the real Lua token bucket against Redis. Skipped unless Redis REST env
// vars are set: CI provides them (Redis + an Upstash-compatible HTTP proxy).
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/convexServer", () => ({
    api: { rateLimit: { consume: "rateLimit:consume" } },
    convexMutation: () => {
        throw new Error("Convex fallback should not be used when Redis is up");
    },
}));
vi.mock("@/lib/auth", () => ({
    HttpError: class HttpError extends Error {
        constructor(status, message, code) {
            super(message);
            this.status = status;
            this.code = code;
        }
    },
}));

const hasRedis = Boolean(process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL);

describe.skipIf(!hasRedis)("rateLimit against real Redis", () => {
    it("allows a burst up to capacity, then rejects with a Retry-After", async () => {
        const { rateLimit, LIMITS } = await import("@/lib/rateLimit");
        const { redis } = await import("@/lib/redis");
        const user = `test-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        const { capacity, refillPerMinute } = LIMITS.search;

        for (let i = 0; i < capacity; i++) {
            const res = await rateLimit(user, "search");
            expect(res.ok).toBe(true);
            expect(res.remaining).toBe(capacity - i - 1);
        }

        const err = await rateLimit(user, "search").catch((e) => e);
        expect(err.status).toBe(429);
        // At most one token's refill time; slightly less if a fraction refilled
        // while the burst was in flight (real network round trips take time).
        expect(err.retryAfter).toBeGreaterThan(0);
        expect(err.retryAfter).toBeLessThanOrEqual(Math.ceil((1 / refillPerMinute) * 60));

        // The bucket key expires on its own once it would be full again.
        const ttl = await redis.pttl(`ratelimit:${user}:search`);
        expect(ttl).toBeGreaterThan(0);
        expect(ttl).toBeLessThanOrEqual((capacity / refillPerMinute) * 60000 + 1000);
    });

    it("charges multi-token costs and refuses a cost above what's left", async () => {
        const { rateLimit, LIMITS } = await import("@/lib/rateLimit");
        const user = `test-${Date.now()}-${Math.random().toString(36).slice(2)}`;

        const first = await rateLimit(user, "email", 60);
        expect(first.remaining).toBe(LIMITS.email.capacity - 60);
        await expect(rateLimit(user, "email", 50)).rejects.toMatchObject({ status: 429 });
        await expect(rateLimit(user, "email", 40)).resolves.toMatchObject({ ok: true, remaining: 0 });
    });
});
