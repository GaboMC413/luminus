import { SendEmailCommand } from "@aws-sdk/client-sesv2";
import fs from "fs";
import path from "path";
import { getSesV2Client } from "./sesClient";
import { renderPasswordResetEmailHtml } from "./passwordReset";
import { renderWelcomeEmailHtml } from "./welcome";
import { renderEmailChangeVerificationHtml } from "./emailChange";
import { renderMecenasWelcomeEmailHtml, MecenasWelcomeEmailOptions } from "./mecenasWelcome";
import { renderMecenasUpgradeEmailHtml, MecenasUpgradeEmailOptions } from "./mecenasUpgrade";
import { renderMembershipCanceledEmailHtml, MembershipCanceledEmailOptions } from "./membershipCanceled";
import { renderMembershipSwitchAnnualEmailHtml, MembershipSwitchAnnualEmailOptions } from "./membershipSwitchAnnual";
import { renderMembershipSwitchMonthlyEmailHtml, MembershipSwitchMonthlyEmailOptions } from "./membershipSwitchMonthly";
import {
  getIntroSessionEmailSubject,
  renderIntroSessionEmailHtml,
  type IntroSessionEmailOptions,
} from "./introSession";
import {
  renderSpecialistApprovedEmailHtml,
  SPECIALIST_APPROVED_EMAIL_SUBJECT,
  type SpecialistApprovedEmailOptions,
} from "./specialistApproved";
import {
  renderSpecialistInviteEmailHtml,
  SPECIALIST_INVITE_EMAIL_SUBJECT,
  type SpecialistInviteEmailOptions,
} from "./specialistInvite";

function isSesConfigured() {
  if (process.env.NODE_ENV === "production") {
    return true;
  }
  return Boolean(process.env.SES_ACCESS_KEY_ID && process.env.SES_SECRET_ACCESS_KEY);
}

function writeLocalEmailPreview(email: string, subject: string, htmlBody: string) {
  if (process.env.NODE_ENV === "production") {
    return;
  }
  try {
    const publicDir = path.join(process.cwd(), "public");
    if (!fs.existsSync(publicDir)) {
      fs.mkdirSync(publicDir, { recursive: true });
    }
    const htmlPath = path.join(publicDir, "temp-email.html");
    const previewContent = `
      <div style="font-family: sans-serif; padding: 20px; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px;">
        <div style="background-color: #0f172a; color: white; padding: 10px 20px; border-radius: 6px 6px 0 0; margin-bottom: 20px;">
          <strong>Destinatario:</strong> ${email}<br/>
          <strong>Asunto:</strong> ${subject}
        </div>
        ${htmlBody}
      </div>
    `;
    fs.writeFileSync(htmlPath, previewContent, "utf8");
    console.log(`[SES DEVELOPER]: Email HTML preview updated. View it at: http://localhost:3000/temp-email.html`);
  } catch (err) {
    console.error("Failed to write email preview to public/temp-email.html:", err);
  }
}

export interface EmailLogOptions {
  status?: "SUCCESS" | "FAILED" | "LOCAL_PREVIEW";
  messageId?: string | null;
  errorDetails?: string | null;
  metadata?: any;
}

async function logSentEmail(
  recipient: string,
  subject: string,
  htmlBody: string,
  options?: EmailLogOptions
) {
  try {
    const { prisma } = await import("../db");
    await prisma.sentEmailLog.create({
      data: {
        recipient,
        subject,
        htmlBody,
        status: options?.status || "SUCCESS",
        messageId: options?.messageId || null,
        errorDetails: options?.errorDetails || null,
        metadata: options?.metadata ? JSON.stringify(options.metadata) : null,
      },
    });

    // Auto-prune FIFO probabilistically so we don't query 3 times on every single email
    if (Math.random() < 0.1) {
      const excess = await prisma.sentEmailLog.findMany({
        orderBy: { createdAt: "desc" },
        skip: 100,
        take: 50,
        select: { id: true },
      });
      if (excess.length > 0) {
        await prisma.sentEmailLog.deleteMany({
          where: {
            id: { in: excess.map((r: { id: string }) => r.id) },
          },
        });
      }
    }
  } catch (err) {
    console.error("Failed to log sent email into sent_email_logs:", err);
  }
}

function formatSenderAddress(email: string, defaultName: string): string {
  const trimmed = email.trim();
  if (trimmed.includes("<") && trimmed.includes(">")) {
    return trimmed;
  }
  return `"${defaultName}" <${trimmed}>`;
}

function buildRawLog(data: {
  action: string;
  recipient: string;
  sender: string;
  subject: string;
  region: string;
  configurationSet?: string | null;
  status: "SUCCESS" | "FAILED" | "LOCAL_PREVIEW";
  messageId?: string | null;
  errorDetails?: string | null;
  startTime: string;
  endTime: string;
}): string {
  const lines = [
    `=== LOG TÉCNICO DE ENVÍO LUMINUS ===`,
    `[TIMESTAMP INICIO]: ${data.startTime}`,
    `[TIMESTAMP FIN]:    ${data.endTime}`,
    `[ACCIÓN]:           ${data.action}`,
    `[REMITENTE]:        ${data.sender}`,
    `[DESTINATARIO(S)]:  ${data.recipient}`,
    `[ASUNTO]:           ${data.subject}`,
    `[REGION AWS]:       ${data.region}`,
    `[CONFIG SET]:       ${data.configurationSet || "Ninguno"}`,
    `[ESTADO FINAL]:     ${data.status}`,
  ];
  if (data.messageId) {
    lines.push(`[MESSAGE ID AWS]:   ${data.messageId}`);
  }
  if (data.errorDetails) {
    lines.push(`[DETALLE DE ERROR]: ${data.errorDetails}`);
  }
  lines.push(`====================================`);
  return lines.join("\n");
}

