import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ hasApplication: false, status: null });
  }

  try {
    const { prisma } = await import("@/lib/db");

    const [user, specialistProfile, postulation] = await Promise.all([
      prisma.user.findUnique({
        where: { id: session.userId },
        select: { email: true },
      }),
      prisma.specialistProfile.findUnique({
        where: { userId: session.userId },
        select: { createdAt: true },
      }),
      prisma.specialistPostulation.findFirst({
        where: { userId: session.userId },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    if (specialistProfile) {
      return NextResponse.json({
        hasApplication: true,
        status: "approved",
        createdAt: (postulation?.createdAt ?? specialistProfile.createdAt).toISOString(),
        email: user?.email || null,
      });
    }

    if (!postulation) {
      return NextResponse.json({
        hasApplication: false,
        status: null,
        email: user?.email || null,
      });
    }

    let statusString = "pending_review";
    if (postulation.status === "accepted") {
      statusString = "approved";
    } else if (postulation.status === "declined") {
      statusString = "rejected";
    }

    return NextResponse.json({
      hasApplication: true,
      status: statusString,
      createdAt: postulation.createdAt.toISOString(),
      email: user?.email || null,
    });
  } catch (error) {
    console.error("Failed to fetch application status:", error);
    return NextResponse.json({ hasApplication: false, status: null }, { status: 500 });
  }
}
