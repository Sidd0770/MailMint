"use node";
// Runs in Convex's Node runtime: decrypts the user's Gmail app password,
// sends one email over Gmail SMTP, and reports back. Scheduled by campaigns.create.
import { internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import nodemailer from "nodemailer";
import { decryptSecret } from "./lib/crypto";
import { cleanDisplayName, htmlToPlainText, isTransientSmtpError } from "./lib/emailFormat";

export const sendJob = internalAction({
    args: { jobId: v.id("emailJobs") },
    handler: async (ctx, { jobId }) => {
        const claimed = await ctx.runMutation(internal.campaigns.claimJob, { jobId });
        if (!claimed) return; // cancelled, already sent, or being sent by another run

        const context = await ctx.runQuery(internal.campaigns.getJobContext, { jobId });
        if (!context || context.campaign?.status === "cancelled") {
            await ctx.runMutation(internal.campaigns.markFailed, { jobId, error: "Campaign cancelled", transient: false });
            return;
        }
        const { job, campaign, resume } = context;

        try {
            const creds = await ctx.runQuery(internal.credentials.getEncryptedInternal, { userId: job.userId });
            if (!creds.gmailAddress || !creds.gmailAppPassword) {
                throw Object.assign(new Error("Gmail is not connected. Add it in Settings."), { permanent: true });
            }
            const pass = (await decryptSecret(creds.gmailAppPassword)).replace(/\s+/g, "");

            const attachments = [];
            if (resume) {
                const blob = await ctx.storage.get(resume.storageId);
                if (blob) {
                    attachments.push({
                        filename: resume.fileName.replace(/[\r\n"]/g, "").slice(0, 120) || "Resume.pdf",
                        content: Buffer.from(await blob.arrayBuffer()),
                        contentType: "application/pdf",
                    });
                }
            }

            const transporter = nodemailer.createTransport({ service: "gmail", auth: { user: creds.gmailAddress, pass } });
            const info = await transporter.sendMail({
                from: { name: cleanDisplayName(campaign?.senderName, "Job Seeker"), address: creds.gmailAddress },
                to: job.to,
                subject: job.subject || "No Subject",
                text: htmlToPlainText(job.html),
                html: job.html,
                attachments: attachments.length ? attachments : undefined,
            });

            await ctx.runMutation(internal.campaigns.markSent, { jobId, messageId: info.messageId || "" });
        } catch (err) {
            console.error(`sendJob ${jobId} failed:`, err?.message);
            await ctx.runMutation(internal.campaigns.markFailed, {
                jobId,
                error: String(err?.message || "Send failed").slice(0, 500),
                transient: !err?.permanent && isTransientSmtpError(err),
            });
        }
    },
});
