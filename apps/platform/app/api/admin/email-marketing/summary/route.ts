import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin/requireAdmin";
import { getMarketingDashboardSummary } from "@/lib/marketing/service";
import { getAwsSesAccountMetrics } from "@/lib/marketing/sender";
import { handleApiError } from "@/lib/errors/server-error";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  try {
    const [summary, awsMetrics] = await Promise.all([
      getMarketingDashboardSummary(),
      getAwsSesAccountMetrics(),
    ]);
    return NextResponse.json({ success: true, summary, awsMetrics });
  } catch (error) {
    return handleApiError(error, {
      context: "GET /api/admin/email-marketing/summary",
      message: "No se pudo cargar el resumen de marketing.",
      field: "error",
    });
  }
}
