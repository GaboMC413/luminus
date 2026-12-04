import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const SESSION_COOKIE_NAME = "luminus_session";

/**
 * Fast edge redirect for `/` and `/iniciar-sesion` so opening the platform
 * does not pay a Node/Prisma SSR cold-start before redirecting signed-in users.
 * `/inicio` still performs authoritative session & onboarding validation.
 */
export function middleware(request: NextRequest) {
  const hasSessionCookie = Boolean(request.cookies.get(SESSION_COOKIE_NAME)?.value);
  const { pathname } = request.nextUrl;

  if (pathname === "/iniciar-sesion") {
    if (hasSessionCookie) {
      return NextResponse.redirect(new URL("/inicio", request.url));
    }
    return NextResponse.next();
  }

  const destination = hasSessionCookie ? "/inicio" : "/iniciar-sesion";
  return NextResponse.redirect(new URL(destination, request.url));
}

export const config = {
  matcher: ["/", "/iniciar-sesion"],
};
