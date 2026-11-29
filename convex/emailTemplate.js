import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { assertServer, userArgs } from "./lib/server";

// Owned by userId. Templates created before multi-user support are matched by
// email and adopted (userId set) the first time their owner opens them.

async function findOwned(ctx, tid, userId) {
    const t = await ctx.db.query("emailTemplates").withIndex("by_tid", (q) => q.eq("tid", tid)).first();
    if (!t) return null;
    if (t.userId === userId) return t;
    if (!t.userId) {
        const user = await ctx.db.get(userId);
        if (user && t.email === user.email) return t;
    }
    return null;
}

export const SaveTemplate = mutation({
    args: { ...userArgs, tid: v.string(), design: v.any(), description: v.string() },
    handler: async (ctx, { secret, userId, tid, design, description }) => {
        assertServer(secret);
        const user = await ctx.db.get(userId);
        if (!user) throw new Error("User not found");
        return await ctx.db.insert("emailTemplates", { tid, design, description, userId, email: user.email });
    },
});

export const GetTemplateDesign = query({
    args: { ...userArgs, tid: v.string() },
    handler: async (ctx, { secret, userId, tid }) => {
        assertServer(secret);
        const t = await findOwned(ctx, tid, userId);
        return t ? { tid: t.tid, design: t.design, description: t.description } : null;
    },
});

export const UpdateTemplateDesign = mutation({
    args: { ...userArgs, tid: v.string(), design: v.any() },
    handler: async (ctx, { secret, userId, tid, design }) => {
        assertServer(secret);
        const t = await findOwned(ctx, tid, userId);
        if (!t) throw new Error("Template not found");
        await ctx.db.patch(t._id, { design, userId });
    },
});

export const GetAllUserTemplate = query({
    args: userArgs,
    handler: async (ctx, { secret, userId }) => {
        assertServer(secret);
        const user = await ctx.db.get(userId);
        if (!user) return [];
        const owned = await ctx.db.query("emailTemplates").withIndex("by_user", (q) => q.eq("userId", userId)).collect();
        const legacy = (
            await ctx.db.query("emailTemplates").withIndex("by_email", (q) => q.eq("email", user.email)).collect()
        ).filter((t) => !t.userId);
        return [...owned, ...legacy]
            .sort((a, b) => b._creationTime - a._creationTime)
            .map((t) => ({ tid: t.tid, description: t.description, createdAt: t._creationTime }));
    },
});

export const DeleteTemplate = mutation({
    args: { ...userArgs, tid: v.string() },
    handler: async (ctx, { secret, userId, tid }) => {
        assertServer(secret);
        const t = await findOwned(ctx, tid, userId);
        if (!t) throw new Error("Template not found");
        await ctx.db.delete(t._id);
        return { success: true };
    },
});
