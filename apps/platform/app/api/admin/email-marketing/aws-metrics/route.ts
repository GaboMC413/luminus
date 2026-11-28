import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin/requireAdmin";
import { getAwsSesAccountMetrics } from "@/lib/marketing/sender";
import { handleApiError } from "@/lib/errors/server-error";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  try {
    const metrics = await getAwsSesAccountMetrics();
    if (!metrics) {
      return NextResponse.json(
        { success: false, error: "No se pudieron obtener métricas de AWS SES." },
        { status: 500 }
      );
    }
    return NextResponse.json({ success: true, metrics });
  } catch (error) {
    return handleApiError(error, {
      context: "GET /api/admin/email-marketing/aws-metrics",
      message: "Error al consultar métricas de AWS SES.",
      field: "error",
    });
  }
}