export async function sendPasswordResetEmail(email: string, code: string) {
  const startTime = new Date().toISOString();
  const rawFrom = process.env.NOTIFICATION_FROM_EMAIL || process.env.SES_FROM_EMAIL || "notificaciones@luminuslatam.com";
  const fromEmail = formatSenderAddress(rawFrom, "LUMINUS LATAM");
  const subject = "Código de recuperación de LUMINUS";
  const htmlBody = renderPasswordResetEmailHtml(code);
  const textBody = `Tu código de recuperación de contraseña de LUMINUS es: ${code}. Vence en 15 minutos.`;
  const region = process.env.SES_REGION || process.env.AWS_REGION || "us-east-1";
  const configurationSet = process.env.SES_CONFIGURATION_NOTIFICACIONES || "luminus-notificaciones";

  writeLocalEmailPreview(email, subject, htmlBody);

  const baseMetadata: any = {
    sender: fromEmail,
    region,
    configurationSet,
    recipients: [email],
    timeline: [
      { step: "Solicitud de envío recibida", timestamp: startTime, success: true },
      { step: "Plantilla HTML renderizada", timestamp: new Date().toISOString(), details: `${Math.round(htmlBody.length / 1024)} KB`, success: true },
    ],
  };

  if (!isSesConfigured()) {
    const endTime = new Date().toISOString();
    console.log(`[SES DISABLED] Password reset email for ${email} logged locally. Code: ${code}`);
    baseMetadata.timeline.push({
      step: "Entorno Local (SES Desactivado)",
      timestamp: endTime,
      details: "Correo visualizado en entorno local / preview",
      success: true,
    });
    baseMetadata.rawLog = buildRawLog({
      action: "Recuperación de Contraseña",
      recipient: email,
      sender: fromEmail,
      subject,
      region,
      configurationSet,
      status: "LOCAL_PREVIEW",
      startTime,
      endTime,
    });
    await logSentEmail(email, subject, htmlBody, {
      status: "LOCAL_PREVIEW",
      metadata: baseMetadata,
    });
    return { success: true, mode: "local-preview", code };
  }

  const sesClient = getSesV2Client();

  const command = new SendEmailCommand({
    FromEmailAddress: fromEmail,
    Destination: { ToAddresses: [email] },
    Content: {
      Simple: {
        Subject: { Data: subject, Charset: "UTF-8" },
        Body: {
          Html: { Data: htmlBody, Charset: "UTF-8" },
          Text: { Data: textBody, Charset: "UTF-8" },
        },
      },
    },
    ...(configurationSet && { ConfigurationSetName: configurationSet }),
  });

  try {
    baseMetadata.timeline.push({
      step: "Comando AWS SES despachado",
      timestamp: new Date().toISOString(),
      details: `Region: ${region}${configurationSet ? `, ConfigSet: ${configurationSet}` : ""}`,
      success: true,
    });
    const response = await sesClient.send(command);
    const endTime = new Date().toISOString();
    console.log(`[SES SUCCESS] Password reset email sent to ${email}. MessageId: ${response.MessageId}`);
    
    baseMetadata.timeline.push({
      step: "Respuesta de AWS SES recibida exitosamente",
      timestamp: endTime,
      details: `MessageId: ${response.MessageId}`,
      success: true,
    });
    baseMetadata.rawLog = buildRawLog({
      action: "Recuperación de Contraseña",
      recipient: email,
      sender: fromEmail,
      subject,
      region,
      configurationSet,
      status: "SUCCESS",
      messageId: response.MessageId || null,
      startTime,
      endTime,
    });

    await logSentEmail(email, subject, htmlBody, {
      status: "SUCCESS",
      messageId: response.MessageId || null,
      metadata: baseMetadata,
    });
    return { success: true, messageId: response.MessageId };
  } catch (error: any) {
    const endTime = new Date().toISOString();
    const errorMsg = error?.message || String(error);
    console.error(`[SES ERROR] Failed to send password reset email to ${email}:`, error);
    
    baseMetadata.timeline.push({
      step: "Fallo al despachar en AWS SES",
      timestamp: endTime,
      details: `${error?.name || "SESError"}: ${errorMsg}`,
      success: false,
    });
    baseMetadata.rawLog = buildRawLog({
      action: "Recuperación de Contraseña",
      recipient: email,
      sender: fromEmail,
      subject,
      region,
      configurationSet,
      status: "FAILED",
      errorDetails: `${error?.name || "SESError"}: ${errorMsg}`,
      startTime,
      endTime,
    });

    await logSentEmail(email, subject, htmlBody, {
      status: "FAILED",
      errorDetails: `${error?.name || "SESError"}: ${errorMsg}`,
      metadata: baseMetadata,
    });
    throw error;
  }
}

async function sendStandardTransactionalEmail({
  email,
  subject,
  htmlBody,
  textBody,
  actionName,
  checkDuplicateSubject,
}: {
  email: string;
  subject: string;
  htmlBody: string;
  textBody: string;
  actionName: string;
  checkDuplicateSubject?: string;
}) {
  if (checkDuplicateSubject) {
    try {
      const { prisma } = await import("../db");
      const existingLog = await prisma.sentEmailLog.findFirst({
        where: {
          recipient: email,
          subject: { contains: checkDuplicateSubject },
          status: { in: ["SUCCESS", "LOCAL_PREVIEW"] },
        },
      });
      if (existingLog) {
        console.log(`[SES] ${actionName} already sent to ${email}. Skipping duplicate.`);
        return { success: true, mode: "already-sent" };
      }
    } catch (err) {
      // Proceed if check fails
    }
  }

  const startTime = new Date().toISOString();
  const rawFrom = process.env.NOTIFICATION_FROM_EMAIL || process.env.SES_FROM_EMAIL || "notificaciones@luminuslatam.com";
  const fromEmail = formatSenderAddress(rawFrom, "LUMINUS LATAM");
  const region = process.env.SES_REGION || process.env.AWS_REGION || "us-east-1";
  const configurationSet = process.env.SES_CONFIGURATION_NOTIFICACIONES || "luminus-notificaciones";

  writeLocalEmailPreview(email, subject, htmlBody);

  const baseMetadata: any = {
    sender: fromEmail,
    region,
    configurationSet,
    recipients: [email],
    timeline: [
      { step: `Solicitud de ${actionName} recibida`, timestamp: startTime, success: true },
      { step: `Plantilla de ${actionName} renderizada`, timestamp: new Date().toISOString(), details: `${Math.round(htmlBody.length / 1024)} KB`, success: true },
    ],
  };

  if (!isSesConfigured()) {
    const endTime = new Date().toISOString();
    console.log(`[SES DISABLED] ${actionName} for ${email} generated locally.`);
    baseMetadata.timeline.push({
      step: "Entorno Local (SES Desactivado)",
      timestamp: endTime,
      details: "Correo grabado en preview local",
      success: true,
    });
    baseMetadata.rawLog = buildRawLog({
      action: actionName,
      recipient: email,
      sender: fromEmail,
      subject,
      region,
      configurationSet,
      status: "LOCAL_PREVIEW",
      startTime,
      endTime,
    });
    await logSentEmail(email, subject, htmlBody, {
      status: "LOCAL_PREVIEW",
      metadata: baseMetadata,
    });
    return { success: true, mode: "local-preview" };
  }

  const sesClient = getSesV2Client();
  const command = new SendEmailCommand({
    FromEmailAddress: fromEmail,
    Destination: { ToAddresses: [email] },
    Content: {
      Simple: {
        Subject: { Data: subject, Charset: "UTF-8" },
        Body: {
          Html: { Data: htmlBody, Charset: "UTF-8" },
          Text: { Data: textBody, Charset: "UTF-8" },
        },
      },
    },
    ...(configurationSet && { ConfigurationSetName: configurationSet }),
  });

  try {
    baseMetadata.timeline.push({
      step: "Comando AWS SES despachado",
      timestamp: new Date().toISOString(),
      details: `Region: ${region}${configurationSet ? `, ConfigSet: ${configurationSet}` : ""}`,
      success: true,
    });
    const response = await sesClient.send(command);
    const endTime = new Date().toISOString();
    console.log(`[SES SUCCESS] ${actionName} sent to ${email}. MessageId: ${response.MessageId}`);

    baseMetadata.timeline.push({
      step: "Respuesta de AWS SES recibida exitosamente",
      timestamp: endTime,
      details: `MessageId: ${response.MessageId}`,
      success: true,
    });
    baseMetadata.rawLog = buildRawLog({
      action: actionName,
      recipient: email,
      sender: fromEmail,
      subject,
      region,
      configurationSet,
      status: "SUCCESS",
      messageId: response.MessageId || null,
      startTime,
      endTime,
    });

    await logSentEmail(email, subject, htmlBody, {
      status: "SUCCESS",
      messageId: response.MessageId || null,
      metadata: baseMetadata,
    });
    return { success: true, messageId: response.MessageId };
  } catch (error: any) {
    const endTime = new Date().toISOString();
    const errorMsg = error?.message || String(error);
    console.error(`[SES ERROR] Failed to send ${actionName} to ${email}:`, error);

    baseMetadata.timeline.push({
      step: "Fallo al despachar en AWS SES",
      timestamp: endTime,
      details: `${error?.name || "SESError"}: ${errorMsg}`,
      success: false,
    });
    baseMetadata.rawLog = buildRawLog({
      action: actionName,
      recipient: email,
      sender: fromEmail,
      subject,
      region,
      configurationSet,
      status: "FAILED",
      errorDetails: `${error?.name || "SESError"}: ${errorMsg}`,
      startTime,
      endTime,
    });

    await logSentEmail(email, subject, htmlBody, {
      status: "FAILED",
      errorDetails: `${error?.name || "SESError"}: ${errorMsg}`,
      metadata: baseMetadata,
    });
    throw error;
  }
}

