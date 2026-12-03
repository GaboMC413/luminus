import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    user: { findUnique: vi.fn(), findMany: vi.fn() },
    userFollow: { findMany: vi.fn() },
    userConnection: { findMany: vi.fn() },
  },
}));

vi.mock("@/lib/db", () => ({
  prisma: mockPrisma,
}));

import {
  getInicioFollowing,
  getInicioUserSummary,
  getInicioConnections,
} from "./platformData";

describe("platformData /inicio server contracts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("wraps getInicioFollowing items in { id, user, created_at } matching /api/follows", async () => {
    const createdAt = new Date("2026-11-10T18:00:00.000Z");
    mockPrisma.userFollow.findMany.mockResolvedValueOnce([
      {
        id: "follow-row-1",
        createdAt,
        following: {
          id: "spec-user-1",
          slug: "camila-lopez",
          profile: {
            fullName: "Camila López",
            firstName: "Camila",
            lastName: "López",
            avatarUrl: "https://cdn.example.com/avatar.jpg",
            profession: "Psicóloga",
            city: "Montevideo",
            country: "Uruguay",
          },
          specialistProfile: {
            specialty: "Psicología Clínica",
            title: "Lic. en Psicología",
          },
        },
      },
    ]);

    const items = await getInicioFollowing("current-user");
    expect(items).toHaveLength(1);
    expect(items[0]).toEqual({
      id: "follow-row-1",
      created_at: "2026-11-10T18:00:00.000Z",
      user: {
        id: "spec-user-1",
        slug: "camila-lopez",
        name: "Camila López",
        avatar: "https://cdn.example.com/avatar.jpg",
        profession: "Psicóloga",
        location: "Montevideo, Uruguay",
        isSpecialist: true,
        specialty: "Psicología Clínica",
        created_at: "2026-11-10T18:00:00.000Z",
      },
    });
  });

  it("includes profile_picture_url and cover_url in getInicioUserSummary", async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: "u-1",
      slug: "gabriel-test",
      role: "USER",
      profile: {
        firstName: "Gabriel",
        lastName: "Pérez",
        fullName: "Gabriel Pérez",
        avatarUrl: "https://cdn.example.com/me.jpg",
        coverUrl: "/covers/cover-2.png",
        profession: "Arquitecto",
        city: "Buenos Aires",
        country: "Argentina",
      },
    });

    const summary = await getInicioUserSummary("u-1");
    expect(summary).toMatchObject({
      id: "u-1",
      slug: "gabriel-test",
      first_name: "Gabriel",
      last_name: "Pérez",
      profile_picture_url: "https://cdn.example.com/me.jpg",
      cover_url: "/covers/cover-2.png",
    });
  });

  it("deduplicates accepted connections and exposes conn.user.avatar in getInicioConnections", async () => {
    const now = new Date("2026-11-10T18:00:00.000Z");
    mockPrisma.userConnection.findMany.mockResolvedValueOnce([
      {
        id: "conn-1",
        status: "accepted",
        requesterId: "u-1",
        createdAt: now,
        updatedAt: now,
        requester: { id: "u-1", slug: "me", profile: null, specialistProfile: null },
        recipient: {
          id: "u-2",
          slug: "ana",
          profile: {
            fullName: "Ana Silva",
            firstName: "Ana",
            lastName: "Silva",
            avatarUrl: "https://cdn.example.com/ana.jpg",
            profession: "Coach",
            city: "Lima",
            country: "Perú",
          },
          specialistProfile: null,
        },
      },
    ]);

    const connections = await getInicioConnections("u-1");
    expect(connections).toHaveLength(1);
    expect(connections[0].user.id).toBe("u-2");
    expect(connections[0].user.avatar).toBe("https://cdn.example.com/ana.jpg");
  });
});
