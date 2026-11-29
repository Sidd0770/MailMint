import { mutation, query, internalMutation, internalQuery } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import { assertServer, getOwned, userArgs } from "./lib/server";
import { upsertApplication } from "./applications";

// ─── Email queue ──────────────────────────────────────────────────────────────
// create()  → one emailJob per recipient, each scheduled at now + i × delay.
// Each job runs emailSender.sendJob (a Node action) at its time:
//   claimJob (pending → sending, idempotent)  → SMTP send →  markSent / markFailed
// markSent also records the application in the SAME transaction (outbox-style),
// so the tracker and "sent" status can never disagree.

const MAX_RECIPIENTS = 50;
const MAX_ATTEMPTS = 3;

export const create = mutation({
    args: {
        ...userArgs,
        mode: v.string(),
        role: v.string(),
        senderName: v.string(),
        delayMinutes: v.number(),
        attachResume: v.boolean(),
        emails: v.array(
            v.object({
                to: v.string(),
                contactName: v.string(),
                company: v.string(),
                subject: v.string(),
                html: v.string(),
            })
        ),
    },
    handler: async (ctx, { secret, userId, emails, delayMinutes, ...rest }) => {
        assertServer(secret);
        if (emails.length === 0) throw new Error("No emails to send");
        if (emails.length > MAX_RECIPIENTS) throw new Error(`At most ${MAX_RECIPIENTS} recipients per campaign`);

        const running = await ctx.db
            .query("campaigns")
            .withIndex("by_user", (q) => q.eq("userId", userId))
            .filter((q) => q.eq(q.field("status"), "running"))
            .first();
        if (running) throw new Error("You already have a campaign sending. Wait for it to finish or cancel it.");

        const delayMs = Math.max(0.5, Math.min(60, delayMinutes)) * 60 * 1000;
        const now = Date.now();
        const campaignId = await ctx.db.insert("campaigns", {
            userId,
            ...rest,
            delayMinutes,
            status: "running",
            total: emails.length,
            createdAt: now,
        });

        for (let i = 0; i < emails.length; i++) {
            const sendAt = now + i * delayMs;
            const jobId = await ctx.db.insert("emailJobs", {
                campaignId,
                userId,
                ...emails[i],
                sendAt,
                status: "pending",
                attempts: 0,
            });
            const scheduledId = await ctx.scheduler.runAt(sendAt, internal.emailSender.sendJob, { jobId });
            await ctx.db.patch(jobId, { scheduledId });
        }
        return campaignId;
    },
});

export const get = query({
    args: { ...userArgs, campaignId: v.id("campaigns") },
    handler: async (ctx, { secret, userId, campaignId }) => {
        assertServer(secret);
        const campaign = await getOwned(ctx, campaignId, userId);
        if (!campaign) return null;
        const jobs = await ctx.db.query("emailJobs").withIndex("by_campaign", (q) => q.eq("campaignId", campaignId)).collect();
        return {
            id: campaign._id,
            status: campaign.status,
            total: campaign.total,
            delayMinutes: campaign.delayMinutes,
            createdAt: campaign.createdAt,
            jobs: jobs
                .sort((a, b) => a.sendAt - b.sendAt)
                .map((j) => ({
                    id: j._id,
                    to: j.to,
                    contactName: j.contactName,
                    status: j.status,
                    sendAt: j.sendAt,
                    sentAt: j.sentAt || null,
                    attempts: j.attempts,
                    error: j.error || null,
                })),
        };
    },
});

export const latest = query({
    args: userArgs,
    handler: async (ctx, { secret, userId }) => {
        assertServer(secret);
        const c = await ctx.db
            .query("campaigns")
            .withIndex("by_user", (q) => q.eq("userId", userId))
            .order("desc")
            .first();
        return c ? { id: c._id, status: c.status, createdAt: c.createdAt } : null;
    },
});

export const cancel = mutation({
    args: { ...userArgs, campaignId: v.id("campaigns") },
    handler: async (ctx, { secret, userId, campaignId }) => {
        assertServer(secret);
        const campaign = await getOwned(ctx, campaignId, userId);
        if (!campaign) throw new Error("Campaign not found");
        const jobs = await ctx.db.query("emailJobs").withIndex("by_campaign", (q) => q.eq("campaignId", campaignId)).collect();
        let cancelled = 0;
        for (const j of jobs) {
            if (j.status !== "pending") continue;
            if (j.scheduledId) await ctx.scheduler.cancel(j.scheduledId);
            await ctx.db.patch(j._id, { status: "cancelled" });
            cancelled++;
        }
        if (campaign.status === "running") await ctx.db.patch(campaignId, { status: "cancelled" });
        return cancelled;
    },
});

