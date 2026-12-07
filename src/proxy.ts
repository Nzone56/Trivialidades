import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

import { ADMIN_SIGN_IN_PATH, isPublicAdminPath } from "@/features/admin/lib/paths";

const PANEL_HEADERS = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" } as const;

function withPanelHeaders<T extends Response>(response: T): T {
  for (const [name, value] of Object.entries(PANEL_HEADERS)) response.headers.set(name, value);
  return response;
}

/**
 * Optimistic gate for the panel. It only checks that a session cookie exists; the real check (a valid, unrevoked
 * admin session) runs on the server in the panel layout, every admin query and every action (CLAUDE.md §3).
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isPublicAdminPath(pathname) || getSessionCookie(request)) {
    return withPanelHeaders(NextResponse.next());
  }

  if (request.method === "GET" || request.method === "HEAD") {
    return withPanelHeaders(NextResponse.redirect(new URL(ADMIN_SIGN_IN_PATH, request.url)));
  }

  return withPanelHeaders(new NextResponse(null, { status: 401 }));
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
