import { NextResponse } from "next/server";
import { withUser } from "@/lib/auth";
import { api, convexMutation, convexQuery } from "@/lib/convexServer";
import { pickFields } from "@/lib/applicationFields";

export const GET = withUser(async (_req, user) => {
    const applications = await convexQuery(api.applications.list, { userId: user.id });
    return NextResponse.json({ success: true, applications });
});

export const POST = withUser(async (req, user) => {
    const id = await convexMutation(api.applications.add, { userId: user.id, ...pickFields(await req.json()) });
    return NextResponse.json({ success: true, id });
});
