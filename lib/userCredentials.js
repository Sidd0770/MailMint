// Per-user secrets: encrypt on save, decrypt only at the moment of use, server-side.
import "server-only";
import nodemailer from "nodemailer";
import { api, convexMutation, convexQuery } from "@/lib/convexServer";
import { decryptSecret, encryptSecret } from "@/convex/lib/crypto";
import { HttpError } from "@/lib/auth";

export async function saveGeminiKey(userId, apiKey) {
    await convexMutation(api.credentials.setGemini, {
        userId,
        geminiKey: await encryptSecret(apiKey),
        geminiKeyHint: `…${apiKey.slice(-4)}`,
    });
}

export async function saveGmail(userId, gmailAddress, appPassword) {
    await convexMutation(api.credentials.setGmail, {
        userId,
        gmailAddress,
        gmailAppPassword: await encryptSecret(appPassword),
    });
}

export async function saveRapidApiKey(userId, apiKey) {
    await convexMutation(api.credentials.setRapidApi, {
        userId,
        rapidApiKey: await encryptSecret(apiKey),
        rapidApiKeyHint: `…${apiKey.slice(-4)}`,
    });
}

/** Decrypted RapidAPI key, or null when the user hasn't added one (JSearch is optional). */
export async function getRapidApiKey(userId) {
    const enc = await convexQuery(api.credentials.getEncrypted, { userId });
    return enc.rapidApiKey ? decryptSecret(enc.rapidApiKey) : null;
}

/** Saved ReachOut sheet id, or null. */
export async function getSheetId(userId) {
    const enc = await convexQuery(api.credentials.getEncrypted, { userId });
    return enc.sheetId || null;
}

export const saveSheet = (userId, sheetId, sheetTitle) => convexMutation(api.credentials.setSheet, { userId, sheetId, sheetTitle });

export const clearCredential = (userId, which) => convexMutation(api.credentials.clear, { userId, which });

/** Decrypted Gemini key, or HttpError(412) telling the UI to send the user to Settings. */
export async function getGeminiKey(userId) {
    const enc = await convexQuery(api.credentials.getEncrypted, { userId });
    if (!enc.geminiKey) {
        throw new HttpError(412, "Add your Gemini API key in Settings to use AI features.", "GEMINI_MISSING");
    }
    return decryptSecret(enc.geminiKey);
}

/** Nodemailer transporter for the user's own Gmail, or HttpError(412). */
export async function getUserMailer(userId) {
    const enc = await convexQuery(api.credentials.getEncrypted, { userId });
    if (!enc.gmailAddress || !enc.gmailAppPassword) {
        throw new HttpError(412, "Connect your Gmail in Settings to send emails.", "GMAIL_MISSING");
    }
    const pass = (await decryptSecret(enc.gmailAppPassword)).replace(/\s+/g, "");
    return {
        address: enc.gmailAddress,
        transporter: nodemailer.createTransport({ service: "gmail", auth: { user: enc.gmailAddress, pass } }),
    };
}
