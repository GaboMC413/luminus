import { Prisma, MarketingContactStatus, MarketingCampaignStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  AudienceBuilderCatalog,
  AudienceFilters,
  CampaignMetricsSummary,
  CampaignSendLogDTO,
  MarketingAudienceDTO,
  MarketingCampaignDTO,
  MarketingContactDTO,
  MarketingDashboardSummary,
} from "./types";
import { normalizeEmail, syncPreheaderHtml } from "./templates";
import { reconcileMarketingContactsFromDb } from "./reconcile";

const SYSTEM_EMAIL = "info@luminuslatam.com";

export function parseAudienceFilters(raw: unknown): AudienceFilters {
  if (!raw || typeof raw !== "object") return {};
  const obj = raw as Record<string, unknown>;
  const asArr = (val: unknown) => {
    if (!Array.isArray(val)) return undefined;
    const cleaned = Array.from(new Set(val.map((v) => String(v).trim()).filter(Boolean)));
    return cleaned.length > 0 ? cleaned : undefined;
  };
  const asDateStr = (val: unknown) =>
    typeof val === "string" && val.trim() && !Number.isNaN(Date.parse(val.trim()))
      ? val.trim()
      : undefined;

  const registrationStatus =
    obj.registrationStatus === "REGISTERED" || obj.registrationStatus === "NOT_REGISTERED"
      ? obj.registrationStatus
      : "ALL";

  const onboardingStatus =
    obj.onboardingStatus === "ONBOARDED" || obj.onboardingStatus === "INCOMPLETE"
      ? obj.onboardingStatus
      : "ALL";

  const userTier =
    obj.userTier === "FREE" || obj.userTier === "MECENAS" ? obj.userTier : "ALL";

  let specialistRole: AudienceFilters["specialistRole"] =
    obj.specialistRole === "SPECIALIST" ||
    obj.specialistRole === "NON_SPECIALIST" ||
    obj.specialistRole === "POSTULATION_PENDING"
      ? obj.specialistRole
      : "ALL";
  if (specialistRole === "ALL" && typeof obj.isSpecialist === "boolean") {
    specialistRole = obj.isSpecialist ? "SPECIALIST" : "NON_SPECIALIST";
  }

  let eventParticipation: AudienceFilters["eventParticipation"] =
    obj.eventParticipation === "ANY_EVENT" ||
    obj.eventParticipation === "UPCOMING_EVENTS" ||
    obj.eventParticipation === "PAST_EVENTS" ||
    obj.eventParticipation === "SPECIFIC_EVENTS" ||
    obj.eventParticipation === "NO_EVENTS"
      ? obj.eventParticipation
      : "ALL";

  let includeEventIds = asArr(obj.includeEventIds);
  if (
    eventParticipation === "ALL" &&
    typeof obj.eventId === "string" &&
    obj.eventId.trim()
  ) {
    eventParticipation = "SPECIFIC_EVENTS";
    includeEventIds = [obj.eventId.trim()];
  }

  const eventAttendance =
    obj.eventAttendance === "ATTENDED" || obj.eventAttendance === "NO_SHOW"
      ? obj.eventAttendance
      : "ALL";

  const engagement =
    obj.engagement === "OPENED_ANY" ||
    obj.engagement === "CLICKED_ANY" ||
    obj.engagement === "NEVER_OPENED"
      ? obj.engagement
      : "ALL";

  return {
    registrationStatus,
    onboardingStatus,
    userTier,
    specialistRole,
    interestCategoryIds: asArr(obj.interestCategoryIds),
    eventParticipation,
    includeEventIds,
    excludeEventIds: asArr(obj.excludeEventIds),
    eventAttendance,
    countries: asArr(obj.countries),
    cities: asArr(obj.cities),
    professions: asArr(obj.professions),
    sources: asArr(obj.sources),
    tags: asArr(obj.tags),
    excludeTags: asArr(obj.excludeTags),
    engagement,
    createdAfter: asDateStr(obj.createdAfter),
    createdBefore: asDateStr(obj.createdBefore),
  };
}

/**
 * Builds the exact Prisma `MarketingContactWhereInput` for an audience's filters.
 * Shared across audience count, audience member preview, and campaign batch dispatch.
 */
