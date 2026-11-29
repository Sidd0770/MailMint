import { NextResponse } from "next/server";
import { HttpError, withUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { getGeminiKey } from "@/lib/userCredentials";
import { generateText, parseJsonLoose } from "@/lib/gemini";

export const maxDuration = 60;

// 50 jobs per Gemini request: a full ranking costs 2 requests, not 6
// (free-tier keys get ~20 requests per model per day).
const BATCH_SIZE = 50;
const MAX_JOBS = 100;

function buildPrompt(resumeText, batch) {
    const jobsSummary = batch
        .map((j, i) => `JOB_${i}: [${j.title}] at [${j.company}] — ${(j.description || "").substring(0, 250)}`)
        .join("\n\n");

    return `You are a career advisor helping a student match job listings to their resume.

RESUME:
${resumeText.substring(0, 3000)}

JOB LISTINGS (${batch.length} total):
${jobsSummary}

TASK:
Score each job from 0 to 100 based on how well the candidate's resume matches it.
Consider: skills overlap, experience level match, role type, tech stack.

Rules:
- 80–100: Strong match — most required skills are present in the resume
- 50–79: Partial match — some relevant skills, candidate could apply with a good cover letter
- 20–49: Weak match — most required skills are missing but role type fits
- 0–19: No match — different domain entirely

Return ONLY a valid JSON array with one entry per job, no markdown, no commentary:
[{ "index": 0, "score": 85, "reason": "One-line reason why this is a good/poor match" }]`;
}

async function scoreBatch(apiKey, resumeText, batch) {
    const text = await generateText(buildPrompt(resumeText, batch), { apiKey, json: true, temperature: 0.2, maxOutputTokens: 8192 });
    const scores = parseJsonLoose(text, "array");
    const byIndex = new Map();
    for (const s of scores) {
        const idx = Number(s?.index);
        const score = Math.max(0, Math.min(100, Math.round(Number(s?.score))));
        if (Number.isInteger(idx) && Number.isFinite(score)) byIndex.set(idx, { score, reason: String(s.reason || "") });
    }
    return batch.map((job, i) => {
        const hit = byIndex.get(i);
        return hit ? { ...job, ...hit } : { ...job, score: null, reason: "Could not score this job" };
    });
}

export const POST = withUser(async (req, user) => {
    const { resumeText, jobs } = await req.json();
    if (!resumeText || !Array.isArray(jobs) || jobs.length === 0) throw new HttpError(400, "Missing resumeText or jobs");

    let apiKey;
    try {
        apiKey = await getGeminiKey(user.id);
    } catch (e) {
        if (e.code !== "GEMINI_MISSING") throw e;
        // No key yet: return jobs unranked instead of failing the whole page.
        return NextResponse.json({
            success: true,
            needsKey: true,
            scoredJobs: jobs.map((j) => ({ ...j, score: null, reason: "Add a Gemini key in Settings for AI ranking" })),
        });
    }

    const toScore = jobs.slice(0, MAX_JOBS);
    const batches = [];
    for (let i = 0; i < toScore.length; i += BATCH_SIZE) batches.push(toScore.slice(i, i + BATCH_SIZE));
    await rateLimit(user.id, "ai", batches.length);

    const settled = await Promise.allSettled(batches.map((b) => scoreBatch(apiKey, resumeText, b)));
    if (settled.every((r) => r.status === "rejected")) throw settled[0].reason;

    const scored = settled.flatMap((r, i) =>
        r.status === "fulfilled"
            ? r.value
            : batches[i].map((j) => ({ ...j, score: null, reason: "Scoring failed for this batch" }))
    );
    const unscored = jobs.slice(MAX_JOBS).map((j) => ({ ...j, score: null, reason: "Not scored (too many results)" }));
    const scoredJobs = [...scored, ...unscored].sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
    return NextResponse.json({ success: true, scoredJobs });
});
