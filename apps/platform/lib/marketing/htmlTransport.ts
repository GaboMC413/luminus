/**
 * UTF-8-safe Base64 and gzip+Base64 encoding/decoding for email HTML payloads
 * so admin endpoints do not trigger AWS WAF CrossSiteScripting_BODY or
 * SizeRestrictions_BODY (8 KB) 403 blocks.
 */
function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes).toString("base64");
  }
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  if (typeof Buffer !== "undefined") {
    return new Uint8Array(Buffer.from(base64, "base64"));
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function encodeHtmlBase64(html: string): string {
  return bytesToBase64(new TextEncoder().encode(html));
}

export function decodeHtmlBase64(base64: string): string {
  return new TextDecoder().decode(base64ToBytes(base64));
}

export async function encodeHtmlGzipBase64(html: string): Promise<string> {
  const bytes = new TextEncoder().encode(html);
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip"));
  const compressed = new Uint8Array(await new Response(stream).arrayBuffer());
  return bytesToBase64(compressed);
}

export async function decodeHtmlGzipBase64(base64: string): Promise<string> {
  const bytes = base64ToBytes(base64);
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream("gzip"));
  const decompressed = new Uint8Array(await new Response(stream).arrayBuffer());
  return new TextDecoder().decode(decompressed);
}

export async function encodeHtmlForTransport(
  html: string
): Promise<{ htmlContentGzipBase64: string } | { htmlContentBase64: string }> {
  if (typeof CompressionStream !== "undefined") {
    try {
      return { htmlContentGzipBase64: await encodeHtmlGzipBase64(html) };
    } catch {
      // Fall back to plain Base64 if gzip stream fails in an older runtime.
    }
  }
  return { htmlContentBase64: encodeHtmlBase64(html) };
}

export async function resolveHtmlFromPayload(payload: {
  htmlContent?: unknown;
  htmlContentBase64?: unknown;
  htmlContentGzipBase64?: unknown;
}): Promise<string> {
  if (typeof payload?.htmlContentGzipBase64 === "string" && payload.htmlContentGzipBase64.length > 0) {
    return decodeHtmlGzipBase64(payload.htmlContentGzipBase64);
  }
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
