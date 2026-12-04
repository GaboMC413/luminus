import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth/session";
import {
  getCommunityFeedPosts,
  getLatestCommunityMembers,
  getUpcomingEvents,
  getSpecialistsDirectory,
  getPastEvents,
  getInicioUserSummary,
  getInicioConnections,
  getInicioFollowing,
} from "@/lib/queries/platformData";

export const runtime = "nodejs";

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store",
  Vary: "Cookie",
};

export async function GET() {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401, headers: NO_STORE_HEADERS });
  }

  try {
    const [
      posts,
      users,
      events,
      specialists,
      recordings,
      currentUserProfile,
      connections,
      follows,
    ] = await Promise.all([
      getCommunityFeedPosts(session.userId, 12),
      getLatestCommunityMembers(session.userId, 12),
      getUpcomingEvents(session.email),
      getSpecialistsDirectory(12),
      getPastEvents(8),
      getInicioUserSummary(session.userId),
      getInicioConnections(session.userId, 15),
      getInicioFollowing(session.userId, 10),
    ]);

    return NextResponse.json(
      {
        posts,
        users,
        events,
        specialists,
        recordings,
        currentUserProfile,
        connections,
        follows,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error("Error loading /api/inicio bootstrap:", error);
    return NextResponse.json(
      { error: "No se pudo cargar el inicio." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