export async function sendWelcomeEmail(email: string, name: string = "Usuario") {
  const subject = "Te damos la bienvenida a LUMINUS";
  const htmlBody = renderWelcomeEmailHtml(name);
  const textBody = `Te damos la bienvenida a LUMINUS, ${name}. Una red creada para conectar, aprender y cuidar tu bienestar.`;
  return sendStandardTransactionalEmail({
    email,
    subject,
    htmlBody,
    textBody,
    actionName: "Email de Bienvenida Gratuito",
    checkDuplicateSubject: "bienvenida a LUMINUS",
  });
}

export async function sendSpecialistApprovedEmail(
  email: string,
  options: SpecialistApprovedEmailOptions = {}
) {
  const name = options.name?.trim() || "Especialista";
  const subject = SPECIALIST_APPROVED_EMAIL_SUBJECT;
  const htmlBody = renderSpecialistApprovedEmailHtml(options);
  const textBody = `Hola ${name}, tu postulación fue aprobada y nos alegra darte la bienvenida a la Red de Especialistas LUMINUS. Ya puedes revisar tu perfil en https://app.luminuslatam.com/perfil-usuario`;
  return sendStandardTransactionalEmail({
    email,
    subject,
    htmlBody,
    textBody,
    actionName: "Aprobación de Especialista",
    checkDuplicateSubject: SPECIALIST_APPROVED_EMAIL_SUBJECT,
  });
}

export async function sendSpecialistInviteEmail(
  email: string,
  options: SpecialistInviteEmailOptions
) {
  const name = options.name?.trim() || "";
  const greeting = name ? `Hola ${name},` : "Hola,";
  const subject = SPECIALIST_INVITE_EMAIL_SUBJECT;
  const htmlBody = renderSpecialistInviteEmailHtml(options);
  const textBody = `${greeting} te invitamos a formar parte de la Red de Especialistas LUMINUS. Completa tu perfil con aprobación directa aquí: ${options.inviteUrl}`;
  return sendStandardTransactionalEmail({
    email,
    subject,
    htmlBody,
    textBody,
    actionName: "Invitación de Especialista",
  });
}

export async function sendMecenasWelcomeEmail(
  email: string,
  options: MecenasWelcomeEmailOptions = {}
) {
  const name = options.name || "Usuario";
  const subject = "Te damos la bienvenida a LUMINUS como Mecenas";
  const htmlBody = renderMecenasWelcomeEmailHtml(options);
  const textBody = `Hola ${name}, gracias por ser Mecenas de LUMINUS. Al convertirte en Mecenas, formas parte de quienes impulsan nuestra visión y hacen posible que llegue a más personas en Latinoamérica.`;
  return sendStandardTransactionalEmail({
    email,
    subject,
    htmlBody,
    textBody,
    actionName: "Email de Bienvenida Mecenas",
    checkDuplicateSubject: "como Mecenas",
  });
}

export async function sendMecenasUpgradeEmail(
  email: string,
  options: MecenasUpgradeEmailOptions = {}
) {
  const name = options.name || "Usuario";
  const subject = "Gracias por dar el paso: ya eres Mecenas de LUMINUS";
  const htmlBody = renderMecenasUpgradeEmailHtml(options);
  const textBody = `Hola ${name}, gracias por convertirte en Mecenas de LUMINUS. Sabemos que ya formas parte de nuestra comunidad. Que hoy elijas dar este paso y apoyar activamente este espacio tiene un significado y un valor inmenso para todos nosotros.`;
  return sendStandardTransactionalEmail({
    email,
    subject,
    htmlBody,
    textBody,
    actionName: "Email de Upgrade Mecenas",
  });
}

export async function sendMembershipCanceledEmail(
  email: string,
  options: MembershipCanceledEmailOptions = {}
) {
  const name = options.name || "Usuario";
  const subject = "Confirmación de cancelación de membresía";
  const htmlBody = renderMembershipCanceledEmailHtml(options);
  const textBody = `Hola ${name}, te confirmamos que tu membresía Mecenas ha sido cancelada y no se renovará de forma automática.`;
  return sendStandardTransactionalEmail({
    email,
    subject,
    htmlBody,
    textBody,
    actionName: "Email de Cancelación de Membresía",
  });
}

export async function sendMembershipSwitchAnnualEmail(
  email: string,
  options: MembershipSwitchAnnualEmailOptions = {}
) {
  const name = options.name || "Usuario";
  const subject = "Tu suscripción se ha actualizado a Mecenas Anual";
  const htmlBody = renderMembershipSwitchAnnualEmailHtml(options);
  const textBody = `Hola ${name}, tu suscripción ha sido actualizada con éxito al plan anual. Ahorras USD 15 al año con tu nuevo plan anual en LUMINUS.`;
  return sendStandardTransactionalEmail({
    email,
    subject,
    htmlBody,
    textBody,
    actionName: "Email de Switch a Mecenas Anual",
  });
}

export async function sendMembershipSwitchMonthlyEmail(
  email: string,
  options: MembershipSwitchMonthlyEmailOptions = {}
) {
  const name = options.name || "Usuario";
  const subject = "Cambio de plan programado: Mecenas Mensual";
  const htmlBody = renderMembershipSwitchMonthlyEmailHtml(options);
  const textBody = `Hola ${name}, hemos programado el cambio de tu suscripción a la modalidad mensual.`;
  return sendStandardTransactionalEmail({
    email,
    subject,
    htmlBody,
    textBody,
    actionName: "Email de Switch a Mecenas Mensual",
  });
}

