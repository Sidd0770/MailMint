// Per-user rate limits (token bucket). Throws HttpError(429) with Retry-After.
//
// Primary store: Redis. The whole check-and-spend runs as one Lua script, so it
// is atomic across every serverless instance and costs a single round trip.
// Fallback: the Convex mutation (convex/rateLimit.js) when Redis isn't configured
// or is unreachable, so a Redis outage never blocks users.
import "server-only";
import { api, convexMutation } from "@/lib/convexServer";
import { HttpError } from "@/lib/auth";
import { redis } from "@/lib/redis";

// capacity = burst size, refillPerMinute = sustained rate.
export const LIMITS = {
    ai: { capacity: 30, refillPerMinute: 2 }, // Gemini calls (user's own key, but protects them from runaway loops)
    search: { capacity: 20, refillPerMinute: 4 }, // job searches (fan out to many external APIs)
    email: { capacity: 100, refillPerMinute: 100 / (24 * 60) }, // ~100 emails/day, well under Gmail's limit
    upload: { capacity: 10, refillPerMinute: 1 }, // resume / PDF uploads
    settings: { capacity: 20, refillPerMinute: 5 }, // saving keys + Gmail (each save makes one check call to Google)
};

const LABELS = { ai: "AI", search: "job search", email: "email", upload: "upload", settings: "settings" };

// KEYS[1] = bucket hash. ARGV = capacity, refillPerMinute, cost, nowMs.
// Same maths as convex/rateLimit.js. Returns {ok, remaining, retryAfterSec}.
const TOKEN_BUCKET_LUA = `
local capacity = tonumber(ARGV[1])
local refill = tonumber(ARGV[2])
local cost = tonumber(ARGV[3])
local now = tonumber(ARGV[4])
local state = redis.call("HMGET", KEYS[1], "tokens", "updatedAt")
local available = capacity
if state[1] then
  local elapsedMin = math.max(0, now - tonumber(state[2])) / 60000
  available = math.min(capacity, tonumber(state[1]) + elapsedMin * refill)
end
if available < cost then
  return {0, math.floor(available), math.ceil((cost - available) / refill * 60)}
end
local tokens = available - cost
redis.call("HSET", KEYS[1], "tokens", tostring(tokens), "updatedAt", tostring(now))
-- Expire once the bucket would be full again; a missing key means "full".
redis.call("PEXPIRE", KEYS[1], math.ceil((capacity - tokens) / refill * 60000) + 1000)
return {1, math.floor(tokens), 0}
`;

async function consumeRedis(userId, bucket, { capacity, refillPerMinute }, cost) {
    const [ok, remaining, retryAfterSec] = await redis.eval(
        TOKEN_BUCKET_LUA,
        [`ratelimit:${userId}:${bucket}`],
        [capacity, refillPerMinute, cost, Date.now()]
    );
    return { ok: ok === 1, remaining, retryAfterSec };
}

async function consume(userId, bucket, cfg, cost) {
    if (redis) {
        try {
            return await consumeRedis(userId, bucket, cfg, cost);
        } catch (err) {
            console.warn("[rateLimit] Redis unavailable, falling back to Convex:", err?.message);
        }
    }
    return convexMutation(api.rateLimit.consume, { userId, bucket, ...cfg, cost });
}

export async function rateLimit(userId, bucket, cost = 1) {
    const cfg = LIMITS[bucket];
    const res = await consume(userId, bucket, cfg, cost);
    if (!res.ok) {
        const err = new HttpError(
            429,
            `Too many ${LABELS[bucket] || bucket} requests. Try again in ${res.retryAfterSec >= 120 ? Math.ceil(res.retryAfterSec / 60) + " min" : res.retryAfterSec + "s"}.`,
            "RATE_LIMITED"
        );
        err.retryAfter = res.retryAfterSec;
        throw err;
    }
    return res;
}
