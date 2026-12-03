import {
  GetAccountCommand,
  ListSuppressedDestinationsCommand,
  SendEmailCommand,
} from "@aws-sdk/client-sesv2";
import { prisma } from "@/lib/db";
import { getSesV2Client } from "@/lib/mails/sesClient";
import {
  buildAudienceContactWhere,
  parseAudienceFilters,
} from "./service";
import { reconcileMarketingContactsFromDb } from "./reconcile";
import {
  generateUnsubscribeUrls,
  injectTracking,
  normalizeEmail,
  renderTemplateVariables,
  syncPreheaderHtml,
} from "./templates";

export interface AwsAccountMetrics {
  sentLast24Hours: number;
  max24HourSend: number;
  maxSendRate: number;
  productionAccessEnabled: boolean;
  sendingEnabled: boolean;
}

export interface SuppressionSyncResult {
  syncedCount: number;
  createdCount: number;
  updatedCount: number;
  unchangedCount: number;
  totalSuppressed: number;
  complaintsCount: number;
  bouncesCount: number;
}

function formatSenderAddress(email: string, name: string): string {
  const cleanEmail = email.trim();
  if (cleanEmail.includes("<") && cleanEmail.includes(">")) {
    return cleanEmail;
  }
  const cleanName = name.trim() || "LUMINUS";
  return `"${cleanName}" <${cleanEmail}>`;
}

export async function getAwsSesAccountMetrics(): Promise<AwsAccountMetrics | null> {
  try {
    const sesClient = getSesV2Client();
    const response = await sesClient.send(new GetAccountCommand({}));
    return {
      sentLast24Hours: response.SendQuota?.SentLast24Hours || 0,
      max24HourSend: response.SendQuota?.Max24HourSend || 50000,
      maxSendRate: response.SendQuota?.MaxSendRate || 14,
      productionAccessEnabled: Boolean(response.ProductionAccessEnabled),
      sendingEnabled: response.SendingEnabled !== false,
    };
  } catch (error) {
    console.error("[AWS SES ANALYTICS ERROR]:", error);
    return null;
  }
}

export async function syncAwsSuppressionListToDb(): Promise<SuppressionSyncResult> {
  const sesClient = getSesV2Client();
  const suppressedMap = new Map<string, { reason: string; date?: string }>();
  let nextToken: string | undefined = undefined;

  do {
    const response: any = await sesClient.send(
      new ListSuppressedDestinationsCommand({
        PageSize: 100,
        NextToken: nextToken,
      })
    );

    for (const summary of response.SuppressedDestinationSummaries || []) {
      if (summary.EmailAddress) {
        const emailNorm = normalizeEmail(summary.EmailAddress);
        suppressedMap.set(emailNorm, {
          reason: summary.Reason || "BOUNCE",
          date: summary.LastUpdateTime
            ? new Date(summary.LastUpdateTime).toISOString().slice(0, 10)
            : undefined,
        });
      }
    }
    nextToken = response.NextToken;
  } while (nextToken);

  if (suppressedMap.size === 0) {
    return {
      syncedCount: 0,
      createdCount: 0,
      updatedCount: 0,
      unchangedCount: 0,
      totalSuppressed: 0,
      complaintsCount: 0,
      bouncesCount: 0,
    };
  }

  let complaintsCount = 0;
  let bouncesCount = 0;
  let createdCount = 0;
  let updatedCount = 0;
  let unchangedCount = 0;
  const entries = Array.from(suppressedMap.entries());
  const allEmails = entries.map(([email]) => email);

  for (const [, info] of entries) {
    if (info.reason.toUpperCase() === "COMPLAINT") complaintsCount++;
    else bouncesCount++;
  }

  const [existingContacts, existingUnsubs] = await Promise.all([
    prisma.marketingContact.findMany({
      where: { email: { in: allEmails } },
      select: { email: true, status: true, bounceReason: true },
    }),
    prisma.unsubscribedEmail.findMany({
      where: { email: { in: allEmails } },
      select: { email: true, reason: true },
    }),
  ]);

  const contactByEmail = new Map(existingContacts.map((c) => [c.email, c]));
  const unsubByEmail = new Map(existingUnsubs.map((u) => [u.email, u]));

  const CHUNK = 50;
  for (let i = 0; i < entries.length; i += CHUNK) {
    const slice = entries.slice(i, i + CHUNK);
    await Promise.all(
      slice.map(async ([email, info]) => {
        const isComplaint = info.reason.toUpperCase() === "COMPLAINT";
        const targetStatus = isComplaint ? "COMPLAINT" : "BOUNCED";
        const reasonText = isComplaint
          ? "Reporte de abuso / spam en AWS SES"
          : "Rebote de entrega (Bounce) en AWS SES";
        const targetBounceReason = `${reasonText}${info.date ? ` (${info.date})` : ""}`;
        const targetUnsubReason = `AWS SES ${info.reason}`;

        const existingContact = contactByEmail.get(email);
        const contactNeedsSync =
          !existingContact ||
          existingContact.status !== targetStatus ||
          existingContact.bounceReason !== targetBounceReason;

        if (contactNeedsSync) {
          await prisma.marketingContact.upsert({
            where: { email },
            create: {
              email,
              firstName: "Contacto",
              lastName: "Suprimido (AWS)",
              status: targetStatus,
              source: "AWS SES Suppression Sync",
              tags: ["AWS SES", isComplaint ? "complaint" : "bounced"],
              bounceReason: targetBounceReason,
            },
            update: {
              status: targetStatus,
              bounceReason: targetBounceReason,
            },
          });
          if (existingContact) updatedCount++;
          else createdCount++;
        } else {
          unchangedCount++;
        }

        const existingUnsub = unsubByEmail.get(email);
        if (!existingUnsub || existingUnsub.reason !== targetUnsubReason) {
          await prisma.unsubscribedEmail.upsert({
            where: { email },
            create: {
              email,
              reason: targetUnsubReason,
              source: isComplaint ? "ses_complaint" : "ses_bounce",
            },
            update: { reason: targetUnsubReason },
          });
        }
      })
    );
  }

  return {
    syncedCount: createdCount + updatedCount,
    createdCount,
    updatedCount,
    unchangedCount,
    totalSuppressed: suppressedMap.size,
    complaintsCount,
    bouncesCount,
  };
}

