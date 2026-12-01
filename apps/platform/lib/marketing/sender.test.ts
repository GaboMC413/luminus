import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockSesSend, mockPrisma } = vi.hoisted(() => ({
  mockSesSend: vi.fn(),
  mockPrisma: {
    marketingCampaign: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    marketingAudience: {
      findUnique: vi.fn(),
    },
    marketingContact: {
      findMany: vi.fn(),
      update: vi.fn(),
    },
    sentEmailLog: {
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    unsubscribedEmail: {
      findMany: vi.fn(),
    },
    eventGuest: {
      findMany: vi.fn(),
    },
  },
}));

vi.mock("@/lib/db", () => ({ prisma: mockPrisma }));
vi.mock("@/lib/mails/sesClient", () => ({
  getSesV2Client: () => ({ send: mockSesSend }),
}));
vi.mock("./reconcile", () => ({
  reconcileMarketingContactsFromDb: vi.fn().mockResolvedValue(undefined),
}));

import { sendCampaignChunk, type CampaignSendProgressEvent } from "./sender";

describe("sendCampaignChunk", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.marketingCampaign.findUnique.mockResolvedValue({
      id: "cmp-1",
      subject: "Hola {{nombre}}",
      previewText: "Resumen",
      fromName: "LUMINUS",
      fromEmail: "info@luminuslatam.com",
      htmlContent: "<p>Hola {{nombre}}</p>",
      audienceId: null,
      targetTags: [],
      sentCount: 0,
      failedCount: 0,
      audience: null,
    });
    mockPrisma.marketingContact.findMany.mockResolvedValue([
      { id: "c1", email: "a@test.com", firstName: "Ana", lastName: null, status: "SUBSCRIBED" },
      { id: "c2", email: "b@test.com", firstName: "Beto", lastName: null, status: "SUBSCRIBED" },
      { id: "c3", email: "c@test.com", firstName: "Cris", lastName: null, status: "SUBSCRIBED" },
    ]);
    mockPrisma.sentEmailLog.findMany.mockResolvedValue([]);
    mockPrisma.unsubscribedEmail.findMany.mockResolvedValue([]);
    mockPrisma.eventGuest.findMany.mockResolvedValue([]);
    let logSeq = 0;
    mockPrisma.sentEmailLog.create.mockImplementation(async ({ data }) => ({
      id: `log-${++logSeq}`,
      ...data,
    }));
    mockPrisma.sentEmailLog.update.mockResolvedValue({});
    mockPrisma.marketingCampaign.update.mockImplementation(async ({ data }) => ({
      id: "cmp-1",
      sentCount: data.sentCount?.increment ?? 0,
      failedCount: data.failedCount?.increment ?? 0,
    }));
  });

  it("emits real-time progress events for each contact and retries on SES throttling", async () => {
    let calls = 0;
    mockSesSend.mockImplementation(async () => {
      calls++;
      if (calls === 1) {
        const err: any = new Error("Rate exceeded");
        err.name = "TooManyRequestsException";
        throw err;
      }
      return { MessageId: `msg-${calls}` };
    });

    const events: CampaignSendProgressEvent[] = [];
    const result = await sendCampaignChunk("cmp-1", {
      batchSize: 10,
      delayMs: 0,
      maxPerSecond: 11,
      concurrency: 2,
      onProgress: (ev) => {
        events.push(ev);
      },
    });

    expect(result.status).toBe("COMPLETED");
    expect(result.sentInChunk).toBe(3);
    expect(result.failedInChunk).toBe(0);
    expect(result.remaining).toBe(0);
    expect(events).toHaveLength(3);
    expect(events.map((e) => e.remaining)).toEqual([2, 1, 0]);
    expect(events.every((e) => e.lastStatus === "SUCCESS")).toBe(true);
  });
});
