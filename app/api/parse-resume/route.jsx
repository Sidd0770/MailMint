import { NextResponse } from "next/server";
import { HttpError, withUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { MAX_RESUME_BYTES } from "@/lib/email";
import { extractPdfText } from "@/lib/pdf";

export const maxDuration = 30;

// Parse-only (nothing is stored). Used for job-description PDFs.
// Resumes are uploaded and saved through /api/resume instead.
export const POST = withUser(async (req, user) => {
    await rateLimit(user.id, "upload");
    const formData = await req.formData();
    const file = formData.get("resume");

    if (!file || typeof file === "string") throw new HttpError(400, "No file uploaded");
    if (file.type !== "application/pdf") throw new HttpError(400, "Only PDF files are supported");
    if (file.size > MAX_RESUME_BYTES) throw new HttpError(400, "File size must be under 3MB");

    const buffer = Buffer.from(await file.arrayBuffer());
    if (buffer.subarray(0, 5).toString() !== "%PDF-") throw new HttpError(400, "That file isn't a valid PDF");

    const { text, pages } = await extractPdfText(buffer);
    if (!text || text.length < 50) {
        throw new HttpError(400, "Could not extract meaningful text from the PDF. Make sure it's not a scanned image.");
    }
    return NextResponse.json({ success: true, text, pages, fileName: file.name });
});
