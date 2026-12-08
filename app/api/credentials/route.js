import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { HttpError, withUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { verifyGeminiKey } from "@/lib/gemini";
import { isValidEmail } from "@/lib/email";
import { verifyJSearchKey } from "@/lib/jobs/boards";
import { clearCredential, saveGeminiKey, saveGmail, saveRapidApiKey, saveSheet } from "@/lib/userCredentials";
import { parseSheetId } from "@/lib/sheets/parse";
import { sheetInfo } from "@/lib/sheets/client";

export const maxDuration = 30;

// PUT { type: "gemini", apiKey }  |  { type: "gmail", address, appPassword }  |  { type: "rapidapi", apiKey }
// Each credential is verified BEFORE it's stored, then encrypted with AES-256-GCM.
export const PUT = withUser(async (req, user) => {
    await rateLimit(user.id, "settings");
    const body = await req.json();

    if (body.type === "gemini") {
        const apiKey = String(body.apiKey || "").trim();
        if (apiKey.length < 20 || apiKey.length > 200) throw new HttpError(400, "That doesn't look like a Gemini API key.");
        const check = await verifyGeminiKey(apiKey);
        if (!check.ok) throw new HttpError(400, check.error || "Gemini rejected this key.");
        await saveGeminiKey(user.id, apiKey);
        return NextResponse.json({ success: true, warning: check.warning });
    }

    if (body.type === "gmail") {
        const address = String(body.address || "").trim().toLowerCase();
        const appPassword = String(body.appPassword || "").replace(/\s+/g, "");
        if (!isValidEmail(address)) throw new HttpError(400, "Enter a valid Gmail address.");
        if (!/^[a-z]{16}$/i.test(appPassword)) {
            throw new HttpError(400, "A Google App Password is 16 letters (spaces are fine). Your normal password won't work.");
        }
        try {
            const transporter = nodemailer.createTransport({ service: "gmail", auth: { user: address, pass: appPassword } });
            await transporter.verify(); // logs in to SMTP, sends nothing
        } catch {
            throw new HttpError(400, "Gmail rejected these credentials. Check the address and App Password (2-Step Verification must be on).");
        }
        await saveGmail(user.id, address, appPassword);
        return NextResponse.json({ success: true });
    }

    if (body.type === "rapidapi") {
        const apiKey = String(body.apiKey || "").trim();
        if (!/^[A-Za-z0-9]{30,80}$/.test(apiKey)) throw new HttpError(400, "That doesn't look like a RapidAPI key.");
        const check = await verifyJSearchKey(apiKey);
        if (!check.ok) throw new HttpError(400, check.error);
        await saveRapidApiKey(user.id, apiKey);
        return NextResponse.json({ success: true, warning: check.warning });
    }

    if (body.type === "sheet") {
        const sheetId = parseSheetId(body.url);
        if (!sheetId) throw new HttpError(400, "Paste the full Google Sheets link (…/spreadsheets/d/…/edit).");
        const info = await sheetInfo(sheetId); // throws SHEET_NO_ACCESS if it isn't shared with us
        await saveSheet(user.id, sheetId, info.title.slice(0, 200));
        return NextResponse.json({ success: true, title: info.title });
    }

    throw new HttpError(400, "Unknown credential type");
});

// DELETE ?type=gemini|gmail|rapidapi|sheet
export const DELETE = withUser(async (req, user) => {
    const type = new URL(req.url).searchParams.get("type");
    if (!["gemini", "gmail", "rapidapi", "sheet"].includes(type)) throw new HttpError(400, "Unknown credential type");
    await clearCredential(user.id, type);
    return NextResponse.json({ success: true });
});
