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
  const greeting = safeName ? `Hola ${safeName},` : "Hola,";

  const bodyHtml = `
    <p style="margin: 0 0 16px 0; font-size: 15px; line-height: 1.6; color: #334155;">
      ${greeting}
    </p>
    <p style="margin: 0 0 16px 0; font-size: 15px; line-height: 1.6; color: #334155;">
      Queremos invitarte personalmente a formar parte de la <strong>Red de Especialistas LUMINUS</strong>, un espacio curado para conectar con personas en toda Latinoamérica manteniendo tu independencia.
    </p>
    <p style="margin: 0 0 24px 0; font-size: 15px; line-height: 1.6; color: #334155;">
      Con este enlace de invitación directa, tu perfil quedará aprobado al completar tus datos básicos (en menos de 2 minutos):
    </p>
  `;

  return renderEmailLayout({
    title: "Tu invitación a LUMINUS está lista",
    subtitle: "Acceso directo a la Red de Especialistas",
    bodyHtml,
    ctaText: "Crear mi perfil de especialista",
    ctaUrl: options.inviteUrl,
    footerNote: "Este enlace es personal y tiene vigencia limitada.",
  });
}
