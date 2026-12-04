import fs from "fs";
import path from "path";
import { prisma } from "@/lib/db";
import { withServerCache } from "@/lib/serverCache";
import { resolveEventUtcDate } from "@/lib/eventDateUtils";
import { serializePost } from "@/lib/community/posts";

export async function getSpecialistsDirectory(limit = 100) {
  return withServerCache(
    `specialists-directory:${limit}`,
    async () => {
      const profiles = await prisma.specialistProfile.findMany({
        where: {
          user: { status: "active", profile: { isOnboarded: true } },
        },
        select: {
          userId: true,
          specialty: true,
          title: true,
          selectedAreas: true,
          user: {
            select: {
              slug: true,
              profile: {
                select: {
                  fullName: true,
                  firstName: true,
                  lastName: true,
                  avatarUrl: true,
                  city: true,
                  country: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: limit,
      });

      return profiles.map((specialist) => {
        const profile = specialist.user.profile;
        const fallbackName = `${profile?.firstName || ""} ${profile?.lastName || ""}`.trim();
        const rawAreas = Array.isArray(specialist.selectedAreas)
          ? specialist.selectedAreas.filter(
              (item): item is string => typeof item === "string" && item.trim().length > 0
            )
          : [];
        return {
          id: specialist.userId,
          slug: specialist.user.slug || null,
          name: profile?.fullName || fallbackName || "Especialista LUMINUS",
          avatar: profile?.avatarUrl || "",
          city: profile?.city || "",
          country: profile?.country || "",
          specialty: specialist.specialty || "",
          title: specialist.title || specialist.specialty || "",
          areas: rawAreas,
        };
      });
    },
    { ttlMs: 60_000, tags: ["specialists"] }
  );
}

export async function getSpecialistApplicationStatus(userId: string) {
  const [user, specialistProfile, postulation] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { email: true },
    }),
    prisma.specialistProfile.findUnique({
      where: { userId },
      select: { createdAt: true },
    }),
    prisma.specialistPostulation.findFirst({
      where: { userId },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  if (specialistProfile) {
    return {
      hasApplication: true,
      status: "approved",
      createdAt: (postulation?.createdAt ?? specialistProfile.createdAt).toISOString(),
      email: user?.email || null,
    };
  }

  if (!postulation) {
    return {
      hasApplication: false,
      status: null,
      email: user?.email || null,
    };
  }

  let statusString = "pending_review";
  if (postulation.status === "accepted") {
    statusString = "approved";
  } else if (postulation.status === "declined") {
    statusString = "rejected";
  }

  return {
    hasApplication: true,
    status: statusString,
    createdAt: postulation.createdAt.toISOString(),
    email: user?.email || null,
  };
}

function serializeEventRow(event: any) {
  return {
    ...event,
    date: event.date instanceof Date ? event.date.toISOString() : event.date ?? null,
  };
}

export async function getPastEvents(limit?: number) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return withServerCache(
    `events-past:${limit ?? "all"}`,
    async () => {
      const dbPastEvents = await prisma.event.findMany({
        where: {
          OR: [
            { isUpcoming: false },
            {
              AND: [{ date: { not: null } }, { date: { lt: today } }],
            },
          ],
          AND: [
            {
              OR: [
                { youtubeId: { not: null } },
                { link: { contains: "youtube" } },
                { link: { contains: "youtu.be" } },
              ],
            },
          ],
        },
        orderBy: { date: "desc" },
        ...(typeof limit === "number" ? { take: limit } : {}),
        select: {
          id: true,
          slug: true,
          title: true,
          description: true,
          speakerName: true,
          speakerBio: true,
          category: true,
          coverUrl: true,
          date: true,
          timeText: true,
          location: true,
          link: true,
          youtubeId: true,
          isUpcoming: true,
        },
      });

      if (dbPastEvents && dbPastEvents.length > 0) {
        return dbPastEvents.map(serializeEventRow);
      }

      try {
        const possiblePaths = [
          path.join(process.cwd(), "apps", "marketing", "data", "youtube_videos.json"),
          path.join(process.cwd(), "data", "youtube_videos.json"),
          path.join(process.cwd(), "..", "marketing", "data", "youtube_videos.json"),
        ];
        for (const jsonPath of possiblePaths) {
          if (fs.existsSync(jsonPath)) {
            const fileData = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
            if (Array.isArray(fileData)) {
              const mapped = fileData.map((item: any) => ({
                id: item.youtube_id || item.id,
                slug: item.slug || null,
                title: item.title,
                description: item.description || "",
                speakerName: item.speaker_name || item.speakerName || null,
                speakerBio: item.speaker_bio || item.speakerBio || null,
                category: item.category || null,
                coverUrl: item.cover_url || item.coverUrl || null,
                date: item.date || null,
                timeText: item.timeText || item.publishTimeText || null,
                location: item.location || "YouTube",
                link:
                  item.link ||
                  (item.youtube_id ? `https://www.youtube.com/watch?v=${item.youtube_id}` : null),
                youtubeId: item.youtube_id || item.youtubeId || null,
                isUpcoming: false,
              }));
              return typeof limit === "number" ? mapped.slice(0, limit) : mapped;
            }
          }
        }
      } catch (fsErr) {
        console.warn("[platformData] Error reading fallback youtube_videos.json:", fsErr);
      }

      return [];
    },
    { ttlMs: 60_000, tags: ["events"] }
  );
}

export async function getUpcomingEvents(userEmail?: string | null) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const normalizedEmail = userEmail ? userEmail.toLowerCase().trim() : "";

  const [baseUpcomingEvents, userInscribedIds] = await Promise.all([
    withServerCache(
      "events-upcoming-base",
      () =>
        prisma.event.findMany({
          where: {
            isUpcoming: true,
            date: { gte: today },
          },
          orderBy: { date: "asc" },
          select: {
            id: true,
            slug: true,
            title: true,
            description: true,
            speakerName: true,
            speakerBio: true,
            category: true,
            coverUrl: true,
            date: true,
            timeText: true,
            location: true,
            link: true,
            youtubeId: true,
            isUpcoming: true,
          },
        }),
      { ttlMs: 60_000, tags: ["events"] }
    ),
    normalizedEmail
      ? prisma.eventInscription
          .findMany({
            where: {
              guest: { email: normalizedEmail },
              event: { isUpcoming: true, date: { gte: today } },
            },
            select: { eventId: true },
          })
          .then((rows) => new Set(rows.map((r) => r.eventId)))
      : Promise.resolve(new Set<string>()),
  ]);

  const nowMs = Date.now();
  return baseUpcomingEvents
    .filter((event) => {
      if (event.isUpcoming === false) return false;
      const utcDate = resolveEventUtcDate(event.date, event.timeText);
      return !utcDate || utcDate.getTime() >= nowMs;
    })
    .map((event) => ({
      ...serializeEventRow(event),
      isRegistered: userInscribedIds.has(event.id),
    }));
}

export async function getUserInscriptions(userEmail: string) {
  const inscriptions = await prisma.eventInscription.findMany({
    where: {
      guest: {
        email: userEmail.toLowerCase().trim(),
      },
    },
    orderBy: [{ event: { date: "desc" } }, { createdAt: "desc" }],
    select: {
      event: {
        select: {
          id: true,
          slug: true,
          title: true,
          description: true,
          speakerName: true,
          speakerBio: true,
          category: true,
          coverUrl: true,
          date: true,
          timeText: true,
          location: true,
          link: true,
          youtubeId: true,
          isUpcoming: true,
        },
      },
    },
  });

  return inscriptions.map((item) => ({
    ...serializeEventRow(item.event),
    isRegistered: true,
  }));
}

export async function getCommunityFeedPosts(userId: string, limit = 25) {
  const rawPosts = await withServerCache(
    `community-feed-posts:${limit}`,
    () =>
      prisma.communityPost.findMany({
        where: { status: "approved" },
        take: limit,
        include: {
          user: {
            select: {
              id: true,
              email: true,
              role: true,
              profile: {
                select: {
                  fullName: true,
                  firstName: true,
                  lastName: true,
                  avatarUrl: true,
                  profession: true,
                  city: true,
                  country: true,
                },
              },
            },
          },
          comments: {
            include: {
              user: {
                select: {
                  id: true,
                  email: true,
                  role: true,
                  profile: {
                    select: {
                      fullName: true,
                      firstName: true,
                      lastName: true,
                      avatarUrl: true,
                      profession: true,
                      city: true,
                      country: true,
                    },
                  },
                },
              },
            },
            orderBy: { createdAt: "asc" },
          },
          likes: {
            select: { userId: true },
          },
        },
        orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
      }),
    { ttlMs: 15_000, tags: ["community-posts"] }
  );

  return rawPosts.map((p) => serializePost(p, userId));
}

export async function getLatestCommunityMembers(userId: string, limit = 12) {
  const blockedConnections = await prisma.userConnection.findMany({
    where: {
      status: "blocked",
      OR: [{ requesterId: userId }, { recipientId: userId }],
    },
    select: { requesterId: true, recipientId: true },
  });

  const blockedUserIds = blockedConnections.map((conn) =>
    conn.requesterId === userId ? conn.recipientId : conn.requesterId
  );

  const users = await prisma.user.findMany({
    where: {
      id: { not: userId, notIn: blockedUserIds },
      status: "active",
      isGhost: false,
      profile: {
        isOnboarded: true,
        avatarUrl: { not: null, notIn: ["", " "] },
      },
    },
    take: limit,
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      slug: true,
      isGhost: true,
      profile: {
        select: {
          fullName: true,
          firstName: true,
          lastName: true,
          city: true,
          country: true,
          avatarUrl: true,
          profession: true,
        },
      },
      interests: {
        select: {
          interest: {
            select: {
              name: true,
              category: {
                select: {
                  id: true,
                  name: true,
                  icon: true,
                  iconFilled: true,
                  color: true,
                  bgColor: true,
                },
              },
            },
          },
        },
      },
    },
  });

  return users.map((user) => {
    const profile = user.profile ?? ({} as any);
    const fullName =
      profile.fullName || `${profile.firstName || ""} ${profile.lastName || ""}`.trim();

    const userCategoriesMap = new Map();
    (user.interests ?? []).forEach((row) => {
      const cat = row.interest?.category;
      if (cat && !userCategoriesMap.has(cat.id)) {
        userCategoriesMap.set(cat.id, {
          id: cat.id,
          name: cat.name,
          icon: cat.icon || "label",
          iconFilled: cat.iconFilled ?? true,
          color: cat.color || "#3B82F6",
          bgColor: cat.bgColor || "#DBEAFE",
        });
      }
    });

    return {
      id: user.id,
      slug: user.slug || null,
      name: fullName || "Usuario sin nombre",
      location:
        `${profile.city || ""}, ${profile.country || ""}`.replace(/^,\s*|,\s*$/, "").trim() ||
        "Ubicación no definida",
      avatar: profile.avatarUrl || "",
      interests: (user.interests ?? []).map((row) => row.interest.name),
      categories: Array.from(userCategoriesMap.values()),
      profession: profile.profession || "",
      isGhost: user.isGhost ?? false,
    };
  });
}

export async function getInicioUserSummary(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      slug: true,
      role: true,
      profile: {
        select: {
          firstName: true,
          lastName: true,
          fullName: true,
          avatarUrl: true,
          coverUrl: true,
          profession: true,
          city: true,
          country: true,
        },
      },
    },
  });
  if (!user) return null;
  const p = user.profile;
  return {
    role: user.role ?? "USER",
    id: user.id,
    slug: user.slug ?? null,
    first_name: p?.firstName ?? "",
    last_name: p?.lastName ?? "",
    full_name: p?.fullName ?? `${p?.firstName ?? ""} ${p?.lastName ?? ""}`.trim(),
    profile_picture_url: p?.avatarUrl ?? "",
    avatar_url: p?.avatarUrl ?? "",
    cover_url: p?.coverUrl ?? "",
    profession: p?.profession ?? "",
    city: p?.city ?? "",
    country: p?.country ?? "",
  };
}

