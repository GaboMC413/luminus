import { assertOnboarded } from "@/lib/auth/session";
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
import InicioClient from "./InicioClient";

export default async function InicioPage() {
  const session = await assertOnboarded("/inicio");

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
    getCommunityFeedPosts(session.userId, 25),
    getLatestCommunityMembers(session.userId, 12),
    getUpcomingEvents(session.email),
    getSpecialistsDirectory(),
    getPastEvents(),
    getInicioUserSummary(session.userId),
    getInicioConnections(session.userId),
    getInicioFollowing(session.userId),
  ]);

  return (
    <InicioClient
      initialData={{
        posts,
        users,
        events,
        specialists,
        recordings,
        currentUserProfile,
        connections,
        follows,
      }}
    />
  );
}
