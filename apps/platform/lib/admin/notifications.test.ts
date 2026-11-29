import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../db", () => ({
  prisma: {
    adminNotification: {
      create: vi.fn(),
    },
    adminNotificationRecipient: {
      count: vi.fn(),
      findMany: vi.fn(),
      upsert: vi.fn(),
    },
  },
}));

vi.mock("../mails/sender", () => ({
  sendAdminAlertEmail: vi.fn(),
}));

import { prisma } from "../db";
import { sendAdminAlertEmail } from "../mails/sender";
import { notifyAdmin } from "./notifications";

describe("notifyAdmin", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates an admin notification and emails only enabled recipients", async () => {
    vi.mocked(prisma.adminNotification.create).mockResolvedValueOnce({} as any);
    vi.mocked(prisma.adminNotificationRecipient.count).mockResolvedValueOnce(2);
    vi.mocked(prisma.adminNotificationRecipient.findMany).mockResolvedValueOnce([
      { email: "a@luminuslatam.com" },
    ] as any);

    await notifyAdmin({
      type: "subscription_paid",
      title: "Nuevo pago",
      body: "Test user pagó 10 USD.",
      targetTab: "suscripciones",
    });

    expect(prisma.adminNotification.create).toHaveBeenCalledTimes(1);
    expect(sendAdminAlertEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        toAddresses: ["a@luminuslatam.com"],
        title: "Nuevo pago",
      })
    );
  });

  it("skips email when skipEmail is true", async () => {
    vi.mocked(prisma.adminNotification.create).mockResolvedValueOnce({} as any);

    await notifyAdmin({
      type: "contact_message",
      title: "Nuevo contacto",
      body: "Mensaje de prueba.",
      targetTab: "contacto",
      skipEmail: true,
    });

    expect(prisma.adminNotification.create).toHaveBeenCalledTimes(1);
    expect(sendAdminAlertEmail).not.toHaveBeenCalled();
  });

  it("never throws when prisma fails", async () => {
    vi.mocked(prisma.adminNotification.create).mockRejectedValueOnce(new Error("DB down"));

    await expect(
      notifyAdmin({
        type: "user_registered",
        title: "Nuevo usuario",
        body: "test@example.com",
        targetTab: "usuarios",
      })
    ).resolves.toBeUndefined();
  });
});