export async function sendEmailChangeVerificationEmail(email: string, code: string) {
  const startTime = new Date().toISOString();
  const rawFrom = process.env.NOTIFICATION_FROM_EMAIL || process.env.SES_FROM_EMAIL || "notificaciones@luminuslatam.com";
  const fromEmail = formatSenderAddress(rawFrom, "LUMINUS LATAM");
  const subject = "Código para confirmar tu email de LUMINUS";
  const htmlBody = renderEmailChangeVerificationHtml(code);
  const textBody = `Tu código para confirmar tu nuevo correo en LUMINUS es: ${code}. Vence en 15 minutos.`;
  const region = process.env.SES_REGION || process.env.AWS_REGION || "us-east-1";
  const configurationSet = process.env.SES_CONFIGURATION_NOTIFICACIONES || "luminus-notificaciones";

  writeLocalEmailPreview(email, subject, htmlBody);

  const baseMetadata: any = {
    sender: fromEmail,
    region,
    configurationSet,
    recipients: [email],
    timeline: [
      { step: "Solicitud de cambio de email recibida", timestamp: startTime, success: true },
      { step: "Plantilla de verificación renderizada", timestamp: new Date().toISOString(), details: `${Math.round(htmlBody.length / 1024)} KB`, success: true },
    ],
  };

  if (!isSesConfigured()) {
    const endTime = new Date().toISOString();
    console.log(`[SES DISABLED] Email change verification for ${email} generated locally. Code: ${code}`);
    baseMetadata.timeline.push({
      step: "Entorno Local (SES Desactivado)",
      timestamp: endTime,
      details: "Correo grabado en preview local",
      success: true,
    });
    baseMetadata.rawLog = buildRawLog({
      action: "Verificación de Cambio de Email",
      recipient: email,
      sender: fromEmail,
      subject,
      region,
      configurationSet,
      status: "LOCAL_PREVIEW",
      startTime,
      endTime,
    });
    await logSentEmail(email, subject, htmlBody, {
      status: "LOCAL_PREVIEW",
      metadata: baseMetadata,
    });
    return { success: true, mode: "local-preview", code };
  }

  const sesClient = getSesV2Client();

  const command = new SendEmailCommand({
    FromEmailAddress: fromEmail,
    Destination: { ToAddresses: [email] },
    Content: {
      Simple: {
        Subject: { Data: subject, Charset: "UTF-8" },
        Body: {
          Html: { Data: htmlBody, Charset: "UTF-8" },
          Text: { Data: textBody, Charset: "UTF-8" },
        },
      },
    },
    ...(configurationSet && { ConfigurationSetName: configurationSet }),
  });

  try {
    baseMetadata.timeline.push({
      step: "Comando AWS SES despachado",
      timestamp: new Date().toISOString(),
      details: `Region: ${region}${configurationSet ? `, ConfigSet: ${configurationSet}` : ""}`,
      success: true,
    });
    const response = await sesClient.send(command);
    const endTime = new Date().toISOString();
    console.log(`[SES SUCCESS] Email change verification sent to ${email}. MessageId: ${response.MessageId}`);

    baseMetadata.timeline.push({
      step: "Respuesta de AWS SES recibida exitosamente",
      timestamp: endTime,
      details: `MessageId: ${response.MessageId}`,
      success: true,
    });
    baseMetadata.rawLog = buildRawLog({
      action: "Verificación de Cambio de Email",
      recipient: email,
      sender: fromEmail,
      subject,
      region,
      configurationSet,
      status: "SUCCESS",
      messageId: response.MessageId || null,
      startTime,
      endTime,
    });

    await logSentEmail(email, subject, htmlBody, {
      status: "SUCCESS",
      messageId: response.MessageId || null,
      metadata: baseMetadata,
    });
    return { success: true, messageId: response.MessageId };
  } catch (error: any) {
    const endTime = new Date().toISOString();
    const errorMsg = error?.message || String(error);
    console.error(`[SES ERROR] Failed to send email change verification to ${email}:`, error);

    baseMetadata.timeline.push({
      step: "Fallo al despachar en AWS SES",
      timestamp: endTime,
      details: `${error?.name || "SESError"}: ${errorMsg}`,
      success: false,
    });
    baseMetadata.rawLog = buildRawLog({
      action: "Verificación de Cambio de Email",
      recipient: email,
      sender: fromEmail,
      subject,
      region,
      configurationSet,
      status: "FAILED",
      errorDetails: `${error?.name || "SESError"}: ${errorMsg}`,
      startTime,
      endTime,
    });

    await logSentEmail(email, subject, htmlBody, {
      status: "FAILED",
      errorDetails: `${error?.name || "SESError"}: ${errorMsg}`,
      metadata: baseMetadata,
    });
    throw error;
  }
}

export async function sendEventRegistrationEmail(
  email: string,
  options: import("./inscription").EventInscriptionEmailOptions
) {
  const startTime = new Date().toISOString();
  const rawFrom = process.env.EVENT_FROM_EMAIL || "eventos@luminuslatam.com";
  const fromEmail = formatSenderAddress(rawFrom, "LUMINUS LATAM Eventos");
  const {
    renderEventRegistrationEmailHtml,
    resolveDirectEventLink,
    formatEventDateAndTime,
  } = await import("./inscription");
  const { resolveEventUtcDate } = await import("../eventDateUtils");
  const { buildGoogleCalendarUrl, buildIcsContent } = await import("../calendar/ics");

  const startUtc = resolveEventUtcDate(options.eventDate, options.timeText);
  let calendarUrl: string | null = options.calendarUrl ?? null;
  let icsAttachment: {
    RawContent: Uint8Array;
    FileName: string;
    ContentType: string;
    ContentDisposition: "ATTACHMENT";
  } | null = null;

  if (startUtc) {
    const endUtc = new Date(startUtc.getTime() + 60 * 60 * 1000);
    const calendarInput = {
      uid: `event-${options.eventSlug || startUtc.getTime()}@luminuslatam.com`,
      title: options.eventTitle || "Evento LUMINUS",
      description: options.speakerName
        ? `Con ${options.speakerName} - LUMINUS LATAM`
        : "Evento de Bienestar LUMINUS",
      location: options.location || "Evento online",
      url:
        resolveDirectEventLink(options.youtubeUrl) ||
        (options.eventSlug
          ? `https://app.luminuslatam.com/actividades/${options.eventSlug}`
          : "https://app.luminuslatam.com/actividades"),
      startUtc,
      endUtc,
    };
    calendarUrl = calendarUrl || buildGoogleCalendarUrl(calendarInput);
    const icsContent = buildIcsContent(calendarInput);
    icsAttachment = {
      RawContent: Buffer.from(icsContent, "utf-8"),
      FileName: "evento-luminus.ics",
      ContentType: "text/calendar; charset=utf-8; method=PUBLISH",
      ContentDisposition: "ATTACHMENT",
    };
  }

  const htmlBody = renderEventRegistrationEmailHtml({ ...options, calendarUrl });
  const directLink = resolveDirectEventLink(options.youtubeUrl);
  const { formattedDate, formattedTime } = formatEventDateAndTime(
    options.eventDate,
    options.timeText,
    options.userTimezone
  );
  const subject = `Confirmación de inscripción: ${options.eventTitle || "Evento de Bienestar"}`;
  const linkLine = directLink
    ? `\n\nUnirse al evento: ${directLink}`
    : `\n\nEl enlace de acceso se habilitará antes del comienzo y te lo enviaremos por email.`;
  const textBody = `Hola ${options.firstName || "Usuario"},\n\nTu inscripción a "${options.eventTitle || "Evento LUMINUS"}" está confirmada.\n\nTe esperamos el ${formattedDate} a las ${formattedTime}.${linkLine}\n\nEquipo de LUMINUS Eventos.`;
  const region = process.env.SES_REGION || process.env.AWS_REGION || "us-east-1";
  const configurationSet = process.env.SES_CONFIGURATION_EVENTOS || "luminus-eventos";

  writeLocalEmailPreview(email, subject, htmlBody);

  const baseMetadata: any = {
    sender: fromEmail,
    region,
    configurationSet,
    recipients: [email],
    timeline: [
      { step: "Solicitud de inscripción a evento recibida", timestamp: startTime, success: true },
      { step: "Plantilla de evento renderizada", timestamp: new Date().toISOString(), details: `Evento: ${options.eventTitle || "S/T"}`, success: true },
    ],
  };

  if (!isSesConfigured()) {
    const endTime = new Date().toISOString();
    console.log(`[SES DISABLED] Event registration email for ${email} generated locally.`);
    baseMetadata.timeline.push({
      step: "Entorno Local (SES Desactivado)",
      timestamp: endTime,
      details: "Correo grabado en preview local",
      success: true,
    });
    baseMetadata.rawLog = buildRawLog({
      action: "Inscripción a Evento",
      recipient: email,
      sender: fromEmail,
      subject,
      region,
      configurationSet,
      status: "LOCAL_PREVIEW",
      startTime,
      endTime,
    });
    await logSentEmail(email, subject, htmlBody, {
      status: "LOCAL_PREVIEW",
      metadata: baseMetadata,
    });
    return { success: true, mode: "local-preview" };
  }

  const sesClient = getSesV2Client();

  const command = new SendEmailCommand({
    FromEmailAddress: fromEmail,
    Destination: { ToAddresses: [email] },
    Content: {
      Simple: {
        Subject: { Data: subject, Charset: "UTF-8" },
        Body: {
          Html: { Data: htmlBody, Charset: "UTF-8" },
          Text: { Data: textBody, Charset: "UTF-8" },
        },
        ...(icsAttachment ? { Attachments: [icsAttachment] } : {}),
      },
    },
    ...(configurationSet && { ConfigurationSetName: configurationSet }),
  });

  try {
    baseMetadata.timeline.push({
      step: "Comando AWS SES despachado",
      timestamp: new Date().toISOString(),
      details: `Region: ${region}${configurationSet ? `, ConfigSet: ${configurationSet}` : ""}`,
      success: true,
    });
    const response = await sesClient.send(command);
    const endTime = new Date().toISOString();
    console.log(`[SES SUCCESS] Event registration email sent to ${email} from ${fromEmail}. MessageId: ${response.MessageId}`);

    baseMetadata.timeline.push({
      step: "Respuesta de AWS SES recibida exitosamente",
      timestamp: endTime,
      details: `MessageId: ${response.MessageId}`,
      success: true,
    });
    baseMetadata.rawLog = buildRawLog({
      action: "Inscripción a Evento",
      recipient: email,
      sender: fromEmail,
      subject,
      region,
      configurationSet,
      status: "SUCCESS",
      messageId: response.MessageId || null,
      startTime,
      endTime,
    });

    await logSentEmail(email, subject, htmlBody, {
      status: "SUCCESS",
      messageId: response.MessageId || null,
      metadata: baseMetadata,
    });
    return { success: true, messageId: response.MessageId };
  } catch (error: any) {
    const endTime = new Date().toISOString();
    const errorMsg = error?.message || String(error);
    console.error(`[SES ERROR] Failed to send event registration email to ${email}:`, error);

    baseMetadata.timeline.push({
      step: "Fallo al despachar en AWS SES",
      timestamp: endTime,
      details: `${error?.name || "SESError"}: ${errorMsg}`,
      success: false,
    });
    baseMetadata.rawLog = buildRawLog({
      action: "Inscripción a Evento",
      recipient: email,
      sender: fromEmail,
      subject,
      region,
      configurationSet,
      status: "FAILED",
      errorDetails: `${error?.name || "SESError"}: ${errorMsg}`,
      startTime,
      endTime,
    });

    await logSentEmail(email, subject, htmlBody, {
      status: "FAILED",
      errorDetails: `${error?.name || "SESError"}: ${errorMsg}`,
      metadata: baseMetadata,
    });
    throw error;
  }
}

