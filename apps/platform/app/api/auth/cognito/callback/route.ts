import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createReactivationToken, createSessionToken, setSessionCookie } from "@/lib/auth/session";
import { decodeCognitoIdToken } from "@/lib/auth/cognito-password";
import { getSafeRedirectUrl } from "@/lib/utils/url";

export const runtime = "nodejs";

const COGNITO_STATE_COOKIE = "luminus_cognito_oauth_state";

type CognitoTokenResponse = {
  access_token?: string;
  id_token?: string;
  error?: string;
  error_description?: string;
};

type CognitoStartState = {
  state: string;
  provider?: "Google";
  intent?: "signup" | "signin";
  plan?: "membership" | "free";
  billing?: "annual" | "monthly";
  redirect?: string;
};

type CognitoIdentityClaim = {
  providerName?: string;
  providerType?: string;
  userId?: string;
};

type CognitoUserInfo = {
  sub: string;
  email?: string;
  email_verified?: boolean | string;
  given_name?: string;
  family_name?: string;
  name?: string;
  picture?: string;
};

type CognitoIdTokenClaims = {
  sub?: string;
  email?: string;
  email_verified?: boolean | string;
  given_name?: string;
  family_name?: string;
  name?: string;
  picture?: string;
  identities?: CognitoIdentityClaim[] | string;
};

