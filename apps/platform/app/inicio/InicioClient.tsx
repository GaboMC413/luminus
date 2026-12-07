"use client";

import { useEffect, useState, useMemo, Fragment } from "react";
import { useRouter } from "next/navigation";
import { Suspense } from "react";
import { FeedSkeleton, PostCardSkeleton, Skeleton } from "@/components/ui/Skeleton";
import { PostItem } from "@/components/community/mockPostsData";
import { CreatePostCard } from "@/components/community/CreatePostCard";
import { PostCard } from "@/components/community/PostCard";
import { RecentMembersCard } from "@/components/community/RecentMembersCard";
import { MobileMembersCarousel } from "@/components/community/MobileMembersCarousel";
import { UpcomingEventsCarousel, EventItem as CommunityEventItem } from "@/components/community/UpcomingEventsCarousel";
import { LatestSpecialistsCarousel, SpecialistCarouselItem } from "@/components/community/LatestSpecialistsCarousel";
import { RecentRecordingsCarousel } from "@/components/community/RecentRecordingsCarousel";
import { FeedAnnouncementCard } from "@/components/community/FeedAnnouncementCard";
import { RecordingItem } from "@/components/events/RecordingCard";
import { Button } from "@/components/ui/Button";
import { CardHeader } from "@/components/ui/CardHeader";
import { User, GraphStar, UserRoundGroup, HeartHandshake, HouseHeart } from "lucide-react";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { EmptyState } from "@/components/ui/EmptyState";
import { Toast } from "@/components/ui/Toast";
import { formatLocationDisplay } from "@/utils/locationUtils";
import {
  getCachedData,
  getCacheGeneration,
  isCacheFresh,
  setCachedData,
  fetchWithCache,
} from "@/lib/clientCache";

const POSTS_CACHE_KEY = "/api/comunidad/posts";
const MEMBERS_CACHE_KEY = "/api/comunidad?limit=12";
const EVENTS_CACHE_KEY = "/api/events";
const SPECIALISTS_CAROUSEL_CACHE_KEY = "/api/especialistas?limit=12";
const RECORDINGS_CAROUSEL_CACHE_KEY = "/api/events?type=past&limit=8";
const USER_SUMMARY_CACHE_KEY = "/api/comunidad/user-summary";
const CONNECTIONS_SUMMARY_CACHE_KEY = "/api/connections:summary";
const FOLLOWS_CACHE_KEY = "/api/follows";

let inFlightInicioBootstrap: Promise<InicioInitialData | null> | null = null;

export interface InicioInitialData {
  posts: PostItem[];
  users: any[];
  events: CommunityEventItem[];
  specialists: SpecialistCarouselItem[];
  recordings: RecordingItem[];
  currentUserProfile: any;
  connections: any[];
  follows: any[];
}

export default function InicioClient({
  initialData,
}: {
  initialData?: InicioInitialData;
}) {
  return (
    <Suspense fallback={<FeedSkeleton />}>
      <PlatformContent initialData={initialData} />
    </Suspense>
  );
}

