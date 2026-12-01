import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";

// Sign-in gate. Everything except the landing page, the sign-in page and the
// NextAuth endpoints needs a valid session cookie. (API routes ALSO verify the
// session themselves via withUser(); this is the first line of defence.)
const PUBLIC_PATHS = [/^\/$/, /^\/signin\/?$/, /^\/api\/auth(\/|$)/, /^\/privacy\/?$/, /^\/terms\/?$/];

export async function middleware(req) {
    const { pathname, search } = req.nextUrl;
    if (PUBLIC_PATHS.some((re) => re.test(pathname))) return NextResponse.next();

    const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
    if (token?.userId) return NextResponse.next();

    if (pathname.startsWith("/api/")) {
        return NextResponse.json({ success: false, error: "Please sign in first.", code: "UNAUTHENTICATED" }, { status: 401 });
    }
    const url = req.nextUrl.clone();
    url.pathname = "/signin";
    url.search = `?callbackUrl=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
}

export const config = {
    matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|gif|webp|ico)$).*)"],
};
