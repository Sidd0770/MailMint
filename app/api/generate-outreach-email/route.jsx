import { NextResponse } from "next/server";
import { HttpError, withUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { getGeminiKey } from "@/lib/userCredentials";
import { generateText } from "@/lib/gemini";
import { generateOutreachEmail } from "@/Data/OutreachPrompt";

// The client calls this once per contact so each request stays well inside
// the serverless time limit (each contact can take up to 3 Gemini attempts).
export const maxDuration = 60;

const MAX_CONTACTS_PER_REQUEST = 3;

function buildPipelineInput({ resumeText, jobDescription, contact, senderName, customInstructions }) {
    const input = {
        resumeText: resumeText.substring(0, 4000),
        jobDescription: jobDescription.substring(0, 2500),
        contactName: contact.name || "Hiring Manager",
        contactTitle: contact.title || "",
        contactCompany: contact.company || "the company",
        senderName: senderName || "Job Seeker",
        collegeName: "",
        branch: "",
        graduationYear: "",
        keyAchievements: [],
        targetRole: jobDescription.split("\n")[0]?.trim().replace(/^[-*#\s]+/, "").substring(0, 80) || "",
    };

    if (customInstructions) {
        const collegeMatch = customInstructions.match(/(?:college|university|institute|school)[:\s]+([^\n,.]+)/i);
        if (collegeMatch) input.collegeName = collegeMatch[1].trim();
        const branchMatch = customInstructions.match(/(?:branch|major|degree)[:\s]+([^\n,.]+)/i);
        if (branchMatch) input.branch = branchMatch[1].trim();
    }
    return input;
}

export const POST = withUser(async (req, user) => {
    const { resumeText, jobDescription, contacts, senderName, customInstructions } = await req.json();

    if (!resumeText || !jobDescription || !Array.isArray(contacts) || contacts.length === 0) {
        throw new HttpError(400, "Missing required fields: resumeText, jobDescription, and contacts");
    }
    if (contacts.length > MAX_CONTACTS_PER_REQUEST) {
        throw new HttpError(400, `Send at most ${MAX_CONTACTS_PER_REQUEST} contacts per request`);
    }

    // Up to 3 Gemini attempts per contact.
    await rateLimit(user.id, "ai", contacts.length);
    const apiKey = await getGeminiKey(user.id);

    const callGemini = (prompt, { temperature = 0.7 } = {}) => {
        const fullPrompt = customInstructions
            ? `${prompt}

---
ADDITIONAL USER INSTRUCTIONS (follow these strictly):
${String(customInstructions).slice(0, 2000)}`
            : prompt;
        return generateText(fullPrompt, { apiKey, temperature, json: true, maxOutputTokens: 2048 });
    };

    const generatedEmails = [];
    for (const contact of contacts) {
        const base = {
            contactName: contact.name,
            contactEmail: contact.email,
            contactTitle: contact.title,
            contactCompany: contact.company,
        };
        try {
            const input = buildPipelineInput({
                resumeText,
                jobDescription,
                contact,
                senderName: senderName || user.name,
                customInstructions,
            });
            const result = await generateOutreachEmail(callGemini, input);
            generatedEmails.push({
                ...base,
                subject: result.subject,
                body: result.body,
                status: "generated",
                warning: result.source === "static-fallback"
                    ? "AI output didn't pass quality checks, so a plain template was used. Edit it before sending."
                    : undefined,
            });
        } catch (genError) {
            console.error(`Error generating email for ${contact.name}:`, genError.message);
            generatedEmails.push({ ...base, subject: "", body: "", status: "error", error: genError.message });
        }
    }

    return NextResponse.json({
        success: true,
        emails: generatedEmails,
        total: contacts.length,
        generated: generatedEmails.filter((e) => e.status === "generated").length,
        failed: generatedEmails.filter((e) => e.status === "error").length,
    });
});
