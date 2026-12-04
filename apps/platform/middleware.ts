import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const SESSION_COOKIE_NAME = "luminus_session";

/**
 * Fast edge redirect for `/` so opening the platform root does not pay a
 * Node/Prisma SSR cold-start before redirecting to `/inicio` or `/iniciar-sesion`.
 * `/inicio` still performs authoritative session & onboarding validation.
 */
export function middleware(request: NextRequest) {
  const hasSessionCookie = Boolean(request.cookies.get(SESSION_COOKIE_NAME)?.value);
  const destination = hasSessionCookie ? "/inicio" : "/iniciar-sesion";
  return NextResponse.redirect(new URL(destination, request.url));
}

export const config = {
  matcher: ["/"],
};
