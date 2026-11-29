/**
 * UTF-8-safe Base64 encoding/decoding for email HTML payloads so admin
 * endpoints do not trigger AWS WAF CrossSiteScripting_BODY 403 blocks.
 */
export function encodeHtmlBase64(html: string): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(html, "utf8").toString("base64");
  }
  const bytes = new TextEncoder().encode(html);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function decodeHtmlBase64(base64: string): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(base64, "base64").toString("utf8");
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function resolveHtmlFromPayload(payload: {
  htmlContent?: unknown;
  htmlContentBase64?: unknown;
}): string {
  if (typeof payload?.htmlContentBase64 === "string" && payload.htmlContentBase64.length > 0) {
    return decodeHtmlBase64(payload.htmlContentBase64);
  }
  return typeof payload?.htmlContent === "string" ? payload.htmlContent : "";
}

export async function parseJsonResponse<T = Record<string, any>>(
  res: Response
): Promise<T & { error?: string }> {
  const text = await res.text();
  if (!text) return {} as T & { error?: string };
  try {
    return JSON.parse(text) as T & { error?: string };
  } catch {
    return { error: `Respuesta inesperada del servidor (HTTP ${res.status}).` } as T & {
      error?: string;
    };
  }
}
