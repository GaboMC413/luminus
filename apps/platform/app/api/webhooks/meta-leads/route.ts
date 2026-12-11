import { NextResponse } from "next/server";
import { CrmPipelineType } from "@prisma/client";
import { ingestCrmLead, parseMetaLeadFields, verifyMetaSignature } from "@/lib/marketing/crmLeads";
import { notifyAdmin } from "@/lib/admin/notifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  const expectedToken = process.env.META_WEBHOOK_VERIFY_TOKEN?.trim();
  if (mode === "subscribe" && expectedToken && token === expectedToken && challenge) {
    return new NextResponse(challenge, { status: 200 });
  }

  return NextResponse.json({ message: "Forbidden" }, { status: 403 });
}

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const appSecret = process.env.META_APP_SECRET?.trim() || "";
    const signature = request.headers.get("x-hub-signature-256");

    if (appSecret && !verifyMetaSignature(rawBody, signature, appSecret)) {
      return NextResponse.json({ message: "Invalid signature" }, { status: 401 });
    }

    const payload = JSON.parse(rawBody || "{}") as {
      entry?: Array<{
        changes?: Array<{
          field?: string;
          value?: { leadgen_id?: string; form_id?: string };
        }>;
      }>;
    };

    const pageAccessToken = process.env.META_PAGE_ACCESS_TOKEN?.trim();
    const leadgenIds: string[] = [];

    for (const entry of payload.entry || []) {
      for (const change of entry.changes || []) {
        if (change.field === "leadgen" && change.value?.leadgen_id) {
          leadgenIds.push(change.value.leadgen_id);
        }
      }
    }

    if (leadgenIds.length === 0) {
      return NextResponse.json({ ok: true, processed: 0 });
    }

    if (!pageAccessToken) {
      console.error("[meta-leads] META_PAGE_ACCESS_TOKEN is missing.");
      return NextResponse.json({ message: "Meta access token not configured" }, { status: 500 });
    }

    let processed = 0;
    for (const leadgenId of leadgenIds) {
      const graphRes = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(leadgenId)}?access_token=${encodeURIComponent(pageAccessToken)}`,
        { cache: "no-store" }
      );
      if (!graphRes.ok) {
        console.error(`[meta-leads] Graph API error for ${leadgenId}:`, await graphRes.text());
        continue;
      }

      const graphData = (await graphRes.json()) as {
        id?: string;
        field_data?: Array<{ name?: string; values?: string[] }>;
      };

      const parsed = parseMetaLeadFields(graphData.field_data || []);
      if (!parsed.email) {
        console.warn(`[meta-leads] Lead ${leadgenId} had no email field.`);
        continue;
      }

      const { contact } = await ingestCrmLead({
        email: parsed.email,
        firstName: parsed.firstName,
        lastName: parsed.lastName,
        fullName: parsed.fullName,
        profession: parsed.profession,
        city: parsed.city,
        country: parsed.country,
        phone: parsed.phone,
        socialUrl: parsed.socialUrl,
        source: "meta_lead_ads",
        tags: ["specialist-lead", "meta-ads"],
        pipelineType: CrmPipelineType.SPECIALIST,
        externalLeadId: leadgenId,
      });

      await notifyAdmin({
        type: "specialist_lead",
        title: "Nuevo lead de especialista (Meta)",
        body: `${contact.firstName || contact.email} (${contact.profession || "Especialista"}) desde Meta Lead Ads.`,
        targetTab: "marketing",
        actionUrl: "/admin/marketing?tab=crm",
        metadata: { contactId: contact.id, leadgenId },
      });

      processed += 1;
    }

    return NextResponse.json({ ok: true, processed });
  } catch (error) {
    console.error("[meta-leads] Webhook error:", error);
    return NextResponse.json({ message: "Error processing Meta lead webhook" }, { status: 500 });
  }
}