export async function getInicioConnections(userId: string, limit = 15) {
  const connections = await prisma.userConnection.findMany({
    where: {
      status: "accepted",
      OR: [{ requesterId: userId }, { recipientId: userId }],
    },
    orderBy: { updatedAt: "desc" },
    take: limit,
    select: {
      id: true,
      status: true,
      requesterId: true,
      createdAt: true,
      updatedAt: true,
      requester: {
        select: {
          id: true,
          slug: true,
          profile: {
            select: {
              fullName: true,
              firstName: true,
              lastName: true,
              avatarUrl: true,
              profession: true,
              city: true,
              country: true,
            },
          },
          specialistProfile: {
            select: { specialty: true, title: true },
          },
        },
      },
      recipient: {
        select: {
          id: true,
          slug: true,
          profile: {
            select: {
              fullName: true,
              firstName: true,
              lastName: true,
              avatarUrl: true,
              profession: true,
              city: true,
              country: true,
            },
          },
          specialistProfile: {
            select: { specialty: true, title: true },
          },
        },
      },
    },
  });

  const seen = new Set<string>();
  const result: any[] = [];
  for (const conn of connections) {
    const other = conn.requesterId === userId ? conn.recipient : conn.requester;
    if (!other || seen.has(other.id)) continue;
    seen.add(other.id);
    const prof = other.profile;
    const fullName = prof?.fullName || `${prof?.firstName || ""} ${prof?.lastName || ""}`.trim();
    result.push({
      id: conn.id,
      status: conn.status,
      direction: conn.requesterId === userId ? "outgoing" : "incoming",
      user: {
        id: other.id,
        slug: other.slug || null,
        name: fullName || "Usuario sin nombre",
        avatar: prof?.avatarUrl || "",
        profession: prof?.profession || "",
        location: `${prof?.city || ""}, ${prof?.country || ""}`.replace(/^,\s*|,\s*$/, "").trim(),
        isSpecialist: Boolean(other.specialistProfile),
        specialty: other.specialistProfile?.specialty || other.specialistProfile?.title || "",
      },
      created_at: conn.createdAt.toISOString(),
      updated_at: conn.updatedAt.toISOString(),
    });
  }
  return result;
}

