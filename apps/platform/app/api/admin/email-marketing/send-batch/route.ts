import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin/requireAdmin";
import { prisma } from "@/lib/db";
import { resolveCampaignEligibleContacts, sendCampaignChunk } from "@/lib/marketing/sender";
import { handleApiError } from "@/lib/errors/server-error";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const campaignId = searchParams.get("campaignId");
    if (!campaignId) {
      return NextResponse.json({ error: "campaignId es requerido." }, { status: 400 });
    }
    const { eligible, pending, alreadySentCount } = await resolveCampaignEligibleContacts(campaignId);
    return NextResponse.json({
      success: true,
      totalEligible: eligible.length,
      pendingCount: pending.length,
      alreadySentCount,
    });
  } catch (error) {
    return handleApiError(error, {
      context: "GET /api/admin/email-marketing/send-batch",
      message: "No se pudo consultar el estado de envío.",
      field: "error",
    });
  }
}

export async function POST(req: Request) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  try {
    const body = await req.json();
    if (!body.campaignId) {
      return NextResponse.json({ error: "El parámetro campaignId es requerido." }, { status: 400 });
    }

    const batchSize = typeof body.batchSize === "number" ? body.batchSize : 100;
    const delayMs = typeof body.delayMs === "number" ? body.delayMs : undefined;

    if (body.stream === true) {
      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        async start(controller) {
          const emit = (payload: unknown) => {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
          };
          try {
            emit({ type: "start" });
            const result = await sendCampaignChunk(body.campaignId, {
              batchSize,
              delayMs,
              onProgress: (event) => emit(event),
            });
            emit({ type: "done", success: true, ...result });
          } catch (err: any) {
            console.error("[POST /api/admin/email-marketing/send-batch STREAM]:", err);
            emit({
              type: "error",
              success: false,
              error: err?.message || "Error al ejecutar el envío.",
            });
          } finally {
            controller.close();
          }
        },
      });

      return new Response(stream, {
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
          "X-Accel-Buffering": "no",
        },
      });
    }

    const result = await sendCampaignChunk(body.campaignId, {
      batchSize,
      delayMs,
    });

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    return handleApiError(error, {
      context: "POST /api/admin/email-marketing/send-batch",
      message: "Error al ejecutar el lote de envío.",
      field: "error",
    });
  }
}

export async function PATCH(req: Request) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  try {
    const body = await req.json();
    if (!body.campaignId || !["PAUSED", "SENDING", "DRAFT"].includes(body.status)) {
      return NextResponse.json({ error: "Parámetros inválidos." }, { status: 400 });
    }

    const updated = await prisma.marketingCampaign.update({
      where: { id: body.campaignId },
      data: { status: body.status },
      select: { id: true, status: true },
    });

    return NextResponse.json({ success: true, campaign: updated });
  } catch (error) {
    return handleApiError(error, {
      context: "PATCH /api/admin/email-marketing/send-batch",
      message: "No se pudo actualizar el estado de la campaña.",
      field: "error",
    });
  }
}
