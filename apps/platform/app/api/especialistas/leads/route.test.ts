import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

const { ingestCrmLeadMock, notifyAdminMock } = vi.hoisted(() => ({
  ingestCrmLeadMock: vi.fn(),
  notifyAdminMock: vi.fn(),
}));

vi.mock("@/lib/marketing/crmLeads", () => ({
  ingestCrmLead: ingestCrmLeadMock,
}));

vi.mock("@/lib/admin/notifications", () => ({
  notifyAdmin: notifyAdminMock,
}));

describe("POST /api/especialistas/leads", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 400 when required fields are missing", async () => {
    const req = new Request("https://app.luminuslatam.com/api/especialistas/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Ana", email: "bad" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("saves specialist lead and notifies admin", async () => {
    ingestCrmLeadMock.mockResolvedValueOnce({
      contact: { id: "lead-1" },
      isNew: true,
    });

    const req = new Request("https://app.luminuslatam.com/api/especialistas/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Lucía Pérez",
        email: "lucia@example.com",
        profession: "Nutricionista",
        city: "Buenos Aires",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, id: "lead-1" });
    expect(ingestCrmLeadMock).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "lucia@example.com",
        fullName: "Lucía Pérez",
        profession: "Nutricionista",
        city: "Buenos Aires",
        source: "website_especialistas",
      })
    );
  });
});
