import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin/requireAdmin";
import { syncAwsSuppressionListToDb } from "@/lib/marketing/sender";
import { handleApiError } from "@/lib/errors/server-error";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  try {
    const result = await syncAwsSuppressionListToDb();
    const details = `${result.complaintsCount} por queja/abuso y ${result.bouncesCount} por rebote`;
    const message =
      result.syncedCount > 0
        ? `Actualizados ${result.syncedCount} contacto(s) (${result.createdCount} nuevos, ${result.updatedCount} modificados) de ${result.totalSuppressed} en AWS SES (${details}).`
        : `Sin cambios nuevos: ${result.totalSuppressed} supresiones verificadas en AWS SES (${details}).`;
    return NextResponse.json({
      success: true,
      message,
      result,
    });
  } catch (error) {
    return handleApiError(error, {
      context: "POST /api/admin/email-marketing/aws-sync-suppression",
      message: "Error al sincronizar supresiones con AWS SES.",
      field: "error",
    });
  }
}
