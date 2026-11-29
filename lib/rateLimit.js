// Per-user rate limits (token bucket, stored in Convex so they hold across
// all serverless instances). Throws HttpError(429) with Retry-After.
import "server-only";
import { api, convexMutation } from "@/lib/convexServer";
import { HttpError } from "@/lib/auth";

// capacity = burst size, refillPerMinute = sustained rate.
export const LIMITS = {
    ai: { capacity: 30, refillPerMinute: 2 }, // Gemini calls (user's own key, but protects them from runaway loops)
    search: { capacity: 20, refillPerMinute: 4 }, // job searches (fan out to many external APIs)
    email: { capacity: 100, refillPerMinute: 100 / (24 * 60) }, // ~100 emails/day, well under Gmail's limit
    upload: { capacity: 10, refillPerMinute: 1 }, // resume / PDF uploads
    settings: { capacity: 20, refillPerMinute: 5 }, // saving keys + Gmail (each save makes one check call to Google)
};

const LABELS = { ai: "AI", search: "job search", email: "email", upload: "upload", settings: "settings" };

export async function rateLimit(userId, bucket, cost = 1) {
    const cfg = LIMITS[bucket];
    const res = await convexMutation(api.rateLimit.consume, { userId, bucket, ...cfg, cost });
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
