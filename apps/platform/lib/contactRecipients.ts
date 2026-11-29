import { prisma } from "@/lib/db";
import {
  ensureSeededAdminRecipients,
  getActiveAdminNotificationEmails,
} from "@/lib/admin/notifications";

export async function getContactRecipients(): Promise<string[]> {
  return getActiveAdminNotificationEmails();
}

export async function addContactRecipient(email: string): Promise<string[]> {
  await ensureSeededAdminRecipients();
  const cleanEmail = email.toLowerCase().trim();

  if (!cleanEmail || !cleanEmail.includes("@")) {
    throw new Error("Formato de correo electrónico inválido.");
  }

  await prisma.adminNotificationRecipient.upsert({
    where: { email: cleanEmail },
    update: { enabled: true },
    create: { email: cleanEmail, enabled: true },
  });

  return getActiveAdminNotificationEmails();
}

export async function removeContactRecipient(email: string): Promise<string[]> {
  await ensureSeededAdminRecipients();
  const cleanEmail = email.toLowerCase().trim();

  await prisma.adminNotificationRecipient.deleteMany({
    where: { email: cleanEmail },
  });

  return getActiveAdminNotificationEmails();
}
