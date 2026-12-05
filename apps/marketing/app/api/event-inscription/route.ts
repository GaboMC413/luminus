import { NextResponse } from "next/server";
import { resolveValidTimeZone } from "@/lib/eventDateUtils";
import { prisma } from "@/lib/db";
import { sendEventRegistrationEmail } from "@/lib/ses";
import { verifyTurnstileToken } from "@/lib/turnstile";

function getClientIp(req: Request): string | undefined {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || undefined;
  }
  return req.headers.get("x-real-ip")?.trim() || undefined;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      firstName,
      lastName,
      email,
      city,
      country,
      eventId,
      eventTitle,
      eventCoverUrl,
      eventDate,
      timeText,
      speakerName,
      youtubeUrl,
      eventSlug,
      isResend,
      turnstileToken,
      userTimezone,
    } = body || {};

    const turnstileResult = await verifyTurnstileToken(turnstileToken, getClientIp(req));
    if (!turnstileResult.success) {
      return NextResponse.json(
        { success: false, error: turnstileResult.error },
        { status: 400 }
      );
    }

    const cleanEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
    const cleanFirstName = typeof firstName === "string" ? firstName.trim() : "";
    const cleanLastName = typeof lastName === "string" ? lastName.trim() : "";

    if (!cleanEmail || (!cleanFirstName && !isResend)) {
      return NextResponse.json(
        { success: false, error: "Faltan campos obligatorios (email y nombre)." },
        { status: 400 }
      );
    }
    
    // Parse location into city and country only (never state)
    const explicitCountry = typeof country === "string" ? country.trim() : "";
    const rawLoc = body?.location || city;
    const parts = rawLoc ? String(rawLoc).split(",").map((p: string) => p.trim()).filter(Boolean) : [];
    const parsedCity = parts.length > 0 ? parts[0] : null;
    const parsedCountry = explicitCountry || (parts.length >= 2 ? parts[parts.length - 1] : null);

    // 1. Resolve Event ID and event details from DB
    let resolvedEventId: string | null = null;
    let dbEvent: any = null;

    if (eventId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(eventId)) {
      resolvedEventId = eventId;
    }

    try {
      if (resolvedEventId) {
        dbEvent = await prisma.event.findUnique({ where: { id: resolvedEventId } });
      }
      if (!dbEvent && (eventSlug || eventTitle)) {
        dbEvent = await prisma.event.findFirst({
          where: {
            OR: [
              ...(eventSlug ? [{ slug: String(eventSlug).trim() }] : []),
              ...(eventTitle ? [{ title: String(eventTitle).trim() }] : []),
            ],
          },
        });
        if (dbEvent) {
          resolvedEventId = dbEvent.id;
        }
      }
    } catch (findErr: any) {
      console.warn("[Event Lookup Error]:", findErr.message || findErr);
    }

    if (!dbEvent || !resolvedEventId) {
      return NextResponse.json(
        { success: false, error: "El evento solicitado no fue encontrado." },
        { status: 404 }
      );
    }

    // 2. Upsert EventGuest in Database (race-safe on concurrent requests)
    const validTimezone =
      typeof userTimezone === "string"
        ? resolveValidTimeZone(userTimezone.slice(0, 80))
        : null;
    let guest = null;
    try {
      const guestUpdateData = {
        ...(cleanFirstName ? { firstName: cleanFirstName } : {}),
        ...(cleanLastName ? { lastName: cleanLastName } : {}),
        ...(parsedCity ? { city: parsedCity } : {}),
        ...(parsedCountry ? { country: parsedCountry } : {}),
        ...(validTimezone ? { timezone: validTimezone } : {}),
        isGuest: true,
      };
      try {
        guest = await prisma.eventGuest.upsert({
          where: { email: cleanEmail },
          update: guestUpdateData,
          create: {
            email: cleanEmail,
            firstName: cleanFirstName || "Invitado",
            lastName: cleanLastName,
            city: parsedCity,
            country: parsedCountry,
            ...(validTimezone ? { timezone: validTimezone } : {}),
            isGuest: true,
          },
        });
      } catch (upsertErr: any) {
        if (upsertErr?.code === "P2002") {
          guest = await prisma.eventGuest.update({
            where: { email: cleanEmail },
            data: guestUpdateData,
          });
        } else {
          throw upsertErr;
        }
      }
    } catch (dbErr: any) {
      console.error("[Database EventGuest Error]:", dbErr.message || dbErr);
      return NextResponse.json(
        { success: false, error: "Error de base de datos al guardar los datos de la persona." },
        { status: 500 }
      );
    }

    // 3. Check & Upsert EventInscription (race-safe on concurrent requests)
    let alreadyRegistered = false;
    if (guest && resolvedEventId) {
      try {
        const existingInscription = await prisma.eventInscription.findUnique({
          where: {
            eventId_guestId: {
              eventId: resolvedEventId,
              guestId: guest.id,
            },
          },
        });

        if (existingInscription) {
          alreadyRegistered = true;
        } else {
          try {
            await prisma.eventInscription.create({
              data: {
                eventId: resolvedEventId,
                guestId: guest.id,
              },
            });
          } catch (createErr: any) {
            if (createErr?.code === "P2002") {
              alreadyRegistered = true;
            } else {
              throw createErr;
            }
          }
        }
      } catch (insErr: any) {
        console.error("[Database EventInscription Error]:", insErr.message || insErr);
        return NextResponse.json(
          { success: false, error: "Error de base de datos al vincular la inscripción." },
          { status: 500 }
        );
      }
    }

    // 4. Send confirmation email via AWS SES from eventos@luminuslatam.com
    // Always use trusted database event fields to prevent email content/link spoofing
    let emailStatus = "sent";

    let finalYoutubeUrl: string | undefined = undefined;
    if (dbEvent.youtubeId) {
      finalYoutubeUrl = `https://www.youtube.com/watch?v=${dbEvent.youtubeId}`;
    } else if (dbEvent.link && (dbEvent.link.includes("youtube") || dbEvent.link.includes("youtu.be"))) {
      finalYoutubeUrl = dbEvent.link;
    }

    try {
      console.log(`[SES START] Procesando envío de email para ${cleanEmail} (evento: ${dbEvent.title})...`);
      const emailRes = await sendEventRegistrationEmail({
        firstName: guest.firstName || cleanFirstName || "Invitado",
        lastName: guest.lastName || cleanLastName,
        email: cleanEmail,
        eventTitle: dbEvent.title,
        eventCoverUrl: dbEvent.coverUrl || null,
        eventDate: dbEvent.date ? dbEvent.date.toISOString() : null,
        timeText: dbEvent.timeText || null,
        speakerName: dbEvent.speakerName || null,
        youtubeUrl: finalYoutubeUrl,
        eventSlug: dbEvent.slug || null,
        location: dbEvent.location || "Estreno en YouTube",
        userTimezone: validTimezone,
        source: "web",
      });
      console.log(`[Event Registration Email Sent]: ${cleanEmail} (resend=${!!isResend}) MessageId:`, (emailRes as any)?.messageId || "local-preview");
    } catch (emailErr: unknown) {
      const { logServerError } = await import("@/lib/server-error");
      logServerError("[marketing/event-inscription] SES error", emailErr);
      emailStatus = "failed";
    }

    return NextResponse.json({
      success: true,
      alreadyRegistered,
      emailStatus,
    });
  } catch (err: unknown) {
    const { handleMarketingApiError } = await import("@/lib/server-error");
    return handleMarketingApiError(err, {
      context: "[marketing/event-inscription] POST",
      error: "Error al procesar la inscripción.",
    });
  }
}
