import { renderEmailLayout, LOGO_IMAGE_URL } from "./EmailLayout";
import { formatEventDateTime, resolveEventUtcDate, resolveValidTimeZone } from "../eventDateUtils";

export interface EventInscriptionEmailOptions {
  firstName?: string;
  eventTitle?: string;
  eventCoverUrl?: string | null;
  eventDate?: string | null;
  timeText?: string | null;
  speakerName?: string | null;
  youtubeUrl?: string | null;
  eventSlug?: string | null;
  location?: string | null;
  userTimezone?: string | null;
  source?: "platform" | "web";
  calendarUrl?: string | null;
}

const DEFAULT_EVENT_TIMEZONE = "America/Argentina/Buenos_Aires";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Resolves a direct event join/watch URL if provided.
 * Returns null when no link is configured yet (never fabricates a generic channel link).
 */
export function resolveDirectEventLink(rawUrl?: string | null): string | null {
  if (!rawUrl || !rawUrl.trim()) return null;
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  return `https://www.youtube.com/watch?v=${encodeURIComponent(trimmed)}`;
}

/**
 * Formats event date and time consistently in the target timezone (defaulting to GMT-3).
 */
export function formatEventDateAndTime(
  dateString?: string | null,
  timeText?: string | null,
  userTimezone?: string | null
): { formattedDate: string; formattedTime: string } {
  const targetTz = resolveValidTimeZone(userTimezone) || DEFAULT_EVENT_TIMEZONE;
  const dtFormatted = formatEventDateTime(dateString, timeText, targetTz);

  if (!dateString) {
    return {
      formattedDate: "Próximamente",
      formattedTime: dtFormatted.timeString,
    };
  }

  try {
    const utcDate = resolveEventUtcDate(dateString, timeText);
    if (utcDate && !isNaN(utcDate.getTime())) {
      const dtf = new Intl.DateTimeFormat("es-ES", {
        weekday: "long",
        day: "numeric",
        month: "long",
        timeZone: targetTz,
      });
      const parts = dtf.formatToParts(utcDate);
      const partMap: Record<string, string> = {};
      for (const p of parts) {
        partMap[p.type] = p.value;
      }
      const weekday = partMap.weekday || "";
      const day = partMap.day || String(utcDate.getDate());
      const month = partMap.month || "";
      const capitalizedWeekday = weekday.charAt(0).toUpperCase() + weekday.slice(1);
      const capitalizedMonth = month.charAt(0).toUpperCase() + month.slice(1);

      return {
        formattedDate: `${capitalizedWeekday} ${day} de ${capitalizedMonth}`,
        formattedTime: dtFormatted.timeString,
      };
    }
  } catch {
    // Fallback below
  }

  return {
    formattedDate: dateString,
    formattedTime: dtFormatted.timeString,
  };
}

function renderEmailButton(params: {
  href: string;
  label: string;
  variant: "primary" | "secondary" | "inverted";
  margin?: string;
}): string {
  const { href, label, variant, margin = "0 auto" } = params;
  const isSecondary = variant === "secondary";
  const isInverted = variant === "inverted";

  const bgColor = isSecondary || isInverted ? "#ffffff" : "#000000";
  const textColor = isSecondary ? "#0f172a" : isInverted ? "#000000" : "#ffffff";
  const borderStyle = isSecondary ? "border: 1px solid #cbd5e1;" : "border: 0;";
  const borderRadius = isSecondary ? "10px" : "12px";
  const padding = isSecondary ? "10px 20px" : "13px 28px";
  const fontSize = isSecondary ? "13px" : "15px";
  const fontWeight = isInverted ? "700" : "600";

  return `
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin: ${margin}; border-collapse: separate;">
      <tr>
        <td align="center" bgcolor="${bgColor}" style="background-color: ${bgColor}; border-radius: ${borderRadius}; ${borderStyle}">
          <a href="${href}" target="_blank" style="display: inline-block; padding: ${padding}; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size: ${fontSize}; font-weight: ${fontWeight}; line-height: 1.2; color: ${textColor}; text-decoration: none; border-radius: ${borderRadius};">
            <span style="color: ${textColor}; text-decoration: none;">${label}</span>
          </a>
        </td>
      </tr>
    </table>
  `;
}

