import { NextResponse, type NextRequest } from "next/server";

/**
 * Optimistic gate: anonymous visitors are sent to the login page before any
 * private page renders. The real authorization (session validity, role) is
 * always re-checked on the server in layouts, pages and server actions.
 */
export function proxy(request: NextRequest) {
  if (!request.cookies.get("sid")?.value) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/questions/:path*",
    "/exams/:path*",
    "/attempts/:path*",
    "/favorites/:path*",
    "/profile/:path*",
    "/admin/:path*",
  ],
};
