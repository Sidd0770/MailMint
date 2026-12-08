import { NextResponse } from "next/server";
import { HttpError, withUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { getSheetId } from "@/lib/userCredentials";
import { writeJobStatus } from "@/lib/sheets/client";

export const maxDuration = 30;

// POST { jobId, status? } → writes Status on that row and logs it in the "Applied" tab.
export const POST = withUser(async (req, user) => {
    const { jobId, status = "Applied" } = await req.json();
    if (typeof jobId !== "string" || !jobId.startsWith("sheet-")) throw new HttpError(400, "Unknown sheet row");
    const cleanStatus = String(status).slice(0, 60).trim() || "Applied";
    const sheetId = await getSheetId(user.id);
    if (!sheetId) throw new HttpError(412, "Connect your Google Sheet in Settings first.", "SHEET_MISSING");
    await rateLimit(user.id, "settings");
    const job = await writeJobStatus(sheetId, jobId, { status: cleanStatus });
    return NextResponse.json({ success: true, job });
});
