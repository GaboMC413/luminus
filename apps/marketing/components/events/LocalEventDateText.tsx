"use client";

import { useEffect, useState } from "react";
import { formatEventDateTime } from "@/lib/eventDateUtils";

export function LocalEventDateText({
  date,
  timeText,
  fallback,
}: {
  date?: string | null;
  timeText?: string | null;
  fallback: string;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return <>{fallback}</>;
  }

  const dt = formatEventDateTime(date, timeText);
  const label = dt.relativeDay
    ? `${dt.relativeDay} · ${dt.timeString}`
    : dt.dayMonth
      ? `${dt.dayMonth} · ${dt.timeString}`
      : dt.timeString;

  return <>{label || fallback}</>;
}