export async function sendEventLiveNotificationEmail(
  email: string,
  options: import("./inscription").EventInscriptionEmailOptions
) {
  const startTime = new Date().toISOString();
  const rawFrom = process.env.EVENT_FROM_EMAIL || "eventos@luminuslatam.com";
  const fromEmail = formatSenderAddress(rawFrom, "LUMINUS LATAM Eventos");
  const { renderEventLiveEmailHtml, resolveDirectEventLink } = await import("./inscription");
  const htmlBody = renderEventLiveEmailHtml(options);
  const directLink = resolveDirectEventLink(options.youtubeUrl);
  const subject = `Ya puedes unirte: ${options.eventTitle || "Evento LUMINUS"}`;
  const textBody = `Hola ${options.firstName || "Usuario"},\n\n"${options.eventTitle || "Evento LUMINUS"}" ya está disponible para que te unas.${
    directLink ? `\n\nUnirse al evento: ${directLink}` : ""
  }\n\nEquipo de LUMINUS Eventos.`;
  const region = process.env.SES_REGION || process.env.AWS_REGION || "us-east-1";
  const configurationSet = process.env.SES_CONFIGURATION_EVENTOS || "luminus-eventos";

  writeLocalEmailPreview(email, subject, htmlBody);

  const baseMetadata: any = {
    sender: fromEmail,
    region,
    configurationSet,
    recipients: [email],
    timeline: [
      { step: "Solicitud de notificación evento en vivo recibida", timestamp: startTime, success: true },
      { step: "Plantilla de evento en vivo renderizada", timestamp: new Date().toISOString(), details: `Evento: ${options.eventTitle || "S/T"}`, success: true },
    ],
  };

  if (!isSesConfigured()) {
    const endTime = new Date().toISOString();
    console.log(`[SES DISABLED] Event live notification email for ${email} generated locally.`);
    baseMetadata.timeline.push({
      step: "Entorno Local (SES Desactivado)",
      timestamp: endTime,
      details: "Correo grabado en preview local",
      success: true,
    });
    baseMetadata.rawLog = buildRawLog({
      action: "Notificación Evento en Vivo",
      recipient: email,
      sender: fromEmail,
      subject,
      region,
      configurationSet,
      status: "LOCAL_PREVIEW",
      startTime,
      endTime,
    });
    await logSentEmail(email, subject, htmlBody, {
      status: "LOCAL_PREVIEW",
      metadata: baseMetadata,
    });
    return { success: true, mode: "local-preview" };
  }

  const sesClient = getSesV2Client();

  const command = new SendEmailCommand({
    FromEmailAddress: fromEmail,
    Destination: { ToAddresses: [email] },
    Content: {
      Simple: {
        Subject: { Data: subject, Charset: "UTF-8" },
        Body: {
          Html: { Data: htmlBody, Charset: "UTF-8" },
          Text: { Data: textBody, Charset: "UTF-8" },
        },
      },
    },
    ...(configurationSet && { ConfigurationSetName: configurationSet }),
  });

  try {
    baseMetadata.timeline.push({
      step: "Comando AWS SES despachado",
      timestamp: new Date().toISOString(),
      details: `Region: ${region}${configurationSet ? `, ConfigSet: ${configurationSet}` : ""}`,
      success: true,
    });
    const response = await sesClient.send(command);
    const endTime = new Date().toISOString();
    console.log(`[SES SUCCESS] Event live notification sent to ${email} from ${fromEmail}. MessageId: ${response.MessageId}`);

    baseMetadata.timeline.push({
      step: "Respuesta de AWS SES recibida exitosamente",
      timestamp: endTime,
      details: `MessageId: ${response.MessageId}`,
      success: true,
    });
    baseMetadata.rawLog = buildRawLog({
      action: "Notificación Evento en Vivo",
      recipient: email,
      sender: fromEmail,
      subject,
      region,
      configurationSet,
      status: "SUCCESS",
      messageId: response.MessageId || null,
      startTime,
      endTime,
    });

    await logSentEmail(email, subject, htmlBody, {
      status: "SUCCESS",
      messageId: response.MessageId || null,
      metadata: baseMetadata,
    });
    return { success: true, messageId: response.MessageId };
  } catch (error: any) {
    const endTime = new Date().toISOString();
    const errorMsg = error?.message || String(error);
    console.error(`[SES ERROR] Failed to send event live notification to ${email}:`, error);

    baseMetadata.timeline.push({
      step: "Fallo al despachar en AWS SES",
      timestamp: endTime,
      details: `${error?.name || "SESError"}: ${errorMsg}`,
      success: false,
    });
    baseMetadata.rawLog = buildRawLog({
      action: "Notificación Evento en Vivo",
      recipient: email,
      sender: fromEmail,
      subject,
      region,
      configurationSet,
      status: "FAILED",
      errorDetails: `${error?.name || "SESError"}: ${errorMsg}`,
      startTime,
      endTime,
    });

    await logSentEmail(email, subject, htmlBody, {
      status: "FAILED",
      errorDetails: `${error?.name || "SESError"}: ${errorMsg}`,
      metadata: baseMetadata,
    });
    throw error;
  }
}

