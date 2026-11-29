// Server-only Convex client. Every call carries CONVEX_SERVER_SECRET; Convex
// functions reject calls without it, so browsers can't reach the database directly.
import "server-only";
import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";

let client = null;

function getClient() {
    // CONVEX_URL first: NEXT_PUBLIC_* values are inlined at build time.
    const url = process.env.CONVEX_URL || process.env.NEXT_PUBLIC_CONVEX_URL;
    if (!url) throw new Error("CONVEX_URL is not set");
    if (!client) client = new ConvexHttpClient(url);
    return client;
}

function secret() {
    const s = process.env.CONVEX_SERVER_SECRET;
    if (!s) throw new Error("CONVEX_SERVER_SECRET is not set");
    return s;
}

export const convexQuery = (fn, args = {}) => getClient().query(fn, { secret: secret(), ...args });
export const convexMutation = (fn, args = {}) => getClient().mutation(fn, { secret: secret(), ...args });

export { api };