export async function buildAudienceContactWhere(
  filters: AudienceFilters,
  options?: { activeOnly?: boolean }
): Promise<Prisma.MarketingContactWhereInput> {
  const andConditions: Prisma.MarketingContactWhereInput[] = [
    { email: { not: SYSTEM_EMAIL } },
  ];

  if (options?.activeOnly !== false) {
    andConditions.push({ status: "ACTIVE" });
  }

  // 1. Platform Registration
  if (filters.registrationStatus === "REGISTERED") {
    andConditions.push({ userId: { not: null } });
  } else if (filters.registrationStatus === "NOT_REGISTERED") {
    andConditions.push({ userId: null });
  }

  // 2. Onboarding, Tier, Specialist Role & Interests
  if (filters.onboardingStatus === "ONBOARDED") {
    const onboardedProfiles = await prisma.userProfile.findMany({
      where: { isOnboarded: true },
      select: { userId: true },
    });
    const ids = onboardedProfiles.map((p) => p.userId);
    andConditions.push({
      userId: { in: ids.length > 0 ? ids : ["00000000-0000-0000-0000-000000000000"] },
    });
  } else if (filters.onboardingStatus === "INCOMPLETE") {
    const onboardedProfiles = await prisma.userProfile.findMany({
      where: { isOnboarded: true },
      select: { userId: true },
    });
    const onboardedIds = onboardedProfiles.map((p) => p.userId);
    andConditions.push({
      userId: onboardedIds.length > 0 ? { not: null, notIn: onboardedIds } : { not: null },
    });
  }

  if (filters.userTier && filters.userTier !== "ALL") {
    const users = await prisma.user.findMany({
      where: {
        status: "active",
        isGhost: false,
        closedAt: null,
        tier: filters.userTier as any,
      },
      select: { id: true },
    });
    const ids = users.map((u) => u.id);
    andConditions.push({
      userId: { in: ids.length > 0 ? ids : ["00000000-0000-0000-0000-000000000000"] },
    });
  }

  if (filters.specialistRole === "SPECIALIST") {
    const specs = await prisma.specialistProfile.findMany({
      select: { userId: true },
    });
    const ids = specs.map((s) => s.userId);
    andConditions.push({
      userId: { in: ids.length > 0 ? ids : ["00000000-0000-0000-0000-000000000000"] },
    });
  } else if (filters.specialistRole === "NON_SPECIALIST") {
    const specs = await prisma.specialistProfile.findMany({
      select: { userId: true },
    });
    const specIds = specs.map((s) => s.userId);
    andConditions.push({
      userId: specIds.length > 0 ? { not: null, notIn: specIds } : { not: null },
    });
  } else if (filters.specialistRole === "POSTULATION_PENDING") {
    const pending = await prisma.specialistPostulation.findMany({
      where: { status: "pending" },
      select: { userId: true },
    });
    const ids = pending.map((p) => p.userId);
    andConditions.push({
      userId: { in: ids.length > 0 ? ids : ["00000000-0000-0000-0000-000000000000"] },
    });
  }

  if (filters.interestCategoryIds && filters.interestCategoryIds.length > 0) {
    const userInterests = await prisma.userInterest.findMany({
      where: {
        interest: {
          categoryId: { in: filters.interestCategoryIds },
        },
      },
      select: { userId: true },
      distinct: ["userId"],
    });
    const ids = userInterests.map((ui) => ui.userId);
    andConditions.push({
      userId: { in: ids.length > 0 ? ids : ["00000000-0000-0000-0000-000000000000"] },
    });
  }

  // 3. Event Participation
  const attendanceWhere: Prisma.EventInscriptionWhereInput =
    filters.eventAttendance === "ATTENDED"
      ? { attended: true }
      : filters.eventAttendance === "NO_SHOW"
      ? { attended: false }
      : {};

  if (filters.eventParticipation && filters.eventParticipation !== "ALL") {
    if (filters.eventParticipation === "NO_EVENTS") {
      const allInscriptions = await prisma.eventInscription.findMany({
        select: { guest: { select: { email: true } } },
      });
      const eventEmails = Array.from(
        new Set(allInscriptions.map((i) => normalizeEmail(i.guest.email)).filter(Boolean))
      );
      if (eventEmails.length > 0) {
        andConditions.push({ email: { notIn: eventEmails } });
      }
    } else {
      const eventWhere: Prisma.EventInscriptionWhereInput = {
        ...attendanceWhere,
        guest: { marketingConsent: true },
      };

      if (filters.eventParticipation === "UPCOMING_EVENTS") {
        eventWhere.event = { isUpcoming: true };
      } else if (filters.eventParticipation === "PAST_EVENTS") {
        eventWhere.event = { isUpcoming: false };
      } else if (filters.eventParticipation === "SPECIFIC_EVENTS") {
        if (filters.includeEventIds && filters.includeEventIds.length > 0) {
          eventWhere.eventId = { in: filters.includeEventIds };
        }
      }

      const inscriptions = await prisma.eventInscription.findMany({
        where: eventWhere,
        select: { guest: { select: { email: true } } },
      });
      const emails = Array.from(
        new Set(inscriptions.map((i) => normalizeEmail(i.guest.email)).filter(Boolean))
      );
      andConditions.push({ email: { in: emails.length > 0 ? emails : ["__none__"] } });
    }
  }

  if (filters.excludeEventIds && filters.excludeEventIds.length > 0) {
    const excludedInscriptions = await prisma.eventInscription.findMany({
      where: { eventId: { in: filters.excludeEventIds } },
      select: { guest: { select: { email: true } } },
    });
    const excludedEmails = Array.from(
      new Set(excludedInscriptions.map((i) => normalizeEmail(i.guest.email)).filter(Boolean))
    );
    if (excludedEmails.length > 0) {
      andConditions.push({ email: { notIn: excludedEmails } });
    }
  }

  // 4. Location & Profession
  if (filters.countries && filters.countries.length > 0) {
    andConditions.push({
      OR: filters.countries.map((c) => ({
        country: { equals: c, mode: "insensitive" },
      })),
    });
  }

  if (filters.cities && filters.cities.length > 0) {
    andConditions.push({
      OR: filters.cities.map((c) => ({
        city: { equals: c, mode: "insensitive" },
      })),
    });
  }

  if (filters.professions && filters.professions.length > 0) {
    andConditions.push({
      OR: filters.professions.map((p) => ({
        profession: { equals: p, mode: "insensitive" },
      })),
    });
  }

  // 5. Source & Tags
  if (filters.sources && filters.sources.length > 0) {
    andConditions.push({
      OR: filters.sources.map((s) => ({
        source: { equals: s, mode: "insensitive" },
      })),
    });
  }

  if (filters.tags && filters.tags.length > 0) {
    andConditions.push({
      tags: { hasSome: filters.tags },
    });
  }

  if (filters.excludeTags && filters.excludeTags.length > 0) {
    andConditions.push({
      NOT: { tags: { hasSome: filters.excludeTags } },
    });
  }

  // 6. Email Engagement & Recency
  if (filters.engagement === "OPENED_ANY") {
    const logs = await prisma.sentEmailLog.findMany({
      where: { openCount: { gt: 0 } },
      select: { recipient: true },
      distinct: ["recipient"],
    });
    const emails = Array.from(
      new Set(logs.map((l) => normalizeEmail(l.recipient)).filter(Boolean))
    );
    andConditions.push({ email: { in: emails.length > 0 ? emails : ["__none__"] } });
  } else if (filters.engagement === "CLICKED_ANY") {
    const logs = await prisma.sentEmailLog.findMany({
      where: { clickCount: { gt: 0 } },
      select: { recipient: true },
      distinct: ["recipient"],
    });
    const emails = Array.from(
      new Set(logs.map((l) => normalizeEmail(l.recipient)).filter(Boolean))
    );
    andConditions.push({ email: { in: emails.length > 0 ? emails : ["__none__"] } });
  } else if (filters.engagement === "NEVER_OPENED") {
    const logs = await prisma.sentEmailLog.findMany({
      where: { openCount: { gt: 0 } },
      select: { recipient: true },
      distinct: ["recipient"],
    });
    const openedEmails = Array.from(
      new Set(logs.map((l) => normalizeEmail(l.recipient)).filter(Boolean))
    );
    if (openedEmails.length > 0) {
      andConditions.push({ email: { notIn: openedEmails } });
    }
  }

  if (filters.createdAfter) {
    const afterDate = new Date(filters.createdAfter);
    if (!Number.isNaN(afterDate.getTime())) {
      andConditions.push({ createdAt: { gte: afterDate } });
    }
  }

  if (filters.createdBefore) {
    const beforeDate = new Date(filters.createdBefore);
    if (!Number.isNaN(beforeDate.getTime())) {
      andConditions.push({ createdAt: { lte: beforeDate } });
    }
  }

  return andConditions.length > 0 ? { AND: andConditions } : {};
}