export async function sendEventReminderEmail(
  email: string,
  options: import("./inscription").EventInscriptionEmailOptions
) {
  const startTime = new Date().toISOString();
  const rawFrom = process.env.EVENT_FROM_EMAIL || "eventos@luminuslatam.com";
  const fromEmail = formatSenderAddress(rawFrom, "LUMINUS LATAM Eventos");
  const { renderEventReminderEmailHtml, resolveDirectEventLink } = await import("./inscription");
  const htmlBody = renderEventReminderEmailHtml(options);
  const directLink = resolveDirectEventLink(options.youtubeUrl);
  const subject = `Comienza en 10 minutos: ${options.eventTitle || "Evento LUMINUS"}`;
  const textBody = `Hola ${options.firstName || "Usuario"},\n\n"${options.eventTitle || "Evento LUMINUS"}" comienza en 10 minutos.${
    directLink ? `\n\nUnirse al evento: ${directLink}` : ""
  }\n\nEquipo de LUMINUS Eventos.`;
  const region = process.env.SES_REGION || process.env.AWS_REGION || "us-east-1";
  const configurationSet = process.env.SES_CONFIGURATION_EVENTOS || "luminus-eventos";

  writeLocalEmailPreview(email, subject, htmlBody);

  const baseMetadata: any = {
    sender: fromEmail,
    region,
    configurationSet,
    recipients: [email],
    timeline: [
      { step: "Recordatorio de evento (10 min) generado", timestamp: startTime, success: true },
    ],
  };

  if (!isSesConfigured()) {
    const endTime = new Date().toISOString();
    baseMetadata.rawLog = buildRawLog({
      action: "Recordatorio de Evento (10 min)",
      recipient: email,
      sender: fromEmail,
      subject,
      region,
      configurationSet,
      status: "LOCAL_PREVIEW",
      startTime,
      endTime,
    });
    await logSentEmail(email, subject, htmlBody, {
      status: "LOCAL_PREVIEW",
      metadata: baseMetadata,
    });
    return { success: true, mode: "local-preview" };
  }

  const sesClient = getSesV2Client();
  const command = new SendEmailCommand({
    FromEmailAddress: fromEmail,
    Destination: { ToAddresses: [email] },
    Content: {
      Simple: {
        Subject: { Data: subject, Charset: "UTF-8" },
        Body: {
          Html: { Data: htmlBody, Charset: "UTF-8" },
          Text: { Data: textBody, Charset: "UTF-8" },
        },
      },
    },
    ...(configurationSet && { ConfigurationSetName: configurationSet }),
  });

  try {
    const response = await sesClient.send(command);
    const endTime = new Date().toISOString();
    baseMetadata.rawLog = buildRawLog({
      action: "Recordatorio de Evento (10 min)",
      recipient: email,
      sender: fromEmail,
      subject,
      region,
      configurationSet,
      status: "SUCCESS",
      messageId: response.MessageId || null,
      startTime,
      endTime,
    });
    await logSentEmail(email, subject, htmlBody, {
      status: "SUCCESS",
      messageId: response.MessageId || null,
      metadata: baseMetadata,
    });
    return { success: true, messageId: response.MessageId };
  } catch (error: any) {
    console.error(`[SES ERROR] Failed to send event reminder email to ${email}:`, error);
    await logSentEmail(email, subject, htmlBody, {
      status: "FAILED",
      errorDetails: error?.message || String(error),
      metadata: baseMetadata,
    });
    throw error;
  }
}

