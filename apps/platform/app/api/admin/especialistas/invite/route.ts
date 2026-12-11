import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin/requireAdmin";
import { prisma } from "@/lib/db";
import { createSpecialistInvite } from "@/lib/especialistas/invites";
import { sendSpecialistInviteEmail } from "@/lib/mails/sender";
import { handleApiError } from "@/lib/errors/server-error";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  try {
    const invites = await prisma.specialistInvite.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return NextResponse.json({ invites });
  } catch (error) {
    return handleApiError(error, {
      context: "GET /api/admin/especialistas/invite",
      message: "No se pudieron cargar las invitaciones.",
      field: "error",
    });
  }
}

export async function POST(request: Request) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ message: "Datos inválidos." }, { status: 400 });
    }

    const sendEmail = body.sendEmail !== false;
    const rawEmails: string[] = Array.isArray(body.emails)
      ? body.emails.filter((e: unknown): e is string => typeof e === "string")
      : typeof body.email === "string" && body.email.trim()
        ? [body.email]
        : [];

    const cleanEmails = Array.from(
      new Set(rawEmails.map((e) => e.trim().toLowerCase()).filter((e) => e.includes("@")))
    );

    if (cleanEmails.length > 0) {
      const results = [];
      for (const email of cleanEmails) {
        const created = await createSpecialistInvite({
          email,
          label: typeof body.label === "string" ? body.label : null,
          maxUses: 1,
          invitedByUserId: auth.session?.userId ?? null,
        });

        let emailSent = false;
        if (sendEmail) {
          try {
            await sendSpecialistInviteEmail(email, { inviteUrl: created.inviteUrl });
            emailSent = true;
          } catch (mailErr) {
            console.error(`Failed to send specialist invite to ${email}:`, mailErr);
          }
        }

        results.push({
          id: created.invite.id,
          email,
          inviteUrl: created.inviteUrl,
          expiresAt: created.invite.expiresAt,
          emailSent,
        });
      }

      return NextResponse.json({ ok: true, invites: results });
    }

    // Reusable campaign / partner invite link
    const label = typeof body.label === "string" ? body.label.trim() : "";
    const maxUses = typeof body.maxUses === "number" && body.maxUses > 0 ? body.maxUses : 50;

    const created = await createSpecialistInvite({
      email: null,
      label: label || "Enlace de campaña",
      maxUses,
      invitedByUserId: auth.session?.userId ?? null,
    });

    return NextResponse.json({
      ok: true,
      invites: [
        {
          id: created.invite.id,
          email: null,
          label: created.invite.label,
          maxUses: created.invite.maxUses,
          inviteUrl: created.inviteUrl,
          expiresAt: created.invite.expiresAt,
          emailSent: false,
        },
      ],
    });
  } catch (error) {
    return handleApiError(error, {
      context: "POST /api/admin/especialistas/invite",
      message: "No se pudo crear la invitación.",
      field: "error",
    });
  }
}

export async function DELETE(request: Request) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ message: "ID requerido." }, { status: 400 });
    }

    await prisma.specialistInvite.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, {
      context: "DELETE /api/admin/especialistas/invite",
      message: "No se pudo revocar la invitación.",
      field: "error",
    });
  }
}
