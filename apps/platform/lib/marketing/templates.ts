import crypto from "crypto";
import { LOGO_IMAGE_URL, WEBSITE_URL } from "@/lib/mails/EmailLayout";
import { renderNovemberNewsletterHtml } from "@/lib/mails/novemberNewsletter";
import { renderOctoberEventsNewsletterHtml } from "@/lib/mails/octoberEventsNewsletter";
import { renderBelenEducacionSexualNewsletterHtml } from "@/lib/mails/belenEducacionSexualNewsletter";
import { renderBelenNewsletterHtml } from "@/lib/mails/belenNewsletter";
import { renderVivianaNewsletterHtml } from "@/lib/mails/vivianaNewsletter";
import { renderRelaunchNewsletterHtml } from "@/lib/mails/relaunchNewsletter";

export interface NewsletterTemplatePreset {
  id: string;
  name: string;
  subject: string;
  previewText: string;
  html: string;
}

export interface HtmlSnippetPreset {
  id: string;
  label: string;
  html: string;
}

export function getBaseSiteUrl(): string {
  const url =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.SITE_URL ||
    WEBSITE_URL;
  return url.replace(/\/+$/, "");
}

function getUnsubscribeSecret(): string {
  const secret = process.env.UNSUBSCRIBE_SECRET || process.env.AUTH_SESSION_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("UNSUBSCRIBE_SECRET or AUTH_SESSION_SECRET is required in production.");
    }
    return "dev-local-unsubscribe-secret-fallback-at-least-32-chars";
  }
  return secret;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function generateUnsubscribeToken(email: string): string {
  const clean = normalizeEmail(email);
  return crypto
    .createHmac("sha256", getUnsubscribeSecret())
    .update(clean)
    .digest("hex")
    .substring(0, 32);
}

