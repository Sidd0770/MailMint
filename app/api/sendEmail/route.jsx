import { NextResponse } from "next/server";
import { HttpError, withUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { getUserMailer } from "@/lib/userCredentials";
import { htmlToPlainText, isValidEmail } from "@/lib/email";

export const maxDuration = 60;

const MAX_RECIPIENTS = 20;

// Sends an editor-built template from the signed-in user's own Gmail.
// Each recipient gets their own copy so nobody sees the other addresses.
export const POST = withUser(async (req, user) => {
    const { emails, subject, message } = await req.json();

    const recipients = [...new Set((Array.isArray(emails) ? emails : []).map((e) => String(e).trim()).filter(Boolean))];
    const invalid = recipients.filter((e) => !isValidEmail(e));
    if (recipients.length === 0) throw new HttpError(400, "Add at least one recipient.");
    if (invalid.length) throw new HttpError(400, `Invalid address: ${invalid.join(", ")}`);
    if (recipients.length > MAX_RECIPIENTS) throw new HttpError(400, `Max ${MAX_RECIPIENTS} recipients per send.`);
    if (!message) throw new HttpError(400, "Template is empty.");

    await rateLimit(user.id, "email", recipients.length);
    const { transporter, address } = await getUserMailer(user.id);
    const text = htmlToPlainText(message);
    const failed = [];

    for (const to of recipients) {
        try {
            await transporter.sendMail({
                from: { name: user.name || "MailMint", address },
                to,
                subject: String(subject || "No Subject").replace(/[\r\n]+/g, " "),
                text,
                html: message,
            });
        } catch (err) {
            console.error(`sendEmail failed for ${to}:`, err.message);
            failed.push({ to, error: err.message });
        }
    }

    if (failed.length === recipients.length) throw new HttpError(502, failed[0].error);
    return NextResponse.json({ success: true, sent: recipients.length - failed.length, failed });
});
