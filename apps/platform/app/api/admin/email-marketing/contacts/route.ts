import { NextResponse } from "next/server";
import { MarketingContactStatus } from "@prisma/client";
import { requireAdminApi } from "@/lib/admin/requireAdmin";
import { prisma } from "@/lib/db";
import {
  bulkImportMarketingContacts,
  listMarketingContacts,
  upsertMarketingContact,
} from "@/lib/marketing/service";
import { handleApiError } from "@/lib/errors/server-error";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function csvCell(val: string | null | undefined): string {
  const str = String(val ?? "").replace(/"/g, '""');
  return `"${str}"`;
}

export async function GET(req: Request) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const format = searchParams.get("format");
    const search = searchParams.get("search") || undefined;
    const status = searchParams.get("status") || "ALL";
    const country = searchParams.get("country") || "ALL";
    const source = searchParams.get("source") || "ALL";
    const tag = searchParams.get("tag") || "ALL";
    const profession = searchParams.get("profession") || "ALL";
    const sortBy = (searchParams.get("sortBy") as any) || "recent";
    const page = parseInt(searchParams.get("page") || "1", 10);
    const pageSize = format === "csv" ? 200 : parseInt(searchParams.get("pageSize") || "50", 10);

    if (format === "csv") {
      const first = await listMarketingContacts({
        search,
        status,
        country,
        source,
        tag,
        profession,
        sortBy,
        page: 1,
        pageSize: 200,
      });
      const all = [...first.contacts];
      for (let p = 2; p <= first.pagination.totalPages; p++) {
        const next = await listMarketingContacts({
          search,
          status,
          country,
          source,
          tag,
          profession,
          sortBy,
          page: p,
          pageSize: 200,
        });
        all.push(...next.contacts);
      }

      const header = ["Email", "Nombre", "Apellido", "Pais", "Ciudad", "Profesion", "Origen", "Estado", "Etiquetas"].join(",");
      const rows = all.map((c) =>
        [
          csvCell(c.email),
          csvCell(c.firstName),
          csvCell(c.lastName),
          csvCell(c.country),
          csvCell(c.city),
          csvCell(c.profession),
          csvCell(c.source),
          csvCell(c.status),
          csvCell(c.tags.join("; ")),
        ].join(",")
      );

      return new NextResponse([header, ...rows].join("\n"), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="luminus-contactos-${new Date().toISOString().slice(0, 10)}.csv"`,
        },
      });
    }

    const result = await listMarketingContacts({
      search,
      status,
      country,
      source,
      tag,
      profession,
      sortBy,
      page,
      pageSize,
    });

    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error, {
      context: "GET /api/admin/email-marketing/contacts",
      message: "No se pudieron obtener los contactos.",
      field: "error",
    });
  }
}

export async function POST(req: Request) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  try {
    const body = await req.json();

    if (body.action === "bulk_import" && Array.isArray(body.items)) {
      const result = await bulkImportMarketingContacts(body.items);
      return NextResponse.json({ success: true, ...result });
    }

    if (body.action === "bulk_delete" && Array.isArray(body.ids)) {
      const deleted = await prisma.marketingContact.deleteMany({
        where: { id: { in: body.ids } },
      });
      return NextResponse.json({ success: true, count: deleted.count });
    }

    if (body.action === "bulk_tag" && Array.isArray(body.ids) && typeof body.tag === "string") {
      const tag = body.tag.trim();
      if (!tag) return NextResponse.json({ error: "Etiqueta requerida." }, { status: 400 });
      const rows = await prisma.marketingContact.findMany({
        where: { id: { in: body.ids } },
        select: { id: true, tags: true },
      });
      await Promise.all(
        rows.map((r) =>
          prisma.marketingContact.update({
            where: { id: r.id },
            data: {
              tags: body.mode === "remove"
                ? r.tags.filter((t) => t !== tag)
                : Array.from(new Set([...r.tags, tag])),
            },
          })
        )
      );
      return NextResponse.json({ success: true, count: rows.length });
    }

    if (body.action === "bulk_status" && Array.isArray(body.ids) && body.status) {
      const status = body.status as MarketingContactStatus;
      const updated = await prisma.marketingContact.updateMany({
        where: { id: { in: body.ids } },
        data: { status },
      });
      return NextResponse.json({ success: true, count: updated.count });
    }

    if (!body.email || !String(body.email).includes("@")) {
      return NextResponse.json(
        { error: "El correo electrónico es obligatorio y debe ser válido." },
        { status: 400 }
      );
    }

    const contact = await upsertMarketingContact({
      id: body.id,
      email: body.email,
      firstName: body.firstName,
      lastName: body.lastName,
      country: body.country,
      city: body.city,
      profession: body.profession,
      source: body.source,
      tags: Array.isArray(body.tags) ? body.tags : [],
      status: body.status,
      notes: body.notes,
    });

    return NextResponse.json({ success: true, contact });
  } catch (error) {
    return handleApiError(error, {
      context: "POST /api/admin/email-marketing/contacts",
      message: "No se pudo guardar el contacto.",
      field: "error",
    });
  }
}

export async function DELETE(req: Request) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "El parámetro ID es requerido." }, { status: 400 });
    }
    await prisma.marketingContact.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error, {
      context: "DELETE /api/admin/email-marketing/contacts",
      message: "No se pudo eliminar el contacto.",
      field: "error",
    });
  }
}
