import { NextResponse } from "next/server";
import { HttpError, withUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { isValidEmail } from "@/lib/email";
import { api, convexMutation, convexQuery } from "@/lib/convexServer";

// GET → the user's most recent campaign (so the Outreach page can resume showing progress).
export const GET = withUser(async (_req, user) => {
    const latest = await convexQuery(api.campaigns.latest, { userId: user.id });
    return NextResponse.json({ success: true, latest });
});

// POST → queue a campaign. Emails are sent by Convex scheduled functions, one
// every `delayMinutes`, from the user's own Gmail. The browser can close.
export const POST = withUser(async (req, user) => {
    const body = await req.json();
    const emails = Array.isArray(body.emails) ? body.emails : [];
    if (emails.length === 0) throw new HttpError(400, "No emails to send");
    if (emails.length > 50) throw new HttpError(400, "At most 50 recipients per campaign");

    const seen = new Set();
    const clean = emails.map((e) => {
        const to = String(e.to || "").trim();
        if (!isValidEmail(to)) throw new HttpError(400, `Invalid recipient: ${to || "(empty)"}`);
        if (seen.has(to.toLowerCase())) throw new HttpError(400, `Duplicate recipient: ${to}`);
        seen.add(to.toLowerCase());
        const html = String(e.html || "");
        if (!html.trim()) throw new HttpError(400, `Email to ${to} is empty`);
        if (html.length > 100_000) throw new HttpError(413, `Email to ${to} is too large`);
        return {
            to,
            contactName: String(e.contactName || "").slice(0, 200),
            company: String(e.company || "").slice(0, 200),
            subject: String(e.subject || "No Subject").replace(/[\r\n]+/g, " ").slice(0, 300),
            html,
        };
    });

    const enc = await convexQuery(api.credentials.getEncrypted, { userId: user.id });
    if (!enc.gmailAddress || !enc.gmailAppPassword) {
        throw new HttpError(412, "Connect your Gmail in Settings before sending.", "GMAIL_MISSING");
    }
    const attachResume = Boolean(body.attachResume);
    if (attachResume && !(await convexQuery(api.resumes.get, { userId: user.id }))) {
        throw new HttpError(412, "Upload your resume first (or turn off the attachment).", "RESUME_MISSING");
    }

    // Daily email allowance is charged up front for the whole campaign.
    await rateLimit(user.id, "email", clean.length);

    const campaignId = await convexMutation(api.campaigns.create, {
        userId: user.id,
        mode: body.mode === "boilerplate" ? "boilerplate" : "jd",
        role: String(body.role || "Software Engineering Intern").slice(0, 200),
        senderName: String(body.senderName || user.name || "").slice(0, 80),
        delayMinutes: Math.max(0.5, Math.min(60, Number(body.delayMinutes) || 5)),
        attachResume,
        emails: clean,
    });
    return NextResponse.json({ success: true, campaignId });
});
