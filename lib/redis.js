// Shared Upstash Redis client (HTTP/REST, so it works in serverless functions
// without holding a TCP connection). Optional: when no Redis env vars are set,
// `redis` is null and callers fall back to Convex.
import "server-only";
import { Redis } from "@upstash/redis";

// The Vercel Marketplace Upstash integration injects KV_REST_API_*; a direct
// Upstash database uses UPSTASH_REDIS_REST_*. Accept either.
const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

export const redis = url && token ? new Redis({ url, token }) : null;
