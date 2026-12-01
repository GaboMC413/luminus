import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin/requireAdmin";
import { resolveHtmlFromPayload } from "@/lib/marketing/htmlTransport";
import { prisma } from "@/lib/db";
import {
  duplicateCampaignAsDraft,
  getCampaignAnalytics,
  listMarketingCampaigns,
  saveMarketingCampaign,
} from "@/lib/marketing/service";
import { handleApiError } from "@/lib/errors/server-error";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const campaignId = searchParams.get("campaignId");

    if (campaignId) {
      const search = searchParams.get("search") || undefined;
      const page = parseInt(searchParams.get("page") || "1", 10);
      const pageSize = parseInt(searchParams.get("pageSize") || "50", 10);
      const analytics = await getCampaignAnalytics(campaignId, { search, page, pageSize });
      return NextResponse.json({ success: true, ...analytics });
    }

    const campaigns = await listMarketingCampaigns();
    return NextResponse.json({ campaigns });
  } catch (error) {
    return handleApiError(error, {
      context: "GET /api/admin/email-marketing/campaigns",
      message: "No se pudieron obtener las campañas.",
      field: "error",
    });
  }
}

export async function POST(req: Request) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  try {
    const body = await req.json();

    if (body.action === "duplicate" && body.id) {
      const campaign = await duplicateCampaignAsDraft(body.id);
      return NextResponse.json({ success: true, campaign });
    }

    const htmlContent = await resolveHtmlFromPayload(body);
    if (!body.subject || !htmlContent) {
      return NextResponse.json(
        { error: "El asunto y el contenido HTML son obligatorios." },
        { status: 400 }
      );
    }

    const campaign = await saveMarketingCampaign({
      id: body.id,
      name: body.name,
      subject: body.subject,
      previewText: body.previewText,
      fromName: body.fromName,
      fromEmail: body.fromEmail,
      htmlContent,
      audienceId: body.audienceId,
      targetTags: body.targetTags,
      status: body.status,
    });

    return NextResponse.json({ success: true, campaign });
  } catch (error: any) {
    if (error?.message?.includes("solo lectura")) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    return handleApiError(error, {
      context: "POST /api/admin/email-marketing/campaigns",
      message: "No se pudo guardar la campaña.",
      field: "error",
    });
  }
}

export async function DELETE(req: Request) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "El parámetro ID es requerido." }, { status: 400 });
    }

    const existing = await prisma.marketingCampaign.findUnique({
      where: { id },
      select: { status: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Campaña no encontrada." }, { status: 404 });
    }
    if (existing.status === "COMPLETED" || existing.status === "SENDING") {
      return NextResponse.json(
        { error: "No se pueden eliminar campañas enviadas o en curso." },
        { status: 409 }
      );
    }

    await prisma.marketingCampaign.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error, {
      context: "DELETE /api/admin/email-marketing/campaigns",
      message: "No se pudo eliminar la campaña.",
      field: "error",
    });
  }
}
