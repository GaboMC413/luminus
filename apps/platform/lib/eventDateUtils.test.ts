import { describe, expect, it, vi, afterEach } from "vitest";
import { formatEventDateTime } from "./eventDateUtils";

describe("formatEventDateTime", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("formats local time without GMT/UTC codes", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-10T12:00:00Z"));

    const dt = formatEventDateTime("2026-11-20", "18:00 hs (GMT-3)", "America/New_York");
    expect(dt.timeString).toBe("16:00 hs");
    expect(dt.relativeDay).toBeNull();
    expect(dt.dateText).toBe("Viernes 20 de nov · 16:00 hs");
    expect(dt.dateText).not.toContain("GMT");
  });

  it("uses Hoy and Mañana relative labels in the target timezone", () => {
    vi.useFakeTimers();
    // 2026-11-20 15:00 UTC -> 12:00 in America/Montevideo
    vi.setSystemTime(new Date("2026-11-20T15:00:00Z"));

    const today = formatEventDateTime("2026-11-20", "18:00 hs", "America/Montevideo");
    expect(today.relativeDay).toBe("Hoy");
    expect(today.dateText).toBe("Hoy · 18:00 hs");

    const tomorrow = formatEventDateTime("2026-11-21", "18:00 hs", "America/Montevideo");
    expect(tomorrow.relativeDay).toBe("Mañana");
    expect(tomorrow.dateText).toBe("Mañana · 18:00 hs");
  });
});
