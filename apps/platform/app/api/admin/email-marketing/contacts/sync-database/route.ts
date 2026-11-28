import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin/requireAdmin";
import { reconcileMarketingContactsFromDb } from "@/lib/marketing/reconcile";
import { syncAwsSuppressionListToDb } from "@/lib/marketing/sender";
import { handleApiError } from "@/lib/errors/server-error";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  try {
    const reconcile = await reconcileMarketingContactsFromDb({ force: true });
    let sesSuppression = { syncedCount: 0, totalSuppressed: 0, complaintsCount: 0, bouncesCount: 0 };
    try {
      sesSuppression = await syncAwsSuppressionListToDb();
    } catch (sesError) {
      console.warn("[SYNC DATABASE] AWS SES suppression sync skipped:", sesError);
    }

    return NextResponse.json({
      success: true,
      reconcile,
      sesSuppression,
      message: `Sincronización completada: ${reconcile.upsertedUsers} usuarios, ${reconcile.upsertedGuests} invitados de eventos y ${sesSuppression.syncedCount} supresiones SES actualizadas.`,
    });
  } catch (error) {
    return handleApiError(error, {
      context: "POST /api/admin/email-marketing/contacts/sync-database",
      message: "No se pudo sincronizar la base de datos.",
      field: "error",
    });
  }
}