function parseClientSecret(rawSecret?: string) {
  if (!rawSecret) return undefined;
  const trimmed = rawSecret.trim().replace(/^["']|["']$/g, "");
  const upper = trimmed.toUpperCase();
  if (!trimmed || upper === "NONE" || upper === "FALSE" || upper === "CHANGE-ME" || upper === "UNDEFINED" || upper === "NULL") {
    return undefined;
  }
  return trimmed;
}

function getCognitoClientConfig() {
  const clientId = process.env.COGNITO_CLIENT_ID;
  const clientSecret = parseClientSecret(process.env.COGNITO_CLIENT_SECRET);
  let domain = process.env.COGNITO_DOMAIN?.trim().replace(/\/$/, "");

  if (!clientId || !domain) {
    throw new Error("Cognito OAuth is not configured.");
  }
  domain = domain.replace(/\/(login|oauth2|logout).*$/i, "");

  const cognitoDomain = domain.startsWith("http://") || domain.startsWith("https://")
    ? domain
    : `https://${domain}`;

  return { clientId, clientSecret, cognitoDomain };
}

function getPublicOrigin(requestUrl: URL) {
  return (process.env.AUTH_BASE_URL?.trim() || requestUrl.origin).replace(/\/$/, "");
}

function redirectTo(requestUrl: URL, path: string) {
  return NextResponse.redirect(new URL(path, getPublicOrigin(requestUrl)));
}

async function exchangeCodeForAccessToken(code: string, redirectUri: string) {
  const { clientId, clientSecret, cognitoDomain } = getCognitoClientConfig();
  const headers: Record<string, string> = {
    "Content-Type": "application/x-www-form-urlencoded",
  };
  const body = new URLSearchParams({
    code,
    client_id: clientId,
    redirect_uri: redirectUri,
    grant_type: "authorization_code",
  });

  if (clientSecret) {
    headers.Authorization = `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`;
  }

  let response = await fetch(new URL("/oauth2/token", cognitoDomain), {
    method: "POST",
    headers,
    body,
  });

  let data = (await response.json().catch(() => null)) as CognitoTokenResponse | null;

  if (!response.ok && clientSecret && (data?.error_description?.includes("secret") || data?.error?.includes("secret"))) {
    delete headers.Authorization;
    response = await fetch(new URL("/oauth2/token", cognitoDomain), {
      method: "POST",
      headers,
      body,
    });
    data = (await response.json().catch(() => null)) as CognitoTokenResponse | null;
  }

  if (!response.ok || !data?.access_token || !data.id_token) {
    throw new Error(data?.error_description || data?.error || "Cognito token exchange failed.");
  }

  return {
    accessToken: data.access_token,
    idToken: data.id_token,
  };
}

async function fetchCognitoUser(accessToken: string) {
  const { cognitoDomain } = getCognitoClientConfig();
  const response = await fetch(new URL("/oauth2/userInfo", cognitoDomain), {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    cache: "no-store",
  });

  const data = (await response.json().catch(() => null)) as CognitoUserInfo | null;

  if (!response.ok || !data?.sub || !data.email) {
    throw new Error("Cognito user profile could not be fetched.");
  }

  return data;
}

function isEmailVerified(value: CognitoUserInfo["email_verified"]) {
  return value === true || value === "true";
}

function readStoredState(value?: string): CognitoStartState | null {
  if (!value) {
    return null;
  }

  try {
    const parsed = JSON.parse(value) as CognitoStartState;
    return parsed?.state ? parsed : null;
  } catch {
    return { state: value };
  }
}

function readIdentities(value: CognitoIdTokenClaims["identities"]) {
  if (!value) {
    return [];
  }

  if (Array.isArray(value)) {
    return value;
  }

  try {
    const parsed = JSON.parse(value) as CognitoIdentityClaim[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function getFederatedProvider(claims: CognitoIdTokenClaims, requestedProvider?: CognitoStartState["provider"]) {
  const identities = readIdentities(claims.identities);
  const identity = identities.find((entry) => entry.providerName || entry.providerType);
  const providerName = identity?.providerName || identity?.providerType || requestedProvider;

  if (providerName?.toLowerCase() === "google") {
    return {
      authProvider: "google" as const,
      externalProvider: "google" as const,
      externalProviderSubject: identity?.userId,
    };
  }

  return {
    authProvider: "email" as const,
    externalProvider: null,
    externalProviderSubject: null,
  };
}

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const state = requestUrl.searchParams.get("state");
  const error = requestUrl.searchParams.get("error");
  const storedState = readStoredState((await cookies()).get(COGNITO_STATE_COOKIE)?.value);

  (await cookies()).set(COGNITO_STATE_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });

  const fallbackPath = storedState?.intent === "signup" ? "/unirme" : "/iniciar-sesion";

  if (error) {
    const errorDescription = requestUrl.searchParams.get("error_description") || "unknown";
    const { logServerError } = await import("@/lib/errors/server-error");
    const errorId = logServerError("[auth/cognito/callback] OAuth provider error", new Error(`${error}: ${errorDescription}`));
    return redirectTo(requestUrl, `${fallbackPath}?error=cognito&ref=${errorId}`);
  }

  if (!code) return redirectTo(requestUrl, `${fallbackPath}?error=cognito&reason=no_code`);
  if (!state) return redirectTo(requestUrl, `${fallbackPath}?error=cognito&reason=no_state`);
  if (!storedState) return redirectTo(requestUrl, `${fallbackPath}?error=cognito&reason=no_cookie`);
  if (state !== storedState.state) return redirectTo(requestUrl, `${fallbackPath}?error=cognito&reason=state_mismatch`);

  try {
    const redirectUri = `${getPublicOrigin(requestUrl)}/api/auth/cognito/callback`;
    const { accessToken, idToken } = await exchangeCodeForAccessToken(code, redirectUri);
    const tokenClaims = decodeCognitoIdToken(idToken) as CognitoIdTokenClaims;
    const federatedProvider = getFederatedProvider(tokenClaims, storedState.provider);
    const cognitoUser = await fetchCognitoUser(accessToken);
    const email = (cognitoUser.email || tokenClaims.email || "").trim().toLowerCase();
    const cognitoSubject = tokenClaims.sub || cognitoUser.sub;
    let firstName = cognitoUser.given_name || tokenClaims.given_name || "";
    let lastName = cognitoUser.family_name || tokenClaims.family_name || "";
    const fullName = `${firstName} ${lastName}`.trim() || cognitoUser.name || tokenClaims.name || "";

    if ((!firstName || !lastName) && fullName) {
      const parts = fullName.trim().split(/\s+/);
      if (!firstName && parts.length > 0) {
        firstName = parts[0];
      }
      if (!lastName && parts.length > 1) {
        lastName = parts.slice(1).join(" ");
      }
    }

    const avatarUrl = cognitoUser.picture || tokenClaims.picture || undefined;

    if (!email || !cognitoSubject) {
      throw new Error("Cognito user profile is missing required identifiers.");
    }

    const { prisma } = await import("@/lib/db");
    const existingByIdentity = await prisma.userIdentity.findUnique({
      where: {
        provider_providerSubject: {
          provider: "cognito",
          providerSubject: cognitoSubject,
        },
      },
      include: {
        user: {
          include: { profile: true },
        },
      },
    });
    const existingByExternalIdentity = federatedProvider.externalProvider && federatedProvider.externalProviderSubject
      ? await prisma.userIdentity.findUnique({
          where: {
            provider_providerSubject: {
              provider: federatedProvider.externalProvider,
              providerSubject: federatedProvider.externalProviderSubject,
            },
          },
          include: {
            user: {
              include: { profile: true },
            },
          },
        })
      : null;
    const existingByLegacySub = await prisma.user.findUnique({
      where: { cognitoSub: cognitoSubject },
      include: { profile: true },
    });
    const emailVerifiedClaim = isEmailVerified(cognitoUser.email_verified) || isEmailVerified(tokenClaims.email_verified);
    const existingByEmail = emailVerifiedClaim
      ? await prisma.user.findUnique({
          where: { email },
          include: { profile: true },
        })
      : null;

    const matchingUsers = [existingByIdentity?.user, existingByExternalIdentity?.user, existingByLegacySub, existingByEmail].filter(Boolean);
    const matchingUserIds = new Set(matchingUsers.map((user) => user!.id));

    if (matchingUserIds.size > 1) {
      console.error("Cognito OAuth account collision.", { email });
      return redirectTo(requestUrl, "/iniciar-sesion?error=cognito");
    }

    const existingUser = existingByIdentity?.user || existingByExternalIdentity?.user || existingByLegacySub || existingByEmail;
    const isNewUser = !existingUser;

    if (existingUser) {
      if (existingUser.status === "disabled") {
        return redirectTo(requestUrl, "/iniciar-sesion?error=account_disabled");
      }
      if (existingUser.status === "deleted") {
        const token = createReactivationToken({
          userId: existingUser.id,
          email: existingUser.email,
          role: existingUser.role,
        });
        (await cookies()).set("luminus_reactivation_token", token, {
          path: "/",
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          maxAge: 5 * 60,
        });
        return redirectTo(requestUrl, "/iniciar-sesion?reactivate_oauth=1");
      }
    }

    const user = existingUser
      ? await prisma.user.update({
          where: { id: existingUser.id },
          data: {
            cognitoSub: existingUser.cognitoSub || cognitoSubject,
            authProvider: existingUser.authProvider === "unknown" || existingUser.authProvider === "email"
              ? federatedProvider.authProvider
              : existingUser.authProvider,
            emailVerified: isEmailVerified(cognitoUser.email_verified) || existingUser.emailVerified,
            lastLoginAt: new Date(),
            identities: {
              upsert: {
                where: {
                  provider_providerSubject: {
                    provider: "cognito",
                    providerSubject: cognitoSubject,
                  },
                },
                create: {
                  provider: "cognito",
                  providerSubject: cognitoSubject,
                  email,
                },
                update: {
                  email,
                },
              },
            },
            profile: {
              upsert: {
                create: {
                  firstName,
                  lastName,
                  fullName,
                  avatarUrl,
                },
                update: {
                  firstName: existingUser.profile?.firstName || firstName || undefined,
                  lastName: existingUser.profile?.lastName || lastName || undefined,
                  fullName: existingUser.profile?.fullName || fullName || undefined,
                  avatarUrl: existingUser.profile?.avatarUrl || avatarUrl,
                },
              },
            },
          },
          include: { profile: true },
        })
      : await prisma.user.create({
          data: {
            email,
            cognitoSub: cognitoSubject,
            authProvider: federatedProvider.authProvider,
            emailVerified: isEmailVerified(cognitoUser.email_verified),
            lastLoginAt: new Date(),
            trialExpiresAt: null,
            identities: {
              create: {
                provider: "cognito",
                providerSubject: cognitoSubject,
                email,
              },
            },
            profile: {
              create: {
                firstName,
                lastName,
                fullName,
                avatarUrl,
              },
            },
          },
          include: { profile: true },
        });

    if (!existingUser) {
      const { notifyAdmin } = await import("@/lib/admin/notifications");
      await notifyAdmin({
        type: "user_registered",
        title: "Nuevo usuario registrado",
        body: `${fullName || email} (${email}) se registró vía ${federatedProvider.authProvider}.`,
        targetTab: "usuarios",
        metadata: {
          userId: user.id,
          email,
          provider: federatedProvider.authProvider,
        },
      });
    }

    if (federatedProvider.externalProvider && federatedProvider.externalProviderSubject) {
      await prisma.userIdentity.upsert({
        where: {
          provider_providerSubject: {
            provider: federatedProvider.externalProvider,
            providerSubject: federatedProvider.externalProviderSubject,
          },
        },
        create: {
          userId: user.id,
          provider: federatedProvider.externalProvider,
          providerSubject: federatedProvider.externalProviderSubject,
          email,
        },
        update: {
          userId: user.id,
          email,
        },
      });
    }

    // Welcome email and message will be sent when the user completes onboarding in /api/onboarding/profile

    const token = createSessionToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    await setSessionCookie(token);

    try {
      if (isNewUser) {
        await prisma.activityLog.create({
          data: {
            userId: user.id,
            action: "USER_CREATED",
            details: JSON.stringify({ email: user.email, provider: federatedProvider.authProvider }),
          },
        });
      }
      await prisma.activityLog.create({
        data: {
          userId: user.id,
          action: "LOGIN",
          details: JSON.stringify({ email: user.email, provider: federatedProvider.authProvider }),
        },
      });
    } catch (logError) {
      console.error("Failed to log activity in Cognito callback:", logError);
    }

    if (storedState?.plan === "membership" && user.tier !== "MECENAS") {
      const billingQuery = storedState.billing === "annual" ? "?billing=annual" : "?billing=monthly";
      return redirectTo(requestUrl, `/unirme/pago${billingQuery}`);
    }

    if (!user.profile?.isOnboarded) {
      if (
        storedState?.redirect &&
        (storedState.redirect.includes("/unirme/especialista") ||
          storedState.redirect.includes("/auth/registrarse/especialista") ||
          storedState.redirect.includes("/especialistas"))
      ) {
        return redirectTo(requestUrl, storedState.redirect);
      }
      return redirectTo(requestUrl, "/unirme/perfil");
    }

    const redirectTarget = getSafeRedirectUrl(storedState?.redirect, "/inicio");
    return redirectTo(requestUrl, redirectTarget);
  } catch (callbackError) {
    console.error("Cognito OAuth callback failed.", callbackError);
    const reason = callbackError instanceof Error ? encodeURIComponent(callbackError.message) : "unknown";
    const fallbackPath = storedState?.intent === "signup" ? "/unirme" : "/iniciar-sesion";
    return redirectTo(requestUrl, `${fallbackPath}?error=cognito&reason=${reason}`);
  }
}
