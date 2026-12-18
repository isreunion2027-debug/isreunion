import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Convenience redirect only: no session cookie → send to the admin login page.
 * This is NOT the security check (a cookie can be forged or stale). Every admin page,
 * Server Action and Route Handler verifies the session and permission itself in
 * src/server/dal/auth.dal.ts.
 */
export function proxy(request: NextRequest) {
  const hasSessionCookie = getSessionCookie(request, { cookiePrefix: "reunion-admin" });
  if (!hasSessionCookie) {
    return NextResponse.redirect(new URL("/admin-login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