function PlatformContent({ initialData }: { initialData?: InicioInitialData }) {
  const router = useRouter();

  // Feed Posts state (synced with database - only real approved posts)
  const [posts, setPosts] = useState<PostItem[]>(
    () => initialData?.posts ?? getCachedData<PostItem[]>(POSTS_CACHE_KEY) ?? []
  );
  const [postsLoading, setPostsLoading] = useState<boolean>(
    () => !initialData && !getCachedData<PostItem[]>(POSTS_CACHE_KEY)
  );
  const [toastState, setToastState] = useState<{
    title: string;
    message: string;
    type?: "success" | "error";
  } | null>(null);

  const fetchPosts = async (force = false) => {
    try {
      if (!getCachedData<PostItem[]>(POSTS_CACHE_KEY)) {
        setPostsLoading(true);
      }
      const fetchedPosts = await fetchWithCache(
        POSTS_CACHE_KEY,
        async () => {
          const res = await fetch(POSTS_CACHE_KEY);
          if (!res.ok) return getCachedData<PostItem[]>(POSTS_CACHE_KEY) ?? [];
          const data = await res.json();
          return (data.posts || []) as PostItem[];
        },
        { ttlMs: 60_000, force }
      );
      setPosts(fetchedPosts);
    } catch (err) {
      console.error("Error loading community posts:", err);
    } finally {
      setPostsLoading(false);
    }
  };

  const publicPosts = useMemo(
    () =>
      posts
        .filter((p) => p.status === "approved" || !p.status)
        .sort((a, b) => (b.isPinned ? 1 : 0) - (a.isPinned ? 1 : 0)),
    [posts]
  );

  // Identify index of the highlighted/pinned post (or the first post as fallback)
  const highlightedIndex = useMemo(() => {
    const pinnedIdx = publicPosts.findIndex((p) => p.isPinned);
    return pinnedIdx !== -1 ? pinnedIdx : 0;
  }, [publicPosts]);

  // Latest Community Members (for right sidebar and mobile carousel)
  const [users, setUsers] = useState<any[]>(
    () => initialData?.users ?? getCachedData<any[]>(MEMBERS_CACHE_KEY) ?? []
  );
  const [loading, setLoading] = useState<boolean>(
    () => !initialData && !getCachedData<any[]>(MEMBERS_CACHE_KEY)
  );

  // Upcoming Events state (for feed carousel)
  const [events, setEvents] = useState<CommunityEventItem[]>(
    () => initialData?.events ?? getCachedData<CommunityEventItem[]>(EVENTS_CACHE_KEY) ?? []
  );
  const [eventsLoading, setEventsLoading] = useState<boolean>(
    () => !initialData && !getCachedData<CommunityEventItem[]>(EVENTS_CACHE_KEY)
  );

  // Latest Specialists state (for feed carousel)
  const [specialists, setSpecialists] = useState<SpecialistCarouselItem[]>(
    () =>
      initialData?.specialists ??
      getCachedData<SpecialistCarouselItem[]>(SPECIALISTS_CAROUSEL_CACHE_KEY) ??
      getCachedData<SpecialistCarouselItem[]>("/api/especialistas")?.slice(0, 12) ??
      []
  );
  const [specialistsLoading, setSpecialistsLoading] = useState<boolean>(
    () =>
      !initialData &&
      !getCachedData<SpecialistCarouselItem[]>(SPECIALISTS_CAROUSEL_CACHE_KEY) &&
      !getCachedData<SpecialistCarouselItem[]>("/api/especialistas")
  );

  // Recent Recordings state (for feed carousel)
  const [recordings, setRecordings] = useState<RecordingItem[]>(
    () =>
      initialData?.recordings ??
      getCachedData<RecordingItem[]>(RECORDINGS_CAROUSEL_CACHE_KEY) ??
      getCachedData<RecordingItem[]>("/api/events?type=past")?.slice(0, 8) ??
      []
  );
  const [recordingsLoading, setRecordingsLoading] = useState<boolean>(
    () =>
      !initialData &&
      !getCachedData<RecordingItem[]>(RECORDINGS_CAROUSEL_CACHE_KEY) &&
      !getCachedData<RecordingItem[]>("/api/events?type=past")
  );

  // User Profile & Connections state
  const [currentUserProfile, setCurrentUserProfile] = useState<any>(
    () =>
      initialData?.currentUserProfile ??
      getCachedData<any>("/api/profile")?.profile ??
      getCachedData<any>(USER_SUMMARY_CACHE_KEY) ??
      null
  );
  const [profileImgError, setProfileImgError] = useState(false);
  const [userConnections, setUserConnections] = useState<any[]>(() => {
    if (initialData) return initialData.connections;
    const fullCached = getCachedData<any>("/api/connections");
    if (fullCached) return fullCached.contacts || fullCached.connections || [];
    return getCachedData<any[]>(CONNECTIONS_SUMMARY_CACHE_KEY) ?? [];
  });
  const [followedSpecialists, setFollowedSpecialists] = useState<any[]>(
    () => initialData?.follows ?? getCachedData<any[]>(FOLLOWS_CACHE_KEY) ?? []
  );
  const [connectionsLoading, setConnectionsLoading] = useState<boolean>(
    () =>
      !initialData &&
      !getCachedData<any>("/api/connections") &&
      !getCachedData<any[]>(CONNECTIONS_SUMMARY_CACHE_KEY) &&
      !getCachedData<any[]>(FOLLOWS_CACHE_KEY)
  );

  // Active Mutual Contacts (deduplicated by user.id)
  const activeConnections = useMemo(() => {
    const accepted = userConnections.filter((c: any) => c.status === "accepted");
    const sorted = accepted.sort((a: any, b: any) => {
      const dateA = new Date(a.updated_at || a.created_at || 0).getTime();
      const dateB = new Date(b.updated_at || b.created_at || 0).getTime();
      return dateB - dateA;
    });
    const seen = new Set<string>();
    return sorted.filter((c: any) => {
      const uid = c?.user?.id;
      if (!uid || seen.has(uid)) return false;
      seen.add(uid);
      return true;
    });
  }, [userConnections]);

  useEffect(() => {
    if (initialData) {
      setCachedData(POSTS_CACHE_KEY, initialData.posts);
      setCachedData(MEMBERS_CACHE_KEY, initialData.users);
      setCachedData(EVENTS_CACHE_KEY, initialData.events);
      setCachedData(SPECIALISTS_CAROUSEL_CACHE_KEY, initialData.specialists);
      setCachedData(RECORDINGS_CAROUSEL_CACHE_KEY, initialData.recordings);
      if (initialData.currentUserProfile) {
        setCachedData(USER_SUMMARY_CACHE_KEY, initialData.currentUserProfile);
      }
      setCachedData(CONNECTIONS_SUMMARY_CACHE_KEY, initialData.connections);
      setCachedData(FOLLOWS_CACHE_KEY, initialData.follows);
      return;
    }

    const allSlicesFresh =
      isCacheFresh(POSTS_CACHE_KEY) &&
      isCacheFresh(MEMBERS_CACHE_KEY) &&
      isCacheFresh(EVENTS_CACHE_KEY) &&
      (isCacheFresh(SPECIALISTS_CAROUSEL_CACHE_KEY) || isCacheFresh("/api/especialistas")) &&
      (isCacheFresh(RECORDINGS_CAROUSEL_CACHE_KEY) || isCacheFresh("/api/events?type=past")) &&
      (isCacheFresh(USER_SUMMARY_CACHE_KEY) || isCacheFresh("/api/profile", 120_000)) &&
      (isCacheFresh(CONNECTIONS_SUMMARY_CACHE_KEY) || isCacheFresh("/api/connections")) &&
      isCacheFresh(FOLLOWS_CACHE_KEY);

    if (allSlicesFresh) {
      return;
    }

    let cancelled = false;
    const requestGen = getCacheGeneration();

    async function loadInicioBootstrap() {
      try {
        if (!inFlightInicioBootstrap) {
          inFlightInicioBootstrap = (async () => {
            const res = await fetch("/api/inicio");
            if (res.status === 401 || res.status === 403) {
              router.replace("/iniciar-sesion");
              return null;
            }
            if (!res.ok) return null;
            return (await res.json()) as InicioInitialData;
          })().finally(() => {
            inFlightInicioBootstrap = null;
          });
        }

        const data = await inFlightInicioBootstrap;
        if (!data || cancelled || requestGen !== getCacheGeneration()) return;

        setCachedData(POSTS_CACHE_KEY, data.posts || []);
        setCachedData(MEMBERS_CACHE_KEY, data.users || []);
        setCachedData(EVENTS_CACHE_KEY, data.events || []);
        setCachedData(SPECIALISTS_CAROUSEL_CACHE_KEY, data.specialists || []);
        setCachedData(RECORDINGS_CAROUSEL_CACHE_KEY, data.recordings || []);
        if (data.currentUserProfile) {
          setCachedData(USER_SUMMARY_CACHE_KEY, data.currentUserProfile);
        }
        setCachedData(CONNECTIONS_SUMMARY_CACHE_KEY, data.connections || []);
        setCachedData(FOLLOWS_CACHE_KEY, data.follows || []);

        setPosts(data.posts || []);
        setUsers(data.users || []);
        setEvents(data.events || []);
        setSpecialists(data.specialists || []);
        setRecordings(data.recordings || []);
        if (data.currentUserProfile) {
          setCurrentUserProfile((prev: any) => prev ?? data.currentUserProfile);
        }
        setUserConnections(data.connections || []);
        setFollowedSpecialists(data.follows || []);
      } catch (err) {
        console.error("Error loading /api/inicio:", err);
      } finally {
        if (!cancelled) {
          setPostsLoading(false);
          setLoading(false);
          setEventsLoading(false);
          setSpecialistsLoading(false);
          setRecordingsLoading(false);
          setConnectionsLoading(false);
        }
      }
    }

    loadInicioBootstrap();
    return () => {
      cancelled = true;
    };
  }, [router, initialData]);

  const handleAddPost = async (newPost: PostItem) => {
    try {
      const res = await fetch("/api/comunidad/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newPost.title,
          content: newPost.content,
          imageUrl: newPost.imageUrl,
          imageAlt: newPost.imageAlt,
          youtubeUrl: newPost.youtubeUrl,
          youtubeId: newPost.youtubeId,
          category: newPost.area,
          tags: newPost.areas,
          createdAt: newPost.createdAt,
          postAsOfficial: newPost.isOfficial,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.post && (data.post.status === "approved" || !data.post.status)) {
          setPosts((prev) => {
            const next = [data.post, ...prev].sort((a, b) => {
              if ((b.isPinned ? 1 : 0) !== (a.isPinned ? 1 : 0)) {
                return (b.isPinned ? 1 : 0) - (a.isPinned ? 1 : 0);
              }
              return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
            });
            setCachedData("/api/comunidad/posts", next);
            return next;
          });
          setToastState({
            title: "¡Publicación creada!",
            message: "Tu publicación ya está disponible para toda la comunidad.",
            type: "success",
          });
        } else {
          setToastState({
            title: "¡Publicación enviada!",
            message: "Tu publicación ha sido enviada con éxito y está en revisión antes de publicarse en la comunidad.",
            type: "success",
          });
        }
      } else {
        const errData = await res.json().catch(() => null);
        setToastState({
          title: "Error al publicar",
          message: errData?.error || "Error al crear la publicación.",
          type: "error",
        });
      }
    } catch (err) {
      console.error("Error creating community post:", err);
      setToastState({
        title: "Error de conexión",
        message: "Error al conectar con el servidor para publicar.",
        type: "error",
      });
    }
  };

  const handleTogglePin = async (postId: string) => {
    const currentPost = posts.find((p) => p.id === postId);
    const willBePinned = !currentPost?.isPinned;

    // Optimistic update: single pinned post rule
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id === postId) {
          return {
            ...p,
            isPinned: willBePinned,
            pinnedAt: willBePinned ? new Date().toISOString() : undefined,
          };
        }
        if (willBePinned && p.isPinned) {
          // Unpin previous pinned post
          return { ...p, isPinned: false, pinnedAt: undefined };
        }
        return p;
      })
    );

    try {
      const res = await fetch(`/api/comunidad/posts/${postId}/pin`, {
        method: "PATCH",
      });

      if (res.ok) {
        const data = await res.json();
        if (data.post) {
          setPosts((prev) => {
            const next = prev.map((p) => {
              if (p.id === postId) return data.post;
              if (data.post.isPinned && p.isPinned) {
                return { ...p, isPinned: false, pinnedAt: undefined };
              }
              return p;
            });
            setCachedData("/api/comunidad/posts", next);
            return next;
          });
        }
      } else {
        const errData = await res.json().catch(() => null);
        setToastState({
          title: "Error",
          message: errData?.message || "No se pudo actualizar el estado de fijado.",
          type: "error",
        });
        fetchPosts(true);
      }
    } catch (err) {
      console.error("Error toggling pin status:", err);
      fetchPosts(true);
    }
  };

  const handleDeletePost = async (postId: string) => {
    try {
      const res = await fetch(`/api/comunidad/posts/${postId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setPosts((prev) => {
          const next = prev.filter((p) => p.id !== postId);
          setCachedData("/api/comunidad/posts", next);
          return next;
        });
      } else {
        const errData = await res.json().catch(() => null);
        setToastState({
          title: "Error",
          message: errData?.error || "No se pudo eliminar la publicación.",
          type: "error",
        });
      }
    } catch (err) {
      console.error("Error deleting post:", err);
    }
  };

  const handleEditPost = async (updatedPost: PostItem) => {
    // Optimistic update
    setPosts((prev) => {
      const next = prev.map((p) => (p.id === updatedPost.id ? updatedPost : p));
      setCachedData("/api/comunidad/posts", next);
      return next;
    });

    try {
      const res = await fetch(`/api/comunidad/posts/${updatedPost.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: updatedPost.title,
          content: updatedPost.content,
          imageUrl: updatedPost.imageUrl,
          imageAlt: updatedPost.imageAlt,
          youtubeUrl: updatedPost.youtubeUrl,
          youtubeId: updatedPost.youtubeId,
          category: updatedPost.area,
          tags: updatedPost.areas,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.post) {
          setPosts((prev) => {
            const next = prev.map((p) => (p.id === updatedPost.id ? data.post : p));
            setCachedData("/api/comunidad/posts", next);
            return next;
          });
          setToastState({
            title: "¡Publicación actualizada!",
            message: "Los cambios en tu publicación se guardaron correctamente.",
            type: "success",
          });
        }
      } else {
        const errData = await res.json().catch(() => null);
        setToastState({
          title: "Error al actualizar",
          message: errData?.message || "No se pudo actualizar la publicación.",
          type: "error",
        });
      }
    } catch (err) {
      console.error("Error updating community post:", err);
      setToastState({
        title: "Error de conexión",
        message: "Error al conectar con el servidor para actualizar.",
        type: "error",
      });
    }
  };

  const isProfileLoading = !currentUserProfile && loading;

  return (
    <div className="flex-1 w-full flex flex-col h-full overflow-visible">
      {/* Main 3-Column Layout Container (shadow-none) */}
      <div className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col lg:flex-row gap-6 lg:gap-7 h-full overflow-visible pt-4 pb-12 lg:py-6">

        {/* ========================================================================= */}
        {/* COLUMN 1 (LEFT): Current User Profile & Mi Red Card (Preserved)           */}
        {/* ========================================================================= */}
        <div className="hidden lg:flex w-[270px] flex-col gap-4 shrink-0 h-fit">
          {/* Card 1: Main Profile Card */}
          <div className="card-surface !p-0 overflow-hidden flex flex-col relative">
            {/* 1. Cover photo */}
            <div className="h-20 w-full relative bg-slate-100 shrink-0">
              {currentUserProfile?.cover_url ? (
                <img
                  src={currentUserProfile.cover_url}
                  alt="Cover"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-slate-200/90" />
              )}
            </div>

            {/* 2. Photo */}
            <div className="flex justify-center -mt-12 relative z-10">
              <div className="rounded-2xl overflow-hidden bg-white border-4 border-white shrink-0 flex items-center justify-center shadow-sm">
                <UserAvatar
                  src={currentUserProfile?.profile_picture_url}
                  alt={
                    currentUserProfile
                      ? `${currentUserProfile.first_name || ""} ${currentUserProfile.last_name || ""}`.trim() || "Usuario"
                      : "Usuario"
                  }
                  size="xl"
                />
              </div>
            </div>

            {/* Profile Details */}
            <div className="p-4 flex flex-col items-center text-center gap-3">
              {isProfileLoading ? (
                <div className="flex flex-col items-center gap-1.5 w-full py-0.5">
                  <Skeleton className="h-4 w-32 rounded-md" />
                  <Skeleton className="h-3 w-24 rounded-md" />
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1 w-full">
                  <h3
                    className="font-jakarta text-sm font-semibold text-slate-900 line-clamp-1 hover:text-slate-600 transition-colors cursor-pointer"
                    onClick={() => router.push("/perfil-usuario")}
                  >
                    {currentUserProfile
                      ? `${currentUserProfile.first_name || ""} ${currentUserProfile.last_name || ""}`.trim() ||
                      "Usuario sin nombre"
                      : "Usuario"}
                  </h3>
                  <p className="font-sans text-xs text-slate-500 font-medium truncate max-w-full">
                    {formatLocationDisplay(
                      currentUserProfile?.city && currentUserProfile?.country
                        ? `${currentUserProfile.city}, ${currentUserProfile.country}`
                        : currentUserProfile?.location || currentUserProfile?.city || currentUserProfile?.country
                    ) || "Montevideo, Uruguay"}
                  </p>
                </div>
              )}

              <Button
                variant="soft"
                size="sm"
                onClick={() => router.push("/perfil-usuario")}
                className="w-full"
              >
                Ir a mi perfil
              </Button>
            </div>
          </div>

          {/* Card 2: Mi Red (Quick connections preview) */}
          <div className="card-surface flex flex-col gap-3">
            <CardHeader title="Mi red" />

            {connectionsLoading ? (
              <div className="grid grid-cols-5 gap-2">
                {[...Array(10)].map((_, i) => (
                  <Skeleton key={i} className="w-full aspect-square rounded-xl" />
                ))}
              </div>
            ) : activeConnections.length === 0 ? (
              <p className="text-xs text-slate-400 py-2 text-center font-sans">
                Aún no tienes contactos en tu red.
              </p>
            ) : (
              <div className="grid grid-cols-5 gap-2">
                {activeConnections.slice(0, 15).map((conn: any) => (
                  <div
                    key={conn.user.id}
                    onClick={() => router.push(`/perfil/${(conn.user as any).slug || conn.user.id}?from=inicio`)}
                    className="relative group cursor-pointer"
                  >
                    <div className="w-full aspect-square rounded-xl overflow-hidden bg-slate-50 border border-slate-100 group-hover:border-slate-200 transition-colors duration-200 flex items-center justify-center">
                      {conn.user.avatar ? (
                        <img
                          src={conn.user.avatar}
                          alt={conn.user.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-4 h-4 text-slate-400" strokeWidth={1.75} />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {!connectionsLoading && followedSpecialists.some((item: any) => item?.user?.id) && (
              <div className="border-t border-slate-100 pt-3 flex flex-col gap-2">
                <span className="text-xs font-semibold text-slate-500 font-jakarta">
                  Especialistas que sigo
                </span>
                <div className="grid grid-cols-5 gap-2">
                  {followedSpecialists
                    .filter((item: any) => Boolean(item?.user?.id))
                    .slice(0, 10)
                    .map((item: any) => (
                    <div
                      key={item.user.id}
                      onClick={() => router.push(`/perfil/${(item.user as any).slug || item.user.id}?from=inicio`)}
                      className="relative group cursor-pointer"
                    >
                      <div className="w-full aspect-square rounded-xl overflow-hidden bg-slate-50 border border-slate-100 group-hover:border-slate-200 transition-colors duration-200 flex items-center justify-center">
                        {item.user.avatar ? (
                          <img
                            src={item.user.avatar}
                            alt={item.user.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <User className="w-4 h-4 text-slate-400" strokeWidth={1.75} />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <Button
              variant="soft"
              size="sm"
              onClick={() => router.push("/red")}
              className="w-full"
            >
              Ver mi red
            </Button>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* COLUMN 2 (CENTER): Community Announcements & Posts Feed                   */}
        {/* ========================================================================= */}
        <main className="flex-1 min-w-0 w-full max-w-2xl mx-auto lg:mx-0 flex flex-col gap-4">
          {/* Section Heading: Exact canonical in-app page title token */}
          <div className="shrink-0 pt-0.5">
            <h1 className="font-jakarta font-bold text-slate-900 tracking-tight text-xl sm:text-2xl m-0 leading-tight">
              Comunidad
            </h1>
          </div>

          {/* 1. Create Post Input (with mobile quick action square buttons) */}
          <div className="flex items-center gap-2 sm:gap-2.5 w-full">
            <div className="flex-1 min-w-0">
              <CreatePostCard
                currentUserProfile={currentUserProfile}
                onAddPost={handleAddPost}
              />
            </div>

            {/* Mobile & tablet quick actions: Mi red and Miembros */}
            <div className="flex lg:hidden items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => router.push("/red")}
                title="Mi red"
                aria-label="Mi red"
                className="w-11 h-11 rounded-xl border border-slate-200/90 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-700 transition-all cursor-pointer shadow-none active:scale-95"
              >
                <GraphStar className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => router.push("/inicio/miembros")}
                title="Miembros"
                aria-label="Miembros"
                className="w-11 h-11 rounded-xl border border-slate-200/90 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-700 transition-all cursor-pointer shadow-none active:scale-95"
              >
                <UserRoundGroup className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 2. Posts Stream & Embedded Carousels / Announcements */}
          <div className="flex flex-col gap-4">
            {postsLoading ? (
              <div className="flex flex-col gap-4">
                <PostCardSkeleton />
                <PostCardSkeleton />
              </div>
            ) : publicPosts.length === 0 ? (
              <div className="flex flex-col gap-4">
                <div className="lg:hidden">
                  <MobileMembersCarousel members={users} loading={loading} />
                </div>
                <UpcomingEventsCarousel events={events} loading={eventsLoading} />
                <LatestSpecialistsCarousel specialists={specialists} loading={specialistsLoading} />
                <RecentRecordingsCarousel recordings={recordings} loading={recordingsLoading} />
                <EmptyState
                  title="No hay publicaciones visibles aún"
                  description="Sé la primera persona en compartir una reflexión, pregunta o experiencia con la comunidad."
                />
              </div>
            ) : (
              (() => {
                const feedSlots: Record<number, React.ReactNode> = {
                  0: <UpcomingEventsCarousel events={events} loading={eventsLoading} />,
                  1: (
                    <>
                      <LatestSpecialistsCarousel specialists={specialists} loading={specialistsLoading} />
                      <FeedAnnouncementCard
                        title="Sé especialista en LUMINUS"
                        description="Comparte tu práctica, acompaña a personas de toda LATAM y forma parte de nuestra red de bienestar."
                        ctaLabel="Postularme como especialista"
                        ctaHref="/especialistas/unirme"
                        icon={HeartHandshake}
                        image="/Photos/Tres personas de pie sonriendo.png"
                        variant="specialist"
                      />
                    </>
                  ),
                  2: (
                    <>
                      <RecentRecordingsCarousel recordings={recordings} loading={recordingsLoading} />
                      <div className="lg:hidden">
                        <MobileMembersCarousel members={users} loading={loading} />
                      </div>
                    </>
                  ),
                  3: (
                    <>
                      <FeedAnnouncementCard
                        title="Suma tu espacio a LUMINUS"
                        description="¿Tienes un centro, consultorio o espacio? Cuéntanos de qué se trata para sumarlo a la red."
                        ctaLabel="Sumar espacio"
                        ctaHref="/contacto?motivo=espacios"
                        icon={HouseHeart}
                        image="/Photos/espacio.png"
                        variant="space"
                      />
                      <FeedAnnouncementCard
                        title="¿Quieres sugerir algo?"
                        description="Ponte en contacto con nosotros para compartir ideas, mejoras o propuestas para la comunidad."
                        ctaLabel="Escríbenos"
                        ctaHref="/contacto?motivo=comentarios"
                        variant="dark"
                      />
                    </>
                  ),
                };

                const trailingSlots = Object.entries(feedSlots)
                  .filter(([idx]) => Number(idx) >= publicPosts.length)
                  .map(([idx, node]) => <Fragment key={`slot-trailing-${idx}`}>{node}</Fragment>);

                return (
                  <>
                    {publicPosts.map((post, idx) => (
                      <Fragment key={post.id}>
                        <PostCard
                          post={post}
                          deferVideoPlayback
                          currentUserProfile={currentUserProfile}
                          onDeletePost={handleDeletePost}
                          onEditPost={handleEditPost}
                          onTogglePin={handleTogglePin}
                        />
                        {feedSlots[idx]}
                      </Fragment>
                    ))}
                    {trailingSlots}
                  </>
                );
              })()
            )}
          </div>
        </main>

        {/* ========================================================================= */}
        {/* COLUMN 3 (RIGHT): Latest 10 Community Members + 'Ver todos los miembros'  */}
        {/* ========================================================================= */}
        <aside className="hidden lg:flex w-[260px] xl:w-[290px] flex-col gap-4 shrink-0 h-fit">
          <RecentMembersCard
            members={users}
            loading={loading}
            onViewAllMembers={() => router.push("/inicio/miembros")}
          />
        </aside>
      </div>

      {/* Floating Notification Toast */}
      <Toast
        isOpen={Boolean(toastState)}
        onClose={() => setToastState(null)}
        title={toastState?.title || "Notificación"}
        message={toastState?.message || ""}
        type={toastState?.type || "success"}
        autoCloseMs={5000}
      />
    </div>
  );
}
