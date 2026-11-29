// Server-only Gemini helper. Each user brings their own API key (stored
// encrypted; see lib/userCredentials.js), so every call takes an explicit apiKey.
// Calls are stateless (no shared chat history between requests or users).
import "server-only";
import { createHash } from "crypto";
import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from "@google/generative-ai";

// Fallback chain. Each model has its OWN free-tier daily quota (20 requests/day
// for gemini-3.8-flash on a free key), so when one runs out we move to the next.
// Override with GEMINI_MODELS="a,b,c" (or GEMINI_MODEL for a single model).
export const GEMINI_MODELS = (process.env.GEMINI_MODELS || process.env.GEMINI_MODEL || "gemini-3.8-flash,gemini-3-flash-preview,gemini-flash-lite-latest")
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
export const GEMINI_MODEL = GEMINI_MODELS[0];

// Models known to be out of daily quota (or missing) for a given key, until a time.
// Keyed by a hash of the API key, never the key itself.
const exhausted = new Map();
const keyId = (apiKey) => createHash("sha256").update(apiKey).digest("hex").slice(0, 16);
const isExhausted = (apiKey, model) => (exhausted.get(`${keyId(apiKey)}:${model}`) || 0) > Date.now();
const markExhausted = (apiKey, model, ms) => exhausted.set(`${keyId(apiKey)}:${model}`, Date.now() + ms);

/** Classify a Gemini SDK error. */
function classify(error) {
    const msg = String(error?.message || "");
    const details = JSON.stringify(error?.errorDetails || []);
    const status = error?.status || Number((msg.match(/\[(\d{3}) /) || [])[1]) || 0;
    const retryDelay = Number((details.match(/"retryDelay":"(\d+)s"/) || [])[1]) || 0;
    if (status === 404) return { kind: "missing" };
    if (status === 429 && /PerDay/i.test(details + msg)) return { kind: "daily", retryDelay };
    if (status === 429) return { kind: "minute", retryDelay };
    if (status === 503 || status === 500 || /overloaded|high demand/i.test(msg)) return { kind: "busy" };
    if (status === 400 && /API_KEY_INVALID|API key not valid/i.test(msg + details)) return { kind: "badkey" };
    return { kind: "other" };
}

const SAFETY_SETTINGS = [
    { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE },
    { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE },
];

/**
 * Check a key before saving it, WITHOUT spending generation quota: listing the
 * key's models only needs a valid, enabled key. (A real prompt here used to
 * fail with "rate limit" on free-tier keys whose per-minute quota was used up.)
 */
export async function verifyGeminiKey(apiKey) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
        const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=50", {
            headers: { "x-goog-api-key": apiKey },
            signal: controller.signal,
            cache: "no-store",
        });
        if (res.ok) {
            const data = await res.json().catch(() => ({}));
            const names = (data.models || []).map((m) => String(m.name || "").replace(/^models\//, ""));
            const hasModel = names.length === 0 || GEMINI_MODELS.some((m) => names.includes(m));
            return hasModel
                ? { ok: true }
                : { ok: true, warning: `Key saved, but it can't see any of: ${GEMINI_MODELS.join(", ")}. AI features may fail.` };
        }
        const body = await res.text().catch(() => "");
        if (res.status === 400 && /API_KEY_INVALID|API key not valid/i.test(body)) {
            return { ok: false, error: "Google says this API key isn't valid. Copy it again from AI Studio." };
        }
        if (res.status === 403) {
            return { ok: false, error: "This key isn't allowed to use the Gemini API. Enable the Generative Language API for its project, or create a key in AI Studio." };
        }
        if (res.status === 429) {
            // Google authenticated the key in order to rate-limit it, so it's valid.
            return { ok: true, warning: "Key saved. Google says it's rate-limited right now, so AI may fail for a minute." };
        }
        return { ok: false, error: `Google returned an error (${res.status}). Try again in a moment.` };
    } catch (e) {
        return { ok: false, error: e?.name === "AbortError" ? "Couldn't reach Google to check the key. Try again." : String(e?.message || e).slice(0, 200) };
    } finally {
        clearTimeout(timer);
    }
}

/**
 * Run a single, stateless prompt and return the raw text response.
 * @param {string} prompt
 * @param {{apiKey: string, temperature?: number, json?: boolean, maxOutputTokens?: number, retries?: number}} options
 */
export async function generateText(prompt, { apiKey, temperature = 0.7, json = false, maxOutputTokens = 2048, retries = 3 } = {}) {
    if (!apiKey) throw new Error("Missing Gemini API key");
    const client = new GoogleGenerativeAI(apiKey);
    const candidates = GEMINI_MODELS.filter((m) => !isExhausted(apiKey, m));
    if (candidates.length === 0) {
        throw new Error(
            `Your Gemini key has used today's free quota on every model (${GEMINI_MODELS.join(", ")}). It resets daily; or enable billing in Google AI Studio for higher limits.`
        );
    }

    let lastError = null;
    for (const modelName of candidates) {
        const model = client.getGenerativeModel({
            model: modelName,
            safetySettings: SAFETY_SETTINGS,
            generationConfig: {
                temperature,
                topP: 0.95,
                topK: 64,
                maxOutputTokens,
                responseMimeType: json ? "application/json" : "text/plain",
            },
        });

        for (let attempt = 1; attempt <= Math.max(1, retries); attempt++) {
            try {
                const result = await model.generateContent(prompt);
                return result.response.text();
            } catch (error) {
                lastError = error;
                const { kind, retryDelay } = classify(error);
                if (kind === "badkey") throw new Error("Google rejected your Gemini API key. Update it in Settings.");
                if (kind === "missing") {
                    markExhausted(apiKey, modelName, 24 * 60 * 60 * 1000);
                    break; // try the next model
                }
                if (kind === "daily") {
                    markExhausted(apiKey, modelName, Math.max(retryDelay, 60) * 1000);
                    break; // next model has its own daily quota
                }
                if ((kind === "minute" || kind === "busy") && attempt < retries) {
                    // Short waits only; long per-minute waits fall through to the next model.
                    const wait = kind === "minute" ? Math.min((retryDelay || 2) * 1000, 8000) : 1500 * attempt;
                    await new Promise((r) => setTimeout(r, wait));
                    continue;
                }
                break; // other errors, or retries used up: try the next model
            }
        }
    }

    const { kind } = classify(lastError);
    if (kind === "daily") {
        throw new Error("Your Gemini key has hit its free daily limit on all available models. It resets daily; or enable billing in Google AI Studio.");
    }
    if (kind === "minute") throw new Error("Gemini rate limit hit. Wait a minute and try again.");
    if (kind === "busy") throw new Error("Gemini is overloaded right now. Please try again in a minute.");
    throw lastError || new Error("Gemini request failed");
}

/** Strip markdown fences and parse the first JSON object/array found in a model response. */
export function parseJsonLoose(text, kind = "object") {
    const [open, close] = kind === "array" ? ["[", "]"] : ["{", "}"];
    const cleaned = String(text).replace(/```json|```/gi, "").trim();
    const start = cleaned.indexOf(open);
    const end = cleaned.lastIndexOf(close);
    if (start === -1 || end === -1 || end < start) throw new Error("No JSON found in model response");
    return JSON.parse(cleaned.slice(start, end + 1));
}
