import { NextResponse } from "next/server";
import { withUser } from "@/lib/auth";
import { serviceAccountEmail, sheetsConfigured } from "@/lib/sheets/client";

// GET → whether the server can talk to Google Sheets, and which email to share the sheet with.
export const GET = withUser(async () =>
    NextResponse.json({ success: true, configured: sheetsConfigured(), serviceAccount: serviceAccountEmail() })
);