export function serializeContact(c: any): MarketingContactDTO {
  return {
    id: c.id,
    email: c.email,
    firstName: c.firstName || "",
    lastName: c.lastName || "",
    country: c.country ?? null,
    city: c.city ?? null,
    profession: c.profession ?? null,
    source: c.source ?? null,
    tags: Array.isArray(c.tags) ? c.tags : [],
    status: c.status,
    bounceReason: c.bounceReason ?? null,
    notes: c.notes ?? null,
    userId: c.userId ?? null,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
  };
}

export async function listMarketingContacts(params: {
  search?: string;
  status?: string;
  country?: string;
  source?: string;
  tag?: string;
  profession?: string;
  sortBy?: "recent" | "oldest" | "name_asc" | "email_asc";
  page?: number;
  pageSize?: number;
}) {
  await reconcileMarketingContactsFromDb();
  const page = Math.max(1, params.page || 1);
  const pageSize = Math.min(200, Math.max(1, params.pageSize || 50));

  const and: Prisma.MarketingContactWhereInput[] = [];

  if (params.status && params.status !== "ALL") {
    and.push({ status: params.status as MarketingContactStatus });
  }
  if (params.country && params.country !== "ALL") {
    and.push({ country: { equals: params.country, mode: "insensitive" } });
  }
  if (params.source && params.source !== "ALL") {
    and.push({ source: { equals: params.source, mode: "insensitive" } });
  }
  if (params.profession && params.profession !== "ALL") {
    and.push({ profession: { equals: params.profession, mode: "insensitive" } });
  }
  if (params.tag && params.tag !== "ALL") {
    and.push({ tags: { has: params.tag } });
  }
  if (params.search && params.search.trim()) {
    const q = params.search.trim();
    and.push({
      OR: [
        { email: { contains: q, mode: "insensitive" } },
        { firstName: { contains: q, mode: "insensitive" } },
        { lastName: { contains: q, mode: "insensitive" } },
        { country: { contains: q, mode: "insensitive" } },
        { city: { contains: q, mode: "insensitive" } },
        { profession: { contains: q, mode: "insensitive" } },
        { notes: { contains: q, mode: "insensitive" } },
        { tags: { has: q } },
      ],
    });
  }

  const where: Prisma.MarketingContactWhereInput = and.length > 0 ? { AND: and } : {};

  let orderBy: Prisma.MarketingContactOrderByWithRelationInput[] = [{ createdAt: "desc" }];
  if (params.sortBy === "oldest") orderBy = [{ createdAt: "asc" }];
  if (params.sortBy === "name_asc") orderBy = [{ firstName: "asc" }, { lastName: "asc" }];
  if (params.sortBy === "email_asc") orderBy = [{ email: "asc" }];

  const [total, items, statusCountsRaw, facetsRaw] = await Promise.all([
    prisma.marketingContact.count({ where }),
    prisma.marketingContact.findMany({
      where,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.marketingContact.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
    prisma.marketingContact.findMany({
      select: { country: true, source: true, profession: true, tags: true },
    }),
  ]);

  const counts = { total: 0, active: 0, unsubscribed: 0, bounced: 0, complaint: 0 };
  for (const row of statusCountsRaw) {
    const c = row._count._all;
    counts.total += c;
    if (row.status === "ACTIVE") counts.active += c;
    if (row.status === "UNSUBSCRIBED") counts.unsubscribed += c;
    if (row.status === "BOUNCED") counts.bounced += c;
    if (row.status === "COMPLAINT") counts.complaint += c;
  }

  const countriesSet = new Set<string>();
  const sourcesSet = new Set<string>();
  const professionsSet = new Set<string>();
  const tagsSet = new Set<string>();
  for (const r of facetsRaw) {
    if (r.country) countriesSet.add(r.country);
    if (r.source) sourcesSet.add(r.source);
    if (r.profession) professionsSet.add(r.profession);
    for (const t of r.tags || []) {
      if (t) tagsSet.add(t);
    }
  }

  return {
    contacts: items.map(serializeContact),
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
    counts,
    facets: {
      countries: Array.from(countriesSet).sort(),
      sources: Array.from(sourcesSet).sort(),
      professions: Array.from(professionsSet).sort(),
      tags: Array.from(tagsSet).sort(),
    },
  };
}

export async function upsertMarketingContact(input: {
  id?: string;
  email: string;
  firstName?: string;
  lastName?: string;
  country?: string | null;
  city?: string | null;
  profession?: string | null;
  source?: string | null;
  tags?: string[];
  status?: MarketingContactStatus;
  bounceReason?: string | null;
  notes?: string | null;
}) {
  const email = normalizeEmail(input.email);
  const cleanTags = Array.from(new Set((input.tags || []).map((t) => t.trim()).filter(Boolean)));

  const data = {
    email,
    firstName: (input.firstName || "").trim(),
    lastName: (input.lastName || "").trim(),
    country: input.country?.trim() || null,
    city: input.city?.trim() || null,
    profession: input.profession?.trim() || null,
    source: input.source?.trim() || null,
    tags: cleanTags,
    ...(input.status ? { status: input.status } : {}),
    ...(input.bounceReason !== undefined ? { bounceReason: input.bounceReason?.trim() || null } : {}),
    ...(input.notes !== undefined ? { notes: input.notes?.trim() || null } : {}),
  };

  if (input.id) {
    const updated = await prisma.marketingContact.update({
      where: { id: input.id },
      data,
    });
    return serializeContact(updated);
  }

  const saved = await prisma.marketingContact.upsert({
    where: { email },
    create: {
      ...data,
      status: input.status || "ACTIVE",
    },
    update: data,
  });

  // Sync manual UNSUBSCRIBED toggle with unsubscribed_emails table
  if (input.status === "UNSUBSCRIBED") {
    await prisma.unsubscribedEmail.upsert({
      where: { email },
      create: { email, reason: "Admin Manual Unsubscribe", source: "admin" },
      update: { reason: "Admin Manual Unsubscribe" },
    });
  } else if (input.status === "ACTIVE") {
    await prisma.unsubscribedEmail.deleteMany({ where: { email } });
  }

  return serializeContact(saved);
}

export async function bulkImportMarketingContacts(
  items: Array<{
    email: string;
    firstName?: string;
    lastName?: string;
    country?: string;
    city?: string;
    profession?: string;
    source?: string;
    tags?: string[];
    notes?: string;
  }>
): Promise<{ added: number; updated: number }> {
  const uniqueMap = new Map<string, (typeof items)[number]>();
  for (const item of items) {
    const email = normalizeEmail(item.email || "");
    if (!email || !email.includes("@")) continue;
    uniqueMap.set(email, { ...item, email });
  }

  const emails = Array.from(uniqueMap.keys());
  if (emails.length === 0) return { added: 0, updated: 0 };

  const existing = await prisma.marketingContact.findMany({
    where: { email: { in: emails } },
  });
  const existingMap = new Map(existing.map((c) => [c.email.toLowerCase(), c]));

  let added = 0;
  let updated = 0;
  const CHUNK = 50;

  for (let i = 0; i < emails.length; i += CHUNK) {
    const slice = emails.slice(i, i + CHUNK);
    await Promise.all(
      slice.map(async (email) => {
        const item = uniqueMap.get(email)!;
        const prev = existingMap.get(email);
        const mergedTags = Array.from(
          new Set([...(prev?.tags || []), ...(item.tags || ["Importación"])])
        ).filter(Boolean);

        if (prev) {
          await prisma.marketingContact.update({
            where: { id: prev.id },
            data: {
              firstName: item.firstName?.trim() || prev.firstName,
              lastName: item.lastName?.trim() || prev.lastName,
              country: item.country?.trim() || prev.country,
              city: item.city?.trim() || prev.city,
              profession: item.profession?.trim() || prev.profession,
              source: item.source?.trim() || prev.source,
              tags: mergedTags,
              notes: item.notes?.trim() || prev.notes,
            },
          });
          updated++;
        } else {
          await prisma.marketingContact.create({
            data: {
              email,
              firstName: item.firstName?.trim() || "",
              lastName: item.lastName?.trim() || "",
              country: item.country?.trim() || null,
              city: item.city?.trim() || null,
              profession: item.profession?.trim() || null,
              source: item.source?.trim() || "Importación",
              tags: mergedTags,
              notes: item.notes?.trim() || null,
              status: "ACTIVE",
            },
          });
          added++;
        }
      })
    );
  }

  return { added, updated };
}

const DEFAULT_SMART_AUDIENCES: Array<{
  legacyId: string;
  name: string;
  description: string;
  filters: AudienceFilters;
}> = [
  {
    legacyId: "aud_all",
    name: "Todos los Contactos",
    description: "Base completa de contactos activos y no desuscritos.",
    filters: {},
  },
  {
    legacyId: "aud_registered",
    name: "Registrados en Plataforma",
    description: "Usuarios activos con cuenta creada en LUMINUS.",
    filters: { registrationStatus: "REGISTERED" },
  },
  {
    legacyId: "aud_not_registered",
    name: "No Registrados (Leads y Eventos)",
    description: "Contactos de eventos, CSV o leads sin cuenta en la plataforma.",
    filters: { registrationStatus: "NOT_REGISTERED" },
  },
  {
    legacyId: "aud_onboarded_incomplete",
    name: "Registrados sin Onboarding",
    description: "Usuarios registrados que aún no completaron su perfil de onboarding.",
    filters: { registrationStatus: "REGISTERED", onboardingStatus: "INCOMPLETE" },
  },
  {
    legacyId: "aud_event_registrants",
    name: "Inscritos en Eventos",
    description: "Personas inscritas en cualquier evento de LUMINUS.",
    filters: { eventParticipation: "ANY_EVENT" },
  },
  {
    legacyId: "aud_upcoming_events",
    name: "Inscritos en Próximos Eventos",
    description: "Personas inscritas en eventos próximos activos.",
    filters: { eventParticipation: "UPCOMING_EVENTS" },
  },
  {
    legacyId: "aud_specialists",
    name: "Especialistas",
    description: "Profesionales registrados con perfil de especialista aprobado.",
    filters: { registrationStatus: "REGISTERED", specialistRole: "SPECIALIST" },
  },
  {
    legacyId: "aud_mecenas",
    name: "Mecenas",
    description: "Miembros activos con plan Mecenas en la plataforma.",
    filters: { registrationStatus: "REGISTERED", userTier: "MECENAS" },
  },
];

export async function ensureDefaultSmartAudiences(): Promise<void> {
  const existing = await prisma.marketingAudience.findMany({
    where: { legacyId: { in: DEFAULT_SMART_AUDIENCES.map((a) => a.legacyId) } },
    select: { legacyId: true },
  });
  const existingSet = new Set(existing.map((e) => e.legacyId).filter(Boolean));
  const missing = DEFAULT_SMART_AUDIENCES.filter((a) => !existingSet.has(a.legacyId));
  if (missing.length > 0) {
    await prisma.marketingAudience.createMany({
      data: missing.map((a) => ({
        legacyId: a.legacyId,
        name: a.name,
        description: a.description,
        filters: a.filters as unknown as Prisma.InputJsonValue,
        isSystem: true,
      })),
      skipDuplicates: true,
    });
  }
}

export async function listMarketingAudiences(): Promise<MarketingAudienceDTO[]> {
  await reconcileMarketingContactsFromDb();
  await ensureDefaultSmartAudiences();

  const audiences = await prisma.marketingAudience.findMany({
    orderBy: [{ isSystem: "desc" }, { createdAt: "desc" }],
  });

  return Promise.all(
    audiences.map(async (aud) => {
      const filters = parseAudienceFilters(aud.filters);
      const where = await buildAudienceContactWhere(filters, { activeOnly: true });
      const contactCount = await prisma.marketingContact.count({ where });
      return {
        id: aud.id,
        legacyId: aud.legacyId ?? null,
        name: aud.name,
        description: aud.description ?? null,
        filters,
        isSystem: aud.isSystem,
        contactCount,
        createdAt: aud.createdAt.toISOString(),
        updatedAt: aud.updatedAt.toISOString(),
      };
    })
  );
}

export async function getAudienceBuilderCatalog(): Promise<AudienceBuilderCatalog> {
  await reconcileMarketingContactsFromDb();

  const [events, categories, contactFacets] = await Promise.all([
    prisma.event.findMany({
      orderBy: { date: "desc" },
      select: {
        id: true,
        title: true,
        date: true,
        isUpcoming: true,
        _count: { select: { inscriptions: true } },
      },
    }),
    prisma.interestCategory.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.marketingContact.findMany({
      select: { country: true, city: true, profession: true, source: true, tags: true },
    }),
  ]);

  const countries = new Set<string>();
  const cities = new Set<string>();
  const professions = new Set<string>();
  const sources = new Set<string>();
  const tags = new Set<string>();

  for (const row of contactFacets) {
    if (row.country) countries.add(row.country);
    if (row.city) cities.add(row.city);
    if (row.profession) professions.add(row.profession);
    if (row.source) sources.add(row.source);
    for (const t of row.tags || []) {
      if (t) tags.add(t);
    }
  }

  return {
    events: events.map((e) => ({
      id: e.id,
      title: e.title,
      date: e.date ? e.date.toISOString() : "",
      isUpcoming: e.isUpcoming,
      inscriptionCount: e._count.inscriptions,
    })),
    interestCategories: categories,
    countries: Array.from(countries).sort(),
    cities: Array.from(cities).sort(),
    professions: Array.from(professions).sort(),
    sources: Array.from(sources).sort(),
    tags: Array.from(tags).sort(),
  };
}

export async function previewAudienceMembers(filters: AudienceFilters, limit = 50) {
  await reconcileMarketingContactsFromDb();
  const parsed = parseAudienceFilters(filters);
  const where = await buildAudienceContactWhere(parsed, { activeOnly: true });
  const [total, contacts] = await Promise.all([
    prisma.marketingContact.count({ where }),
    prisma.marketingContact.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: limit,
    }),
  ]);

  const userIds = contacts.map((c) => c.userId).filter((id): id is string => Boolean(id));
  const emails = contacts.map((c) => normalizeEmail(c.email));

  const [users, profiles, specialists, inscriptions] = await Promise.all([
    userIds.length > 0
      ? prisma.user.findMany({
          where: { id: { in: userIds } },
          select: { id: true, tier: true },
        })
      : [],
    userIds.length > 0
      ? prisma.userProfile.findMany({
          where: { userId: { in: userIds } },
          select: { userId: true, isOnboarded: true },
        })
      : [],
    userIds.length > 0
      ? prisma.specialistProfile.findMany({
          where: { userId: { in: userIds } },
          select: { userId: true },
        })
      : [],
    emails.length > 0
      ? prisma.eventInscription.findMany({
          where: { guest: { email: { in: emails } } },
          select: { guest: { select: { email: true } } },
        })
      : [],
  ]);

  const tierMap = new Map(users.map((u) => [u.id, u.tier]));
  const onboardMap = new Map(profiles.map((p) => [p.userId, p.isOnboarded]));
  const specSet = new Set(specialists.map((s) => s.userId));
  const eventCountMap = new Map<string, number>();
  for (const ins of inscriptions) {
    const norm = normalizeEmail(ins.guest.email);
    eventCountMap.set(norm, (eventCountMap.get(norm) || 0) + 1);
  }

  return {
    total,
    contacts: contacts.map((c) => ({
      ...serializeContact(c),
      isPlatformUser: Boolean(c.userId),
      isOnboarded: c.userId ? onboardMap.get(c.userId) ?? false : null,
      userTier: c.userId ? String(tierMap.get(c.userId) || "FREE") : null,
      isSpecialist: c.userId ? specSet.has(c.userId) : false,
      eventsCount: eventCountMap.get(normalizeEmail(c.email)) || 0,
    })),
  };
}

