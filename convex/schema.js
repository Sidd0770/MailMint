import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

// Every user-owned table is keyed by `userId` (a users._id) and indexed on it.
// All functions are server-only: they require CONVEX_SERVER_SECRET, and the
// Next.js API layer passes the userId from a verified session, never from the browser.

const encrypted = v.object({ v: v.number(), iv: v.string(), data: v.string() });

export default defineSchema({
    users: defineTable({
        googleSub: v.optional(v.string()), // stable Google account id
        name: v.string(),
        email: v.string(),
        picture: v.string(),
        credits: v.optional(v.number()), // legacy field
        createdAt: v.optional(v.number()),
        lastLoginAt: v.optional(v.number()),
    })
        .index("by_email", ["email"])
        .index("by_googleSub", ["googleSub"]),

    // Per-user secrets, AES-256-GCM encrypted by the server before they get here.
    credentials: defineTable({
        userId: v.id("users"),
        geminiKey: v.optional(encrypted),
        geminiKeyHint: v.optional(v.string()), // "…a1b2" for display
        gmailAddress: v.optional(v.string()),
        gmailAppPassword: v.optional(encrypted),
        rapidApiKey: v.optional(encrypted), // JSearch on RapidAPI (LinkedIn/Indeed/Glassdoor listings)
        rapidApiKeyHint: v.optional(v.string()),
        sheetId: v.optional(v.string()), // ReachOut Google Sheet id (not secret; access is via the service account)
        sheetTitle: v.optional(v.string()),
        updatedAt: v.number(),
    }).index("by_user", ["userId"]),

    resumes: defineTable({
        userId: v.id("users"),
        storageId: v.id("_storage"),
        fileName: v.string(),
        text: v.string(),
        pages: v.number(),
        uploadedAt: v.number(),
    }).index("by_user", ["userId"]),

    emailTemplates: defineTable({
        tid: v.string(),
        design: v.any(),
        description: v.any(),
        email: v.string(), // legacy owner key (pre multi-user)
        userId: v.optional(v.id("users")),
    })
        .index("by_tid", ["tid"])
        .index("by_email", ["email"])
        .index("by_user", ["userId"]),

    applications: defineTable({
        userId: v.id("users"),
        company: v.string(),
        role: v.string(),
        contactName: v.string(),
        contactEmail: v.string(),
        dateApplied: v.string(),
        source: v.string(),
        status: v.string(), // inprocess | interviewing | successful | rejected
        notes: v.string(),
        jobUrl: v.string(),
        jobId: v.string(),
        updatedAt: v.number(),
    })
        .index("by_user", ["userId"])
        .index("by_user_job", ["userId", "jobId"])
        .index("by_user_contact", ["userId", "contactEmail"]),

    // Outreach campaigns are a queue of emailJobs sent by scheduled functions,
    // so sending continues even if the browser tab is closed.
    campaigns: defineTable({
        userId: v.id("users"),
        mode: v.string(), // jd | boilerplate
        role: v.string(),
        senderName: v.string(),
        delayMinutes: v.number(),
        attachResume: v.boolean(),
        status: v.string(), // running | completed | cancelled
        total: v.number(),
        createdAt: v.number(),
    }).index("by_user", ["userId"]),

    emailJobs: defineTable({
        campaignId: v.id("campaigns"),
        userId: v.id("users"),
        to: v.string(),
        contactName: v.string(),
        company: v.string(),
        subject: v.string(),
        html: v.string(),
        sendAt: v.number(),
        status: v.string(), // pending | sending | sent | failed | cancelled
        attempts: v.number(),
        error: v.optional(v.string()),
        messageId: v.optional(v.string()),
        scheduledId: v.optional(v.id("_scheduled_functions")),
        sentAt: v.optional(v.number()),
    })
        .index("by_campaign", ["campaignId"])
        .index("by_user_status", ["userId", "status"])
        .index("by_status_sendAt", ["status", "sendAt"]),

    // Token buckets for per-user rate limits (AI calls, sends, searches).
    rateLimits: defineTable({
        key: v.string(), // `${userId}:${bucket}`
        tokens: v.number(),
        updatedAt: v.number(),
    }).index("by_key", ["key"]),
});
