import { v } from "convex/values";

// Every public Convex function in this app is "server-only": the Next.js API
// layer calls it with CONVEX_SERVER_SECRET plus a userId taken from a verified
// session. Browsers never get the secret, so they can't call these directly.

export const serverArgs = { secret: v.string() };
export const userArgs = { secret: v.string(), userId: v.id("users") };

function safeEqual(a, b) {
    if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
}

export function assertServer(secret) {
    const expected = process.env.CONVEX_SERVER_SECRET;
    if (!expected) throw new Error("CONVEX_SERVER_SECRET is not set on the Convex deployment");
    if (!safeEqual(secret, expected)) throw new Error("Unauthorized");
}

/** Fetch a document and make sure it belongs to userId; returns null otherwise. */
export async function getOwned(ctx, id, userId) {
    const doc = await ctx.db.get(id);
    return doc && doc.userId === userId ? doc : null;
}
