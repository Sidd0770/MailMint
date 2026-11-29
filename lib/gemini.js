// Server-only Gemini helper. Each user brings their own API key (stored
// encrypted; see lib/userCredentials.js), so every call takes an explicit apiKey.
// Calls are stateless (no shared chat history between requests or users).
import "server-only";
import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from "@google/generative-ai";

export const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";

const SAFETY_SETTINGS = [
    { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE },
    { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE },
];

/** Cheap call used by Settings to check a key works before saving it. */
export async function verifyGeminiKey(apiKey) {
    try {
        await generateText("Reply with OK", { apiKey, maxOutputTokens: 5, retries: 1 });
        return { ok: true };
    } catch (e) {
        const msg = e?.message || "";
        if (/API key not valid|API_KEY_INVALID|permission|401|403/i.test(msg)) return { ok: false, error: "Google rejected this API key." };
        if (/overloaded|high demand|503|429/i.test(msg)) return { ok: true, warning: "Key accepted, but Gemini is busy right now." };
        return { ok: false, error: msg.slice(0, 200) };
    }
}

/**
 * Run a single, stateless prompt and return the raw text response.
 * @param {string} prompt
 * @param {{apiKey: string, temperature?: number, json?: boolean, maxOutputTokens?: number, retries?: number}} options
 */
export async function generateText(prompt, { apiKey, temperature = 0.7, json = false, maxOutputTokens = 2048, retries = 3 } = {}) {
    if (!apiKey) throw new Error("Missing Gemini API key");
    const model = new GoogleGenerativeAI(apiKey).getGenerativeModel({
        model: GEMINI_MODEL,
        safetySettings: SAFETY_SETTINGS,
        generationConfig: {
            temperature,
            topP: 0.95,
            topK: 64,
            maxOutputTokens,
            responseMimeType: json ? "application/json" : "text/plain",
        },
    });

    // Retry transient overload / rate-limit errors (503 "high demand", 429) with backoff.
    const MAX_ATTEMPTS = Math.max(1, retries);
    for (let attempt = 1; ; attempt++) {
        try {
            const result = await model.generateContent(prompt);
            return result.response.text();
        } catch (error) {
            const msg = error?.message || "";
            const transient = /\b(503|429|500)\b|overloaded|high demand/i.test(msg);
            if (transient && attempt < MAX_ATTEMPTS) {
                await new Promise((r) => setTimeout(r, 1500 * attempt));
                continue;
            }
            if (msg.includes("503") || /high demand|overloaded/i.test(msg)) {
                throw new Error("Gemini is overloaded right now. Please try again in a minute.");
            }
            if (msg.includes("429")) throw new Error("Gemini rate limit hit. Wait a minute and try again.");
            if (msg.toLowerCase().includes("quota")) throw new Error("Gemini API quota exceeded.");
            throw error;
        }
    }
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
