import { NextResponse } from "next/server";
import { HttpError, withUser } from "@/lib/auth";
import { api, convexQuery } from "@/lib/convexServer";

export const GET = withUser(async (_req, user, { params }) => {
    const { id } = await params;
    const campaign = await convexQuery(api.campaigns.get, { userId: user.id, campaignId: id }).catch(() => null);
    if (!campaign) throw new HttpError(404, "Campaign not found");
    return NextResponse.json({ success: true, campaign });
});