function renderPlatformPromoBanner(): string {
  return `
    <!-- BANNER PLATAFORMA LUMINUS: IMAGEN ARRIBA EN FONDO GRIS + BLOQUE NEGRO ABAJO CON TEXTO BLANCO Y BOTÓN BLANCO PURO -->
    <div style="border-radius: 20px; overflow: hidden; margin-top: 36px;">
      <!-- Parte 1: Imagen arriba con fondo gris -->
      <div style="background-color: #f8fafc; padding: 28px 24px 0 24px; text-align: center;">
        <img 
          src="https://luminuslatam.com/Photos/Luminus%20app%20-%20buscar%20especialistas%20y%20comunidad.png" 
          alt="LUMINUS App" 
          style="width: 100%; max-width: 320px; height: auto; display: block; margin: 0 auto; border: 0; outline: none;" 
        />
      </div>
      
      <!-- Parte 2: Bloque negro abajo con texto blanco puro grande y botón blanco puro -->
      <div style="background-color: #000000; padding: 28px 24px 32px 24px; text-align: center; color: #ffffff !important;">
        <h3 style="font-size: 22px; font-weight: 700; color: #ffffff !important; margin: 0 0 10px 0; line-height: 1.3; text-align: center;">
          Conoce la plataforma de LUMINUS
        </h3>
        
        <p style="font-size: 15px; line-height: 1.6; color: #ffffff !important; margin: 0 auto 24px auto; max-width: 440px; text-align: center;">
          Un espacio para conectar con especialistas, acceder a contenidos y participar de nuevas experiencias pensadas para tu bienestar.
        </p>

        <div style="text-align: center;">
          ${renderEmailButton({
            href: "https://app.luminuslatam.com/",
            label: "Ingresar a la plataforma",
            variant: "inverted",
          })}
        </div>
      </div>
    </div>
  `;
}

