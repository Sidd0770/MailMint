import { NextResponse } from "next/server";
import { withUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { getSheetId } from "@/lib/userCredentials";
import { readSheetJobs } from "@/lib/sheets/client";

export const maxDuration = 30;

// GET → rows from the user's ReachOut sheet (Job Openings + Hackathons tabs) as jobs.
export const GET = withUser(async (_req, user) => {
    const sheetId = await getSheetId(user.id);
    if (!sheetId) return NextResponse.json({ success: true, connected: false, jobs: [] });
    await rateLimit(user.id, "search");
    const data = await readSheetJobs(sheetId);
    return NextResponse.json({ success: true, connected: true, sheetUrl: `https://docs.google.com/spreadsheets/d/${sheetId}/edit`, ...data });
});
