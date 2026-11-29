import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { isUuid } from "@/utils/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getCurrentSession();
  if (!session || session.role !== "ADMIN") {
    return NextResponse.json({ message: "No autorizado." }, { status: 403 });
  }

  try {
    const [notifications, unreadCount] = await Promise.all([
      prisma.adminNotification.findMany({
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
      prisma.adminNotification.count({
        where: { readAt: null },
      }),
    ]);

    return NextResponse.json({
      notifications: notifications.map((n) => ({
        id: n.id,
        type: n.type,
        title: n.title,
        body: n.body,
        targetTab: n.targetTab,
        actionUrl: n.actionUrl,
        readAt: n.readAt ? n.readAt.toISOString() : null,
        createdAt: n.createdAt.toISOString(),
      })),
      unreadCount,
    });
  } catch (error) {
    console.error("[api/admin/notifications/GET]", error);
    return NextResponse.json({ message: "Error al cargar notificaciones." }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const session = await getCurrentSession();
  if (!session || session.role !== "ADMIN") {
    return NextResponse.json({ message: "No autorizado." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const now = new Date();

    if (body?.markAllRead) {
      await prisma.adminNotification.updateMany({
        where: { readAt: null },
        data: { readAt: now },
      });
      return NextResponse.json({ success: true });
    }

    const id = typeof body?.id === "string" ? body.id.trim() : "";
    if (!isUuid(id)) {
      return NextResponse.json({ message: "ID inválido." }, { status: 400 });
    }

    await prisma.adminNotification.updateMany({
      where: { id, readAt: null },
      data: { readAt: now },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[api/admin/notifications/PATCH]", error);
    return NextResponse.json({ message: "Error al actualizar notificaciones." }, { status: 500 });
  }
}
