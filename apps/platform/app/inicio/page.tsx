import { Suspense } from "react";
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
import { FeedSkeleton } from "@/components/ui/Skeleton";
import InicioClient from "./InicioClient";

async function InicioFeedData({
  userId,
  email,
}: {
  userId: string;
  email: string;
}) {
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
    getCommunityFeedPosts(userId, 12),
    getLatestCommunityMembers(userId, 12),
    getUpcomingEvents(email),
    getSpecialistsDirectory(12),
    getPastEvents(8),
    getInicioUserSummary(userId),
    getInicioConnections(userId, 15),
    getInicioFollowing(userId, 10),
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

export default async function InicioPage() {
  const session = await assertOnboarded("/inicio");

  return (
    <Suspense fallback={<FeedSkeleton />}>
      <InicioFeedData userId={session.userId} email={session.email} />
    </Suspense>
  );
}
