import { prisma } from "@/lib/db";
import { invalidateServerCacheKey, withServerCache } from "@/lib/serverCache";

const RECONCILE_CACHE_KEY = "marketing:reconcile";
const RECONCILE_TTL_MS = 30_000;
const SYSTEM_EMAIL = "info@luminuslatam.com";

export interface MarketingReconcileResult {
  upsertedUsers: number;
  upsertedGuests: number;
  syncedUnsubscribed: number;
  syncedClosedOrGhost: number;
  syncedBounced: number;
  syncedComplaints: number;
  reconciledAt: string;
}

/**
 * Reconciles `marketing_contacts` with the live transactional database:
 * - Active, non-ghost, non-closed `users` + `user_profiles`
 * - `event_guests` with marketing consent
 * - `unsubscribed_emails`
 * - Closed / disabled / ghost `users`
 * - Hard bounces and complaints from `sent_email_logs`
 *
 * Preserves existing tags, notes, and custom/CSV leads.
 * Cached for 30s on reads; pass `{ force: true }` before campaign sends or manual sync.
 */
export async function reconcileMarketingContactsFromDb(options?: {
  force?: boolean;
}): Promise<MarketingReconcileResult> {
  if (options?.force) {
    invalidateServerCacheKey(RECONCILE_CACHE_KEY);
  }

  return withServerCache<MarketingReconcileResult>(
    RECONCILE_CACHE_KEY,
    async () => {
      // 1. Upsert active platform users + profiles
      const upsertedUsers = await prisma.$executeRaw`
        INSERT INTO marketing_contacts (
          email, first_name, last_name, country, city, profession, source, user_id, created_at, updated_at
        )
        SELECT DISTINCT ON (LOWER(TRIM(u.email)))
          LOWER(TRIM(u.email)) AS email,
          COALESCE(NULLIF(TRIM(up.first_name), ''), '') AS first_name,
          COALESCE(NULLIF(TRIM(up.last_name), ''), '') AS last_name,
          NULLIF(TRIM(up.country), '') AS country,
          NULLIF(TRIM(up.city), '') AS city,
          NULLIF(TRIM(up.profession), '') AS profession,
          'platform-user' AS source,
          u.id AS user_id,
          COALESCE(u.created_at, NOW()) AS created_at,
          NOW() AS updated_at
        FROM users u
        LEFT JOIN user_profiles up ON up.user_id = u.id
        WHERE u.status = 'active'
          AND u.is_ghost = false
          AND u.closed_at IS NULL
          AND TRIM(u.email) <> ''
          AND LOWER(TRIM(u.email)) <> ${SYSTEM_EMAIL}
        ORDER BY LOWER(TRIM(u.email)), u.created_at DESC
        ON CONFLICT (email) DO UPDATE SET
          user_id = EXCLUDED.user_id,
          first_name = CASE WHEN EXCLUDED.first_name <> '' THEN EXCLUDED.first_name ELSE marketing_contacts.first_name END,
          last_name = CASE WHEN EXCLUDED.last_name <> '' THEN EXCLUDED.last_name ELSE marketing_contacts.last_name END,
          country = COALESCE(EXCLUDED.country, marketing_contacts.country),
          city = COALESCE(EXCLUDED.city, marketing_contacts.city),
          profession = COALESCE(EXCLUDED.profession, marketing_contacts.profession),
          source = COALESCE(marketing_contacts.source, 'platform-user'),
          updated_at = NOW()
        WHERE
          marketing_contacts.user_id IS DISTINCT FROM EXCLUDED.user_id
          OR (EXCLUDED.first_name <> '' AND marketing_contacts.first_name IS DISTINCT FROM EXCLUDED.first_name)
          OR (EXCLUDED.last_name <> '' AND marketing_contacts.last_name IS DISTINCT FROM EXCLUDED.last_name)
          OR (EXCLUDED.country IS NOT NULL AND marketing_contacts.country IS DISTINCT FROM EXCLUDED.country)
          OR (EXCLUDED.city IS NOT NULL AND marketing_contacts.city IS DISTINCT FROM EXCLUDED.city)
          OR (EXCLUDED.profession IS NOT NULL AND marketing_contacts.profession IS DISTINCT FROM EXCLUDED.profession)
      `;

      // 2. Upsert event guests with marketing consent (without overwriting platform user fields if already set)
      const upsertedGuests = await prisma.$executeRaw`
        INSERT INTO marketing_contacts (
          email, first_name, last_name, country, city, source, created_at, updated_at
        )
        SELECT DISTINCT ON (LOWER(TRIM(eg.email)))
          LOWER(TRIM(eg.email)) AS email,
          COALESCE(NULLIF(TRIM(eg.first_name), ''), '') AS first_name,
          COALESCE(NULLIF(TRIM(eg.last_name), ''), '') AS last_name,
          NULLIF(TRIM(eg.country), '') AS country,
          NULLIF(TRIM(eg.city), '') AS city,
          'event-guest' AS source,
          COALESCE(eg.created_at, NOW()) AS created_at,
          NOW() AS updated_at
        FROM event_guests eg
        WHERE eg.marketing_consent = true
          AND TRIM(eg.email) <> ''
          AND LOWER(TRIM(eg.email)) <> ${SYSTEM_EMAIL}
        ORDER BY LOWER(TRIM(eg.email)), eg.created_at DESC
        ON CONFLICT (email) DO UPDATE SET
          first_name = CASE WHEN marketing_contacts.first_name = '' AND EXCLUDED.first_name <> '' THEN EXCLUDED.first_name ELSE marketing_contacts.first_name END,
          last_name = CASE WHEN marketing_contacts.last_name = '' AND EXCLUDED.last_name <> '' THEN EXCLUDED.last_name ELSE marketing_contacts.last_name END,
          country = COALESCE(marketing_contacts.country, EXCLUDED.country),
          city = COALESCE(marketing_contacts.city, EXCLUDED.city),
          source = COALESCE(marketing_contacts.source, 'event-guest'),
          updated_at = NOW()
        WHERE
          (marketing_contacts.first_name = '' AND EXCLUDED.first_name <> '')
          OR (marketing_contacts.last_name = '' AND EXCLUDED.last_name <> '')
          OR (marketing_contacts.country IS NULL AND EXCLUDED.country IS NOT NULL)
          OR (marketing_contacts.city IS NULL AND EXCLUDED.city IS NOT NULL)
      `;

      // 3. Sync unsubscribed emails
      const unsubscribedRows = await prisma.unsubscribedEmail.findMany({
        select: { email: true },
      });
      const unsubEmails = Array.from(
        new Set(unsubscribedRows.map((r) => r.email.trim().toLowerCase()).filter(Boolean))
      );
      let syncedUnsubscribed = 0;
      if (unsubEmails.length > 0) {
        const res = await prisma.marketingContact.updateMany({
          where: { email: { in: unsubEmails }, status: { not: "UNSUBSCRIBED" } },
          data: { status: "UNSUBSCRIBED" },
        });
        syncedUnsubscribed = res.count;
      }

      // 4. Sync closed, disabled, deleted, or ghost users
      const closedUsers = await prisma.user.findMany({
        where: {
          OR: [
            { status: { not: "active" } },
            { isGhost: true },
            { closedAt: { not: null } },
          ],
        },
        select: { email: true },
      });
      const closedEmails = Array.from(
        new Set(closedUsers.map((u) => u.email.trim().toLowerCase()).filter(Boolean))
      );
      let syncedClosedOrGhost = 0;
      if (closedEmails.length > 0) {
        const res = await prisma.marketingContact.updateMany({
          where: { email: { in: closedEmails }, status: "ACTIVE" },
          data: { status: "UNSUBSCRIBED" },
        });
        syncedClosedOrGhost = res.count;
      }

      // 5. Sync bounces and complaints from sent_email_logs
      const suppressionLogs = await prisma.sentEmailLog.findMany({
        where: { status: { in: ["BOUNCED", "COMPLAINT"] } },
        select: { recipient: true, status: true },
      });
      const complaintEmails = Array.from(
        new Set(
          suppressionLogs
            .filter((l) => l.status === "COMPLAINT")
            .map((l) => l.recipient.trim().toLowerCase())
            .filter(Boolean)
        )
      );
      const bouncedEmails = Array.from(
        new Set(
          suppressionLogs
            .filter((l) => l.status === "BOUNCED" && !complaintEmails.includes(l.recipient.trim().toLowerCase()))
            .map((l) => l.recipient.trim().toLowerCase())
            .filter(Boolean)
        )
      );

      let syncedComplaints = 0;
      if (complaintEmails.length > 0) {
        const res = await prisma.marketingContact.updateMany({
          where: { email: { in: complaintEmails }, status: "ACTIVE" },
          data: { status: "COMPLAINT", bounceReason: "SES Complaint" },
        });
        syncedComplaints = res.count;
      }

      let syncedBounced = 0;
      if (bouncedEmails.length > 0) {
        const res = await prisma.marketingContact.updateMany({
          where: { email: { in: bouncedEmails }, status: "ACTIVE" },
          data: { status: "BOUNCED", bounceReason: "SES Bounce" },
        });
        syncedBounced = res.count;
      }

      return {
        upsertedUsers: Number(upsertedUsers),
        upsertedGuests: Number(upsertedGuests),
        syncedUnsubscribed,
        syncedClosedOrGhost,
        syncedBounced,
        syncedComplaints,
        reconciledAt: new Date().toISOString(),
      };
    },
    { ttlMs: RECONCILE_TTL_MS, tags: [RECONCILE_CACHE_KEY] }
  );
}
