import { prisma } from "./db";
import { normalizeEvent } from "./eventUtils";

export { prisma };
export { extractYoutubeId, normalizeCategory, normalizeEvent, checkIsUpcoming } from "./eventUtils";

export async function getDbEvents(options?: { type?: "upcoming" | "past"; slug?: string; id?: string }) {
  try {
    if (options?.slug || options?.id) {
      const event = await prisma.event.findFirst({
        where: options.id
          ? { id: options.id }
          : { slug: options.slug },
      });
      return event ? normalizeEvent(event) : null;
    }

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    let where: Record<string, unknown> = {};

    if (options?.type === "upcoming") {
      where = {
        isUpcoming: true,
        OR: [
          { date: null },
          { date: { gte: startOfToday } },
        ],
      };
    } else if (options?.type === "past") {
      where = {
        OR: [
          { isUpcoming: false },
          {
            AND: [
              { date: { not: null } },
              { date: { lt: startOfToday } },
            ],
          },
        ],
      };
    }

    const events = await prisma.event.findMany({
      where,
      orderBy: { date: options?.type === "upcoming" ? "asc" : "desc" },
    });

    return events.map(normalizeEvent).filter(Boolean);
  } catch (error) {
    console.warn("[getDbEvents] Error querying Prisma events:", error);
    if (options?.slug || options?.id) {
      throw error;
    }
    return [];
  }
}