// ─── Internal (called only by the scheduled sender) ──────────────────────────

export const getJobContext = internalQuery({
    args: { jobId: v.id("emailJobs") },
    handler: async (ctx, { jobId }) => {
        const job = await ctx.db.get(jobId);
        if (!job) return null;
        const campaign = await ctx.db.get(job.campaignId);
        const resume = campaign?.attachResume
            ? await ctx.db.query("resumes").withIndex("by_user", (q) => q.eq("userId", job.userId)).first()
            : null;
        return {
            job,
            campaign,
            resume: resume ? { storageId: resume.storageId, fileName: resume.fileName } : null,
        };
    },
});

/** pending → sending. Returns false if another run already took it (idempotency). */
export const claimJob = internalMutation({
    args: { jobId: v.id("emailJobs") },
    handler: async (ctx, { jobId }) => {
        const job = await ctx.db.get(jobId);
        if (!job || job.status !== "pending") return false;
        await ctx.db.patch(jobId, { status: "sending", attempts: job.attempts + 1 });
        return true;
    },
});

async function finishCampaignIfDone(ctx, campaignId) {
    const jobs = await ctx.db.query("emailJobs").withIndex("by_campaign", (q) => q.eq("campaignId", campaignId)).collect();
    const open = jobs.some((j) => j.status === "pending" || j.status === "sending");
    const campaign = await ctx.db.get(campaignId);
    if (!open && campaign?.status === "running") await ctx.db.patch(campaignId, { status: "completed" });
}

export const markSent = internalMutation({
    args: { jobId: v.id("emailJobs"), messageId: v.string() },
    handler: async (ctx, { jobId, messageId }) => {
        const job = await ctx.db.get(jobId);
        if (!job) return;
        await ctx.db.patch(jobId, { status: "sent", messageId, sentAt: Date.now(), error: undefined });
        const campaign = await ctx.db.get(job.campaignId);
        await upsertApplication(ctx, job.userId, {
            company: job.company || "Unknown Company",
            role: campaign?.role || "Software Engineering Intern",
            contactName: job.contactName,
            contactEmail: job.to,
            source: campaign?.mode === "boilerplate" ? "Cold HR Outreach" : "JD Outreach",
            status: "inprocess",
            notes: `Sent email: "${job.subject}"`,
        });
        await finishCampaignIfDone(ctx, job.campaignId);
    },
});

export const markFailed = internalMutation({
    args: { jobId: v.id("emailJobs"), error: v.string(), transient: v.boolean() },
    handler: async (ctx, { jobId, error, transient }) => {
        const job = await ctx.db.get(jobId);
        if (!job) return;
        if (transient && job.attempts < MAX_ATTEMPTS) {
            // Exponential backoff: 1, 2, 4 minutes.
            const retryAt = Date.now() + 60 * 1000 * 2 ** (job.attempts - 1);
            const scheduledId = await ctx.scheduler.runAt(retryAt, internal.emailSender.sendJob, { jobId });
            await ctx.db.patch(jobId, { status: "pending", error, sendAt: retryAt, scheduledId });
            return;
        }
        await ctx.db.patch(jobId, { status: "failed", error });
        await finishCampaignIfDone(ctx, job.campaignId);
    },
});

// Sweeper (see crons.js): a send action that crashed mid-way leaves its job in
// "sending" forever. Anything stuck for 10+ minutes is marked failed.
export const sweepStuckJobs = internalMutation({
    args: {},
    handler: async (ctx) => {
        const cutoff = Date.now() - 10 * 60 * 1000;
        const stuck = await ctx.db
            .query("emailJobs")
            .withIndex("by_status_sendAt", (q) => q.eq("status", "sending").lt("sendAt", cutoff))
            .take(100);
        for (const job of stuck) {
            await ctx.db.patch(job._id, { status: "failed", error: "Send timed out; not retried to avoid duplicates" });
            await finishCampaignIfDone(ctx, job.campaignId);
        }
        return stuck.length;
    },
});
