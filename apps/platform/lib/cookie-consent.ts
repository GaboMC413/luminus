export const COOKIE_CONSENT_NAME = "luminus_cookie_consent";
export const COOKIE_CONSENT_VERSION = 1;
export const COOKIE_CONSENT_MAX_AGE_SECONDS = 60 * 60 * 24 * 180; // 180 days

export const CONSENT_UPDATED_EVENT = "luminus:consent-updated";
export const OPEN_COOKIE_SETTINGS_EVENT = "luminus:open-cookie-settings";

export type CookieCategory = "necessary" | "analytics" | "marketing";

export interface CookieConsentPreferences {
  version: number;
  necessary: true;
  analytics: boolean;
  marketing: boolean;
  updatedAt: string;
}

export function parseCookieConsent(rawValue: string | null | undefined): CookieConsentPreferences | null {
  if (!rawValue) return null;
  try {
    const parsed = JSON.parse(decodeURIComponent(rawValue));
    if (
      !parsed ||
      typeof parsed !== "object" ||
      parsed.version !== COOKIE_CONSENT_VERSION ||
      typeof parsed.analytics !== "boolean" ||
      typeof parsed.marketing !== "boolean"
    ) {
      return null;
    }
    return {
      version: COOKIE_CONSENT_VERSION,
      necessary: true,
      analytics: parsed.analytics,
      marketing: parsed.marketing,
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : "",
    };
  } catch {
    return null;
  }
}

export function getCookieDomain(hostname?: string): string | null {
  const host =
    hostname !== undefined
      ? hostname
      : typeof window !== "undefined"
        ? window.location?.hostname
        : "";
  if (!host) return null;
  const normalized = host.toLowerCase();
  if (normalized === "luminuslatam.com" || normalized.endsWith(".luminuslatam.com")) {
    return ".luminuslatam.com";
  }
  return null;
}

export function getCookieConsent(cookieSource?: string): CookieConsentPreferences | null {
  const source =
    cookieSource !== undefined
      ? cookieSource
      : typeof document !== "undefined"
        ? document.cookie
        : "";

  let best: CookieConsentPreferences | null = null;
  let bestTime = -1;

  if (source) {
    const prefix = `${COOKIE_CONSENT_NAME}=`;
    for (const part of source.split(";")) {
      const trimmed = part.trim();
      if (!trimmed.startsWith(prefix)) continue;
      const parsed = parseCookieConsent(trimmed.slice(prefix.length));
      if (!parsed) continue;
      const parsedTime = parsed.updatedAt ? Date.parse(parsed.updatedAt) : 0;
      const time = Number.isNaN(parsedTime) ? 0 : parsedTime;
      if (!best || time >= bestTime) {
        best = parsed;
        bestTime = time;
      }
    }
  }

  if (best) return best;

  if (cookieSource === undefined && typeof window !== "undefined") {
    try {
      const stored = window.localStorage.getItem(COOKIE_CONSENT_NAME);
      return parseCookieConsent(stored);
    } catch {
      return null;
    }
  }

  return null;
}

export function setCookieConsent(input: {
  analytics: boolean;
  marketing: boolean;
}): CookieConsentPreferences {
  const prefs: CookieConsentPreferences = {
    version: COOKIE_CONSENT_VERSION,
    necessary: true,
    analytics: Boolean(input.analytics),
    marketing: Boolean(input.marketing),
    updatedAt: new Date().toISOString(),
  };

  const encoded = encodeURIComponent(JSON.stringify(prefs));

  if (typeof document !== "undefined") {
    const secureFlag =
      typeof window !== "undefined" && window.location?.protocol === "https:"
        ? "; Secure"
        : "";
    const cookieDomain = getCookieDomain();
    if (cookieDomain) {
      // Clear any legacy host-only cookie so it cannot shadow the shared domain cookie.
      document.cookie = `${COOKIE_CONSENT_NAME}=; Path=/; Max-Age=0; SameSite=Lax${secureFlag}`;
    }
    const domainFlag = cookieDomain ? `; Domain=${cookieDomain}` : "";
    document.cookie = `${COOKIE_CONSENT_NAME}=${encoded}; Path=/; Max-Age=${COOKIE_CONSENT_MAX_AGE_SECONDS}; SameSite=Lax${domainFlag}${secureFlag}`;
  }

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(COOKIE_CONSENT_NAME, encoded);
    } catch {
      // Ignore storage errors in restricted browsing modes.
    }
    window.dispatchEvent(new CustomEvent(CONSENT_UPDATED_EVENT, { detail: prefs }));
  }

  return prefs;
}

export function hasConsented(category: CookieCategory, cookieSource?: string): boolean {
  if (category === "necessary") return true;
  const prefs = getCookieConsent(cookieSource);
  if (!prefs) return false;
  return Boolean(prefs[category]);
}

export function openCookieSettings(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(OPEN_COOKIE_SETTINGS_EVENT));
  }
}