export async function getInicioFollowing(userId: string, limit = 10) {
  const rows = await prisma.userFollow.findMany({
    where: { followerId: userId },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true,
      createdAt: true,
      following: {
        select: {
          id: true,
          slug: true,
          profile: {
            select: {
              fullName: true,
              firstName: true,
              lastName: true,
              avatarUrl: true,
              profession: true,
              city: true,
              country: true,
            },
          },
          specialistProfile: {
            select: { specialty: true, title: true },
          },
        },
      },
    },
  });

  return rows.map((row) => {
    const u = row.following;
    const p = u.profile;
    const fullName = p?.fullName || `${p?.firstName || ""} ${p?.lastName || ""}`.trim();
    const createdIso = row.createdAt.toISOString();
    return {
      id: row.id,
      user: {
        id: u.id,
        slug: u.slug || null,
        name: fullName || "Usuario sin nombre",
        avatar: p?.avatarUrl || "",
        profession: p?.profession || "",
        location: `${p?.city || ""}, ${p?.country || ""}`.replace(/^,\s*|,\s*$/, "").trim(),
        isSpecialist: Boolean(u.specialistProfile),
        specialty: u.specialistProfile?.specialty || u.specialistProfile?.title || "",
        created_at: createdIso,
      },
      created_at: createdIso,
    };
  });
}
