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
    let sesSuppression = {
      syncedCount: 0,
      createdCount: 0,
      updatedCount: 0,
      unchangedCount: 0,
      totalSuppressed: 0,
      complaintsCount: 0,
      bouncesCount: 0,
    };
    let sesError: string | null = null;
    try {
      sesSuppression = await syncAwsSuppressionListToDb();
    } catch (err) {
      sesError = err instanceof Error ? err.message : "No se pudo consultar AWS SES.";
      console.warn("[SYNC DATABASE] AWS SES suppression sync skipped:", err);
    }

    const changes: string[] = [];
    if (reconcile.upsertedUsers > 0) changes.push(`${reconcile.upsertedUsers} usuarios`);
    if (reconcile.upsertedGuests > 0) changes.push(`${reconcile.upsertedGuests} invitados`);
    if (reconcile.syncedUnsubscribed > 0) changes.push(`${reconcile.syncedUnsubscribed} desuscritos`);
    if (reconcile.syncedClosedOrGhost > 0) changes.push(`${reconcile.syncedClosedOrGhost} cuentas cerradas`);
    if (reconcile.syncedBounced > 0) changes.push(`${reconcile.syncedBounced} rebotes locales`);
    if (reconcile.syncedComplaints > 0) changes.push(`${reconcile.syncedComplaints} quejas locales`);
    if (sesSuppression.createdCount > 0) changes.push(`${sesSuppression.createdCount} supresiones SES nuevas`);
    if (sesSuppression.updatedCount > 0) changes.push(`${sesSuppression.updatedCount} supresiones SES actualizadas`);

    let message: string;
    if (changes.length > 0) {
      const sesTail = sesError
        ? " (AWS SES no disponible)."
        : ` (${sesSuppression.totalSuppressed} supresiones verificadas en AWS SES).`;
      message = `Actualizado: ${changes.join(", ")}${sesTail}`;
    } else if (sesError) {
      message = "Sin cambios en la base local. No se pudo conectar con AWS SES.";
    } else {
      message = `Sin cambios nuevos: base al día (${sesSuppression.totalSuppressed} supresiones verificadas en AWS SES).`;
    }

    return NextResponse.json({
      success: true,
      reconcile,
      sesSuppression,
      sesError,
      message,
    });
  } catch (error) {
    return handleApiError(error, {
      context: "POST /api/admin/email-marketing/contacts/sync-database",
      message: "No se pudo sincronizar la base de datos.",
      field: "error",
    });
  }
}
