import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/auth/session", () => ({
  getCurrentSession: vi.fn(),
}));

vi.mock("@/lib/queries/platformData", () => ({
  getCommunityFeedPosts: vi.fn(async () => [{ id: "p1" }]),
  getLatestCommunityMembers: vi.fn(async () => [{ id: "u1" }]),
  getUpcomingEvents: vi.fn(async () => [{ id: "e1" }]),
  getSpecialistsDirectory: vi.fn(async () => [{ id: "s1" }]),
  getPastEvents: vi.fn(async () => [{ id: "r1" }]),
  getInicioUserSummary: vi.fn(async () => ({ id: "me", full_name: "Test User" })),
  getInicioConnections: vi.fn(async () => [{ id: "c1" }]),
  getInicioFollowing: vi.fn(async () => [{ id: "f1" }]),
}));

import { GET } from "./route";
import { getCurrentSession } from "@/lib/auth/session";

describe("GET /api/inicio", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 with private no-store headers when unauthenticated", async () => {
    vi.mocked(getCurrentSession).mockResolvedValueOnce(null);

    const res = await GET();
    expect(res.status).toBe(401);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("returns batched feed slices with private no-store headers when authenticated", async () => {
    vi.mocked(getCurrentSession).mockResolvedValueOnce({
      userId: "me",
      email: "me@luminus.lat",
      role: "USER",
      exp: Math.floor(Date.now() / 1000) + 3600,
    });

    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");

    const body = await res.json();
    expect(body).toEqual({
      posts: [{ id: "p1" }],
      users: [{ id: "u1" }],
      events: [{ id: "e1" }],
      specialists: [{ id: "s1" }],
      recordings: [{ id: "r1" }],
      currentUserProfile: { id: "me", full_name: "Test User" },
      connections: [{ id: "c1" }],
      follows: [{ id: "f1" }],
    });
  });
});