export async function sendBatchEventLiveNotifications(
  eventId: string,
  batchSize: number = 10
) {
  const { prisma } = await import("../db");

  const event = await prisma.event.findUnique({
    where: { id: eventId },
  });

  if (!event) {
    throw new Error("Evento no encontrado");
  }

  const pendingInscriptions = await prisma.eventInscription.findMany({
    where: {
      eventId: eventId,
      notifiedLiveAt: null,
    },
    include: {
      guest: true,
    },
  });

  if (pendingInscriptions.length === 0) {
    if (!event.liveNotificationSent) {
      await prisma.event.update({
        where: { id: eventId },
        data: {
          liveNotificationSent: true,
          liveNotificationSentAt: new Date(),
        },
      });
    }
    return {
      success: true,
      totalNotified: 0,
      totalPending: 0,
      message: "No hay inscriptos pendientes de notificar.",
    };
  }

  let finalYoutubeUrl: string | undefined = undefined;
  if (event.youtubeId) {
    finalYoutubeUrl = `https://www.youtube.com/watch?v=${event.youtubeId}`;
  } else if (event.link) {
    finalYoutubeUrl = event.link;
  }

  let sentCount = 0;
  let failedCount = 0;

  for (let i = 0; i < pendingInscriptions.length; i += batchSize) {
    const batch = pendingInscriptions.slice(i, i + batchSize);

    await Promise.all(
      batch.map(async (inscription: any) => {
        const guestEmail = inscription.guest?.email;
        if (!guestEmail) return;

        try {
          await sendEventLiveNotificationEmail(guestEmail, {
            firstName: inscription.guest?.firstName || "Invitado",
            eventTitle: event.title,
            eventCoverUrl: event.coverUrl,
            eventDate: event.date ? event.date.toISOString() : null,
            timeText: event.timeText,
            speakerName: event.speakerName,
            youtubeUrl: finalYoutubeUrl,
            eventSlug: event.slug,
            location: event.location || "Estreno en YouTube",
            userTimezone: inscription.guest?.timezone || null,
            source: inscription.guest?.isGuest === false ? "platform" : "web",
          });

          await prisma.eventInscription.update({
            where: { id: inscription.id },
            data: {
              notifiedLiveAt: new Date(),
              notifiedLiveStatus: "sent",
            },
          });
          sentCount++;
        } catch (err: any) {
          console.error(`Error enviando notificación a ${guestEmail}:`, err);
          await prisma.eventInscription.update({
            where: { id: inscription.id },
            data: {
              notifiedLiveStatus: "failed",
            },
          });
          failedCount++;
        }
      })
    );

    if (i + batchSize < pendingInscriptions.length) {
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }

  await prisma.event.update({
    where: { id: eventId },
    data: {
      liveNotificationSent: true,
      liveNotificationSentAt: new Date(),
    },
  });

  return {
    success: true,
    totalNotified: sentCount,
    totalFailed: failedCount,
    totalProcessed: pendingInscriptions.length,
  };
}


export interface ContactNotificationPayload {
  nombre: string;
  apellido: string;
  email: string;
  telefono?: string;
  pais?: string;
  motivo: string;
  mensaje: string;
  responderA?: string;
}

const DEFAULT_CONTACT_RECIPIENTS = [
  "info@luminuslatam.com",
  "gabrielmedcap@hotmail.com",
];

export async function sendContactNotificationEmail(data: ContactNotificationPayload) {
  const startTime = new Date().toISOString();
  const rawFrom = process.env.SES_FROM_EMAIL || process.env.NOTIFICATION_FROM_EMAIL || "info@luminuslatam.com";
  const fromEmail = formatSenderAddress(rawFrom, "LUMINUS Contacto");

  const envRecipients = process.env.CONTACT_NOTIFICATION_EMAILS
    ? process.env.CONTACT_NOTIFICATION_EMAILS.split(",").map((e) => e.trim()).filter(Boolean)
    : null;

  let dynamicRecipients: string[] | null = null;
  try {
    const { getActiveAdminNotificationEmails } = await import("../admin/notifications");
    dynamicRecipients = await getActiveAdminNotificationEmails();
  } catch (err) {
    console.warn("[sendContactNotificationEmail] Could not load dynamic recipients:", err);
  }

  const toAddresses =
    dynamicRecipients !== null
      ? dynamicRecipients
      : envRecipients && envRecipients.length > 0
      ? envRecipients
      : DEFAULT_CONTACT_RECIPIENTS;

  if (toAddresses.length === 0) {
    return { success: true, skipped: true };
  }

  const subject = `[LUMINUS Contacto] ${data.motivo} - ${data.nombre} ${data.apellido}`;

  const { renderContactNotificationEmailHtml } = await import("./contact");
  const htmlBody = renderContactNotificationEmailHtml(data);
  const textBody = `NUEVO MENSAJE DE CONTACTO:\nMotivo: ${data.motivo}\nNombre: ${data.nombre} ${data.apellido}\nEmail: ${data.email}\nMensaje:\n${data.mensaje}`;
  const region = process.env.SES_REGION || process.env.AWS_REGION || "us-east-1";
  const configurationSet = process.env.SES_CONFIGURATION_NOTIFICACIONES || undefined;

  writeLocalEmailPreview(toAddresses.join(", "), subject, htmlBody);

  const baseMetadata: any = {
    sender: fromEmail,
    region,
    configurationSet,
    recipients: toAddresses,
    timeline: [
      { step: "Solicitud de contacto recibida", timestamp: startTime, success: true },
      { step: "Plantilla de contacto renderizada", timestamp: new Date().toISOString(), details: `Contacto: ${data.nombre} ${data.apellido}`, success: true },
    ],
  };

  if (!isSesConfigured()) {
    const endTime = new Date().toISOString();
    console.log(`[SES DISABLED] Contact notification email for ${toAddresses.join(", ")} generated locally.`);
    baseMetadata.timeline.push({
      step: "Entorno Local (SES Desactivado)",
      timestamp: endTime,
      details: "Correo grabado en preview local",
      success: true,
    });
    baseMetadata.rawLog = buildRawLog({
      action: "Notificación de Formulario de Contacto",
      recipient: toAddresses.join(", "),
      sender: fromEmail,
      subject,
      region,
      configurationSet,
      status: "LOCAL_PREVIEW",
      startTime,
      endTime,
    });
    await logSentEmail(toAddresses.join(", "), subject, htmlBody, {
      status: "LOCAL_PREVIEW",
      metadata: baseMetadata,
    });
    return { success: true, mode: "local-preview" };
  }

  const sesClient = getSesV2Client();

  const command = new SendEmailCommand({
    FromEmailAddress: fromEmail,
    Destination: { ToAddresses: toAddresses },
    ReplyToAddresses: data.email ? [data.email] : undefined,
    Content: {
      Simple: {
        Subject: { Data: subject, Charset: "UTF-8" },
        Body: {
          Html: { Data: htmlBody, Charset: "UTF-8" },
          Text: { Data: textBody, Charset: "UTF-8" },
        },
      },
    },
    ...(configurationSet && { ConfigurationSetName: configurationSet }),
  });

  try {
    baseMetadata.timeline.push({
      step: "Comando AWS SES despachado",
      timestamp: new Date().toISOString(),
      details: `Region: ${region}${configurationSet ? `, ConfigSet: ${configurationSet}` : ""}`,
      success: true,
    });
    const response = await sesClient.send(command);
    const endTime = new Date().toISOString();
    console.log(`[SES SUCCESS] Contact notification email sent to ${toAddresses.join(", ")}. MessageId: ${response.MessageId}`);

    baseMetadata.timeline.push({
      step: "Respuesta de AWS SES recibida exitosamente",
      timestamp: endTime,
      details: `MessageId: ${response.MessageId}`,
      success: true,
    });
    baseMetadata.rawLog = buildRawLog({
      action: "Notificación de Formulario de Contacto",
      recipient: toAddresses.join(", "),
      sender: fromEmail,
      subject,
      region,
      configurationSet,
      status: "SUCCESS",
      messageId: response.MessageId || null,
      startTime,
      endTime,
    });

    await logSentEmail(toAddresses.join(", "), subject, htmlBody, {
      status: "SUCCESS",
      messageId: response.MessageId || null,
      metadata: baseMetadata,
    });
    return { success: true, messageId: response.MessageId };
  } catch (error: any) {
    const endTime = new Date().toISOString();
    const errorMsg = error?.message || String(error);
    console.error(`[SES ERROR] Failed to send contact notification email:`, error);

    baseMetadata.timeline.push({
      step: "Fallo al despachar en AWS SES",
      timestamp: endTime,
      details: `${error?.name || "SESError"}: ${errorMsg}`,
      success: false,
    });
    baseMetadata.rawLog = buildRawLog({
      action: "Notificación de Formulario de Contacto",
      recipient: toAddresses.join(", "),
      sender: fromEmail,
      subject,
      region,
      configurationSet,
      status: "FAILED",
      errorDetails: `${error?.name || "SESError"}: ${errorMsg}`,
      startTime,
      endTime,
    });

    await logSentEmail(toAddresses.join(", "), subject, htmlBody, {
      status: "FAILED",
      errorDetails: `${error?.name || "SESError"}: ${errorMsg}`,
      metadata: baseMetadata,
    });
    throw error;
  }
}

export async function sendRegistrationErrorAlertEmail(data: {
  userEmail?: string;
  userName?: string;
  step: string;
  action: string;
  statusCode?: number | string;
  errorMessage: string;
  errorDetails?: string;
  userAgent?: string;
  timestamp?: string;
}) {
  const alertRecipient = process.env.NOTIFICATION_FROM_EMAIL || process.env.SES_FROM_EMAIL || "info@luminuslatam.com";
  const { renderRegistrationErrorAlertEmailHtml } = await import("./registrationErrorAlert");

  const timestamp = data.timestamp || new Date().toISOString();
  const htmlBody = renderRegistrationErrorAlertEmailHtml({
    ...data,
    timestamp,
  });

  const subject = `⚠️ [Alerta Registro] Fallo técnico en ${data.step} (${data.userEmail || "Usuario"})`;
  const rawFrom = process.env.NOTIFICATION_FROM_EMAIL || process.env.SES_FROM_EMAIL || "info@luminuslatam.com";
  const fromEmail = formatSenderAddress(rawFrom, "LUMINUS Auditoría");

  const command = new SendEmailCommand({
    FromEmailAddress: fromEmail,
    Destination: { ToAddresses: [alertRecipient] },
    Content: {
      Simple: {
        Subject: { Data: subject, Charset: "UTF-8" },
        Body: {
          Html: { Data: htmlBody, Charset: "UTF-8" },
        },
      },
    },
  });

  try {
    const sesClient = getSesV2Client();
    const response = await sesClient.send(command);
    await logSentEmail(alertRecipient, subject, htmlBody, {
      status: "SUCCESS",
      messageId: response.MessageId || null,
    });
    return { success: true, messageId: response.MessageId };
  } catch (error: any) {
    console.error("[SES ERROR] Failed to send registration error alert email:", error);
    await logSentEmail(alertRecipient, subject, htmlBody, {
      status: "FAILED",
      errorDetails: error?.message || String(error),
    });
    return { success: false, error: error?.message };
  }
}

export async function sendIntroSessionEmail(
  toEmail: string,
  options: IntroSessionEmailOptions
) {
  if (!toEmail?.trim()) {
    return { success: false, error: "Missing recipient email" };
  }

  const startTime = new Date().toISOString();
  const rawFrom =
    process.env.NOTIFICATION_FROM_EMAIL ||
    process.env.SES_FROM_EMAIL ||
    "notificaciones@luminuslatam.com";
  const fromEmail = formatSenderAddress(rawFrom, "LUMINUS LATAM");
  const isAcceptedVariant =
    options.variant === "accepted_requester" ||
    options.variant === "accepted_specialist";
  let calendarUrl: string | null = options.calendarUrl ?? null;
  let icsAttachment: {
    RawContent: Uint8Array;
    FileName: string;
    ContentType: string;
    ContentDisposition: "ATTACHMENT";
  } | null = null;

  if (isAcceptedVariant && options.scheduledDate) {
    const {
      buildGoogleCalendarUrl,
      buildIcsContent,
      resolveZonedDateTimeToUtc,
    } = await import("../calendar/ics");
    const startUtc = resolveZonedDateTimeToUtc(
      options.scheduledDate,
      options.startTime,
      options.timezone
    );
    if (startUtc) {
      const endUtc =
        (options.endTime
          ? resolveZonedDateTimeToUtc(
              options.scheduledDate,
              options.endTime,
              options.timezone
            )
          : null) || new Date(startUtc.getTime() + 15 * 60 * 1000);
      const sessionUrl =
        options.meetingLink && /^https?:\/\//i.test(options.meetingLink.trim())
          ? options.meetingLink.trim()
          : "https://app.luminuslatam.com/sesiones";
      const calendarInput = {
        uid: `intro-session-${options.scheduledDate}-${options.startTime.replace(":", "")}@luminuslatam.com`,
        title: `Sesión introductoria LUMINUS con ${options.counterpartyName}`,
        description: `Sesión introductoria de 15 minutos con ${options.counterpartyName}.`,
        location: sessionUrl,
        url: sessionUrl,
        startUtc,
        endUtc,
      };
      calendarUrl = calendarUrl || buildGoogleCalendarUrl(calendarInput);
      const icsContent = buildIcsContent(calendarInput);
      icsAttachment = {
        RawContent: Buffer.from(icsContent, "utf-8"),
        FileName: "sesion-luminus.ics",
        ContentType: "text/calendar; charset=utf-8; method=PUBLISH",
        ContentDisposition: "ATTACHMENT",
      };
    }
  }

  const subject = getIntroSessionEmailSubject(options);
  const htmlBody = renderIntroSessionEmailHtml({ ...options, calendarUrl });
  const region = process.env.SES_REGION || process.env.AWS_REGION || "us-east-1";
  const configurationSet =
    process.env.SES_CONFIGURATION_NOTIFICACIONES || "luminus-notificaciones";

  writeLocalEmailPreview(toEmail, subject, htmlBody);

  const baseMetadata: any = {
    sender: fromEmail,
    region,
    configurationSet,
    recipients: [toEmail],
    variant: options.variant,
    timeline: [
      { step: "Solicitud de envío recibida", timestamp: startTime, success: true },
      {
        step: "Plantilla HTML renderizada",
        timestamp: new Date().toISOString(),
        details: `${Math.round(htmlBody.length / 1024)} KB`,
        success: true,
      },
    ],
  };

  if (!isSesConfigured()) {
    const endTime = new Date().toISOString();
    baseMetadata.rawLog = buildRawLog({
      action: `Sesión Introductoria (${options.variant})`,
      recipient: toEmail,
      sender: fromEmail,
      subject,
      region,
      configurationSet,
      status: "LOCAL_PREVIEW",
      startTime,
      endTime,
    });
    await logSentEmail(toEmail, subject, htmlBody, {
      status: "LOCAL_PREVIEW",
      metadata: baseMetadata,
    });
    return { success: true, mode: "local-preview" };
  }

  const sesClient = getSesV2Client();
  const command = new SendEmailCommand({
    FromEmailAddress: fromEmail,
    Destination: { ToAddresses: [toEmail] },
    Content: {
      Simple: {
        Subject: { Data: subject, Charset: "UTF-8" },
        Body: {
          Html: { Data: htmlBody, Charset: "UTF-8" },
        },
        ...(icsAttachment ? { Attachments: [icsAttachment] } : {}),
      },
    },
    ...(configurationSet && { ConfigurationSetName: configurationSet }),
  });

  try {
    const response = await sesClient.send(command);
    const endTime = new Date().toISOString();
    baseMetadata.rawLog = buildRawLog({
      action: `Sesión Introductoria (${options.variant})`,
      recipient: toEmail,
      sender: fromEmail,
      subject,
      region,
      configurationSet,
      status: "SUCCESS",
      messageId: response.MessageId || null,
      startTime,
      endTime,
    });
    await logSentEmail(toEmail, subject, htmlBody, {
      status: "SUCCESS",
      messageId: response.MessageId || null,
      metadata: baseMetadata,
    });
    return { success: true, messageId: response.MessageId };
  } catch (error: any) {
    console.error("[SES ERROR] Failed to send intro session email:", error);
    await logSentEmail(toEmail, subject, htmlBody, {
      status: "FAILED",
      errorDetails: error?.message || String(error),
      metadata: baseMetadata,
    });
    return { success: false, error: error?.message };
  }
}

export interface AdminAlertEmailOptions {
  toAddresses: string[];
  subject: string;
  title: string;
  body: string;
  actionLabel?: string;
  actionUrl?: string;
}

export async function sendAdminAlertEmail(options: AdminAlertEmailOptions) {
  const toAddresses = options.toAddresses.map((e) => e.trim()).filter(Boolean);
  if (toAddresses.length === 0) {
    return { success: true, skipped: true };
  }

  const startTime = new Date().toISOString();
  const rawFrom = process.env.SES_FROM_EMAIL || process.env.NOTIFICATION_FROM_EMAIL || "info@luminuslatam.com";
  const fromEmail = formatSenderAddress(rawFrom, "LUMINUS Admin");
  const region = process.env.SES_REGION || process.env.AWS_REGION || "us-east-1";
  const configurationSet = process.env.SES_CONFIGURATION_NOTIFICACIONES || undefined;

  const actionHtml = options.actionUrl
    ? `<p style="margin:24px 0 0;"><a href="${options.actionUrl}" style="display:inline-block;padding:10px 18px;background:#0f172a;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;font-size:14px;">${options.actionLabel || "Ver en Admin"}</a></p>`
    : "";

  const htmlBody = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;color:#0f172a;">
      <p style="margin:0 0 8px;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#64748b;">LUMINUS Admin</p>
      <h2 style="margin:0 0 12px;font-size:18px;line-height:1.3;color:#0f172a;">${options.title}</h2>
      <p style="margin:0;font-size:14px;line-height:1.6;color:#334155;">${options.body}</p>
      ${actionHtml}
    </div>
  `;

  const textBody = `${options.title}\n\n${options.body}${options.actionUrl ? `\n\n${options.actionUrl}` : ""}`;

  writeLocalEmailPreview(toAddresses.join(", "), options.subject, htmlBody);

  const baseMetadata: any = {
    sender: fromEmail,
    region,
    configurationSet,
    recipients: toAddresses,
    timeline: [
      { step: "Alerta de administrador generada", timestamp: startTime, success: true },
    ],
  };

  if (!isSesConfigured()) {
    const endTime = new Date().toISOString();
    baseMetadata.rawLog = buildRawLog({
      action: "Notificación de Administrador",
      recipient: toAddresses.join(", "),
      sender: fromEmail,
      subject: options.subject,
      region,
      configurationSet,
      status: "LOCAL_PREVIEW",
      startTime,
      endTime,
    });
    await logSentEmail(toAddresses.join(", "), options.subject, htmlBody, {
      status: "LOCAL_PREVIEW",
      metadata: baseMetadata,
    });
    return { success: true, mode: "local-preview" };
  }

  const sesClient = getSesV2Client();
  const command = new SendEmailCommand({
    FromEmailAddress: fromEmail,
    Destination: { ToAddresses: toAddresses },
    Content: {
      Simple: {
        Subject: { Data: options.subject, Charset: "UTF-8" },
        Body: {
          Html: { Data: htmlBody, Charset: "UTF-8" },
          Text: { Data: textBody, Charset: "UTF-8" },
        },
      },
    },
    ...(configurationSet && { ConfigurationSetName: configurationSet }),
  });

  try {
    const response = await sesClient.send(command);
    const endTime = new Date().toISOString();
    baseMetadata.rawLog = buildRawLog({
      action: "Notificación de Administrador",
      recipient: toAddresses.join(", "),
      sender: fromEmail,
      subject: options.subject,
      region,
      configurationSet,
      status: "SUCCESS",
      messageId: response.MessageId || null,
      startTime,
      endTime,
    });
    await logSentEmail(toAddresses.join(", "), options.subject, htmlBody, {
      status: "SUCCESS",
      messageId: response.MessageId || null,
      metadata: baseMetadata,
    });
    return { success: true, messageId: response.MessageId };
  } catch (error: any) {
    console.error("[SES ERROR] Failed to send admin alert email:", error);
    await logSentEmail(toAddresses.join(", "), options.subject, htmlBody, {
      status: "FAILED",
      errorDetails: error?.message || String(error),
      metadata: baseMetadata,
    });
    return { success: false, error: error?.message };
  }
}