export function verifyUnsubscribeToken(email: string, token: string): boolean {
  if (!email || !token) return false;
  const expected = generateUnsubscribeToken(email);
  try {
    const a = Buffer.from(token.trim());
    const b = Buffer.from(expected);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function generateUnsubscribeUrls(email: string): {
  unsubscribeUrl: string;
  apiUrl: string;
  mailtoUrl: string;
} {
  const baseUrl = getBaseSiteUrl();
  const cleanEmail = normalizeEmail(email);
  const token = generateUnsubscribeToken(cleanEmail);
  const query = `email=${encodeURIComponent(cleanEmail)}&token=${encodeURIComponent(token)}`;
  return {
    unsubscribeUrl: `${baseUrl}/desuscribir?${query}`,
    apiUrl: `${baseUrl}/api/unsubscribe?${query}`,
    mailtoUrl: `mailto:unsubscribe@luminuslatam.com?subject=Unsubscribe%20${encodeURIComponent(cleanEmail)}`,
  };
}

export function renderCleanBaseNewsletterHtml(previewText = "Novedades y encuentros de LUMINUS."): string {
  return `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; max-width: 580px; margin: 0 auto; background-color: #ffffff; color: #0f172a; text-align: left; padding: 32px 16px; box-sizing: border-box;">
  <!-- PREHEADER -->
  <span data-luminus-preheader="true" style="display: none !important; visibility: hidden; opacity: 0; color: transparent; height: 0; width: 0; font-size: 1px; line-height: 1px; max-height: 0px; max-width: 0px; overflow: hidden; mso-hide: all;">
    ${escapeHtml(previewText)}
  </span>

  <!-- LOGO HEADER -->
  <div style="margin-bottom: 32px; text-align: center;">
    <a href="${WEBSITE_URL}" target="_blank" style="display: inline-block; border: 0; text-decoration: none;">
      <img src="${LOGO_IMAGE_URL}" alt="LUMINUS" width="160" style="display: block; width: 160px; height: auto; margin: 0 auto; border: 0;" />
    </a>
  </div>

  <!-- CONTENIDO PRINCIPAL -->
  <div style="font-size: 16px; line-height: 1.65; color: #0f172a; margin-bottom: 28px;">
    <p style="margin: 0 0 16px 0;">¡Hola {{nombre}}!</p>
    <p style="margin: 0 0 16px 0;">Escribe aquí tu mensaje principal para la comunidad de LUMINUS.</p>
  </div>

  <div style="text-align: center; margin: 28px 0;">
    <a href="${WEBSITE_URL}" target="_blank" style="display: inline-block; background-color: #000000; color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 12px; font-size: 15px; font-weight: 600;">
      Explorar LUMINUS
    </a>
  </div>

  <hr style="border: 0; height: 1px; background-color: #e2e8f0; margin: 36px 0;" />

  <!-- FOOTER OFICIAL -->
  <div style="text-align: center; max-width: 500px; margin: 0 auto;">
    <p style="font-size: 14px; font-weight: 600; color: #0f172a; margin: 0 0 8px 0;">Una red de bienestar para Latinoamérica.</p>
    <p style="font-size: 12px; line-height: 1.5; color: #475569; margin: 0 0 20px 0;">
      Conectamos personas, especialistas e iniciativas de bienestar en un mismo espacio.
    </p>
    <p style="margin: 0 0 6px 0; font-size: 12px; color: #64748b;">© 2026 LUMINUS Latam. Todos los derechos reservados.</p>
    <p style="margin: 0; font-size: 12px;">
      <a href="{{link_desuscripcion}}" target="_blank" style="color: #0f172a; text-decoration: underline;">Desuscribirme de estos correos</a>
    </p>
  </div>
</div>`;
}

export function getNewsletterTemplates(): NewsletterTemplatePreset[] {
  return [
    {
      id: "blank_luminus",
      name: "Plantilla Limpia LUMINUS (Base)",
      subject: "Novedades en LUMINUS",
      previewText: "Lo nuevo esta semana en la comunidad de bienestar.",
      html: renderCleanBaseNewsletterHtml(),
    },
    {
      id: "november_2026",
      name: "Novedades: Canal Instagram, Nutrición & Flotación",
      subject: "Novedades en LUMINUS: nuevo canal, nutrición deportiva y terapia de flotación",
      previewText: "Canal de Instagram de LUMINUS, nutrición deportiva con Romina Acosta y terapia de flotación.",
      html: renderNovemberNewsletterHtml(),
    },
    {
      id: "october_events",
      name: "Calendario de Eventos: 3 Conversaciones",
      subject: "Octubre en LUMINUS: 3 nuevas conversaciones para tu bienestar",
      previewText: "Medicina estética consciente, vínculos y emociones, y terapia de flotación en LUMINUS.",
      html: renderOctoberEventsNewsletterHtml(),
    },
    {
      id: "belen_educacion_sexual",
      name: "Newsletter: Belén Pittamiglio (Educación Sexual)",
      subject: "[LUMINUS NEWS] Algo para llevarte esta semana",
      previewText: "Una mirada sobre educación sexual, vínculos y bienestar.",
      html: renderBelenEducacionSexualNewsletterHtml(),
    },
    {
      id: "belen_feed",
      name: "Newsletter: Belén Pittamiglio & Nuevo Feed",
      subject: "Nuevas conversaciones y nuevas formas de participar en LUMINUS",
      previewText: "Estrenamos entrevista con Belén Pittamiglio y te presentamos el nuevo feed de la red.",
      html: renderBelenNewsletterHtml(),
    },
    {
      id: "viviana_platform",
      name: "Newsletter: Viviana Pagliaroli & Plataforma",
      subject: "Algo para llevarte esta semana",
      previewText: "Una conversación, cinco ideas y novedades de LUMINUS.",
      html: renderVivianaNewsletterHtml(),
    },
    {
      id: "relaunch_2026",
      name: "Relanzamiento LUMINUS & Estreno",
      subject: "Ahora sí: una nueva etapa para LUMINUS",
      previewText: "Una nueva etapa para LUMINUS.",
      html: renderRelaunchNewsletterHtml(),
    },
  ];
}

export const HTML_SNIPPET_PRESETS: HtmlSnippetPreset[] = [
  {
    id: "cta_button",
    label: "Botón CTA",
    html: `\n<div style="text-align: center; margin: 24px 0;">\n  <a href="https://luminuslatam.com" target="_blank" style="display: inline-block; background-color: #000000; color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 12px; font-size: 15px; font-weight: 600;">\n    Ver más en LUMINUS\n  </a>\n</div>\n`,
  },
  {
    id: "feature_card",
    label: "Tarjeta Destacada",
    html: `\n<div style="background-color: #f8fafc; border-radius: 20px; padding: 24px 20px; margin: 24px 0; border: 1px solid #e2e8f0;">\n  <p style="margin: 0 0 6px 0; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px; color: #64748b;">Destacado</p>\n  <h3 style="font-size: 19px; font-weight: 700; color: #0f172a; margin: 0 0 10px 0;">Título de la sección</h3>\n  <p style="font-size: 15px; line-height: 1.6; color: #334155; margin: 0;">Descripción breve de la novedad o entrevista.</p>\n</div>\n`,
  },
  {
    id: "divider",
    label: "Separador",
    html: `\n<hr style="border: 0; height: 1px; background-color: #e2e8f0; margin: 28px 0;" />\n`,
  },
];

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Keeps the hidden inbox preheader span synchronized with `previewText`.
 * If no preheader span exists, prepends one inside the outer container or at the top.
 */
export function syncPreheaderHtml(html: string, previewText?: string | null): string {
  const clean = (previewText || "").trim();
  if (!clean) return html;

  const escaped = escapeHtml(clean);
  const preheaderSpan = `<span data-luminus-preheader="true" style="display: none !important; visibility: hidden; opacity: 0; color: transparent; height: 0; width: 0; font-size: 1px; line-height: 1px; max-height: 0px; max-width: 0px; overflow: hidden; mso-hide: all;">${escaped}</span>`;

  const taggedRe = /<span[^>]*data-luminus-preheader="true"[^>]*>[\s\S]*?<\/span>/i;
  if (taggedRe.test(html)) {
    return html.replace(taggedRe, preheaderSpan);
  }

  const hiddenSpanRe = /<span[^>]*mso-hide:\s*all[^>]*>[\s\S]*?<\/span>/i;
  if (hiddenSpanRe.test(html)) {
    return html.replace(hiddenSpanRe, preheaderSpan);
  }

  if (/<body[^>]*>/i.test(html)) {
    return html.replace(/<body[^>]*>/i, (m) => `${m}\n${preheaderSpan}`);
  }

  return `${preheaderSpan}\n${html}`;
}

export function renderTemplateVariables(
  template: string,
  recipient: { email: string; firstName?: string | null; lastName?: string | null }
): string {
  const rawFirstName = (recipient.firstName || "").trim();
  const rawLastName = (recipient.lastName || "").trim();

  const isGeneric = ["suscriptor", "contacto", "usuario"].includes(rawFirstName.toLowerCase());
  const hasFirstName = rawFirstName.length > 0 && !isGeneric;

  const firstName = hasFirstName ? rawFirstName : "";
  const lastName = rawLastName;
  const fullName = hasFirstName ? `${firstName} ${lastName}`.trim() : "";
  const email = recipient.email;
  const { unsubscribeUrl } = generateUnsubscribeUrls(email);

  let result = template;

  if (hasFirstName) {
    result = result
      .replace(/\{\{\s*nombre\s*\}\}/gi, firstName)
      .replace(/\{\{\s*firstName\s*\}\}/gi, firstName)
      .replace(/\{\{\s*nombre_completo\s*\}\}/gi, fullName)
      .replace(/\{\{\s*fullName\s*\}\}/gi, fullName);
  } else {
    result = result
      .replace(/Hola\s+\{\{\s*(?:nombre|firstName)\s*\}\}\s*,/gi, "Hola,")
      .replace(/Hola\s+\{\{\s*(?:nombre|firstName)\s*\}\}/gi, "Hola")
      .replace(/¡Hola\s+\{\{\s*(?:nombre|firstName)\s*\}\}!/gi, "¡Hola!")
      .replace(/\{\{\s*nombre\s*\}\}/gi, "")
      .replace(/\{\{\s*firstName\s*\}\}/gi, "")
      .replace(/\{\{\s*nombre_completo\s*\}\}/gi, "")
      .replace(/\{\{\s*fullName\s*\}\}/gi, "");
  }

  return result
    .replace(/\{\{\s*apellido\s*\}\}/gi, lastName)
    .replace(/\{\{\s*lastName\s*\}\}/gi, lastName)
    .replace(/\{\{\s*email\s*\}\}/gi, email)
    .replace(/\{\{\s*link_desuscripcion\s*\}\}/gi, unsubscribeUrl)
    .replace(/\{\{\s*unsubscribeUrl\s*\}\}/gi, unsubscribeUrl);
}

export function injectTracking(html: string, logId: string): string {
  if (!logId) return html;
  const baseUrl = getBaseSiteUrl();

  let trackedHtml = html;
  if (process.env.ENABLE_LINK_TRACKING !== "false") {
    trackedHtml = html.replace(
      /<a\s+(?:[^>]*?\s+)?href=["'](https?:\/\/[^"']+)["']/gi,
      (match, originalUrl) => {
        if (
          originalUrl.includes("/track/") ||
          originalUrl.includes("/unsubscribe") ||
          originalUrl.includes("/desuscribir")
        ) {
          return match;
        }
        const trackingUrl = `${baseUrl}/api/track/click?id=${encodeURIComponent(
          logId
        )}&url=${encodeURIComponent(originalUrl)}`;
        return match.replace(originalUrl, trackingUrl);
      }
    );
  }

  const pixelHtml = `<img src="${baseUrl}/api/track/open?id=${encodeURIComponent(
    logId
  )}" width="1" height="1" style="display:none;width:1px;height:1px;border:0;" alt="" />`;

  if (trackedHtml.includes("</body>")) {
    return trackedHtml.replace("</body>", `${pixelHtml}</body>`);
  }
  return `${trackedHtml}${pixelHtml}`;
}
