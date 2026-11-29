import { mutation } from "./_generated/server";
import { v } from "convex/values";
import { assertServer, userArgs } from "./lib/server";

// Token-bucket rate limiter. Each (user, bucket) holds up to `capacity` tokens
// that refill continuously at `refillPerMinute`. A request spends `cost` tokens.
// Runs as a Convex mutation, so concurrent requests are serialized (no races).
export const consume = mutation({
    args: {
        ...userArgs,
        bucket: v.string(),
        capacity: v.number(),
        refillPerMinute: v.number(),
        cost: v.optional(v.number()),
    },
    handler: async (ctx, { secret, userId, bucket, capacity, refillPerMinute, cost = 1 }) => {
        assertServer(secret);
        const key = `${userId}:${bucket}`;
        const now = Date.now();
        const row = await ctx.db.query("rateLimits").withIndex("by_key", (q) => q.eq("key", key)).first();

        const elapsedMin = row ? (now - row.updatedAt) / 60000 : 0;
        const available = row ? Math.min(capacity, row.tokens + elapsedMin * refillPerMinute) : capacity;

        if (available < cost) {
            const retryAfterSec = Math.ceil(((cost - available) / refillPerMinute) * 60);
            return { ok: false, retryAfterSec, remaining: Math.floor(available) };
        }

        const tokens = available - cost;
        if (row) await ctx.db.patch(row._id, { tokens, updatedAt: now });
        else await ctx.db.insert("rateLimits", { key, tokens, updatedAt: now });
        return { ok: true, remaining: Math.floor(tokens) };
    },
});
