import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

export function proxy(request: NextRequest) {
  if (!getSessionCookie(request)) return NextResponse.redirect(new URL("/sign-in", request.url));
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/bookings/:path*", "/my-bookings/:path*", "/resources/:path*", "/approvals/:path*", "/team/:path*", "/waitlist/:path*", "/notifications/:path*", "/analytics/:path*", "/activity/:path*"],
};
