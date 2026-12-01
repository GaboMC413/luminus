import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  generateUnsubscribeToken,
  getNewsletterTemplates,
  injectTracking,
  renderTemplateVariables,
  syncPreheaderHtml,
  verifyUnsubscribeToken,
} from "./templates";
import { parseSpreadsheetBuffer } from "./spreadsheet";

const mockGetCurrentSession = vi.fn();
vi.mock("@/lib/auth/session", () => ({
  getCurrentSession: () => mockGetCurrentSession(),
}));

import { requireAdminApi } from "@/lib/admin/requireAdmin";
import { buildAudienceContactWhere, parseAudienceFilters } from "./service";
import {
  decodeHtmlBase64,
  decodeHtmlGzipBase64,
  encodeHtmlBase64,
  encodeHtmlForTransport,
  encodeHtmlGzipBase64,
  resolveHtmlFromPayload,
} from "./htmlTransport";

describe("Marketing Templates & Tracking", () => {
  it("syncPreheaderHtml injects and updates preheader text safely", () => {
    const initial = `<div><p>Hola</p></div>`;
    const withPreheader = syncPreheaderHtml(initial, "Texto <nuevo> & especial");
    expect(withPreheader).toContain('data-luminus-preheader="true"');
    expect(withPreheader).toContain("Texto &lt;nuevo&gt; &amp; especial");

    const updated = syncPreheaderHtml(withPreheader, "Actualizado");
    expect(updated).toContain("Actualizado");
    expect(updated).not.toContain("Texto &lt;nuevo&gt;");
  });

  it("renderTemplateVariables replaces personal variables and handles missing names cleanly", () => {
    const html = `<p>Hola {{nombre}}, tu correo es {{email}}. <a href="{{link_desuscripcion}}">Baja</a></p>`;

    const named = renderTemplateVariables(html, {
      email: "ana@example.com",
      firstName: "Ana",
      lastName: "Pérez",
    });
    expect(named).toContain("Hola Ana,");
    expect(named).toContain("ana@example.com");
    expect(named).toContain("/desuscribir?email=ana%40example.com&token=");

    const anonymous = renderTemplateVariables(html, {
      email: "anon@example.com",
      firstName: "Suscriptor",
    });
    expect(anonymous).toContain("Hola,");
    expect(anonymous).not.toContain("Suscriptor");
  });

  it("verifyUnsubscribeToken validates HMAC tokens and rejects tampering", () => {
    const token = generateUnsubscribeToken("User@Example.com");
    expect(verifyUnsubscribeToken("user@example.com", token)).toBe(true);
    expect(verifyUnsubscribeToken("other@example.com", token)).toBe(false);
    expect(verifyUnsubscribeToken("user@example.com", "invalid")).toBe(false);
  });

  it("injectTracking rewrites content links, preserves unsubscribe links, and adds open pixel", () => {
    const html = `<body><a href="https://luminuslatam.com/eventos">Eventos</a><a href="https://luminuslatam.com/desuscribir?email=a@b.com">Baja</a></body>`;
    const tracked = injectTracking(html, "log-123");

    expect(tracked).toContain("/api/track/click?id=log-123&url=https%3A%2F%2Fluminuslatam.com%2Feventos");
    expect(tracked).toContain('href="https://luminuslatam.com/desuscribir?email=a@b.com"');
    expect(tracked).toContain('<img src="https://luminuslatam.com/api/track/open?id=log-123"');
  });
});

describe("Spreadsheet Contact Importer", () => {
  it("preserves country, city, profession, source, and tags columns from CSV", async () => {
    const csv = [
      "Email,Nombre,Apellido,País,Ciudad,Profesión,Origen,Etiquetas",
      'doc@luminus.com,Sofía,Martínez,Uruguay,Montevideo,Psicóloga,Meta Ads,"Especialista;Bienestar"',
    ].join("\n");
    const buffer = Buffer.from(csv, "utf8");

    const { items } = await parseSpreadsheetBuffer(buffer, "leads.csv");
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      email: "doc@luminus.com",
      firstName: "Sofía",
      lastName: "Martínez",
      country: "Uruguay",
      city: "Montevideo",
      profession: "Psicóloga",
      source: "Meta Ads",
    });
    expect(items[0].tags).toEqual(expect.arrayContaining(["Importación leads.csv", "Especialista", "Bienestar"]));
  });
});

describe("Admin API Guard", () => {
  beforeEach(() => {
    mockGetCurrentSession.mockReset();
  });

  it("returns 401 when unauthenticated", async () => {
    mockGetCurrentSession.mockResolvedValue(null);
    const res = await requireAdminApi();
    expect(res.response?.status).toBe(401);
  });

  it("returns 403 when caller is not ADMIN", async () => {
    mockGetCurrentSession.mockResolvedValue({ userId: "u1", email: "u@test.com", role: "USER" });
    const res = await requireAdminApi();
    expect(res.response?.status).toBe(403);
  });

  it("returns admin session when caller is ADMIN", async () => {
    mockGetCurrentSession.mockResolvedValue({ userId: "a1", email: "admin@test.com", role: "ADMIN" });
    const res = await requireAdminApi();
    expect(res.session?.role).toBe("ADMIN");
  });
});

