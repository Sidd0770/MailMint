// AES-256-GCM encryption for user secrets (Gemini key, Gmail app password).
// Uses Web Crypto, so the same code runs in Next.js (Node 18+) and Convex actions.
//
// Key: CREDENTIALS_ENCRYPTION_KEY = 32 random bytes, base64.
//   Generate with:  node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
// It must be set in BOTH the Next.js env and the Convex env (Convex sends the emails).

const VERSION = 1;

const toB64 = (buf) => {
    const bytes = new Uint8Array(buf);
    let s = "";
    for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s);
};
const fromB64 = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

let cachedKey = null;
let cachedRaw = null;

async function getKey() {
    const raw = process.env.CREDENTIALS_ENCRYPTION_KEY;
    if (!raw) throw new Error("CREDENTIALS_ENCRYPTION_KEY is not set");
    if (cachedKey && cachedRaw === raw) return cachedKey;
    const bytes = fromB64(raw.trim());
    if (bytes.length !== 32) throw new Error("CREDENTIALS_ENCRYPTION_KEY must be 32 bytes (base64)");
    cachedKey = await crypto.subtle.importKey("raw", bytes, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
    cachedRaw = raw;
    return cachedKey;
}

/** @returns {{v:number, iv:string, data:string}} */
export async function encryptSecret(plaintext) {
    const key = await getKey();
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(plaintext));
    return { v: VERSION, iv: toB64(iv), data: toB64(data) };
}

export async function decryptSecret(box) {
    if (!box?.iv || !box?.data) throw new Error("Missing encrypted value");
    if (box.v !== VERSION) throw new Error(`Unsupported encryption version ${box.v}`);
    const key = await getKey();
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(box.iv) }, key, fromB64(box.data));
    return new TextDecoder().decode(plain);
}
