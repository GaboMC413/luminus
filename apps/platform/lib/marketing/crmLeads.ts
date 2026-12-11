import crypto from "crypto";
import { CrmPipelineStage, CrmPipelineType } from "@prisma/client";
import { prisma } from "@/lib/db";

export interface IngestCrmLeadInput {
  email: string;
  firstName?: string | null;
  lastName?: string | null;
  fullName?: string | null;
  profession?: string | null;
  city?: string | null;
  country?: string | null;
  phone?: string | null;
  socialUrl?: string | null;
  source: string;
  tags?: string[];
  pipelineType?: CrmPipelineType;
  externalLeadId?: string | null;
  notes?: string | null;
}

export function splitFullName(fullName?: string | null): { firstName: string; lastName: string } {
  const cleaned = (fullName || "").trim().replace(/\s+/g, " ");
  if (!cleaned) return { firstName: "", lastName: "" };
  const parts = cleaned.split(" ");
  if (parts.length === 1) return { firstName: parts[0], lastName: "" };
  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(" "),
  };
}

export async function ingestCrmLead(input: IngestCrmLeadInput) {
  const email = input.email.trim().toLowerCase();
  const nameFromFull = splitFullName(input.fullName);
  const firstName = (input.firstName ?? nameFromFull.firstName ?? "").trim();
  const lastName = (input.lastName ?? nameFromFull.lastName ?? "").trim();
  const pipelineType = input.pipelineType ?? CrmPipelineType.SPECIALIST;

  const existing = await prisma.marketingContact.findUnique({
    where: { email },
  });

  const mergedTags = Array.from(
    new Set([...(existing?.tags ?? []), ...(input.tags ?? [])].map((t) => t.trim()).filter(Boolean))
  );

  // Only set stage to NEW if contact is new or not yet in a CRM pipeline
  const nextStage =
    !existing || existing.pipelineStage === CrmPipelineStage.NONE || existing.pipelineStage === CrmPipelineStage.DISCARDED
      ? CrmPipelineStage.NEW
      : existing.pipelineStage;

  const contact = await prisma.marketingContact.upsert({
    where: { email },
    create: {
      email,
      firstName,
      lastName,
      profession: input.profession?.trim() || null,
      city: input.city?.trim() || null,
      country: input.country?.trim() || null,
      phone: input.phone?.trim() || null,
      socialUrl: input.socialUrl?.trim() || null,
      source: input.source,
      tags: mergedTags,
      pipelineType,
      pipelineStage: CrmPipelineStage.NEW,
      externalLeadId: input.externalLeadId || null,
      notes: input.notes?.trim() || null,
    },
    update: {
      firstName: firstName || existing?.firstName || "",
      lastName: lastName || existing?.lastName || "",
      profession: input.profession?.trim() || existing?.profession || null,
      city: input.city?.trim() || existing?.city || null,
      country: input.country?.trim() || existing?.country || null,
      phone: input.phone?.trim() || existing?.phone || null,
      socialUrl: input.socialUrl?.trim() || existing?.socialUrl || null,
      source: existing?.source || input.source,
      tags: mergedTags,
      pipelineType: existing?.pipelineStage === CrmPipelineStage.NONE ? pipelineType : existing?.pipelineType,
      pipelineStage: nextStage,
      externalLeadId: input.externalLeadId || existing?.externalLeadId || null,
      ...(input.notes !== undefined ? { notes: input.notes?.trim() || null } : {}),
    },
  });

  return { contact, isNew: !existing };
}

export function verifyMetaSignature(
  rawBody: string,
  signatureHeader: string | null,
  appSecret: string
): boolean {
  if (!signatureHeader || !appSecret) return false;
  const expected =
    "sha256=" + crypto.createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex");

  const sigBuf = Buffer.from(signatureHeader);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

export interface MetaFieldItem {
  name?: string;
  values?: string[];
}

export function parseMetaLeadFields(fieldData: MetaFieldItem[] = []) {
  const map = new Map<string, string>();
  for (const item of fieldData) {
    const key = (item.name || "").trim().toLowerCase();
    const val = Array.isArray(item.values) ? String(item.values[0] || "").trim() : "";
    if (key && val) {
      map.set(key, val);
    }
  }

  return {
    email: map.get("email") || map.get("correo") || "",
    fullName: map.get("full_name") || map.get("nombre_completo") || map.get("name") || "",
    firstName: map.get("first_name") || map.get("nombre") || "",
    lastName: map.get("last_name") || map.get("apellido") || "",
    city: map.get("city") || map.get("ciudad") || "",
    country: map.get("country") || map.get("pais") || "",
    profession:
      map.get("profession") ||
      map.get("profesion") ||
      map.get("job_title") ||
      map.get("specialty") ||
      map.get("especialidad") ||
      "",
    phone: map.get("phone_number") || map.get("phone") || map.get("telefono") || "",
    socialUrl: map.get("instagram") || map.get("linkedin") || map.get("website") || "",
  };
}
