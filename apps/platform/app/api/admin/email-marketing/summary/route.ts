import { NextResponse } from "next/server";
import { CrmPipelineStage } from "@prisma/client";
import { requireAdminApi } from "@/lib/admin/requireAdmin";
import { prisma } from "@/lib/db";
import { getMarketingDashboardSummary } from "@/lib/marketing/service";
import { getAwsSesAccountMetrics } from "@/lib/marketing/sender";
import { handleApiError } from "@/lib/errors/server-error";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  try {
    const [summary, awsMetrics, crmGroups, activeInvites] = await Promise.all([
      getMarketingDashboardSummary(),
      getAwsSesAccountMetrics(),
      prisma.marketingContact.groupBy({
        by: ["pipelineStage"],
        where: { pipelineStage: { not: CrmPipelineStage.NONE } },
        _count: { _all: true },
      }),
      prisma.specialistInvite.count({
        where: { expiresAt: { gt: new Date() } },
      }),
    ]);

    const crm = { total: 0, newCount: 0, invitedCount: 0, joinedCount: 0 };
    for (const row of crmGroups) {
      const count = row._count._all;
      crm.total += count;
      if (row.pipelineStage === CrmPipelineStage.NEW) crm.newCount += count;
      if (row.pipelineStage === CrmPipelineStage.INVITED) crm.invitedCount += count;
      if (row.pipelineStage === CrmPipelineStage.JOINED) crm.joinedCount += count;
    }

    return NextResponse.json({
      success: true,
      summary,
      awsMetrics,
      crm,
      activeInvites,
    });
  } catch (error) {
    return handleApiError(error, {
      context: "GET /api/admin/email-marketing/summary",
      message: "No se pudo cargar el resumen de marketing.",
      field: "error",
    });
  }
}
