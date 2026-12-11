import crypto from "crypto";
import { prisma } from "@/lib/db";

const DEFAULT_EXPIRY_DAYS = 30;

export function hashInviteToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken.trim()).digest("hex");
}

export function getPlatformBaseUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_PLATFORM_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "https://app.luminuslatam.com";
  return raw.replace(/\/+$/, "");
}

export function buildSpecialistInviteUrl(rawToken: string): string {
  return `${getPlatformBaseUrl()}/unirme/especialista?invite=${encodeURIComponent(rawToken)}`;
}

export async function createSpecialistInvite(input: {
  email?: string | null;
  label?: string | null;
  maxUses?: number;
  contactId?: string | null;
  invitedByUserId?: string | null;
  expiresInDays?: number;
}) {
  const rawToken = crypto.randomBytes(24).toString("base64url");
  const tokenHash = hashInviteToken(rawToken);
  const days = input.expiresInDays && input.expiresInDays > 0 ? input.expiresInDays : DEFAULT_EXPIRY_DAYS;
  const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);

  const invite = await prisma.specialistInvite.create({
    data: {
      email: input.email ? input.email.trim().toLowerCase() : null,
      tokenHash,
      label: input.label?.trim() || null,
      maxUses: Math.max(1, Math.min(1000, input.maxUses ?? 1)),
      contactId: input.contactId || null,
      invitedByUserId: input.invitedByUserId || null,
      expiresAt,
    },
  });

  return {
    invite,
    rawToken,
    inviteUrl: buildSpecialistInviteUrl(rawToken),
  };
}

export async function validateSpecialistInviteToken(rawToken: string) {
  const trimmed = rawToken.trim();
  if (!trimmed) return null;

  const tokenHash = hashInviteToken(trimmed);
  const invite = await prisma.specialistInvite.findUnique({
    where: { tokenHash },
  });

  if (!invite) return null;
  if (invite.expiresAt.getTime() <= Date.now()) return null;
  if (invite.usedCount >= invite.maxUses) return null;

  return invite;
}