async function sendWithOptionalConfigSet(
  sesClient: ReturnType<typeof getSesV2Client>,
  input: Omit<ConstructorParameters<typeof SendEmailCommand>[0], "ConfigurationSetName">,
  configurationSet?: string
) {
  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await sesClient.send(
        new SendEmailCommand({
          ...input,
          ...(configurationSet ? { ConfigurationSetName: configurationSet } : {}),
        })
      );
    } catch (err: any) {
      if (configurationSet && err?.name === "ConfigurationSetDoesNotExistException") {
        return await sesClient.send(new SendEmailCommand(input));
      }
      const isThrottle =
        err?.name === "TooManyRequestsException" ||
        err?.name === "ThrottlingException" ||
        err?.name === "Throttling";
      if (isThrottle && attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, attempt * 300));
        continue;
      }
      throw err;
    }
  }
  throw new Error("SES send retry exhausted");
}

export async function sendCampaignTestEmails(params: {
  toEmail: string;
  subject: string;
  previewText?: string;
  fromEmail: string;
  fromName: string;
  htmlContent: string;
  campaignId?: string;
}): Promise<{ success: boolean; messageId?: string; error?: string }> {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const validEmails = params.toEmail
    .split(/[,;\s]+/)
    .map((e) => normalizeEmail(e))
    .filter((e) => emailRegex.test(e));

  if (validEmails.length === 0) {
    return {
      success: false,
      error: "Ingresa al menos una dirección de correo válida.",
    };
  }

  const sesClient = getSesV2Client();
  const formattedSender = formatSenderAddress(params.fromEmail, params.fromName);
  const configurationSet = process.env.SES_CONFIGURATION_MARKETING?.trim() || "";
  const syncedHtml = syncPreheaderHtml(params.htmlContent, params.previewText);
  const validCampaignId =
    params.campaignId && /^[0-9a-f-]{36}$/i.test(params.campaignId) ? params.campaignId : null;

  const messageIds: string[] = [];

  for (const email of validEmails) {
    const renderedHtml = renderTemplateVariables(syncedHtml, {
      email,
      firstName: "Usuario de Prueba",
      lastName: "LUMINUS",
    });

    const log = await prisma.sentEmailLog.create({
      data: {
        campaignId: validCampaignId,
        recipient: email,
        subject: `[PRUEBA] ${params.subject}`,
        htmlBody: renderedHtml,
        status: "SENDING",
      },
    });

    const trackedHtml = injectTracking(renderedHtml, log.id);
    const { apiUrl, mailtoUrl } = generateUnsubscribeUrls(email);

    try {
      const response = await sendWithOptionalConfigSet(
        sesClient,
        {
          FromEmailAddress: formattedSender,
          Destination: { ToAddresses: [email] },
          Content: {
            Simple: {
              Subject: { Data: `[PRUEBA] ${params.subject}`, Charset: "UTF-8" },
              Body: { Html: { Data: trackedHtml, Charset: "UTF-8" } },
              Headers: [
                { Name: "List-Unsubscribe", Value: `<${apiUrl}>, <${mailtoUrl}>` },
                { Name: "List-Unsubscribe-Post", Value: "List-Unsubscribe=One-Click" },
              ],
            },
          },
        },
        configurationSet
      );

      if (response.MessageId) {
        messageIds.push(response.MessageId);
      }

      await prisma.sentEmailLog.update({
        where: { id: log.id },
        data: {
          status: "SUCCESS",
          messageId: response.MessageId || null,
          htmlBody: trackedHtml,
        },
      });
    } catch (err: any) {
      const errMsg = String(err?.message || err).slice(0, 400);
      await prisma.sentEmailLog.update({
        where: { id: log.id },
        data: { status: "FAILED", errorDetails: errMsg },
      });
      return { success: false, error: `Error AWS SES: ${errMsg}` };
    }
  }

  return { success: true, messageId: messageIds.join(", ") };
}

