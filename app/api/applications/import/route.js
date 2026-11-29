import { NextResponse } from "next/server";
import { HttpError, withUser } from "@/lib/auth";
import { api, convexMutation } from "@/lib/convexServer";
import { pickFields } from "@/lib/applicationFields";

// One-time import of the old localStorage tracker into the user's account.
export const POST = withUser(async (req, user) => {
    const { items } = await req.json();
    if (!Array.isArray(items)) throw new HttpError(400, "items must be an array");
    const count = await convexMutation(api.applications.importMany, {
        userId: user.id,
        items: items.slice(0, 500).map(pickFields),
    });
    return NextResponse.json({ success: true, imported: count });
});
