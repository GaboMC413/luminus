import crypto from "crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "./route";

const { ingestCrmLeadMock, notifyAdminMock } = vi.hoisted(() => ({
  ingestCrmLeadMock: vi.fn(),
  notifyAdminMock: vi.fn(),
}));

vi.mock("@/lib/marketing/crmLeads", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/marketing/crmLeads")>();
  return {
    ...actual,
    ingestCrmLead: ingestCrmLeadMock,
  };
});

vi.mock("@/lib/admin/notifications", () => ({
  notifyAdmin: notifyAdminMock,
}));

describe("/api/webhooks/meta-leads", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.META_WEBHOOK_VERIFY_TOKEN = "verify-secret";
    process.env.META_APP_SECRET = "app-secret";
    process.env.META_PAGE_ACCESS_TOKEN = "page-token";
  });

  it("verifies Meta webhook challenge on GET", async () => {
    const req = new Request(
      "https://app.luminuslatam.com/api/webhooks/meta-leads?hub.mode=subscribe&hub.verify_token=verify-secret&hub.challenge=12345"
    );
    const res = await GET(req);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("12345");
  });

  it("rejects invalid signature on POST", async () => {
    const req = new Request("https://app.luminuslatam.com/api/webhooks/meta-leads", {
      method: "POST",
      headers: { "x-hub-signature-256": "sha256=invalid" },
      body: JSON.stringify({ entry: [] }),
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it("ingests valid leadgen event from Meta Graph API", async () => {
    const body = JSON.stringify({
      entry: [{ changes: [{ field: "leadgen", value: { leadgen_id: "lead-999" } }] }],
    });
    const sig =
      "sha256=" + crypto.createHmac("sha256", "app-secret").update(body, "utf8").digest("hex");

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          id: "lead-999",
          field_data: [
            { name: "email", values: ["ana@example.com"] },
            { name: "full_name", values: ["Ana Gómez"] },
            { name: "profession", values: ["Psicóloga"] },
            { name: "city", values: ["Montevideo"] },
          ],
        }),
        { status: 200 }
      )
    );

    ingestCrmLeadMock.mockResolvedValueOnce({
      contact: { id: "c-1", email: "ana@example.com", firstName: "Ana", profession: "Psicóloga" },
      isNew: true,
    });

    const req = new Request("https://app.luminuslatam.com/api/webhooks/meta-leads", {
      method: "POST",
      headers: { "x-hub-signature-256": sig },
      body,
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, processed: 1 });
    expect(ingestCrmLeadMock).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "ana@example.com",
        fullName: "Ana Gómez",
        profession: "Psicóloga",
        city: "Montevideo",
        source: "meta_lead_ads",
        externalLeadId: "lead-999",
      })
    );
    fetchSpy.mockRestore();
  });
});
