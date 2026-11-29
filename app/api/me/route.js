import { NextResponse } from "next/server";
import { withUser } from "@/lib/auth";
import { api, convexQuery } from "@/lib/convexServer";

// Profile + which credentials are configured (never the secrets themselves).
export const GET = withUser(async (_req, user) => {
    const me = await convexQuery(api.users.getMe, { userId: user.id });
    if (!me) return NextResponse.json({ success: false, error: "User not found" }, { status: 404 });
    return NextResponse.json({ success: true, me });
});
