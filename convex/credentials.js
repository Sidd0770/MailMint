import { mutation, query, internalQuery } from "./_generated/server";
import { v } from "convex/values";
import { assertServer, userArgs } from "./lib/server";

// Values arrive here ALREADY ENCRYPTED by the Next.js server (AES-256-GCM).
// This module never sees plaintext secrets.

const encrypted = v.object({ v: v.number(), iv: v.string(), data: v.string() });

async function getRow(ctx, userId) {
    return ctx.db.query("credentials").withIndex("by_user", (q) => q.eq("userId", userId)).first();
}

async function upsert(ctx, userId, fields) {
    const row = await getRow(ctx, userId);
    const patch = { ...fields, updatedAt: Date.now() };
    if (row) await ctx.db.patch(row._id, patch);
    else await ctx.db.insert("credentials", { userId, ...patch });
}

export const setGemini = mutation({
    args: { ...userArgs, geminiKey: encrypted, geminiKeyHint: v.string() },
    handler: async (ctx, { secret, userId, geminiKey, geminiKeyHint }) => {
        assertServer(secret);
        await upsert(ctx, userId, { geminiKey, geminiKeyHint });
    },
});

export const setGmail = mutation({
    args: { ...userArgs, gmailAddress: v.string(), gmailAppPassword: encrypted },
    handler: async (ctx, { secret, userId, gmailAddress, gmailAppPassword }) => {
        assertServer(secret);
        await upsert(ctx, userId, { gmailAddress, gmailAppPassword });
    },
});

export const setRapidApi = mutation({
    args: { ...userArgs, rapidApiKey: encrypted, rapidApiKeyHint: v.string() },
    handler: async (ctx, { secret, userId, rapidApiKey, rapidApiKeyHint }) => {
        assertServer(secret);
        await upsert(ctx, userId, { rapidApiKey, rapidApiKeyHint });
    },
});

export const setSheet = mutation({
    args: { ...userArgs, sheetId: v.string(), sheetTitle: v.string() },
    handler: async (ctx, { secret, userId, sheetId, sheetTitle }) => {
        assertServer(secret);
        await upsert(ctx, userId, { sheetId, sheetTitle });
    },
});

const CLEAR_FIELDS = {
    gemini: { geminiKey: undefined, geminiKeyHint: undefined },
    gmail: { gmailAddress: undefined, gmailAppPassword: undefined },
    rapidapi: { rapidApiKey: undefined, rapidApiKeyHint: undefined },
    sheet: { sheetId: undefined, sheetTitle: undefined },
};

export const clear = mutation({
    args: { ...userArgs, which: v.union(v.literal("gemini"), v.literal("gmail"), v.literal("rapidapi"), v.literal("sheet")) },
    handler: async (ctx, { secret, userId, which }) => {
        assertServer(secret);
        const row = await getRow(ctx, userId);
        if (!row) return;
        await ctx.db.patch(row._id, { ...CLEAR_FIELDS[which], updatedAt: Date.now() });
    },
});

// Encrypted blobs for the Next.js server to decrypt right before use.
export const getEncrypted = query({
    args: userArgs,
    handler: async (ctx, { secret, userId }) => {
        assertServer(secret);
        const row = await getRow(ctx, userId);
        return {
            geminiKey: row?.geminiKey || null,
            gmailAddress: row?.gmailAddress || null,
            gmailAppPassword: row?.gmailAppPassword || null,
            rapidApiKey: row?.rapidApiKey || null,
            sheetId: row?.sheetId || null,
        };
    },
});

// Same, for the email-sending action inside Convex.
export const getEncryptedInternal = internalQuery({
    args: { userId: v.id("users") },
    handler: async (ctx, { userId }) => {
        const row = await getRow(ctx, userId);
        return { gmailAddress: row?.gmailAddress || null, gmailAppPassword: row?.gmailAppPassword || null };
    },
});
