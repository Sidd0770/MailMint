import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { assertServer, getOwned, userArgs } from "./lib/server";

const appFields = {
    company: v.optional(v.string()),
    role: v.optional(v.string()),
    contactName: v.optional(v.string()),
    contactEmail: v.optional(v.string()),
    dateApplied: v.optional(v.string()),
    source: v.optional(v.string()),
    status: v.optional(v.string()),
    notes: v.optional(v.string()),
    jobUrl: v.optional(v.string()),
    jobId: v.optional(v.string()),
};

const STATUSES = new Set(["inprocess", "interviewing", "successful", "rejected"]);

function normalize(a) {
    return {
        company: (a.company || "Unknown Company").slice(0, 200),
        role: (a.role || "Software Engineering Intern").slice(0, 200),
        contactName: (a.contactName || "HR / Recruiter").slice(0, 200),
        contactEmail: (a.contactEmail || "").slice(0, 320),
        dateApplied: a.dateApplied || new Date().toISOString().split("T")[0],
        source: (a.source || "Direct / Outreach").slice(0, 200),
        status: STATUSES.has(a.status) ? a.status : "inprocess",
        notes: (a.notes || "").slice(0, 5000),
        jobUrl: (a.jobUrl || "").slice(0, 2000),
        jobId: (a.jobId || "").slice(0, 300),
    };
}

/**
 * Insert or update: the same listing (jobId) or the same contact at the same
 * company updates the existing row instead of creating a duplicate.
 * Exported so the email sender can record applications in the same transaction.
 */
export async function upsertApplication(ctx, userId, input) {
    const app = normalize(input);
    let existing = null;
    if (app.jobId) {
        existing = await ctx.db
            .query("applications")
            .withIndex("by_user_job", (q) => q.eq("userId", userId).eq("jobId", app.jobId))
            .first();
    }
    if (!existing && app.contactEmail) {
        const sameContact = await ctx.db
            .query("applications")
            .withIndex("by_user_contact", (q) => q.eq("userId", userId).eq("contactEmail", app.contactEmail))
            .collect();
        existing = sameContact.find((a) => a.company.toLowerCase() === app.company.toLowerCase()) || null;
    }
    if (existing) {
        await ctx.db.patch(existing._id, { ...app, updatedAt: Date.now() });
        return existing._id;
    }
    return await ctx.db.insert("applications", { userId, ...app, updatedAt: Date.now() });
}

export const list = query({
    args: userArgs,
    handler: async (ctx, { secret, userId }) => {
        assertServer(secret);
        const rows = await ctx.db.query("applications").withIndex("by_user", (q) => q.eq("userId", userId)).collect();
        return rows
            .sort((a, b) => (b.dateApplied || "").localeCompare(a.dateApplied || "") || b._creationTime - a._creationTime)
            .map(({ _id, userId: _u, _creationTime, ...rest }) => ({ id: _id, ...rest }));
    },
});

export const add = mutation({
    args: { ...userArgs, ...appFields },
    handler: async (ctx, { secret, userId, ...input }) => {
        assertServer(secret);
        return await upsertApplication(ctx, userId, input);
    },
});

export const update = mutation({
    args: { ...userArgs, id: v.id("applications"), ...appFields },
    handler: async (ctx, { secret, userId, id, ...updates }) => {
        assertServer(secret);
        const row = await getOwned(ctx, id, userId);
        if (!row) throw new Error("Application not found");
        const merged = normalize({ ...row, ...Object.fromEntries(Object.entries(updates).filter(([, v]) => v !== undefined)) });
        await ctx.db.patch(id, { ...merged, updatedAt: Date.now() });
    },
});

export const remove = mutation({
    args: { ...userArgs, id: v.id("applications") },
    handler: async (ctx, { secret, userId, id }) => {
        assertServer(secret);
        const row = await getOwned(ctx, id, userId);
        if (!row) throw new Error("Application not found");
        await ctx.db.delete(id);
    },
});

// One-time import of the old browser-only tracker (localStorage).
export const importMany = mutation({
    args: { ...userArgs, items: v.array(v.object(appFields)) },
    handler: async (ctx, { secret, userId, items }) => {
        assertServer(secret);
        for (const item of items.slice(0, 500)) await upsertApplication(ctx, userId, item);
        return items.length;
    },
});