function renderEventCardHtml(params: {
  eventTitle: string;
  speakerName?: string | null;
  formattedDate: string;
  formattedTime: string;
  eventLocation: string;
  coverImageUrl: string;
  directLink: string | null;
  isPlatformUser: boolean;
  showPendingNotice: boolean;
  calendarUrl?: string | null;
}): string {
  const {
    eventTitle,
    speakerName,
    formattedDate,
    formattedTime,
    eventLocation,
    coverImageUrl,
    directLink,
    isPlatformUser,
    showPendingNotice,
    calendarUrl,
  } = params;

  const safeTitle = escapeHtml(eventTitle);
  const safeSpeaker = speakerName ? escapeHtml(speakerName) : "";
  const safeDate = escapeHtml(formattedDate);
  const safeTime = escapeHtml(formattedTime);
  const safeLocation = escapeHtml(eventLocation);
  const safeCoverUrl = coverImageUrl ? escapeHtml(coverImageUrl) : "";
  const safeDirectLink = directLink ? escapeHtml(directLink) : "";
  const safeCalendarUrl = calendarUrl ? escapeHtml(calendarUrl) : "";

  const coverHtml = safeCoverUrl
    ? safeDirectLink
      ? `<a href="${safeDirectLink}" target="_blank" style="display: block; border: 0; outline: none; text-decoration: none;"><img src="${safeCoverUrl}" alt="${safeTitle}" style="width: 100%; max-height: 320px; object-fit: cover; display: block; border: 0; outline: none;" /></a>`
      : `<img src="${safeCoverUrl}" alt="${safeTitle}" style="width: 100%; max-height: 320px; object-fit: cover; display: block; border: 0; outline: none;" />`
    : "";

  const actionHtml = safeDirectLink
    ? renderEmailButton({
        href: safeDirectLink,
        label: "Unirse al evento",
        variant: "primary",
      })
    : showPendingNotice
      ? `<p style="font-size: 14px; line-height: 1.5; color: #475569 !important; margin: 0; text-align: center;">
          El enlace de acceso se habilitará antes del comienzo y te lo enviaremos por email.${
            isPlatformUser ? " También podrás verlo en Mis inscripciones." : ""
          }
        </p>`
      : "";

  return `
    <!-- Official Event Card: #f8fafc, border-radius 20px, aligned with modal summary card -->
    <div style="background-color: #f8fafc; border-radius: 20px; overflow: hidden; text-align: center; margin-bottom: ${isPlatformUser ? "0" : "36px"}; border: 0;">
      ${coverHtml}
      
      <div style="padding: 24px; text-align: center;">
        <h3 style="font-size: 20px; font-weight: 700; line-height: 1.3; color: #0f172a !important; margin: 0 0 6px 0; text-align: center;">
          ${safeTitle}
        </h3>
        
        ${safeSpeaker ? `<p style="font-size: 15px; font-weight: 600; color: #334155 !important; margin: 0; text-align: center;">Con ${safeSpeaker}</p>` : ""}
        
        <div style="margin: 16px 0 ${actionHtml ? "22px" : "0"} 0; text-align: center;">
          <p style="margin: 0; font-size: 14px; font-weight: 600; color: #334155 !important; text-align: center;">
            ${safeDate}
          </p>
          <p style="margin: 4px 0 0 0; font-size: 18px; font-weight: 700; color: #0f172a !important; text-align: center;">
            ${safeTime}
          </p>
          <p style="margin: 4px 0 0 0; font-size: 13px; font-weight: 500; color: #64748b !important; text-align: center;">
            ${safeLocation}
          </p>
        </div>
        
        ${actionHtml}
        ${
          safeCalendarUrl
            ? renderEmailButton({
                href: safeCalendarUrl,
                label: "Agregar a Google Calendar",
                variant: "secondary",
                margin: actionHtml ? "14px auto 0 auto" : "0 auto",
              })
            : ""
        }
      </div>
    </div>
  `;
}

export function renderEventRegistrationEmailHtml(data: EventInscriptionEmailOptions): string {
  const firstName = escapeHtml(data.firstName || "Usuario");
  const eventTitle = data.eventTitle || "Evento de Bienestar LUMINUS";
  const safeEventTitle = escapeHtml(eventTitle);
  const { formattedDate, formattedTime } = formatEventDateAndTime(
    data.eventDate,
    data.timeText,
    data.userTimezone
  );
  const eventLocation = data.location || "Evento online";
  const directLink = resolveDirectEventLink(data.youtubeUrl);
  const coverImageUrl = data.eventCoverUrl || LOGO_IMAGE_URL;
  const isPlatformUser = data.source === "platform";

  const contentHtml = `
    <h1 style="font-size: 22px; font-weight: 700; letter-spacing: -0.02em; margin: 0 0 16px 0; color: #000000 !important; text-align: center;">
      ¡Hola ${firstName}!
    </h1>

    <p style="font-size: 16px; line-height: 1.6; color: #000000 !important; font-weight: 500; margin: 0 0 24px 0; text-align: center;">
      Tu inscripción a <strong style="color: #000000 !important;">${safeEventTitle}</strong> está confirmada.
    </p>

    ${renderEventCardHtml({
      eventTitle,
      speakerName: data.speakerName,
      formattedDate,
      formattedTime,
      eventLocation,
      coverImageUrl,
      directLink,
      isPlatformUser,
      showPendingNotice: true,
      calendarUrl: data.calendarUrl,
    })}

    ${isPlatformUser ? "" : renderPlatformPromoBanner()}
  `;

  return renderEmailLayout({
    title: `Confirmación de inscripción: ${safeEventTitle}`,
    preheader: `${escapeHtml(formattedDate)} • ${escapeHtml(formattedTime)}`,
    contentHtml,
    alignCenter: true,
  });
}