export async function resolveCampaignEligibleContacts(campaignId: string) {
  await reconcileMarketingContactsFromDb({ force: true });

  const campaign = await prisma.marketingCampaign.findUnique({
    where: { id: campaignId },
    include: { audience: true },
  });
  if (!campaign) {
    throw new Error("Campaña no encontrada.");
  }

  let where: any = { status: "ACTIVE" };
  if (campaign.audience) {
    where = await buildAudienceContactWhere(parseAudienceFilters(campaign.audience.filters), {
      activeOnly: true,
    });
  } else if (campaign.targetTags && campaign.targetTags.length > 0) {
    where = { status: "ACTIVE", tags: { hasSome: campaign.targetTags } };
  }

  const [contacts, unsubscribedRows, optedOutGuests, alreadyLoggedRows] = await Promise.all([
    prisma.marketingContact.findMany({
      where,
      orderBy: { createdAt: "desc" },
      select: { id: true, email: true, firstName: true, lastName: true },
    }),
    prisma.unsubscribedEmail.findMany({ select: { email: true } }),
    prisma.eventGuest.findMany({
      where: { marketingConsent: false },
      select: { email: true },
    }),
    prisma.sentEmailLog.findMany({
      where: { campaignId },
      select: { recipient: true },
    }),
  ]);

  const excludedSet = new Set<string>([
    ...unsubscribedRows.map((u) => normalizeEmail(u.email)),
    ...optedOutGuests.map((g) => normalizeEmail(g.email)),
  ]);
  const alreadySentSet = new Set<string>(
    alreadyLoggedRows.map((l) => normalizeEmail(l.recipient))
  );

  const seen = new Set<string>();
  const eligible: typeof contacts = [];
  const pending: typeof contacts = [];

  for (const c of contacts) {
    const norm = normalizeEmail(c.email);
    if (!norm.includes("@") || seen.has(norm) || excludedSet.has(norm)) continue;
    seen.add(norm);
    eligible.push(c);
    if (!alreadySentSet.has(norm)) {
      pending.push(c);
    }
  }

  return { campaign, eligible, pending, alreadySentCount: alreadySentSet.size };
}

export interface CampaignSendProgressEvent {
  type: "progress";
  lastEmail: string;
  lastStatus: "SUCCESS" | "FAILED";
  lastError?: string;
  sentCount: number;
  failedCount: number;
  remaining: number;
  totalRecipients: number;
}

/**
 * Sends up to `batchSize` pending recipients for a campaign in one safe HTTP turn.
 * Paced at ~80% of the SES account's MaxSendRate (default 14/s -> ~11/s) with
 * bounded concurrency, and idempotent via `sent_email_logs`.
 */
