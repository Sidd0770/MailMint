import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { assertServer, serverArgs, userArgs } from "./lib/server";

// Called by NextAuth on every Google sign-in. Matches by Google account id
// first, then by email (to adopt users created before multi-user support).
export const upsertFromOAuth = mutation({
    args: {
        ...serverArgs,
        googleSub: v.string(),
        email: v.string(),
        name: v.string(),
        picture: v.string(),
    },
    handler: async (ctx, { secret, googleSub, email, name, picture }) => {
        assertServer(secret);
        const now = Date.now();
        const existing =
            (await ctx.db.query("users").withIndex("by_googleSub", (q) => q.eq("googleSub", googleSub)).first()) ||
            (await ctx.db.query("users").withIndex("by_email", (q) => q.eq("email", email)).first());

        if (existing) {
            await ctx.db.patch(existing._id, { googleSub, email, name, picture, lastLoginAt: now });
            return existing._id;
        }
        return await ctx.db.insert("users", { googleSub, email, name, picture, createdAt: now, lastLoginAt: now });
    },
});

// Profile + what the user has configured. Never returns secrets, only hints.
export const getMe = query({
    args: userArgs,
    handler: async (ctx, { secret, userId }) => {
        assertServer(secret);
        const user = await ctx.db.get(userId);
        if (!user) return null;
        const creds = await ctx.db.query("credentials").withIndex("by_user", (q) => q.eq("userId", userId)).first();
        const resume = await ctx.db.query("resumes").withIndex("by_user", (q) => q.eq("userId", userId)).first();
        return {
            id: user._id,
            name: user.name,
            email: user.email,
            picture: user.picture,
            credentials: {
                gemini: Boolean(creds?.geminiKey),
                geminiKeyHint: creds?.geminiKeyHint || null,
                gmail: Boolean(creds?.gmailAddress && creds?.gmailAppPassword),
                gmailAddress: creds?.gmailAddress || null,
                rapidapi: Boolean(creds?.rapidApiKey),
                rapidApiKeyHint: creds?.rapidApiKeyHint || null,
                sheet: Boolean(creds?.sheetId),
                sheetId: creds?.sheetId || null,
                sheetTitle: creds?.sheetTitle || null,
                updatedAt: creds?.updatedAt || null,
            },
            resume: resume
                ? { fileName: resume.fileName, pages: resume.pages, text: resume.text, uploadedAt: resume.uploadedAt }
                : null,
        };
    },
});