export function renderEventLiveEmailHtml(data: EventInscriptionEmailOptions): string {
  const firstName = escapeHtml(data.firstName || "Usuario");
  const eventTitle = data.eventTitle || "Evento de Bienestar LUMINUS";
  const safeEventTitle = escapeHtml(eventTitle);
  const safeSpeakerName = data.speakerName ? escapeHtml(data.speakerName) : "";
  const { formattedDate, formattedTime } = formatEventDateAndTime(
    data.eventDate,
    data.timeText,
    data.userTimezone
  );
  const eventLocation = data.location || "Evento online";
  const directLink = resolveDirectEventLink(data.youtubeUrl);
  const coverImageUrl = data.eventCoverUrl || LOGO_IMAGE_URL;
  const isPlatformUser = data.source === "platform";

  const contentHtml = `
    <h1 style="font-size: 22px; font-weight: 700; letter-spacing: -0.02em; margin: 0 0 16px 0; color: #000000 !important; text-align: center;">
      ¡Hola ${firstName}!
    </h1>

    <p style="font-size: 16px; line-height: 1.6; color: #000000 !important; font-weight: 500; margin: 0 0 24px 0; text-align: center;">
      <strong style="color: #000000 !important;">${safeEventTitle}</strong>${safeSpeakerName ? `, con ${safeSpeakerName},` : ""} ya está disponible para que te unas.
    </p>

    ${renderEventCardHtml({
      eventTitle,
      speakerName: data.speakerName,
      formattedDate,
      formattedTime,
      eventLocation,
      coverImageUrl,
      directLink,
      isPlatformUser,
      showPendingNotice: false,
    })}

    ${isPlatformUser ? "" : renderPlatformPromoBanner()}
  `;

  return renderEmailLayout({
    title: `Ya puedes unirte: ${safeEventTitle}`,
    preheader: `${escapeHtml(formattedDate)} • ${escapeHtml(formattedTime)}`,
    contentHtml,
    alignCenter: true,
  });
}

export function renderEventReminderEmailHtml(data: EventInscriptionEmailOptions): string {
  const firstName = escapeHtml(data.firstName || "Usuario");
  const eventTitle = data.eventTitle || "Evento de Bienestar LUMINUS";
  const safeEventTitle = escapeHtml(eventTitle);
  const safeSpeakerName = data.speakerName ? escapeHtml(data.speakerName) : "";
  const { formattedDate, formattedTime } = formatEventDateAndTime(
    data.eventDate,
    data.timeText,
    data.userTimezone
  );
  const eventLocation = data.location || "Evento online";
  const directLink = resolveDirectEventLink(data.youtubeUrl);
  const coverImageUrl = data.eventCoverUrl || LOGO_IMAGE_URL;
  const isPlatformUser = data.source === "platform";

  const contentHtml = `
    <h1 style="font-size: 22px; font-weight: 700; letter-spacing: -0.02em; margin: 0 0 16px 0; color: #000000 !important; text-align: center;">
      ¡Hola ${firstName}!
    </h1>

    <p style="font-size: 16px; line-height: 1.6; color: #000000 !important; font-weight: 500; margin: 0 0 24px 0; text-align: center;">
      <strong style="color: #000000 !important;">${safeEventTitle}</strong>${safeSpeakerName ? `, con ${safeSpeakerName},` : ""} comienza en <strong style="color: #000000 !important;">10 minutos</strong>.
    </p>

    ${renderEventCardHtml({
      eventTitle,
      speakerName: data.speakerName,
      formattedDate,
      formattedTime,
      eventLocation,
      coverImageUrl,
      directLink,
      isPlatformUser,
      showPendingNotice: !directLink,
    })}

    ${isPlatformUser ? "" : renderPlatformPromoBanner()}
  `;

  return renderEmailLayout({
    title: `Comienza en 10 minutos: ${safeEventTitle}`,
    preheader: `${escapeHtml(formattedDate)} • ${escapeHtml(formattedTime)}`,
    contentHtml,
    alignCenter: true,
  });
}
