import { NextResponse } from "next/server";
import { HttpError, withUser } from "@/lib/auth";
import { api, convexMutation, convexQuery } from "@/lib/convexServer";

export const GET = withUser(async (_req, user, { params }) => {
    const { tid } = await params;
    const template = await convexQuery(api.emailTemplate.GetTemplateDesign, { userId: user.id, tid });
    if (!template) throw new HttpError(404, "Template not found");
    return NextResponse.json({ success: true, template });
});

export const PUT = withUser(async (req, user, { params }) => {
    const { tid } = await params;
    const { design } = await req.json();
    if (JSON.stringify(design ?? []).length > 900_000) throw new HttpError(413, "Template is too large");
    await convexMutation(api.emailTemplate.UpdateTemplateDesign, { userId: user.id, tid, design: design ?? [] });
    return NextResponse.json({ success: true });
});

export const DELETE = withUser(async (_req, user, { params }) => {
    const { tid } = await params;
    await convexMutation(api.emailTemplate.DeleteTemplate, { userId: user.id, tid });
    return NextResponse.json({ success: true });
});
