/**
 * Shared utility for resolving and formatting event dates & times across timezones.
 * Reference base timezone for events created in LUMINUS: America/Argentina/Buenos_Aires (GMT-3).
 */

const MONTH_NAMES_ES = [
  "ene", "feb", "mar", "abr", "may", "jun",
  "jul", "ago", "sep", "oct", "nov", "dic"
];

const FULL_MONTH_NAMES_ES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"
];

/**
 * Resolves an event's date and timeText into a single accurate UTC Date instance.
 */
export function resolveEventUtcDate(
  dateVal?: string | Date | null,
  timeText?: string | null
): Date | null {
  if (!dateVal) return null;
  const str = typeof dateVal === "string" ? dateVal.trim() : dateVal.toISOString();
  if (!str) return null;

  // Extract HH and MM from timeText if present
  let hh = "18";
  let mm = "00";
  if (timeText) {
    const timeMatch = String(timeText).match(/(\d{1,2}):(\d{2})/);
    if (timeMatch) {
      hh = timeMatch[1].padStart(2, "0");
      mm = timeMatch[2];
    }
  }

  // Check if dateVal is date-only or has the old noon/midnight placeholder
  const isNoonOrMidnight = /T(00:00:00|12:00:00)(\.000)?Z?$/i.test(str);
  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(str);

  if (isDateOnly || isNoonOrMidnight) {
    const ymd = str.substring(0, 10);
    // Interpret with Argentina/Uruguay timezone offset (-03:00)
    const d = new Date(`${ymd}T${hh}:${mm}:00-03:00`);
    return isNaN(d.getTime()) ? null : d;
  }

  const d = new Date(str);
  return isNaN(d.getTime()) ? null : d;
}

const DEFAULT_EVENT_TIMEZONE = "America/Argentina/Buenos_Aires";

/**
 * Returns a valid IANA timezone string or null if invalid/empty.
 */
export function resolveValidTimeZone(tz?: string | null): string | null {
  const trimmed = tz?.trim();
  if (!trimmed) return null;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: trimmed });
    return trimmed;
  } catch {
    return null;
  }
}

/**
 * Formats an event date & time converted to the visitor's local timezone (client-side)
 * or a specific target timezone (server-side for email generation).
 */
export function formatEventDateTime(
  dateVal?: string | Date | null,
  timeText?: string | null,
  targetTimezone?: string | null
) {
  const utcDate = resolveEventUtcDate(dateVal, timeText);
  if (!utcDate) {
    return {
      weekday: "",
      dayMonth: "",
      fullDate: "",
      relativeDay: null as "Hoy" | "Mañana" | null,
      tzLabel: "GMT-3",
      timeString: timeText ? timeText.replace(/\s*\([^)]*GMT[^)]*\)/gi, "").trim() : "18:00 hs",
      dateText: "Fecha a confirmar",
    };
  }

  let weekday = "";
  let dayNum = utcDate.getDate();
  let monthStr = MONTH_NAMES_ES[utcDate.getMonth()];
  let fullMonthStr = FULL_MONTH_NAMES_ES[utcDate.getMonth()];
  let hourMin = "18:00";
  let tzLabel = "GMT-3";
  let relativeDay: "Hoy" | "Mañana" | null = null;

  const validatedTargetTz = targetTimezone ? resolveValidTimeZone(targetTimezone) || DEFAULT_EVENT_TIMEZONE : null;

  try {
    const tzToUse =
      validatedTargetTz ||
      (typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : DEFAULT_EVENT_TIMEZONE);

    const dtf = new Intl.DateTimeFormat("es-ES", {
      weekday: "long",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone: tzToUse,
    });

    const parts = dtf.formatToParts(utcDate);
    const partMap: Record<string, string> = {};
    for (const p of parts) {
      partMap[p.type] = p.value;
    }

    const rawWk = partMap.weekday || "";
    weekday = rawWk.charAt(0).toUpperCase() + rawWk.slice(1);
    dayNum = parseInt(partMap.day || String(utcDate.getDate()), 10);
    monthStr = (partMap.month || "").replace(".", "").toLowerCase();
    hourMin = `${partMap.hour || "18"}:${partMap.minute || "00"}`;

    const fullMonthDtf = new Intl.DateTimeFormat("es-ES", {
      month: "long",
      timeZone: tzToUse,
    });
    const rawFullMonth = fullMonthDtf.format(utcDate);
    fullMonthStr = rawFullMonth.charAt(0).toUpperCase() + rawFullMonth.slice(1);

    const ymdFmt = new Intl.DateTimeFormat("en-CA", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      timeZone: tzToUse,
    });
    const eventYmd = ymdFmt.format(utcDate);
    const now = new Date();
    const todayYmd = ymdFmt.format(now);
    const tomorrowYmd = ymdFmt.format(new Date(now.getTime() + 24 * 60 * 60 * 1000));
    if (eventYmd === todayYmd) {
      relativeDay = "Hoy";
    } else if (eventYmd === tomorrowYmd) {
      relativeDay = "Mañana";
    }

    // Determine timezone offset label (kept separate for internal callers)
    if (!validatedTargetTz && typeof window !== "undefined") {
      const userOffset = utcDate.getTimezoneOffset(); // minutes
      if (userOffset === 180) {
        tzLabel = "GMT-3";
      } else {
        const diffHours = -Math.floor(userOffset / 60);
        const sign = diffHours >= 0 ? "+" : "";
        tzLabel = `GMT${sign}${diffHours}`;
      }
    } else if (validatedTargetTz) {
      const tzOffsetDate = new Date(utcDate.toLocaleString("en-US", { timeZone: validatedTargetTz }));
      const utcOffsetDate = new Date(utcDate.toLocaleString("en-US", { timeZone: "UTC" }));
      const diffHours = Math.round((tzOffsetDate.getTime() - utcOffsetDate.getTime()) / (1000 * 60 * 60));
      const sign = diffHours >= 0 ? "+" : "";
      tzLabel = `GMT${sign}${diffHours}`;
    }
  } catch {
    const weekdayRaw = utcDate.toLocaleDateString("es-ES", { weekday: "long" });
    weekday = weekdayRaw.charAt(0).toUpperCase() + weekdayRaw.slice(1);
    dayNum = utcDate.getDate();
    monthStr = MONTH_NAMES_ES[utcDate.getMonth()];
    fullMonthStr = FULL_MONTH_NAMES_ES[utcDate.getMonth()];
    hourMin = utcDate.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", hour12: false });
  }

  const timeString = `${hourMin} hs`;
  const dayMonth = `${dayNum} ${monthStr}`;
  const fullDate = relativeDay ?? `${weekday} ${dayNum} de ${fullMonthStr}`;
  const dateText = relativeDay
    ? `${relativeDay} · ${timeString}`
    : `${weekday} ${dayNum} de ${monthStr} · ${timeString}`;

  return {
    weekday,
    dayMonth,
    fullDate,
    relativeDay,
    tzLabel,
    day: dayNum,
    month: monthStr,
    timeString,
    dateText,
  };
}
