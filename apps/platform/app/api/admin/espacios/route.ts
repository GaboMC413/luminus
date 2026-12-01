import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth/session";
import { invalidateServerCacheTag } from "@/lib/serverCache";
import { normalizeWebsiteUrl } from "@/utils/socialLinks";
import { isUuid } from "@/utils/validation";
import { SPACE_ADMIN_INCLUDE, serializeAdminSpace } from "@/lib/admin/spaces";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function parseSpacePayload(body: Record<string, unknown>) {
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const rawUserId = typeof body.userId === "string" ? body.userId.trim() : "";
  const userId = rawUserId && isUuid(rawUserId) ? rawUserId : null;
  const rawSpaceType = typeof body.spaceType === "string" ? body.spaceType.trim() : "";
  const spaceType = rawSpaceType || "Consultorio";
  const customSpaceType =
    spaceType === "Otro" && typeof body.customSpaceType === "string"
      ? body.customSpaceType.trim() || null
      : null;
  const rawCategories = Array.isArray(body.spaceCategories)
    ? body.spaceCategories.filter((c): c is string => typeof c === "string" && c.trim().length > 0).map((c) => c.trim())
    : [];
  const rawServices = Array.isArray(body.spaceServices)
    ? (body.spaceServices as Array<{ name?: unknown; categoryName?: unknown; isCustom?: unknown }>)
    : [];

  return {
    name,
    userId,
    spaceType,
    customSpaceType,
    rawCategories,
    rawServices,
    description: typeof body.description === "string" ? body.description.trim() || null : null,
    address: typeof body.address === "string" ? body.address.trim() || null : null,
    city: typeof body.city === "string" ? body.city.trim() || null : null,
    country: typeof body.country === "string" ? body.country.trim() || null : null,
    lat: body.lat !== null && body.lat !== undefined && !Number.isNaN(Number(body.lat)) ? Number(body.lat) : null,
    lng: body.lng !== null && body.lng !== undefined && !Number.isNaN(Number(body.lng)) ? Number(body.lng) : null,
    googlePlaceId: typeof body.googlePlaceId === "string" ? body.googlePlaceId.trim() || null : null,
    googleMapsUrl:
      typeof body.googleMapsUrl === "string" && body.googleMapsUrl.trim()
        ? normalizeWebsiteUrl(body.googleMapsUrl.trim())
        : null,
    phone: typeof body.phone === "string" ? body.phone.trim() || null : null,
    website:
      typeof body.website === "string" && body.website.trim()
        ? normalizeWebsiteUrl(body.website.trim())
        : null,
    coverUrl: typeof body.coverUrl === "string" ? body.coverUrl.trim() || null : null,
    isActive: typeof body.isActive === "boolean" ? body.isActive : true,
  };
}

async function syncSpaceRelations(
  tx: any,
  spaceId: string,
  rawCategories: string[],
  rawServices: Array<{ name?: unknown; categoryName?: unknown; isCustom?: unknown }>,
  primaryCategoryId: string | null,
  categoryMap: Map<string, string>
) {
  await tx.specialistSpaceCategory.deleteMany({ where: { spaceId } });
  const categoryIds = rawCategories
    .map((c) => categoryMap.get(c.toLowerCase()))
    .filter((id): id is string => Boolean(id));
  if (categoryIds.length > 0) {
    await tx.specialistSpaceCategory.createMany({
      data: Array.from(new Set(categoryIds)).map((categoryId) => ({ spaceId, categoryId })),
      skipDuplicates: true,
    });
  }

  await tx.specialistSpaceService.deleteMany({ where: { spaceId } });
  const servicesToInsert = rawServices
    .map((svc) => {
      const svcName = typeof svc.name === "string" ? svc.name.trim() : "";
      const catName = typeof svc.categoryName === "string" ? svc.categoryName.trim() : "";
      const matchedId = categoryMap.get(catName.toLowerCase()) || primaryCategoryId;
      if (!svcName || !matchedId) return null;
      return {
        spaceId,
        categoryId: matchedId,
        name: svcName,
        isCustom: Boolean(svc.isCustom),
      };
    })
    .filter((svc): svc is { spaceId: string; categoryId: string; name: string; isCustom: boolean } => Boolean(svc));

  if (servicesToInsert.length > 0) {
    await tx.specialistSpaceService.createMany({
      data: servicesToInsert,
      skipDuplicates: true,
    });
  }
}

