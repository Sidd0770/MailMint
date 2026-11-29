// Copies the secrets that Convex functions need from .env.local to your Convex
// deployment, without printing them. Usage:
//   npm run convex:sync-env          (dev deployment)
//   npm run convex:sync-env -- --prod (production deployment)
import { readFileSync } from "fs";
import { spawnSync } from "child_process";

const KEYS = ["CONVEX_SERVER_SECRET", "CREDENTIALS_ENCRYPTION_KEY"];
const prod = process.argv.includes("--prod");

const env = Object.fromEntries(
    readFileSync(".env.local", "utf8")
        .split(/\r?\n/)
        .filter((l) => /^[A-Z0-9_]+=/.test(l.trim()))
        .map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim()])
);

for (const key of KEYS) {
    const value = env[key];
    if (!value || !/^[A-Za-z0-9+/=]+$/.test(value)) {
        console.error(`✗ ${key} is missing or malformed in .env.local`);
        process.exit(1);
    }
    const args = ["convex", "env", "set", ...(prod ? ["--prod"] : []), key, value];
    const res = spawnSync("npx", args, { stdio: ["inherit", "ignore", "inherit"], shell: process.platform === "win32" });
    if (res.status !== 0) process.exit(res.status ?? 1);
    console.log(`✓ ${key} set on ${prod ? "production" : "dev"} Convex deployment`);
}
