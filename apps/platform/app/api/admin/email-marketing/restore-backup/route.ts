import { NextResponse } from "next/server";
import { MarketingCampaignStatus, MarketingContactStatus } from "@prisma/client";
import { requireAdminApi } from "@/lib/admin/requireAdmin";
import { prisma } from "@/lib/db";
import { reconcileMarketingContactsFromDb } from "@/lib/marketing/reconcile";
import { resolveHtmlFromPayload } from "@/lib/marketing/htmlTransport";
import { ensureDefaultSmartAudiences, parseAudienceFilters } from "@/lib/marketing/service";
import { normalizeEmail } from "@/lib/marketing/templates";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function mapContactStatus(raw: any): MarketingContactStatus {
  if (raw?.status === "BOUNCED" || raw?.bounced) return "BOUNCED";
  if (raw?.status === "COMPLAINT") return "COMPLAINT";
  if (raw?.status === "UNSUBSCRIBED" || raw?.unsubscribed) return "UNSUBSCRIBED";
  return "ACTIVE";
}

function mapCampaignStatus(raw: any): MarketingCampaignStatus {
  if (raw?.status === "COMPLETED") return "COMPLETED";
  if (raw?.status === "SENDING") return "SENDING";
  if (raw?.status === "PAUSED") return "PAUSED";
  return "DRAFT";
}

async function parseJsonArrayFile(file: File | null): Promise<any[]> {
  if (!file) return [];
  const text = await file.text();
  const parsed = JSON.parse(text);
  if (!Array.isArray(parsed)) {
    throw new Error(`El archivo ${file.name} no contiene un arreglo JSON válido.`);
  }
  return parsed;
}

