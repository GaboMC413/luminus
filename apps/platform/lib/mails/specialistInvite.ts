import { renderEmailLayout } from "./EmailLayout";

export interface SpecialistInviteEmailOptions {
  name?: string;
  inviteUrl: string;
}

export const SPECIALIST_INVITE_EMAIL_SUBJECT =
  "Invitación directa a la Red de Especialistas LUMINUS";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function renderSpecialistInviteEmailHtml(
  options: SpecialistInviteEmailOptions
): string {
  const safeName = options.name?.trim() ? escapeHtml(options.name.trim()) : null;
  const safeInviteUrl = escapeHtml(options.inviteUrl);
  const greeting = safeName ? `Hola ${safeName},` : "Hola,";

  const contentHtml = `
    <h1 style="font-size: 22px; font-weight: 700; letter-spacing: -0.02em; margin: 0 0 8px 0; color: #0f172a; text-align: center;">
      Tu invitación a LUMINUS está lista
    </h1>
    <p style="font-size: 14px; font-weight: 600; color: #64748b; margin: 0 0 24px 0; text-align: center;">
      Acceso directo a la Red de Especialistas
    </p>

    <p style="margin: 0 0 16px 0; font-size: 15px; line-height: 1.65; color: #334155; text-align: left;">
      ${greeting}
    </p>
    <p style="margin: 0 0 16px 0; font-size: 15px; line-height: 1.65; color: #334155; text-align: left;">
      Queremos invitarte personalmente a formar parte de la <strong style="color: #0f172a;">Red de Especialistas LUMINUS</strong>, un espacio curado para conectar con personas en toda Latinoamérica manteniendo tu independencia.
    </p>
    <p style="margin: 0 0 24px 0; font-size: 15px; line-height: 1.65; color: #334155; text-align: left;">
      Con este enlace de invitación directa, tu perfil quedará aprobado al completar tus datos básicos (en menos de 2 minutos):
    </p>

    <div style="text-align: center; margin: 32px 0;">
      <a href="${safeInviteUrl}" target="_blank" style="display: inline-block; background-color: #0f172a; color: #ffffff; text-decoration: none; padding: 14px 32px; border-radius: 12px; font-size: 15px; font-weight: 600; text-align: center;">
        Crear mi perfil de especialista
      </a>
    </div>

    <p style="font-size: 12.5px; line-height: 1.55; color: #64748b; text-align: center; margin: 0;">
      Este enlace es personal y tiene vigencia limitada.
    </p>
  `;

  return renderEmailLayout({
    title: SPECIALIST_INVITE_EMAIL_SUBJECT,
    preheader: "Acceso directo a la Red de Especialistas LUMINUS.",
    contentHtml,
    alignCenter: true,
  });
}
