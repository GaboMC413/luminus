import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth/session";

export interface AdminSession {
  userId: string;
  email: string;
  role: "ADMIN";
}

/**
 * Verifies the caller has an active ADMIN session.
 * Returns `{ session }` on success, or `{ response }` (401/403) on failure.
 */
export async function requireAdminApi(): Promise<
  | { session: AdminSession; response?: never }
  | { session?: never; response: NextResponse }
> {
  const session = await getCurrentSession();
  if (!session) {
    return {
      response: NextResponse.json(
        { error: "Autenticación requerida." },
        { status: 401 }
      ),
    };
  }
  if (session.role !== "ADMIN") {
    return {
      response: NextResponse.json(
        { error: "Acceso restringido a administradores." },
        { status: 403 }
      ),
    };
  }
  return {
    session: {
      userId: session.userId,
      email: session.email,
      role: "ADMIN",
    },
  };
}
