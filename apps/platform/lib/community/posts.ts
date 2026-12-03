import { PostItem, PostComment } from "@/components/community/mockPostsData";
import { formatLocationDisplay } from "../../utils/locationUtils";
import { OFFICIAL_LUMINUS_EMAIL } from "@/lib/auth/welcome";

const MONTH_NAMES_ES = [
  "ene", "feb", "mar", "abr", "may", "jun",
  "jul", "ago", "sep", "oct", "nov", "dic"
];

function getLatamDateParts(d: Date): { year: number; month: number; day: number } {
  // Shift to GMT-3 (America/Argentina/Buenos_Aires & America/Montevideo have no DST)
  const shifted = new Date(d.getTime() - 3 * 60 * 60 * 1000);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
  };
}

export function formatPostDate(date: Date | string | null): string {
  if (!date) return "";
  const d = typeof date === "string" ? new Date(date) : date;
  if (isNaN(d.getTime())) return "";

  const now = new Date();
  const diffMs = now.getTime() - d.getTime();

  // If in the future or under 1 minute
  if (diffMs < 60000 && diffMs >= 0) {
    return "Ahora";
  }

  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 60 && diffMins > 0) {
    return `Hace ${diffMins} min`;
  }

  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24 && diffHours > 0) {
    return `Hace ${diffHours} h`;
  }

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) {
    return "Ayer";
  }
  if (diffDays > 1 && diffDays < 7) {
    return `Hace ${diffDays} días`;
  }

  const dParts = getLatamDateParts(d);
  const nowParts = getLatamDateParts(now);
  const sameYear = dParts.year === nowParts.year;
  const day = dParts.day;
  const month = MONTH_NAMES_ES[dParts.month];

  if (sameYear) {
    return `${day} de ${month}`;
  }
  return `${day} de ${month} de ${dParts.year}`;
}

export function serializePost(rawPost: any, currentUserId?: string): PostItem {
  const profile = rawPost.user?.profile;
  const authorName =
    [profile?.firstName, profile?.lastName].filter(Boolean).join(" ").trim() ||
    profile?.fullName ||
    rawPost.user?.email?.split("@")[0] ||
    "Usuario";

  const rawLocation = [profile?.city, profile?.country].filter(Boolean).join(", ");
  const authorLocation = formatLocationDisplay(rawLocation);

  const comments: PostComment[] = (rawPost.comments || []).map((c: any) => {
    const cProfile = c.user?.profile;
    const cName =
      [cProfile?.firstName, cProfile?.lastName].filter(Boolean).join(" ").trim() ||
      cProfile?.fullName ||
      c.user?.email?.split("@")[0] ||
      "Usuario";

    const cRawLocation = [cProfile?.city, cProfile?.country].filter(Boolean).join(", ");
    const cLocation = formatLocationDisplay(cRawLocation);

    return {
      id: c.id,
      authorId: c.userId,
      authorName: cName,
      authorAvatar: cProfile?.avatarUrl || undefined,
      authorRole: cProfile?.profession || "Miembro",
      authorLocation: cLocation || undefined,
      date: formatPostDate(c.createdAt),
      createdAt: c.createdAt ? new Date(c.createdAt).toISOString() : undefined,
      content: c.content,
    };
  });

  const likesList = rawPost.likes || [];
  const isLiked = currentUserId ? likesList.some((l: any) => l.userId === currentUserId) : false;

  return {
    id: rawPost.id,
    authorId: rawPost.userId,
    title: rawPost.title || undefined,
    authorName,
    authorAvatar: profile?.avatarUrl || undefined,
    authorRole: profile?.profession || "Miembro",
    authorLocation: authorLocation || undefined,
    isOfficial: rawPost.user?.email === OFFICIAL_LUMINUS_EMAIL,
    date: formatPostDate(rawPost.createdAt),
    createdAt: rawPost.createdAt ? new Date(rawPost.createdAt).toISOString() : undefined,
    imageUrl: rawPost.imageUrl || undefined,
    imageAlt: rawPost.imageAlt || undefined,
    youtubeUrl: rawPost.youtubeUrl || undefined,
    youtubeId: rawPost.youtubeId || undefined,
    area: rawPost.category || undefined,
    areas: Array.isArray(rawPost.tags) ? rawPost.tags : [],
    content: rawPost.content,
    status: rawPost.status,
    isPinned: Boolean(rawPost.isPinned),
    pinnedAt: rawPost.pinnedAt ? new Date(rawPost.pinnedAt).toISOString() : undefined,
    isAuthorAdmin: rawPost.user?.role === "ADMIN",
    likesCount: likesList.length,
    isLiked,
    comments,
  };
}
