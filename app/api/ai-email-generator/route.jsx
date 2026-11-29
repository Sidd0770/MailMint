import { NextResponse } from "next/server";
import { HttpError, withUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { getGeminiKey } from "@/lib/userCredentials";
import { generateText, parseJsonLoose } from "@/lib/gemini";

export const maxDuration = 60;

export const POST = withUser(async (req, user) => {
    const { prompt } = await req.json();
    if (!prompt || typeof prompt !== "string") throw new HttpError(400, "Missing prompt");
    if (prompt.length > 20000) throw new HttpError(413, "Prompt is too long");

    await rateLimit(user.id, "ai");
    const apiKey = await getGeminiKey(user.id);
    const text = await generateText(prompt, { apiKey, json: true, temperature: 0.7, maxOutputTokens: 8192 });

    try {
        return NextResponse.json(JSON.parse(text));
    } catch {
        try {
            const isArray = text.indexOf("[") !== -1 && (text.indexOf("{") === -1 || text.indexOf("[") < text.indexOf("{"));
            return NextResponse.json(parseJsonLoose(text, isArray ? "array" : "object"));
        } catch {
            throw new HttpError(502, "The AI returned an invalid template. Please try again.");
        }
    }
});
