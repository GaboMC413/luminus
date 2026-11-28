import fs from "fs";
import path from "path";

// Load env files for standalone CLI execution
for (const rel of [
  "../.env.local",
  "../.env",
  "../../../.env.local",
  "../../../.env",
]) {
  const envPath = path.resolve(__dirname, rel);
  if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, "utf-8");
    for (const line of content.split("\n")) {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith("#") && trimmed.includes("=")) {
        const idx = trimmed.indexOf("=");
        const key = trimmed.substring(0, idx).trim();
        const val = trimmed.substring(idx + 1).trim().replace(/^["']|["']$/g, "");
        if (!process.env[key]) {
          process.env[key] = val;
        }
      }
    }
  }
}

import { PrismaClient, MarketingContactStatus, MarketingCampaignStatus } from "@prisma/client";

const prisma = new PrismaClient();

function resolveLocalDataDir(): string {
  const candidates = [
    path.resolve(process.cwd(), ".local-data", "email-marketing"),
    path.resolve(process.cwd(), "..", "..", ".local-data", "email-marketing"),
    path.resolve(__dirname, "..", "..", "..", ".local-data", "email-marketing"),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(dir)) return dir;
  }
  return candidates[0];
}

function readJsonArray<T>(filePath: string): T[] {
  if (!fs.existsSync(filePath)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf-8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function mapContactStatus(raw: any): MarketingContactStatus {
  if (raw.status === "BOUNCED" || raw.bounced) return "BOUNCED";
  if (raw.status === "COMPLAINT") return "COMPLAINT";
  if (raw.status === "UNSUBSCRIBED" || raw.unsubscribed) return "UNSUBSCRIBED";
  return "ACTIVE";
}

function mapCampaignStatus(raw: any): MarketingCampaignStatus {
  if (raw.status === "COMPLETED") return "COMPLETED";
  if (raw.status === "SENDING") return "SENDING";
  if (raw.status === "PAUSED") return "PAUSED";
  return "DRAFT";
}

async function main() {
  const dataDir = resolveLocalDataDir();
  console.log(`Reading local marketing data from: ${dataDir}`);

  const rawContacts = readJsonArray<any>(path.join(dataDir, "contacts.json"));
  const rawAudiences = readJsonArray<any>(path.join(dataDir, "audiences.json"));
  const rawCampaigns = readJsonArray<any>(path.join(dataDir, "campaigns.json"));

  // 1. Migrate Audiences
  const audienceIdMap = new Map<string, string>();
  const defaultAudiences = [
    {
      legacyId: "aud_all",
      name: "Todos los Contactos",
      description: "Base completa de contactos activos y no desuscritos.",
      filters: {},
      isSystem: true,
    },
    {
      legacyId: "aud_posible_especialista",
      name: "Posibles Especialistas",
      description: "Contactos etiquetados como Posible Especialista.",
      filters: { tags: ["Posible Especialista"] },
      isSystem: false,
    },
  ];

  for (const def of defaultAudiences) {
    const saved = await prisma.marketingAudience.upsert({
      where: { legacyId: def.legacyId },
      create: def,
      update: { name: def.name, description: def.description, filters: def.filters, isSystem: def.isSystem },
    });
    audienceIdMap.set(def.legacyId, saved.id);
  }

  for (const aud of rawAudiences) {
    if (!aud?.id || !aud?.name) continue;
    const filters: Record<string, any> = {};
    if (aud.countryFilter) filters.countries = [aud.countryFilter];
    if (aud.sourceFilter) filters.sources = [aud.sourceFilter];
    if (aud.tagFilter) filters.tags = [aud.tagFilter];
    if (aud.professionFilter) filters.professions = [aud.professionFilter];

    const saved = await prisma.marketingAudience.upsert({
      where: { legacyId: aud.id },
      create: {
        legacyId: aud.id,
        name: aud.name,
        description: aud.description || null,
        filters,
        isSystem: aud.id === "aud_all",
        createdAt: aud.createdAt ? new Date(aud.createdAt) : new Date(),
      },
      update: {
        name: aud.name,
        description: aud.description || null,
        filters,
      },
    });
    audienceIdMap.set(aud.id, saved.id);
  }
  console.log(`Audiences migrated: ${audienceIdMap.size}`);

  // 2. Migrate Contacts in batches
  const seenEmails = new Set<string>();
  let contactsMigrated = 0;
  const BATCH_SIZE = 100;

  const uniqueContacts = rawContacts.filter((c) => {
    const email = String(c?.email || "").trim().toLowerCase();
    if (!email || !email.includes("@") || seenEmails.has(email)) return false;
    seenEmails.add(email);
    return true;
  });

  for (let i = 0; i < uniqueContacts.length; i += BATCH_SIZE) {
    const chunk = uniqueContacts.slice(i, i + BATCH_SIZE);
    await Promise.all(
      chunk.map(async (c) => {
        const email = String(c.email).trim().toLowerCase();
        const status = mapContactStatus(c);
        const createdAt = c.createdAt && !Number.isNaN(Date.parse(c.createdAt))
          ? new Date(c.createdAt)
          : new Date();

        await prisma.marketingContact.upsert({
          where: { email },
          create: {
            email,
            firstName: String(c.firstName || "").trim(),
            lastName: String(c.lastName || "").trim(),
            country: c.country?.trim() || null,
            city: c.city?.trim() || null,
            profession: c.profession?.trim() || null,
            source: c.source?.trim() || null,
            tags: Array.isArray(c.tags) ? Array.from(new Set(c.tags.map((t: any) => String(t).trim()).filter(Boolean))) : [],
            status,
            bounceReason: c.bounceReason?.trim() || null,
            notes: c.notes?.trim() || null,
            createdAt,
          },
          update: {
            firstName: String(c.firstName || "").trim(),
            lastName: String(c.lastName || "").trim(),
            country: c.country?.trim() || null,
            city: c.city?.trim() || null,
            profession: c.profession?.trim() || null,
            source: c.source?.trim() || null,
            tags: Array.isArray(c.tags) ? Array.from(new Set(c.tags.map((t: any) => String(t).trim()).filter(Boolean))) : [],
            status,
            bounceReason: c.bounceReason?.trim() || null,
            notes: c.notes?.trim() || null,
          },
        });
      })
    );
    contactsMigrated += chunk.length;
    if (contactsMigrated % 500 === 0 || contactsMigrated === uniqueContacts.length) {
      console.log(`Contacts migrated: ${contactsMigrated}/${uniqueContacts.length}`);
    }
  }

  // 3. Migrate Campaigns
  let campaignsMigrated = 0;
  for (const cmp of rawCampaigns) {
    if (!cmp?.id || !cmp?.subject) continue;
    const mappedAudienceId = cmp.audienceId ? audienceIdMap.get(cmp.audienceId) || null : audienceIdMap.get("aud_all") || null;

    await prisma.marketingCampaign.upsert({
      where: { legacyId: cmp.id },
      create: {
        legacyId: cmp.id,
        name: cmp.name || cmp.subject,
        subject: cmp.subject,
        previewText: cmp.previewText || null,
        fromName: cmp.fromName || "LUMINUS LATAM",
        fromEmail: cmp.fromEmail || "info@luminuslatam.com",
        htmlContent: cmp.htmlContent || "",
        audienceId: mappedAudienceId,
        targetTags: Array.isArray(cmp.targetTags) ? cmp.targetTags : [],
        status: mapCampaignStatus(cmp),
        totalRecipients: Number(cmp.totalRecipients || 0),
        sentCount: Number(cmp.sentCount || 0),
        failedCount: Number(cmp.failedCount || 0),
        lastSentAt: cmp.lastSentAt ? new Date(cmp.lastSentAt) : cmp.sentAt ? new Date(cmp.sentAt) : null,
        createdAt: cmp.createdAt ? new Date(cmp.createdAt) : new Date(),
      },
      update: {
        subject: cmp.subject,
        previewText: cmp.previewText || null,
        htmlContent: cmp.htmlContent || "",
        audienceId: mappedAudienceId,
        status: mapCampaignStatus(cmp),
        totalRecipients: Number(cmp.totalRecipients || 0),
        sentCount: Number(cmp.sentCount || 0),
        failedCount: Number(cmp.failedCount || 0),
      },
    });
    campaignsMigrated++;
  }
  console.log(`Campaigns migrated: ${campaignsMigrated}`);
}

main()
  .then(() => {
    console.log("Local marketing migration completed.");
    process.exit(0);
  })
  .catch((err) => {
    console.error("Migration error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
