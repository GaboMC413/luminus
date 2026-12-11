import { prisma } from "../db";
import type { Prisma } from "@prisma/client";
import { sendAdminAlertEmail } from "../mails/sender";

export type AdminNotificationType =
  | "subscription_paid"
  | "user_registered"
  | "support_message"
  | "contact_message"
  | "specialist_postulation"
  | "specialist_lead";

export const DEFAULT_ADMIN_RECIPIENTS = [
  "info@luminuslatam.com",
  "gabrielmedcap@hotmail.com",
];

export interface NotifyAdminInput {
  type: AdminNotificationType;
  title: string;
  body: string;
  targetTab: string;
  actionUrl?: string;
  metadata?: Record<string, unknown>;
  emailSubject?: string;
  skipEmail?: boolean;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function ensureSeededAdminRecipients() {
  const count = await prisma.adminNotificationRecipient.count();
  if (count > 0) return;

  for (const email of DEFAULT_ADMIN_RECIPIENTS) {
    await prisma.adminNotificationRecipient.upsert({
      where: { email: email.toLowerCase().trim() },
      update: {},
      create: { email: email.toLowerCase().trim(), enabled: true },
    });
  }
}

export async function getAdminNotificationRecipients() {
  await ensureSeededAdminRecipients();
  return prisma.adminNotificationRecipient.findMany({
    orderBy: { createdAt: "asc" },
  });
}

export async function getActiveAdminNotificationEmails(): Promise<string[]> {
  await ensureSeededAdminRecipients();
  const rows = await prisma.adminNotificationRecipient.findMany({
    where: { enabled: true },
    orderBy: { createdAt: "asc" },
    select: { email: true },
  });
  return rows.map((r) => r.email.toLowerCase().trim());
}

export async function notifyAdmin(input: NotifyAdminInput): Promise<void> {
  try {
    const actionUrl = input.actionUrl || `/admin?tab=${encodeURIComponent(input.targetTab)}`;

    await prisma.adminNotification.create({
      data: {
        type: input.type,
        title: input.title,
        body: input.body,
        targetTab: input.targetTab,
        actionUrl,
        metadata: input.metadata ? (input.metadata as Prisma.InputJsonValue) : undefined,
      },
    });

    if (input.skipEmail) return;

    const toAddresses = await getActiveAdminNotificationEmails();
    if (toAddresses.length === 0) return;

    const appUrl = (
      process.env.NEXT_PUBLIC_PLATFORM_URL ||
      process.env.NEXT_PUBLIC_APP_URL ||
      "https://app.luminuslatam.com"
    ).replace(/\/$/, "");

    await sendAdminAlertEmail({
      toAddresses,
      subject: input.emailSubject || `[LUMINUS Admin] ${input.title}`,
      title: input.title,
      body: escapeHtml(input.body),
      actionLabel: "Abrir en Admin",
      actionUrl: `${appUrl}${actionUrl}`,
    });
  } catch (err) {
    console.error(`[notifyAdmin:${input.type}] Failed:`, err);
  }
}
