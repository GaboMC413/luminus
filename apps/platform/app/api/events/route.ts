import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentSession } from "@/lib/auth/session";
import { sendEventRegistrationEmail } from "@/lib/mails/sender";
import { withServerCache } from "@/lib/serverCache";
import { resolveEventUtcDate, resolveValidTimeZone } from "@/lib/eventDateUtils";
import fs from "fs";
import path from "path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type");

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const session = await getCurrentSession();
    let userEmail = session?.email || "";
    if (!userEmail && session?.userId) {
      const user = await prisma.user.findUnique({
        where: { id: session.userId },
        select: { email: true },
      });
      userEmail = user?.email || "";
    }

    if (type === "inscriptions") {
      if (!session?.userId || !userEmail) {
        return NextResponse.json({ events: [], error: "No autorizado." }, { status: 401 });
      }

      const inscriptions = await prisma.eventInscription.findMany({
        where: {
          guest: {
            email: userEmail.toLowerCase().trim(),
          },
        },
        orderBy: [
          { event: { date: "desc" } },
          { createdAt: "desc" },
        ],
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

      const inscribedEvents = inscriptions.map((item) => ({
        ...item.event,
        isRegistered: true,
      }));

      return NextResponse.json({ events: inscribedEvents });
    }

    if (type === "past") {
      const pastEvents = await withServerCache(
        "events-past",
        async () => {
          let dbPastEvents: any[] = await prisma.event.findMany({
            where: {
              OR: [
                { isUpcoming: false },
                {
                  AND: [
                    { date: { not: null } },
                    { date: { lt: today } },
                  ],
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

          if (!dbPastEvents || dbPastEvents.length === 0) {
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
                    dbPastEvents = fileData.map((item: any) => ({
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
                      link: item.link || (item.youtube_id ? `https://www.youtube.com/watch?v=${item.youtube_id}` : null),
                      youtubeId: item.youtube_id || item.youtubeId || null,
                      isUpcoming: false,
                    }));
                    break;
                  }
                }
              }
            } catch (fsErr) {
              console.warn("[Platform /api/events] Error reading fallback youtube_videos.json:", fsErr);
            }
          }

          return dbPastEvents || [];
        },
        { ttlMs: 60_000, tags: ["events"] }
      );

      return NextResponse.json({ events: pastEvents });
    }

    // Default: Only return active upcoming events whose date is today or in the future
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
      userEmail
        ? prisma.eventInscription
            .findMany({
              where: {
                guest: { email: userEmail.toLowerCase().trim() },
                event: { isUpcoming: true, date: { gte: today } },
              },
              select: { eventId: true },
            })
            .then((rows) => new Set(rows.map((r) => r.eventId)))
        : Promise.resolve(new Set<string>()),
    ]);

    const nowMs = Date.now();
    const formattedEvents = baseUpcomingEvents
      .filter((event) => {
        if (event.isUpcoming === false) return false;
        const utcDate = resolveEventUtcDate(event.date, event.timeText);
        return !utcDate || utcDate.getTime() >= nowMs;
      })
      .map((event) => ({
        ...event,
        isRegistered: userInscribedIds.has(event.id),
      }));

    return NextResponse.json({ events: formattedEvents });
  } catch (error: any) {
    console.error("[Platform /api/events Error]:", error);
    return NextResponse.json({ events: [], error: "Error al obtener eventos." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getCurrentSession();
    if (!session?.userId) {
      return NextResponse.json({ error: "No autorizado. Inicia sesión." }, { status: 401 });
    }

    const body = await request.json();
    const { eventId, userTimezone } = body || {};

    if (!eventId) {
      return NextResponse.json({ error: "Falta el ID del evento." }, { status: 400 });
    }

    const [user, event] = await Promise.all([
      prisma.user.findUnique({
        where: { id: session.userId },
        include: { profile: true },
      }),
      prisma.event.findUnique({
        where: { id: eventId },
      }),
    ]);

    if (!user || !user.email) {
      return NextResponse.json({ error: "Usuario no encontrado." }, { status: 404 });
    }

    if (!event) {
      return NextResponse.json({ error: "Evento no encontrado." }, { status: 404 });
    }

    const eventStartUtc = resolveEventUtcDate(event.date, event.timeText);
    if (event.isUpcoming === false || (eventStartUtc !== null && eventStartUtc.getTime() < Date.now())) {
      return NextResponse.json(
        { error: "No es posible inscribirse a una actividad que ya finalizó." },
        { status: 400 }
      );
    }

    const cleanEmail = user.email.toLowerCase().trim();
    const firstName = user.profile?.firstName || user.email.split("@")[0] || "Invitado";
    const lastName = user.profile?.lastName || undefined;
    const city = user.profile?.city || undefined;
    const country = user.profile?.country || undefined;
    const validTimezone =
      typeof userTimezone === "string"
        ? resolveValidTimeZone(userTimezone.slice(0, 80))
        : null;

    // Upsert EventGuest
    const guest = await prisma.eventGuest.upsert({
      where: { email: cleanEmail },
      update: {
        firstName,
        lastName,
        city,
        country,
        ...(validTimezone ? { timezone: validTimezone } : {}),
      },
      create: {
        email: cleanEmail,
        firstName,
        lastName,
        city,
        country,
        ...(validTimezone ? { timezone: validTimezone } : {}),
        isGuest: false,
      },
    });

    // Check existing inscription
    const existingInscription = await prisma.eventInscription.findUnique({
      where: {
        eventId_guestId: {
          eventId: event.id,
          guestId: guest.id,
        },
      },
    });

    if (existingInscription) {
      return NextResponse.json({
        success: true,
        alreadyRegistered: true,
        message: "Ya estás inscripto a este evento.",
      });
    }

    // Create inscription
    await prisma.eventInscription.create({
      data: {
        eventId: event.id,
        guestId: guest.id,
      },
    });

    // Send confirmation email asynchronously
    sendEventRegistrationEmail(cleanEmail, {
      firstName,
      eventTitle: event.title,
      eventCoverUrl: event.coverUrl,
      eventDate: event.date ? event.date.toISOString() : null,
      timeText: event.timeText,
      speakerName: event.speakerName,
      youtubeUrl: event.link || (event.youtubeId ? `https://www.youtube.com/watch?v=${event.youtubeId}` : null),
      eventSlug: event.slug,
      location: event.location || "Estreno en YouTube",
      userTimezone: validTimezone,
      source: "platform",
    }).catch((err) => {
      console.warn("[Async sendEventRegistrationEmail error]:", err);
    });

    return NextResponse.json({
      success: true,
      message: "¡Te has inscripto con éxito al evento!",
    });
  } catch (error: any) {
    console.error("[Platform Inscribe Event Error]:", error);
    return NextResponse.json(
      { error: "Error al inscribirse al evento." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getCurrentSession();
    if (!session?.userId) {
      return NextResponse.json({ error: "No autorizado. Inicia sesión." }, { status: 401 });
    }

    const body = await request.json();
    const { eventId, userTimezone } = body || {};

    if (!eventId) {
      return NextResponse.json({ error: "Falta el ID del evento." }, { status: 400 });
    }

    const [user, event] = await Promise.all([
      prisma.user.findUnique({
        where: { id: session.userId },
        select: { email: true },
      }),
      prisma.event.findUnique({
        where: { id: eventId },
        select: { id: true, isUpcoming: true, date: true, timeText: true },
      }),
    ]);

    if (!user?.email) {
      return NextResponse.json({ error: "Usuario no encontrado." }, { status: 404 });
    }

    if (!event) {
      return NextResponse.json({ error: "Evento no encontrado." }, { status: 404 });
    }

    const eventStartUtc = resolveEventUtcDate(event.date, event.timeText);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const isPast =
      event.isUpcoming === false ||
      (eventStartUtc !== null && eventStartUtc.getTime() < Date.now()) ||
      (event.date !== null && event.date < today);

    if (isPast) {
      return NextResponse.json(
        { error: "No se puede cancelar la inscripción de una actividad finalizada." },
        { status: 400 }
      );
    }

    const cleanEmail = user.email.toLowerCase().trim();
    const guest = await prisma.eventGuest.findUnique({
      where: { email: cleanEmail },
      select: { id: true },
    });

    if (guest) {
      await prisma.eventInscription.deleteMany({
        where: {
          eventId: event.id,
          guestId: guest.id,
        },
      });
    }

    return NextResponse.json({
      success: true,
      message: "Tu inscripción ha sido cancelada.",
    });
  } catch (error: any) {
    console.error("[Platform Cancel Event Inscription Error]:", error);
    return NextResponse.json(
      { error: "Error al cancelar la inscripción." },
      { status: 500 }
    );
  }
}