export async function sendCampaignChunk(
  campaignId: string,
  options?: {
    batchSize?: number;
    delayMs?: number;
    maxPerSecond?: number;
    concurrency?: number;
    onProgress?: (event: CampaignSendProgressEvent) => void | Promise<void>;
  }
): Promise<{
  campaignId: string;
  status: "SENDING" | "COMPLETED";
  processedInChunk: number;
  sentInChunk: number;
  failedInChunk: number;
  sentCount: number;
  failedCount: number;
  totalRecipients: number;
  remaining: number;
}> {
  const batchSize = Math.min(200, Math.max(1, options?.batchSize || 100));

  const { campaign, eligible, pending } = await resolveCampaignEligibleContacts(campaignId);
  const totalRecipients = eligible.length;

  if (pending.length === 0) {
    const updated = await prisma.marketingCampaign.update({
      where: { id: campaignId },
      data: {
        status: "COMPLETED",
        totalRecipients,
        lastSentAt: new Date(),
      },
    });
    return {
      campaignId,
      status: "COMPLETED",
      processedInChunk: 0,
      sentInChunk: 0,
      failedInChunk: 0,
      sentCount: updated.sentCount,
      failedCount: updated.failedCount,
      totalRecipients,
      remaining: 0,
    };
  }

  await prisma.marketingCampaign.update({
    where: { id: campaignId },
    data: { status: "SENDING", totalRecipients },
  });

  const sesClient = getSesV2Client();
  const formattedSender = formatSenderAddress(campaign.fromEmail, campaign.fromName);
  const configurationSet = process.env.SES_CONFIGURATION_MARKETING?.trim() || "";
  const syncedTemplate = syncPreheaderHtml(campaign.htmlContent, campaign.previewText);

  let targetRate = options?.maxPerSecond;
  if (!targetRate) {
    const accountMetrics = await getAwsSesAccountMetrics();
    const maxSendRate = accountMetrics?.maxSendRate || 14;
    targetRate = Math.max(1, Math.floor(maxSendRate * 0.8));
  }
  const minIntervalMs =
    typeof options?.delayMs === "number"
      ? Math.max(0, options.delayMs)
      : Math.ceil(1000 / targetRate);

  const chunk = pending.slice(0, batchSize);
  const workerCount = Math.min(chunk.length, Math.max(1, options?.concurrency ?? 4));
  let cursor = 0;
  let processedInChunk = 0;
  let sentInChunk = 0;
  let failedInChunk = 0;
  let nextSlotAt = Date.now();

  const waitForRateSlot = async () => {
    if (minIntervalMs <= 0) return;
    const now = Date.now();
    const scheduled = Math.max(now, nextSlotAt);
    nextSlotAt = scheduled + minIntervalMs;
    const waitMs = scheduled - now;
    if (waitMs > 0) {
      await new Promise((r) => setTimeout(r, waitMs));
    }
  };

  const runWorker = async () => {
    while (true) {
      const idx = cursor++;
      if (idx >= chunk.length) return;
      const contact = chunk[idx];

      await waitForRateSlot();

      const renderedHtml = renderTemplateVariables(syncedTemplate, contact);
      const renderedSubject = renderTemplateVariables(campaign.subject, contact);

      const log = await prisma.sentEmailLog.create({
        data: {
          campaignId,
          recipient: contact.email,
          subject: renderedSubject,
          htmlBody: renderedHtml,
          status: "SENDING",
        },
      });

      const trackedHtml = injectTracking(renderedHtml, log.id);
      const { apiUrl, mailtoUrl } = generateUnsubscribeUrls(contact.email);

      let lastStatus: "SUCCESS" | "FAILED" = "SUCCESS";
      let lastError: string | undefined;

      try {
        const res = await sendWithOptionalConfigSet(
          sesClient,
          {
            FromEmailAddress: formattedSender,
            Destination: { ToAddresses: [contact.email] },
            Content: {
              Simple: {
                Subject: { Data: renderedSubject, Charset: "UTF-8" },
                Body: { Html: { Data: trackedHtml, Charset: "UTF-8" } },
                Headers: [
                  { Name: "List-Unsubscribe", Value: `<${apiUrl}>, <${mailtoUrl}>` },
                  { Name: "List-Unsubscribe-Post", Value: "List-Unsubscribe=One-Click" },
                ],
              },
            },
          },
          configurationSet
        );

        sentInChunk++;
        await prisma.sentEmailLog.update({
          where: { id: log.id },
          data: {
            status: "SUCCESS",
            messageId: res.MessageId || null,
            htmlBody: trackedHtml,
          },
        });
      } catch (err: any) {
        lastStatus = "FAILED";
        failedInChunk++;
        const errMsg = String(err?.message || err).slice(0, 400);
        lastError = errMsg;
        await prisma.sentEmailLog.update({
          where: { id: log.id },
          data: { status: "FAILED", errorDetails: errMsg },
        });
        const isRecipientBounce =
          err?.name === "BadRequestException" ||
          /address|recipient|blacklist|suppression/i.test(errMsg);
        if (isRecipientBounce) {
          await prisma.marketingContact.update({
            where: { id: contact.id },
            data: { status: "BOUNCED", bounceReason: errMsg },
          });
        }
      }

      processedInChunk++;
      if (options?.onProgress) {
        await options.onProgress({
          type: "progress",
          lastEmail: contact.email,
          lastStatus,
          lastError,
          sentCount: campaign.sentCount + sentInChunk,
          failedCount: campaign.failedCount + failedInChunk,
          remaining: Math.max(0, pending.length - processedInChunk),
          totalRecipients,
        });
      }
    }
  };

  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));

  const remaining = Math.max(0, pending.length - chunk.length);
  const nextStatus = remaining === 0 ? "COMPLETED" : "SENDING";

  const updatedCampaign = await prisma.marketingCampaign.update({
    where: { id: campaignId },
    data: {
      status: nextStatus,
      totalRecipients,
      sentCount: { increment: sentInChunk },
      failedCount: { increment: failedInChunk },
      lastSentAt: new Date(),
    },
  });

  return {
    campaignId,
    status: nextStatus,
    processedInChunk: chunk.length,
    sentInChunk,
    failedInChunk,
    sentCount: updatedCampaign.sentCount,
    failedCount: updatedCampaign.failedCount,
    totalRecipients,
    remaining,
  };
}
