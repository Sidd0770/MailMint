import { NextResponse } from "next/server";
import { HttpError, withUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { MAX_RESUME_BYTES } from "@/lib/email";
import { extractPdfText } from "@/lib/pdf";
import { api, convexMutation, convexQuery } from "@/lib/convexServer";

export const maxDuration = 30;

export const GET = withUser(async (_req, user) => {
    const resume = await convexQuery(api.resumes.get, { userId: user.id });
    return NextResponse.json({ success: true, resume });
});

// Upload: parse the PDF text here, store the file in Convex storage, save both.
export const POST = withUser(async (req, user) => {
    await rateLimit(user.id, "upload");
    const form = await req.formData();
    const file = form.get("resume");
    if (!file || typeof file === "string") throw new HttpError(400, "No file uploaded");
    if (file.type !== "application/pdf") throw new HttpError(400, "Only PDF files are supported");
    if (file.size > MAX_RESUME_BYTES) throw new HttpError(400, "File size must be under 3MB");

    const buffer = Buffer.from(await file.arrayBuffer());
    // Check the magic bytes too: the MIME type is set by the browser and can lie.
    if (buffer.subarray(0, 5).toString() !== "%PDF-") throw new HttpError(400, "That file isn't a valid PDF");

    const { text, pages } = await extractPdfText(buffer);
    if (!text || text.length < 50) {
        throw new HttpError(400, "Could not extract text from the PDF. Make sure it's not a scanned image.");
    }

    const uploadUrl = await convexMutation(api.resumes.generateUploadUrl);
    const up = await fetch(uploadUrl, { method: "POST", headers: { "Content-Type": "application/pdf" }, body: buffer });
    if (!up.ok) throw new Error(`Storage upload failed (${up.status})`);
    const { storageId } = await up.json();

    const fileName = String(file.name || "Resume.pdf").replace(/[^\w.\- ]+/g, "_").slice(0, 120);
    await convexMutation(api.resumes.save, { userId: user.id, storageId, fileName, text, pages });
    return NextResponse.json({ success: true, resume: { fileName, pages, text } });
});

export const DELETE = withUser(async (_req, user) => {
    await convexMutation(api.resumes.remove, { userId: user.id });
    return NextResponse.json({ success: true });
});
