import { NextResponse } from "next/server";
import { withUser } from "@/lib/auth";
import { api, convexMutation } from "@/lib/convexServer";
import { pickFields } from "@/lib/applicationFields";

export const PATCH = withUser(async (req, user, { params }) => {
    const { id } = await params;
    await convexMutation(api.applications.update, { userId: user.id, id, ...pickFields(await req.json()) });
    return NextResponse.json({ success: true });
});

export const DELETE = withUser(async (_req, user, { params }) => {
    const { id } = await params;
    await convexMutation(api.applications.remove, { userId: user.id, id });
    return NextResponse.json({ success: true });
});
