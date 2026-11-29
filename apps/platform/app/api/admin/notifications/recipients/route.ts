import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { getAdminNotificationRecipients } from "@/lib/admin/notifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function serializeRecipients(rows: Array<{ id: string; email: string; enabled: boolean; createdAt: Date }>) {
  return rows.map((r) => ({
    id: r.id,
    email: r.email,
    enabled: r.enabled,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function GET() {
  const session = await getCurrentSession();
  if (!session || session.role !== "ADMIN") {
    return NextResponse.json({ message: "No autorizado." }, { status: 403 });
  }

  try {
    const recipients = await getAdminNotificationRecipients();
    return NextResponse.json({ recipients: serializeRecipients(recipients) });
  } catch (error) {
    console.error("[api/admin/notifications/recipients/GET]", error);
    return NextResponse.json({ message: "Error al cargar destinatarios." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const session = await getCurrentSession();
  if (!session || session.role !== "ADMIN") {
    return NextResponse.json({ message: "No autorizado." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const email = typeof body?.email === "string" ? body.email.toLowerCase().trim() : "";

    if (!EMAIL_RE.test(email)) {
      return NextResponse.json({ message: "Ingresa un correo electrónico válido." }, { status: 400 });
    }

    await prisma.adminNotificationRecipient.upsert({
      where: { email },
      update: { enabled: true },
      create: { email, enabled: true },
    });

    const recipients = await getAdminNotificationRecipients();
    return NextResponse.json({ success: true, recipients: serializeRecipients(recipients) });
  } catch (error) {
    console.error("[api/admin/notifications/recipients/POST]", error);
    return NextResponse.json({ message: "Error al agregar destinatario." }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const session = await getCurrentSession();
  if (!session || session.role !== "ADMIN") {
    return NextResponse.json({ message: "No autorizado." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const email = typeof body?.email === "string" ? body.email.toLowerCase().trim() : "";
    const enabled = Boolean(body?.enabled);

    if (!email) {
      return NextResponse.json({ message: "Correo requerido." }, { status: 400 });
    }

    await prisma.adminNotificationRecipient.update({
      where: { email },
      data: { enabled },
    });

    const recipients = await getAdminNotificationRecipients();
    return NextResponse.json({ success: true, recipients: serializeRecipients(recipients) });
  } catch (error) {
    console.error("[api/admin/notifications/recipients/PATCH]", error);
    return NextResponse.json({ message: "Error al actualizar destinatario." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const session = await getCurrentSession();
  if (!session || session.role !== "ADMIN") {
    return NextResponse.json({ message: "No autorizado." }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(req.url);
    let email = searchParams.get("email")?.toLowerCase().trim() || "";

    if (!email) {
      const body = await req.json().catch(() => null);
      email = typeof body?.email === "string" ? body.email.toLowerCase().trim() : "";
    }

    if (!email) {
      return NextResponse.json({ message: "Correo requerido." }, { status: 400 });
    }

    await prisma.adminNotificationRecipient.deleteMany({
      where: { email },
    });

    const recipients = await getAdminNotificationRecipients();
    return NextResponse.json({ success: true, recipients: serializeRecipients(recipients) });
  } catch (error) {
    console.error("[api/admin/notifications/recipients/DELETE]", error);
    return NextResponse.json({ message: "Error al eliminar destinatario." }, { status: 500 });
  }
}
