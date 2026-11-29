import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { assertServer, serverArgs, userArgs } from "./lib/server";

// The PDF itself lives in Convex file storage; the parsed text is kept for AI use.

export const generateUploadUrl = mutation({
    args: serverArgs,
    handler: async (ctx, { secret }) => {
        assertServer(secret);
        return await ctx.storage.generateUploadUrl();
    },
});

export const save = mutation({
    args: {
        ...userArgs,
        storageId: v.id("_storage"),
        fileName: v.string(),
        text: v.string(),
        pages: v.number(),
    },
    handler: async (ctx, { secret, userId, storageId, fileName, text, pages }) => {
        assertServer(secret);
        const existing = await ctx.db.query("resumes").withIndex("by_user", (q) => q.eq("userId", userId)).first();
        const doc = { userId, storageId, fileName, text: text.slice(0, 50000), pages, uploadedAt: Date.now() };
        if (existing) {
            await ctx.db.replace(existing._id, doc);
            if (existing.storageId !== storageId) await ctx.storage.delete(existing.storageId);
        } else {
            await ctx.db.insert("resumes", doc);
        }
    },
});

export const remove = mutation({
    args: userArgs,
    handler: async (ctx, { secret, userId }) => {
        assertServer(secret);
        const existing = await ctx.db.query("resumes").withIndex("by_user", (q) => q.eq("userId", userId)).first();
        if (!existing) return;
        await ctx.storage.delete(existing.storageId);
        await ctx.db.delete(existing._id);
    },
});

export const get = query({
    args: userArgs,
    handler: async (ctx, { secret, userId }) => {
        assertServer(secret);
        const r = await ctx.db.query("resumes").withIndex("by_user", (q) => q.eq("userId", userId)).first();
        return r ? { fileName: r.fileName, text: r.text, pages: r.pages, uploadedAt: r.uploadedAt } : null;
    },
});