export async function saveMarketingAudience(input: {
  id?: string;
  name: string;
  description?: string | null;
  filters: AudienceFilters;
}) {
  const cleanFilters = parseAudienceFilters(input.filters);
  const data = {
    name: input.name.trim(),
    description: input.description?.trim() || null,
    filters: cleanFilters as unknown as Prisma.InputJsonValue,
  };

  const saved = input.id
    ? await prisma.marketingAudience.update({ where: { id: input.id }, data })
    : await prisma.marketingAudience.create({ data });

  const where = await buildAudienceContactWhere(cleanFilters, { activeOnly: true });
  const contactCount = await prisma.marketingContact.count({ where });

  return {
    id: saved.id,
    legacyId: saved.legacyId ?? null,
    name: saved.name,
    description: saved.description ?? null,
    filters: cleanFilters,
    isSystem: saved.isSystem,
    contactCount,
    createdAt: saved.createdAt.toISOString(),
    updatedAt: saved.updatedAt.toISOString(),
  } satisfies MarketingAudienceDTO;
}

export async function listMarketingCampaigns(): Promise<MarketingCampaignDTO[]> {
  const campaigns = await prisma.marketingCampaign.findMany({
    include: { audience: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });

  const campaignIds = campaigns.map((c) => c.id);
  const logStats = campaignIds.length > 0
    ? await prisma.sentEmailLog.groupBy({
        by: ["campaignId"],
        where: { campaignId: { in: campaignIds } },
        _count: { _all: true },
      })
    : [];

  const openStats = campaignIds.length > 0
    ? await prisma.sentEmailLog.groupBy({
        by: ["campaignId"],
        where: { campaignId: { in: campaignIds }, openCount: { gt: 0 } },
        _count: { _all: true },
      })
    : [];

  const clickStats = campaignIds.length > 0
    ? await prisma.sentEmailLog.groupBy({
        by: ["campaignId"],
        where: { campaignId: { in: campaignIds }, clickCount: { gt: 0 } },
        _count: { _all: true },
      })
    : [];

  const bounceStats = campaignIds.length > 0
    ? await prisma.sentEmailLog.groupBy({
        by: ["campaignId"],
        where: {
          campaignId: { in: campaignIds },
          status: { in: ["BOUNCED", "COMPLAINT", "FAILED"] },
        },
        _count: { _all: true },
      })
    : [];

  const toMap = (rows: Array<{ campaignId: string | null; _count: { _all: number } }>) => {
    const m = new Map<string, number>();
    for (const r of rows) {
      if (r.campaignId) m.set(r.campaignId, r._count._all);
    }
    return m;
  };

  const logMap = toMap(logStats);
  const openMap = toMap(openStats);
  const clickMap = toMap(clickStats);
  const bounceMap = toMap(bounceStats);

  return campaigns.map((c) => {
    const trackedTotal = logMap.get(c.id) || 0;
    const sent = Math.max(c.sentCount, trackedTotal);
    const bounced = Math.max(c.failedCount, bounceMap.get(c.id) || 0);
    return {
      id: c.id,
      legacyId: c.legacyId ?? null,
      name: c.name ?? null,
      subject: c.subject,
      previewText: c.previewText ?? null,
      fromName: c.fromName,
      fromEmail: c.fromEmail,
      htmlContent: c.htmlContent,
      audienceId: c.audienceId ?? null,
      audienceName: c.audience?.name ?? null,
      targetTags: c.targetTags || [],
      status: c.status,
      totalRecipients: c.totalRecipients,
      sentCount: sent,
      failedCount: bounced,
      deliveredCount: Math.max(0, sent - bounced),
      openedCount: openMap.get(c.id) || 0,
      clickedCount: clickMap.get(c.id) || 0,
      bouncedCount: bounced,
      lastSentAt: c.lastSentAt ? c.lastSentAt.toISOString() : null,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
    };
  });
}

export async function saveMarketingCampaign(input: {
  id?: string;
  name?: string | null;
  subject: string;
  previewText?: string | null;
  fromName?: string;
  fromEmail?: string;
  htmlContent: string;
  audienceId?: string | null;
  targetTags?: string[];
  status?: MarketingCampaignStatus;
}) {
  const syncedHtml = syncPreheaderHtml(input.htmlContent, input.previewText);

  let resolvedAudienceId = input.audienceId || null;
  if (resolvedAudienceId && !/^[0-9a-f-]{36}$/i.test(resolvedAudienceId)) {
    const aud = await prisma.marketingAudience.findUnique({
      where: { legacyId: resolvedAudienceId },
      select: { id: true },
    });
    resolvedAudienceId = aud?.id || null;
  }

  const data = {
    name: input.name?.trim() || input.subject.trim(),
    subject: input.subject.trim(),
    previewText: input.previewText?.trim() || null,
    fromName: input.fromName?.trim() || "LUMINUS LATAM",
    fromEmail: input.fromEmail?.trim() || process.env.SES_FROM_EMAIL || "info@luminuslatam.com",
    htmlContent: syncedHtml,
    audienceId: resolvedAudienceId,
    targetTags: Array.isArray(input.targetTags) ? input.targetTags : [],
  };

  if (input.id && /^[0-9a-f-]{36}$/i.test(input.id)) {
    const existing = await prisma.marketingCampaign.findUnique({
      where: { id: input.id },
      select: { status: true },
    });
    if (existing?.status === "COMPLETED") {
      throw new Error("Las campañas enviadas son de solo lectura. Duplícala como borrador para editarla.");
    }
    const updated = await prisma.marketingCampaign.update({
      where: { id: input.id },
      data: {
        ...data,
        ...(input.status ? { status: input.status } : {}),
      },
      include: { audience: { select: { name: true } } },
    });
    return {
      ...updated,
      audienceName: updated.audience?.name ?? null,
      lastSentAt: updated.lastSentAt?.toISOString() ?? null,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  const created = await prisma.marketingCampaign.create({
    data: {
      ...data,
      status: input.status || "DRAFT",
    },
    include: { audience: { select: { name: true } } },
  });

  return {
    ...created,
    audienceName: created.audience?.name ?? null,
    lastSentAt: created.lastSentAt?.toISOString() ?? null,
    createdAt: created.createdAt.toISOString(),
    updatedAt: created.updatedAt.toISOString(),
  };
}

export async function duplicateCampaignAsDraft(campaignId: string) {
  const source = await prisma.marketingCampaign.findUnique({
    where: { id: campaignId },
  });
  if (!source) {
    throw new Error("Campaña no encontrada.");
  }

  const copy = await prisma.marketingCampaign.create({
    data: {
      name: `${source.name || source.subject} (Copia)`,
      subject: `${source.subject} (Copia)`,
      previewText: source.previewText,
      fromName: source.fromName,
      fromEmail: source.fromEmail,
      htmlContent: source.htmlContent,
      audienceId: source.audienceId,
      targetTags: source.targetTags,
      status: "DRAFT",
      totalRecipients: 0,
      sentCount: 0,
      failedCount: 0,
    },
    include: { audience: { select: { name: true } } },
  });

  return {
    ...copy,
    audienceName: copy.audience?.name ?? null,
    lastSentAt: null,
    createdAt: copy.createdAt.toISOString(),
    updatedAt: copy.updatedAt.toISOString(),
  };
}

export async function getCampaignAnalytics(
  campaignId: string,
  options?: { search?: string; page?: number; pageSize?: number }
): Promise<{
  metrics: CampaignMetricsSummary;
  logs: CampaignSendLogDTO[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}> {
  const campaign = await prisma.marketingCampaign.findUnique({ where: { id: campaignId } });
  if (!campaign) {
    throw new Error("Campaña no encontrada.");
  }

  const [
    totalLogs,
    bouncedLogs,
    complaintLogs,
    openAgg,
    uniqueOpens,
    clickAgg,
    uniqueClicks,
    topLinksRaw,
  ] = await Promise.all([
    prisma.sentEmailLog.count({ where: { campaignId } }),
    prisma.sentEmailLog.count({ where: { campaignId, status: { in: ["BOUNCED", "FAILED"] } } }),
    prisma.sentEmailLog.count({ where: { campaignId, status: "COMPLAINT" } }),
    prisma.sentEmailLog.aggregate({ where: { campaignId }, _sum: { openCount: true } }),
    prisma.sentEmailLog.count({ where: { campaignId, openCount: { gt: 0 } } }),
    prisma.sentEmailLog.aggregate({ where: { campaignId }, _sum: { clickCount: true } }),
    prisma.sentEmailLog.count({ where: { campaignId, clickCount: { gt: 0 } } }),
    prisma.sentEmailLog.groupBy({
      by: ["lastClickedUrl"],
      where: { campaignId, lastClickedUrl: { not: null } },
      _count: { _all: true },
    }),
  ]);

  const totalSent = Math.max(campaign.sentCount, totalLogs);
  const bounced = Math.max(campaign.failedCount, bouncedLogs);
  const delivered = Math.max(0, totalSent - bounced);

  const page = Math.max(1, options?.page || 1);
  const pageSize = Math.min(100, Math.max(1, options?.pageSize || 50));
  const search = options?.search?.trim();

  const logWhere: Prisma.SentEmailLogWhereInput = {
    campaignId,
    ...(search
      ? {
          OR: [
            { recipient: { contains: search, mode: "insensitive" } },
            { messageId: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [logsTotal, logRows] = await Promise.all([
    prisma.sentEmailLog.count({ where: logWhere }),
    prisma.sentEmailLog.findMany({
      where: logWhere,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        campaignId: true,
        recipient: true,
        subject: true,
        status: true,
        messageId: true,
        errorDetails: true,
        openedAt: true,
        openCount: true,
        clickedAt: true,
        clickCount: true,
        lastClickedUrl: true,
        bounceType: true,
        createdAt: true,
      },
    }),
  ]);

  const roundPct = (num: number, den: number) =>
    den > 0 ? Math.round((num / den) * 1000) / 10 : 0;

  return {
    metrics: {
      campaignId,
      totalSent,
      delivered,
      bounced,
      complained: complaintLogs,
      uniqueOpens,
      totalOpens: openAgg._sum.openCount || 0,
      uniqueClicks,
      totalClicks: clickAgg._sum.clickCount || 0,
      deliveryRate: roundPct(delivered, totalSent),
      openRate: roundPct(uniqueOpens, delivered),
      clickRate: roundPct(uniqueClicks, delivered),
      bounceRate: roundPct(bounced, totalSent),
      topLinks: topLinksRaw
        .filter((r) => Boolean(r.lastClickedUrl))
        .map((r) => ({ url: r.lastClickedUrl!, clicks: r._count._all }))
        .sort((a, b) => b.clicks - a.clicks)
        .slice(0, 10),
    },
    logs: logRows.map((l) => ({
      ...l,
      openedAt: l.openedAt?.toISOString() ?? null,
      clickedAt: l.clickedAt?.toISOString() ?? null,
      createdAt: l.createdAt.toISOString(),
    })),
    pagination: {
      page,
      pageSize,
      total: logsTotal,
      totalPages: Math.max(1, Math.ceil(logsTotal / pageSize)),
    },
  };
}

export async function getMarketingDashboardSummary(): Promise<MarketingDashboardSummary> {
  const [statusGroups, audiencesCount, campaignsCount, campaigns] = await Promise.all([
    prisma.marketingContact.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.marketingAudience.count(),
    prisma.marketingCampaign.count(),
    listMarketingCampaigns(),
  ]);

  const contacts = { total: 0, active: 0, unsubscribed: 0, bounced: 0, complaint: 0 };
  for (const row of statusGroups) {
    const count = row._count._all;
    contacts.total += count;
    if (row.status === "ACTIVE") contacts.active += count;
    if (row.status === "UNSUBSCRIBED") contacts.unsubscribed += count;
    if (row.status === "BOUNCED") contacts.bounced += count;
    if (row.status === "COMPLAINT") contacts.complaint += count;
  }

  return {
    contacts,
    audiencesCount,
    campaignsCount,
    recentCampaigns: campaigns.slice(0, 8),
  };
}
