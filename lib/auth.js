// NextAuth (Google OAuth) configuration + helpers for API routes.
//
// Flow: Google sign-in → jwt callback upserts the user in Convex and stores the
// Convex userId inside the encrypted, HttpOnly session cookie → every API route
// calls requireUser(), which reads that cookie on the server. The browser never
// supplies its own userId/email, so it can't act as someone else.
import "server-only";
import GoogleProvider from "next-auth/providers/google";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { api, convexMutation } from "@/lib/convexServer";

function allowedEmail(email) {
    const list = (process.env.ALLOWED_EMAILS || "")
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
    return list.length === 0 || list.includes(String(email).toLowerCase());
}

export const authOptions = {
    providers: [
        GoogleProvider({
            clientId: process.env.GOOGLE_CLIENT_ID || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        }),
    ],
    session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
    pages: { signIn: "/signin", error: "/signin" },
    callbacks: {
        async signIn({ profile }) {
            // Only verified Google emails, and (optionally) an invite list.
            if (!profile?.email || profile.email_verified === false) return false;
            return allowedEmail(profile.email);
        },
        async jwt({ token, account, profile }) {
            // Runs on sign-in (account present) and on every session read after.
            if (account && profile) {
                try {
                    token.userId = await convexMutation(api.users.upsertFromOAuth, {
                        googleSub: String(profile.sub),
                        email: profile.email,
                        name: profile.name || profile.email,
                        picture: profile.picture || "",
                    });
                } catch (err) {
                    const msg = String(err?.message || err);
                    console.error(
                        "[auth] Could not save the user to Convex.",
                        /Could not find public function/.test(msg)
                            ? "Convex functions are out of date: run `npm run convex:dev` (or `npx convex deploy` for production)."
                            : /CONVEX_SERVER_SECRET/.test(msg)
                              ? "The secret is missing on Convex: run `npm run convex:sync-env`."
                              : /Unauthorized/.test(msg)
                                ? "CONVEX_SERVER_SECRET differs between .env.local and Convex: run `npm run convex:sync-env`."
                                : msg
                    );
                    throw err; // NextAuth redirects to /signin?error=Callback
                }
            }
            return token;
        },
        async session({ session, token }) {
            if (session.user) session.user.id = token.userId;
            return session;
        },
    },
};

export class HttpError extends Error {
    constructor(status, message, code) {
        super(message);
        this.status = status;
        this.code = code;
    }
}

/** Returns { id, email, name, image } for the signed-in user, or throws HttpError(401). */
export async function requireUser() {
    const session = await getServerSession(authOptions);
    const user = session?.user;
    if (!user?.id) throw new HttpError(401, "Please sign in first.", "UNAUTHENTICATED");
    return user;
}

/**
 * Wrap a route handler: resolves the user, maps HttpErrors to JSON responses,
 * and hides internal error details behind a generic message.
 *   export const POST = withUser(async (req, user, ctx) => NextResponse.json(...))
 */
export function withUser(handler) {
    return async (req, ctx) => {
        try {
            const user = await requireUser();
            return await handler(req, user, ctx);
        } catch (err) {
            if (err instanceof HttpError) {
                return NextResponse.json(
                    { success: false, error: err.message, code: err.code },
                    { status: err.status, headers: err.retryAfter ? { "Retry-After": String(err.retryAfter) } : undefined }
                );
            }
            console.error(`[api] ${req.method} ${new URL(req.url).pathname} failed:`, err);
            return NextResponse.json({ success: false, error: err?.message || "Something went wrong" }, { status: 500 });
        }
    };
}
