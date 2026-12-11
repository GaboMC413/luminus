import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";
import { GET, PATCH } from "./route";

const { requireAdminApiMock, prismaMock, createInviteMock, sendInviteEmailMock } = vi.hoisted(() => ({
  requireAdminApiMock: vi.fn(),
  prismaMock: {
    marketingContact: {
      findMany: vi.fn(),
      groupBy: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  },
  createInviteMock: vi.fn(),
  sendInviteEmailMock: vi.fn(),
}));

vi.mock("@/lib/admin/requireAdmin", () => ({
  requireAdminApi: requireAdminApiMock,
}));

vi.mock("@/lib/db", () => ({
  prisma: prismaMock,
}));

vi.mock("@/lib/especialistas/invites", () => ({
  createSpecialistInvite: createInviteMock,
}));

vi.mock("@/lib/mails/sender", () => ({
  sendSpecialistInviteEmail: sendInviteEmailMock,
}));

describe("/api/admin/crm/leads", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("blocks non-admin access", async () => {
    requireAdminApiMock.mockResolvedValueOnce({
      response: NextResponse.json({ message: "No autorizado" }, { status: 401 }),
    });
    const res = await GET(new Request("https://app.luminuslatam.com/api/admin/crm/leads"));
    expect(res.status).toBe(401);
  });

  it("creates invite and moves stage to INVITED on send_invite", async () => {
    requireAdminApiMock.mockResolvedValueOnce({
      response: null,
      session: { userId: "admin-1", role: "ADMIN" },
    });
    prismaMock.marketingContact.findUnique.mockResolvedValueOnce({
      id: "c-1",
      email: "pro@example.com",
      firstName: "Sofía",
      lastName: "Díaz",
      tags: ["specialist-lead"],
    });
    createInviteMock.mockResolvedValueOnce({
      inviteUrl: "https://app.luminuslatam.com/unirme/especialista?invite=abc",
    });
    prismaMock.marketingContact.update.mockResolvedValueOnce({
      id: "c-1",
      pipelineStage: "INVITED",
    });

    const req = new Request("https://app.luminuslatam.com/api/admin/crm/leads", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: "c-1", action: "send_invite", sendEmail: true }),
    });

    const res = await PATCH(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.emailSent).toBe(true);
    expect(json.inviteUrl).toContain("?invite=abc");
    expect(prismaMock.marketingContact.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "c-1" },
        data: expect.objectContaining({ pipelineStage: "INVITED" }),
      })
    );
  });
});