export async function GET() {
  const session = await getCurrentSession();
  if (!session || session.role !== "ADMIN") {
    return NextResponse.json({ message: "No autorizado." }, { status: 401 });
  }

  try {
    const { prisma } = await import("@/lib/db");
    const rows = await prisma.specialistSpace.findMany({
      include: SPACE_ADMIN_INCLUDE,
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ spaces: rows.map(serializeAdminSpace) });
  } catch (error) {
    console.error("Failed to list spaces:", error);
    return NextResponse.json({ message: "Error al cargar espacios." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await getCurrentSession();
  if (!session || session.role !== "ADMIN") {
    return NextResponse.json({ message: "No autorizado." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ message: "Datos inválidos." }, { status: 400 });
  }

  const parsed = parseSpacePayload(body as Record<string, unknown>);
  if (!parsed.name) {
    return NextResponse.json({ message: "El nombre del espacio es obligatorio." }, { status: 400 });
  }

  try {
    const { prisma } = await import("@/lib/db");

    if (parsed.userId) {
      const specialist = await prisma.specialistProfile.findUnique({
        where: { userId: parsed.userId },
        select: { userId: true },
      });
      if (!specialist) {
        return NextResponse.json({ message: "Especialista no encontrado." }, { status: 404 });
      }
    }

    const created = await prisma.$transaction(async (tx: any) => {
      const allDbCategories = await tx.interestCategory.findMany();
      const categoryMap = new Map<string, string>();
      for (const cat of allDbCategories) {
        categoryMap.set(cat.name.toLowerCase(), cat.id);
      }

      const primaryCategoryName = parsed.rawCategories[0] || null;
      const primaryCategoryId = primaryCategoryName
        ? categoryMap.get(primaryCategoryName.toLowerCase()) || null
        : null;

      const space = await tx.specialistSpace.create({
        data: {
          userId: parsed.userId,
          name: parsed.name,
          spaceType: parsed.spaceType,
          customSpaceType: parsed.customSpaceType,
          categoryArea: primaryCategoryName,
          categoryId: primaryCategoryId,
          description: parsed.description,
          address: parsed.address,
          city: parsed.city,
          country: parsed.country,
          lat: parsed.lat,
          lng: parsed.lng,
          googlePlaceId: parsed.googlePlaceId,
          googleMapsUrl: parsed.googleMapsUrl,
          phone: parsed.phone,
          website: parsed.website,
          coverUrl: parsed.coverUrl,
          isActive: parsed.isActive,
        },
        select: { id: true },
      });

      await syncSpaceRelations(
        tx,
        space.id,
        parsed.rawCategories,
        parsed.rawServices,
        primaryCategoryId,
        categoryMap
      );

      await tx.activityLog.create({
        data: {
          userId: session.userId,
          action: "CREATE_SPACE",
          details: JSON.stringify({ spaceId: space.id, name: parsed.name, ownerUserId: parsed.userId }),
        },
      });

      return tx.specialistSpace.findUnique({
        where: { id: space.id },
        include: SPACE_ADMIN_INCLUDE,
      });
    });

    invalidateServerCacheTag(["specialists", "community-filters"]);
    return NextResponse.json({ ok: true, space: serializeAdminSpace(created) }, { status: 201 });
  } catch (error) {
    console.error("Failed to create space:", error);
    return NextResponse.json({ message: "Error al crear el espacio." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const session = await getCurrentSession();
  if (!session || session.role !== "ADMIN") {
    return NextResponse.json({ message: "No autorizado." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const id = typeof body?.id === "string" ? body.id.trim() : "";
  if (!isUuid(id)) {
    return NextResponse.json({ message: "ID de espacio inválido." }, { status: 400 });
  }

  try {
    const { prisma } = await import("@/lib/db");
    const existing = await prisma.specialistSpace.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ message: "Espacio no encontrado." }, { status: 404 });
    }

    if (body.action === "toggle_active") {
      const updated = await prisma.specialistSpace.update({
        where: { id },
        data: { isActive: Boolean(body.isActive) },
        include: SPACE_ADMIN_INCLUDE,
      });
      await prisma.activityLog.create({
        data: {
          userId: session.userId,
          action: "TOGGLE_SPACE_ACTIVE",
          details: JSON.stringify({ spaceId: id, isActive: Boolean(body.isActive) }),
        },
      });
      invalidateServerCacheTag(["specialists", "community-filters"]);
      return NextResponse.json({ ok: true, space: serializeAdminSpace(updated) });
    }

    const parsed = parseSpacePayload(body as Record<string, unknown>);
    if (!parsed.name) {
      return NextResponse.json({ message: "El nombre del espacio es obligatorio." }, { status: 400 });
    }

    if (parsed.userId) {
      const specialist = await prisma.specialistProfile.findUnique({
        where: { userId: parsed.userId },
        select: { userId: true },
      });
      if (!specialist) {
        return NextResponse.json({ message: "Especialista no encontrado." }, { status: 404 });
      }
    }

    const updated = await prisma.$transaction(async (tx: any) => {
      const allDbCategories = await tx.interestCategory.findMany();
      const categoryMap = new Map<string, string>();
      for (const cat of allDbCategories) {
        categoryMap.set(cat.name.toLowerCase(), cat.id);
      }

      const primaryCategoryName = parsed.rawCategories[0] || null;
      const primaryCategoryId = primaryCategoryName
        ? categoryMap.get(primaryCategoryName.toLowerCase()) || null
        : null;

      await tx.specialistSpace.update({
        where: { id },
        data: {
          userId: parsed.userId,
          name: parsed.name,
          spaceType: parsed.spaceType,
          customSpaceType: parsed.customSpaceType,
          categoryArea: primaryCategoryName,
          categoryId: primaryCategoryId,
          description: parsed.description,
          address: parsed.address,
          city: parsed.city,
          country: parsed.country,
          lat: parsed.lat,
          lng: parsed.lng,
          googlePlaceId: parsed.googlePlaceId,
          googleMapsUrl: parsed.googleMapsUrl,
          phone: parsed.phone,
          website: parsed.website,
          coverUrl: parsed.coverUrl,
          isActive: parsed.isActive,
        },
      });

      await syncSpaceRelations(
        tx,
        id,
        parsed.rawCategories,
        parsed.rawServices,
        primaryCategoryId,
        categoryMap
      );

      await tx.activityLog.create({
        data: {
          userId: session.userId,
          action: "UPDATE_SPACE",
          details: JSON.stringify({ spaceId: id, name: parsed.name }),
        },
      });

      return tx.specialistSpace.findUnique({
        where: { id },
        include: SPACE_ADMIN_INCLUDE,
      });
    });

    invalidateServerCacheTag(["specialists", "community-filters"]);
    return NextResponse.json({ ok: true, space: serializeAdminSpace(updated) });
  } catch (error) {
    console.error("Failed to update space:", error);
    return NextResponse.json({ message: "Error al actualizar el espacio." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const session = await getCurrentSession();
  if (!session || session.role !== "ADMIN") {
    return NextResponse.json({ message: "No autorizado." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const id = typeof body?.id === "string" ? body.id.trim() : "";
  if (!isUuid(id)) {
    return NextResponse.json({ message: "ID de espacio inválido." }, { status: 400 });
  }

  try {
    const { prisma } = await import("@/lib/db");
    const deleted = await prisma.specialistSpace.deleteMany({ where: { id } });
    if (deleted.count === 0) {
      return NextResponse.json({ message: "Espacio no encontrado." }, { status: 404 });
    }

    await prisma.activityLog.create({
      data: {
        userId: session.userId,
        action: "DELETE_SPACE",
        details: JSON.stringify({ spaceId: id }),
      },
    });

    invalidateServerCacheTag(["specialists", "community-filters"]);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Failed to delete space:", error);
    return NextResponse.json({ message: "Error al eliminar el espacio." }, { status: 500 });
  }
}