export async function POST(req: Request) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  try {
    const contentType = req.headers.get("content-type") || "";
    let rawAudiences: any[] = [];
    let rawContacts: any[] = [];
    let rawCampaigns: any[] = [];
    let skipReconcile = false;

    if (contentType.includes("application/json")) {
      const body = await req.json();
      rawAudiences = Array.isArray(body?.audiences) ? body.audiences : [];
      rawContacts = Array.isArray(body?.contacts) ? body.contacts : [];
      rawCampaigns = Array.isArray(body?.campaigns) ? body.campaigns : [];
      skipReconcile = body?.skipReconcile === true;
    } else {
      const formData = await req.formData();
      const uploadedFiles = [
        ...(formData.getAll("files") as File[]),
        ...(formData.getAll("file") as File[]),
      ].filter((f): f is File => f instanceof File && f.size > 0);

      const byName = (name: string) =>
        uploadedFiles.find((f) => f.name.toLowerCase().includes(name)) ||
        (formData.get(name) as File | null);

      const audiencesFile = byName("audiences");
      const contactsFile = byName("contacts");
      const campaignsFile = byName("campaigns");

      if (!audiencesFile && !contactsFile && !campaignsFile) {
        return NextResponse.json(
          {
            error:
              "Selecciona al menos uno de los archivos de respaldo (audiences.json, contacts.json o campaigns.json).",
          },
          { status: 400 }
        );
      }

      [rawAudiences, rawContacts, rawCampaigns] = await Promise.all([
        parseJsonArrayFile(audiencesFile),
        parseJsonArrayFile(contactsFile),
        parseJsonArrayFile(campaignsFile),
      ]);
    }

    if (rawAudiences.length === 0 && rawContacts.length === 0 && rawCampaigns.length === 0) {
      return NextResponse.json(
        { error: "No se recibieron registros para restaurar." },
        { status: 400 }
      );
    }

    await ensureDefaultSmartAudiences();
    const allAudiences = await prisma.marketingAudience.findMany({
      select: { id: true, legacyId: true },
    });
    const audienceIdMap = new Map<string, string>();
    for (const a of allAudiences) {
      if (a.legacyId) audienceIdMap.set(a.legacyId, a.id);
    }

    let audiencesRestored = 0;
    for (const aud of rawAudiences) {
      if (!aud?.id || !aud?.name) continue;
      const filters = parseAudienceFilters({
        ...aud.filters,
        ...(aud.countryFilter ? { countries: [aud.countryFilter] } : {}),
        ...(aud.sourceFilter ? { sources: [aud.sourceFilter] } : {}),
        ...(aud.tagFilter ? { tags: [aud.tagFilter] } : {}),
        ...(aud.professionFilter ? { professions: [aud.professionFilter] } : {}),
      });

      const saved = await prisma.marketingAudience.upsert({
        where: { legacyId: String(aud.id) },
        create: {
          legacyId: String(aud.id),
          name: String(aud.name).trim(),
          description: aud.description ? String(aud.description).trim() : null,
          filters: filters as any,
          isSystem: aud.id === "aud_all",
          createdAt:
            aud.createdAt && !Number.isNaN(Date.parse(aud.createdAt))
              ? new Date(aud.createdAt)
              : new Date(),
        },
        update: {
          name: String(aud.name).trim(),
          description: aud.description ? String(aud.description).trim() : null,
          filters: filters as any,
        },
      });
      audienceIdMap.set(String(aud.id), saved.id);
      audiencesRestored++;
    }

    const seenEmails = new Set<string>();
    const uniqueContacts = rawContacts.filter((c) => {
      const email = normalizeEmail(String(c?.email || ""));
      if (!email || !email.includes("@") || seenEmails.has(email)) return false;
      seenEmails.add(email);
      return true;
    });

    let contactsRestored = 0;
    const BATCH_SIZE = 250;
    for (let i = 0; i < uniqueContacts.length; i += BATCH_SIZE) {
      const chunk = uniqueContacts.slice(i, i + BATCH_SIZE).map((c) => ({
        email: normalizeEmail(String(c.email)),
        first_name: String(c.firstName || "").trim(),
        last_name: String(c.lastName || "").trim(),
        country: c.country?.trim() || null,
        city: c.city?.trim() || null,
        profession: c.profession?.trim() || null,
        source: c.source?.trim() || null,
        tags: Array.isArray(c.tags)
          ? Array.from(new Set<string>(c.tags.map((t: any) => String(t).trim()).filter(Boolean)))
          : [],
        status: mapContactStatus(c),
        bounce_reason: c.bounceReason?.trim() || null,
        notes: c.notes?.trim() || null,
        created_at:
          c.createdAt && !Number.isNaN(Date.parse(c.createdAt))
            ? new Date(c.createdAt).toISOString()
            : new Date().toISOString(),
      }));

      await prisma.$executeRaw`
        INSERT INTO marketing_contacts (
          email, first_name, last_name, country, city, profession, source, tags, status, bounce_reason, notes, created_at, updated_at
        )
        SELECT
          r.email,
          r.first_name,
          r.last_name,
          r.country,
          r.city,
          r.profession,
          r.source,
          COALESCE(r.tags, ARRAY[]::VARCHAR[]),
          r.status::"marketing_contact_status",
          r.bounce_reason,
          r.notes,
          r.created_at::timestamptz,
          NOW()
        FROM jsonb_to_recordset(${JSON.stringify(chunk)}::jsonb) AS r(
          email text,
          first_name text,
          last_name text,
          country text,
          city text,
          profession text,
          source text,
          tags text[],
          status text,
          bounce_reason text,
          notes text,
          created_at text
        )
        ON CONFLICT (email) DO UPDATE SET
          first_name = CASE WHEN EXCLUDED.first_name <> '' THEN EXCLUDED.first_name ELSE marketing_contacts.first_name END,
          last_name = CASE WHEN EXCLUDED.last_name <> '' THEN EXCLUDED.last_name ELSE marketing_contacts.last_name END,
          country = COALESCE(EXCLUDED.country, marketing_contacts.country),
          city = COALESCE(EXCLUDED.city, marketing_contacts.city),
          profession = COALESCE(EXCLUDED.profession, marketing_contacts.profession),
          source = COALESCE(EXCLUDED.source, marketing_contacts.source),
          tags = EXCLUDED.tags,
          status = EXCLUDED.status,
          bounce_reason = COALESCE(EXCLUDED.bounce_reason, marketing_contacts.bounce_reason),
          notes = COALESCE(EXCLUDED.notes, marketing_contacts.notes),
          updated_at = NOW()
      `;
      contactsRestored += chunk.length;
    }

    let campaignsRestored = 0;
    for (const cmp of rawCampaigns) {
      if (!cmp?.id || !cmp?.subject) continue;
      const htmlContent = resolveHtmlFromPayload(cmp);
      const mappedAudienceId = cmp.audienceId
        ? audienceIdMap.get(String(cmp.audienceId)) || audienceIdMap.get("aud_all") || null
        : audienceIdMap.get("aud_all") || null;

      await prisma.marketingCampaign.upsert({
        where: { legacyId: String(cmp.id) },
        create: {
          legacyId: String(cmp.id),
          name: String(cmp.name || cmp.subject).trim(),
          subject: String(cmp.subject).trim(),
          previewText: cmp.previewText ? String(cmp.previewText) : null,
          fromName: String(cmp.fromName || "LUMINUS LATAM").trim(),
          fromEmail: String(cmp.fromEmail || "info@luminuslatam.com").trim(),
          htmlContent,
          audienceId: mappedAudienceId,
          targetTags: Array.isArray(cmp.targetTags) ? cmp.targetTags.map(String) : [],
          status: mapCampaignStatus(cmp),
          totalRecipients: Number(cmp.totalRecipients || 0),
          sentCount: Number(cmp.sentCount || 0),
          failedCount: Number(cmp.failedCount || 0),
          lastSentAt:
            cmp.lastSentAt && !Number.isNaN(Date.parse(cmp.lastSentAt))
              ? new Date(cmp.lastSentAt)
              : cmp.sentAt && !Number.isNaN(Date.parse(cmp.sentAt))
              ? new Date(cmp.sentAt)
              : null,
          createdAt:
            cmp.createdAt && !Number.isNaN(Date.parse(cmp.createdAt))
              ? new Date(cmp.createdAt)
              : new Date(),
        },
        update: {
          subject: String(cmp.subject).trim(),
          previewText: cmp.previewText ? String(cmp.previewText) : null,
          htmlContent,
          audienceId: mappedAudienceId,
          status: mapCampaignStatus(cmp),
          totalRecipients: Number(cmp.totalRecipients || 0),
          sentCount: Number(cmp.sentCount || 0),
          failedCount: Number(cmp.failedCount || 0),
        },
      });
      campaignsRestored++;
    }

    if (!skipReconcile) {
      await reconcileMarketingContactsFromDb({ force: true });
    }

    return NextResponse.json({
      success: true,
      audiencesRestored,
      contactsRestored,
      campaignsRestored,
      message: `Respaldo restaurado: ${contactsRestored} contactos, ${audiencesRestored} audiencias y ${campaignsRestored} campañas.`,
    });
  } catch (error) {
    console.error("[POST /api/admin/email-marketing/restore-backup]", error);
    const detail = error instanceof Error ? error.message : "Error desconocido";
    return NextResponse.json(
      { error: `No se pudo restaurar el respaldo: ${detail}` },
      { status: 500 }
    );
  }
}
