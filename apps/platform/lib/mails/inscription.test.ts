import { describe, expect, it } from "vitest";
import {
  formatEventDateAndTime,
  renderEventRegistrationEmailHtml,
} from "./inscription";

describe("event inscription email timezone and button rendering", () => {
  it("converts event time to the user's timezone without GMT codes", () => {
    // 18:00 GMT-3 = 21:00 UTC -> 15:00 in America/Mexico_City (UTC-6 in Nov)
    const { formattedDate, formattedTime } = formatEventDateAndTime(
      "2026-11-20",
      "18:00 hs (GMT-3)",
      "America/Mexico_City"
    );

    expect(formattedDate).toBe("Viernes 20 de Noviembre");
    expect(formattedTime).toBe("15:00 hs");
    expect(formattedTime).not.toContain("GMT");
  });

  it("falls back to GMT-3 when userTimezone is missing or invalid", () => {
    const missing = formatEventDateAndTime("2026-11-20", "18:00 hs", null);
    const invalid = formatEventDateAndTime("2026-11-20", "18:00 hs", "Invalid/Zone");

    expect(missing.formattedTime).toBe("18:00 hs");
    expect(invalid.formattedTime).toBe("18:00 hs");
  });

  it("renders table-based buttons with explicit colors and user timezone in HTML", () => {
    const html = renderEventRegistrationEmailHtml({
      firstName: "Ana",
      eventTitle: "Taller de Respiración",
      eventDate: "2026-11-20",
      timeText: "18:00 hs",
      youtubeUrl: "https://www.youtube.com/watch?v=abc123",
      calendarUrl: "https://calendar.google.com/calendar/render?action=TEMPLATE",
      userTimezone: "Europe/Madrid",
      source: "web",
    });

    expect(html).toContain("22:00 hs");
    expect(html).not.toContain("GMT");
    expect(html).toContain('role="presentation"');
    expect(html).toContain('bgcolor="#000000"');
    expect(html).toContain("Unirse al evento");
    expect(html).toContain("Agregar a Google Calendar");
    expect(html).toContain("Ingresar a la plataforma");
  });
});
