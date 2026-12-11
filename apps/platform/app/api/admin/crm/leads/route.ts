import { NextResponse } from "next/server";
import { CrmPipelineStage, CrmPipelineType } from "@prisma/client";
import { requireAdminApi } from "@/lib/admin/requireAdmin";
import { prisma } from "@/lib/db";
import { ingestCrmLead } from "@/lib/marketing/crmLeads";
import { createSpecialistInvite } from "@/lib/especialistas/invites";
import { sendSpecialistInviteEmail } from "@/lib/mails/sender";
import { handleApiError } from "@/lib/errors/server-error";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VALID_TYPES = new Set<string>(Object.values(CrmPipelineType));
const VALID_STAGES = new Set<string>(Object.values(CrmPipelineStage));

export async function GET(request: Request) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const rawType = searchParams.get("pipelineType") || "SPECIALIST";
    const pipelineType = VALID_TYPES.has(rawType)
      ? (rawType as CrmPipelineType)
      : CrmPipelineType.SPECIALIST;
    const stage = searchParams.get("stage") || "ALL";
    const search = (searchParams.get("search") || "").trim();

    const baseWhere: any = {
      pipelineType,
      pipelineStage: { not: CrmPipelineStage.NONE },
    };

    if (stage !== "ALL" && VALID_STAGES.has(stage)) {
      baseWhere.pipelineStage = stage as CrmPipelineStage;
    }

    if (search) {
      baseWhere.OR = [
        { email: { contains: search, mode: "insensitive" } },
        { firstName: { contains: search, mode: "insensitive" } },
        { lastName: { contains: search, mode: "insensitive" } },
        { profession: { contains: search, mode: "insensitive" } },
        { city: { contains: search, mode: "insensitive" } },
      ];
    }

    const [leads, stageCountsRaw] = await Promise.all([
      prisma.marketingContact.findMany({
        where: baseWhere,
        orderBy: { updatedAt: "desc" },
        take: 200,
      }),
      prisma.marketingContact.groupBy({
        by: ["pipelineStage"],
        where: {
          pipelineType,
          pipelineStage: { not: CrmPipelineStage.NONE },
        },
        _count: { _all: true },
      }),
    ]);

    const counts: Record<string, number> = {
      ALL: 0,
      NEW: 0,
      CONTACTED: 0,
      INVITED: 0,
      JOINED: 0,
      DISCARDED: 0,
    };

    for (const row of stageCountsRaw) {
      counts[row.pipelineStage] = row._count._all;
      counts.ALL += row._count._all;
    }

    return NextResponse.json({ leads, counts, pipelineType });
  } catch (error) {
    return handleApiError(error, {
      context: "GET /api/admin/crm/leads",
      message: "No se pudieron cargar los leads del CRM.",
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

    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!email || !email.includes("@")) {
      return NextResponse.json({ message: "Correo electrónico inválido." }, { status: 400 });
    }

    const pipelineType = VALID_TYPES.has(body.pipelineType)
      ? (body.pipelineType as CrmPipelineType)
      : CrmPipelineType.SPECIALIST;

    const { contact } = await ingestCrmLead({
      email,
      firstName: typeof body.firstName === "string" ? body.firstName : undefined,
      lastName: typeof body.lastName === "string" ? body.lastName : undefined,
      fullName: typeof body.name === "string" ? body.name : undefined,
      profession: typeof body.profession === "string" ? body.profession : undefined,
      city: typeof body.city === "string" ? body.city : undefined,
      country: typeof body.country === "string" ? body.country : undefined,
      phone: typeof body.phone === "string" ? body.phone : undefined,
      socialUrl: typeof body.socialUrl === "string" ? body.socialUrl : undefined,
      source: typeof body.source === "string" && body.source.trim() ? body.source.trim() : "crm_manual",
      tags: Array.isArray(body.tags) ? body.tags : ["crm-lead"],
      pipelineType,
      notes: typeof body.notes === "string" ? body.notes : undefined,
    });

    return NextResponse.json({ ok: true, lead: contact });
  } catch (error) {
    return handleApiError(error, {
      context: "POST /api/admin/crm/leads",
      message: "No se pudo guardar el lead.",
      field: "error",
    });
  }
}

export async function PATCH(request: Request) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  try {
    const body = await request.json().catch(() => null);
    const id = typeof body?.id === "string" ? body.id : "";
    if (!id) {
      return NextResponse.json({ message: "ID de contacto requerido." }, { status: 400 });
    }

    const existing = await prisma.marketingContact.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ message: "Contacto no encontrado." }, { status: 404 });
    }

    if (body.action === "send_invite") {
      const sendEmail = body.sendEmail !== false;
      const created = await createSpecialistInvite({
        email: existing.email,
        label: `CRM Lead (${existing.firstName || existing.email})`,
        maxUses: 1,
        contactId: existing.id,
        invitedByUserId: auth.session?.userId ?? null,
      });

      let emailSent = false;
      if (sendEmail) {
        try {
          const fullName = [existing.firstName, existing.lastName].filter(Boolean).join(" ").trim();
          await sendSpecialistInviteEmail(existing.email, {
            name: fullName || undefined,
            inviteUrl: created.inviteUrl,
          });
          emailSent = true;
        } catch (mailErr) {
          console.error(`Failed to email CRM invite to ${existing.email}:`, mailErr);
        }
      }

      const updated = await prisma.marketingContact.update({
        where: { id },
        data: {
          pipelineStage: CrmPipelineStage.INVITED,
          tags: Array.from(new Set([...existing.tags, "invited"])),
        },
      });

      return NextResponse.json({
        ok: true,
        lead: updated,
        inviteUrl: created.inviteUrl,
        emailSent,
      });
    }

    const updateData: any = {};
    if (typeof body.pipelineStage === "string" && VALID_STAGES.has(body.pipelineStage)) {
      updateData.pipelineStage = body.pipelineStage as CrmPipelineStage;
    }
    if (typeof body.pipelineType === "string" && VALID_TYPES.has(body.pipelineType)) {
      updateData.pipelineType = body.pipelineType as CrmPipelineType;
    }
    if (typeof body.notes === "string") {
      updateData.notes = body.notes.trim() || null;
    }
    if (Array.isArray(body.tags)) {
      updateData.tags = Array.from(
        new Set(body.tags.map((t: unknown) => String(t || "").trim()).filter(Boolean))
      );
    }

    const updated = await prisma.marketingContact.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json({ ok: true, lead: updated });
  } catch (error) {
    return handleApiError(error, {
      context: "PATCH /api/admin/crm/leads",
      message: "No se pudo actualizar el lead.",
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
    const mode = searchParams.get("mode") || "archive";

    if (!id) {
      return NextResponse.json({ message: "ID requerido." }, { status: 400 });
    }

    if (mode === "delete") {
      await prisma.marketingContact.delete({ where: { id } });
    } else {
      await prisma.marketingContact.update({
        where: { id },
        data: { pipelineStage: CrmPipelineStage.NONE },
      });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, {
      context: "DELETE /api/admin/crm/leads",
      message: "No se pudo eliminar el lead del CRM.",
      field: "error",
    });
  }
}
