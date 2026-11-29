import { NextResponse } from "next/server";
import { withUser } from "@/lib/auth";
import { api, convexMutation } from "@/lib/convexServer";

export const POST = withUser(async (_req, user, { params }) => {
    const { id } = await params;
    const cancelled = await convexMutation(api.campaigns.cancel, { userId: user.id, campaignId: id });
    return NextResponse.json({ success: true, cancelled });
});
