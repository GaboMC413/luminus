import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { POST } from "./route";
import { prisma } from "@/lib/db";
import { adminCreateAndConfirmUser, adminDeleteCognitoUser } from "@/lib/auth/cognito-admin";
import { signUpWithCognito } from "@/lib/auth/cognito-password";
import { verifyTurnstileToken } from "@/lib/turnstile";

vi.mock("@/lib/db", () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
    activityLog: {
      create: vi.fn(),
    },
  },
}));

vi.mock("@/lib/auth/cognito-admin", () => ({
  adminCreateAndConfirmUser: vi.fn(),
  adminConfirmUser: vi.fn(),
  adminDeleteCognitoUser: vi.fn(),
}));

vi.mock("@/lib/auth/cognito-password", async () => {
  const actual = await vi.importActual<typeof import("@/lib/auth/cognito-password")>(
    "@/lib/auth/cognito-password"
  );
  return {
    ...actual,
    signUpWithCognito: vi.fn(),
  };
});

vi.mock("@/lib/turnstile", () => ({
  verifyTurnstileToken: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => ({
  createSessionToken: vi.fn(() => "mock-session-token"),
  setSessionCookie: vi.fn(),
}));

describe("POST /api/auth/register-v2", () => {
  const originalEnv = process.env.NODE_ENV;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(verifyTurnstileToken).mockResolvedValue({ success: true });
  });

  afterEach(() => {
    vi.stubEnv("NODE_ENV", originalEnv);
  });

  const makeReq = (body: any, headers?: Record<string, string>) =>
    new Request("http://localhost/api/auth/register-v2", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
    });

  it("rejects removed legacy actions (finalize_registration, create_subscription_intent)", async () => {
    const res1 = await POST(makeReq({ action: "finalize_registration", email: "a@b.com", password: "Password123" }));
    expect(res1.status).toBe(400);

    const res2 = await POST(makeReq({ action: "create_subscription_intent", email: "a@b.com", name: "Test" }));
    expect(res2.status).toBe(400);
  });

  it("recovers from orphaned Cognito user when DB user does not exist and sets Annual selectedPlan", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(null);

    const orphanErr = new Error("User already exists");
    (orphanErr as any).name = "UsernameExistsException";
    vi.mocked(adminCreateAndConfirmUser)
      .mockRejectedValueOnce(orphanErr)
      .mockResolvedValueOnce("cognito-sub-recovered");

    vi.mocked(prisma.user.create).mockResolvedValueOnce({
      id: "new-user-1",
      email: "annual@luminus.lat",
      role: "USER",
    } as any);

    const res = await POST(
      makeReq({
        action: "start_registration",
        email: "annual@luminus.lat",
        password: "Password123",
        plan: "membership",
        billing: "annual",
      })
    );

    expect(res.status).toBe(200);
    expect(adminDeleteCognitoUser).toHaveBeenCalledWith("annual@luminus.lat");
    expect(adminCreateAndConfirmUser).toHaveBeenCalledTimes(2);
    expect(prisma.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tier: "FREE",
          trialExpiresAt: null,
          profile: {
            create: {
              selectedPlan: "Annual",
              isOnboarded: false,
            },
          },
        }),
      })
    );
  });

  it("returns 400 with Turnstile error message and forwards client IP when verification fails", async () => {
    vi.mocked(verifyTurnstileToken).mockResolvedValueOnce({
      success: false,
      error: "La verificación de seguridad anti-bot falló o expiró. Por favor vuelve a intentarlo.",
    });

    const res = await POST(
      makeReq(
        {
          action: "start_registration",
          email: "user@luminus.lat",
          password: "Password123",
          turnstileToken: "stale-token",
        },
        { "x-forwarded-for": "203.0.113.10, 10.0.0.1" }
      )
    );

    const data = await res.json();
    expect(res.status).toBe(400);
    expect(data.message).toBe(
      "La verificación de seguridad anti-bot falló o expiró. Por favor vuelve a intentarlo."
    );
    expect(verifyTurnstileToken).toHaveBeenCalledWith("stale-token", "203.0.113.10");
  });

  it("maps AWS SDK v3 errors using error.name when both admin and fallback Cognito fail in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(null);

    const adminErr = new Error("Access denied");
    adminErr.name = "AccessDeniedException";
    vi.mocked(adminCreateAndConfirmUser).mockRejectedValueOnce(adminErr);

    const fallbackErr = new Error("Password does not conform to policy");
    fallbackErr.name = "InvalidPasswordException";
    vi.mocked(signUpWithCognito).mockRejectedValueOnce(fallbackErr);

    const res = await POST(
      makeReq({
        action: "start_registration",
        email: "user@luminus.lat",
        password: "Password123",
        turnstileToken: "valid-token",
      })
    );

    const data = await res.json();
    expect(res.status).toBe(400);
    expect(data.message).toBe("La contrasena no cumple los requisitos de seguridad.");
  });
});
