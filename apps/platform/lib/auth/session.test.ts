import { describe, it, expect, vi, beforeEach, afterAll } from "vitest";
import { clearServerCache } from "@/lib/serverCache";

const mockCookieGet = vi.fn();
const mockCookieSet = vi.fn();
const mockRedirect = vi.fn((url: string) => {
  const err: any = new Error(`REDIRECT:${url}`);
  err.digest = `NEXT_REDIRECT;replace;${url};307;`;
  throw err;
});
const mockFindUnique = vi.fn();

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: mockCookieGet,
    set: mockCookieSet,
  })),
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => mockRedirect(url),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    user: {
      findUnique: (...args: any[]) => mockFindUnique(...args),
    },
    userProfile: {
      upsert: vi.fn(),
    },
  },
}));

import {
  createSessionToken,
  getCurrentSession,
  assertOnboarded,
  redirectIfAuthenticated,
} from "./session";

describe("session snapshot deduplication", () => {
  const originalDbUrl = process.env.DATABASE_URL;

  beforeEach(() => {
    vi.clearAllMocks();
    clearServerCache();
    process.env.DATABASE_URL = "postgresql://localhost:5432/luminus_test";
  });

  afterAll(() => {
    process.env.DATABASE_URL = originalDbUrl;
  });

  it("reuses a single cached DB lookup across getCurrentSession, assertOnboarded, and redirectIfAuthenticated", async () => {
    const token = createSessionToken({
      userId: "user-123",
      email: "user@luminus.lat",
      role: "USER",
    });
    mockCookieGet.mockReturnValue({ value: token });
    mockFindUnique.mockResolvedValue({
      id: "user-123",
      email: "user@luminus.lat",
      role: "USER",
      status: "active",
      profile: { isOnboarded: true },
      specialistProfile: null,
      specialistPostulations: [],
    });

    const session = await getCurrentSession();
    expect(session?.userId).toBe("user-123");

    const onboardedSession = await assertOnboarded("/inicio");
    expect(onboardedSession.userId).toBe("user-123");

    await expect(redirectIfAuthenticated()).rejects.toThrow("REDIRECT:/inicio");

    expect(mockFindUnique).toHaveBeenCalledTimes(1);
  });

  it("does not cache un-onboarded state so subsequent checks see completed onboarding", async () => {
    const token = createSessionToken({
      userId: "user-456",
      email: "new@luminus.lat",
      role: "USER",
    });
    mockCookieGet.mockReturnValue({ value: token });

    mockFindUnique
      .mockResolvedValueOnce({
        id: "user-456",
        email: "new@luminus.lat",
        role: "USER",
        status: "active",
        profile: { isOnboarded: false },
        specialistProfile: null,
        specialistPostulations: [],
      })
      .mockResolvedValueOnce({
        id: "user-456",
        email: "new@luminus.lat",
        role: "USER",
        status: "active",
        profile: { isOnboarded: true },
        specialistProfile: null,
        specialistPostulations: [],
      });

    await expect(assertOnboarded("/inicio")).rejects.toThrow(
      "REDIRECT:/unirme/perfil?redirect=%2Finicio"
    );

    const afterOnboarding = await assertOnboarded("/inicio");
    expect(afterOnboarding.userId).toBe("user-456");
    expect(mockFindUnique).toHaveBeenCalledTimes(2);
  });
});
