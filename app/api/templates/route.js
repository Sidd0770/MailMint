import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { HttpError, withUser } from "@/lib/auth";
import { api, convexMutation, convexQuery } from "@/lib/convexServer";

export const GET = withUser(async (_req, user) => {
    const templates = await convexQuery(api.emailTemplate.GetAllUserTemplate, { userId: user.id });
    return NextResponse.json({ success: true, templates });
});

// POST { design, description } → { tid }
export const POST = withUser(async (req, user) => {
    const { design = [], description = "Untitled template" } = await req.json();
    if (JSON.stringify(design).length > 900_000) throw new HttpError(413, "Template is too large");
    const tid = randomUUID();
    await convexMutation(api.emailTemplate.SaveTemplate, {
        userId: user.id,
        tid,
        design,
        description: String(description).slice(0, 500),
    });
    return NextResponse.json({ success: true, tid });
});
