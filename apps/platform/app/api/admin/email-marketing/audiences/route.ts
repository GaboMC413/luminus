import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin/requireAdmin";
import { prisma } from "@/lib/db";
import {
  getAudienceBuilderCatalog,
  listMarketingAudiences,
  parseAudienceFilters,
  previewAudienceMembers,
  saveMarketingAudience,
} from "@/lib/marketing/service";
import { handleApiError } from "@/lib/errors/server-error";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const previewId = searchParams.get("previewId");
    const includeCatalog = searchParams.get("catalog") === "1";

    if (previewId) {
      const aud = await prisma.marketingAudience.findUnique({ where: { id: previewId } });
      if (!aud) {
        return NextResponse.json({ error: "Audiencia no encontrada." }, { status: 404 });
      }
      const preview = await previewAudienceMembers(parseAudienceFilters(aud.filters), 50);
      return NextResponse.json({ success: true, audience: aud, ...preview });
    }

    const [audiences, catalog] = await Promise.all([
      listMarketingAudiences(),
      includeCatalog ? getAudienceBuilderCatalog() : Promise.resolve(undefined),
    ]);
    return NextResponse.json(catalog ? { audiences, catalog } : { audiences });
  } catch (error) {
    return handleApiError(error, {
      context: "GET /api/admin/email-marketing/audiences",
      message: "No se pudieron obtener las audiencias.",
      field: "error",
    });
  }
}

export async function POST(req: Request) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  try {
    const body = await req.json();

    if (body.action === "preview") {
      const preview = await previewAudienceMembers(parseAudienceFilters(body.filters), 50);
      return NextResponse.json({ success: true, ...preview });
    }

    if (!body.name || !String(body.name).trim()) {
      return NextResponse.json(
        { error: "El nombre de la audiencia es obligatorio." },
        { status: 400 }
      );
    }

    const audience = await saveMarketingAudience({
      id: body.id,
      name: body.name,
      description: body.description,
      filters: body.filters || {
        countries: body.countryFilter ? [body.countryFilter] : undefined,
        sources: body.sourceFilter ? [body.sourceFilter] : undefined,
        tags: body.tagFilter ? [body.tagFilter] : undefined,
        professions: body.professionFilter ? [body.professionFilter] : undefined,
      },
    });

    return NextResponse.json({ success: true, audience });
  } catch (error) {
    return handleApiError(error, {
      context: "POST /api/admin/email-marketing/audiences",
      message: "No se pudo guardar la audiencia.",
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

    const aud = await prisma.marketingAudience.findUnique({ where: { id } });
    if (aud?.isSystem) {
      return NextResponse.json(
        { error: "No se puede eliminar una audiencia del sistema." },
        { status: 400 }
      );
    }

    await prisma.marketingAudience.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error, {
      context: "DELETE /api/admin/email-marketing/audiences",
      message: "No se pudo eliminar la audiencia.",
      field: "error",
    });
  }
}