describe("Audience Segmentation Filters", () => {
  it("parseAudienceFilters normalizes all 6 groups and legacy fields", () => {
    const parsed = parseAudienceFilters({
      registrationStatus: "REGISTERED",
      onboardingStatus: "INCOMPLETE",
      userTier: "MECENAS",
      isSpecialist: true,
      eventId: "ev_123",
      excludeEventIds: ["ev_999", " ev_999 "],
      eventAttendance: "ATTENDED",
      countries: ["Uruguay", " Argentina "],
      cities: ["Montevideo"],
      professions: ["Psicólogo"],
      sources: ["platform-user"],
      tags: ["VIP"],
      excludeTags: ["DoNotEmail"],
      engagement: "OPENED_ANY",
      createdAfter: "2026-01-01",
      createdBefore: "invalid-date",
    });

    expect(parsed.registrationStatus).toBe("REGISTERED");
    expect(parsed.onboardingStatus).toBe("INCOMPLETE");
    expect(parsed.userTier).toBe("MECENAS");
    expect(parsed.specialistRole).toBe("SPECIALIST");
    expect(parsed.eventParticipation).toBe("SPECIFIC_EVENTS");
    expect(parsed.includeEventIds).toEqual(["ev_123"]);
    expect(parsed.excludeEventIds).toEqual(["ev_999"]);
    expect(parsed.eventAttendance).toBe("ATTENDED");
    expect(parsed.countries).toEqual(["Uruguay", "Argentina"]);
    expect(parsed.cities).toEqual(["Montevideo"]);
    expect(parsed.professions).toEqual(["Psicólogo"]);
    expect(parsed.sources).toEqual(["platform-user"]);
    expect(parsed.tags).toEqual(["VIP"]);
    expect(parsed.excludeTags).toEqual(["DoNotEmail"]);
    expect(parsed.engagement).toBe("OPENED_ANY");
    expect(parsed.createdAfter).toBe("2026-01-01");
    expect(parsed.createdBefore).toBeUndefined();
  });

  it("buildAudienceContactWhere excludes system email and builds registration + tag/location rules", async () => {
    const registeredWhere = await buildAudienceContactWhere({
      registrationStatus: "REGISTERED",
      countries: ["Uruguay"],
      tags: ["VIP"],
      excludeTags: ["Baja"],
      createdAfter: "2026-01-01",
    });

    expect(registeredWhere.AND).toEqual(
      expect.arrayContaining([
        { email: { not: "info@luminuslatam.com" } },
        { status: "ACTIVE" },
        { userId: { not: null } },
        { tags: { hasSome: ["VIP"] } },
        { NOT: { tags: { hasSome: ["Baja"] } } },
      ])
    );

    const notRegisteredWhere = await buildAudienceContactWhere({
      registrationStatus: "NOT_REGISTERED",
    });
    expect(notRegisteredWhere.AND).toEqual(
      expect.arrayContaining([{ userId: null }])
    );
  });
});

describe("Prisma Enum Migration Alignment", () => {
  it("latest marketing migration enforces mapped snake_case enum names from schema.prisma", () => {
    const schemaPath = path.resolve(__dirname, "../../prisma/schema.prisma");
    const migrationPath = path.resolve(
      __dirname,
      "../../prisma/migrations/20261128180000_fix_email_marketing_enum_types/migration.sql"
    );

    const schema = fs.readFileSync(schemaPath, "utf-8");
    const migration = fs.readFileSync(migrationPath, "utf-8");

    expect(schema).toContain('@@map("marketing_contact_status")');
    expect(schema).toContain('@@map("marketing_campaign_status")');
    expect(migration).toContain('CREATE TYPE "marketing_contact_status"');
    expect(migration).toContain('CREATE TYPE "marketing_campaign_status"');
    expect(migration).toContain('TYPE "marketing_contact_status"');
    expect(migration).toContain('TYPE "marketing_campaign_status"');
  });
});

describe("HTML Base64 & Gzip Transport", () => {
  it("round-trips UTF-8 HTML payloads cleanly without WAF-triggering tags", async () => {
    const html = `<!DOCTYPE html><html><body><h1>Hola Sofía</h1><a href="https://luminuslatam.com">Ir</a></body></html>`;
    const encoded = encodeHtmlBase64(html);
    expect(encoded).not.toContain("<");
    expect(encoded).not.toContain(">");
    expect(decodeHtmlBase64(encoded)).toBe(html);
    expect(await resolveHtmlFromPayload({ htmlContentBase64: encoded })).toBe(html);
    expect(await resolveHtmlFromPayload({ htmlContent: "<p>Fallback</p>" })).toBe("<p>Fallback</p>");
  });

  it("compresses large newsletter templates below the 8 KB WAF body limit", async () => {
    const largeHtml = getNewsletterTemplates()[1]?.html || getNewsletterTemplates()[0].html.repeat(5);
    const transportPayload = await encodeHtmlForTransport(largeHtml);
    expect("htmlContentGzipBase64" in transportPayload).toBe(true);
    if ("htmlContentGzipBase64" in transportPayload) {
      expect(transportPayload.htmlContentGzipBase64.length).toBeLessThan(8192);
      expect(await decodeHtmlGzipBase64(transportPayload.htmlContentGzipBase64)).toBe(largeHtml);
    }
    expect(await resolveHtmlFromPayload(transportPayload)).toBe(largeHtml);

    const directGzip = await encodeHtmlGzipBase64(largeHtml);
    expect(await resolveHtmlFromPayload({ htmlContentGzipBase64: directGzip })).toBe(largeHtml);
  });
});
