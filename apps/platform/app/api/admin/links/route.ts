import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { deleteS3FileByUrl } from "@/lib/storage/s3FileCleanup";
import { handleApiError } from "@/lib/errors/server-error";

const PRESET_COLOR_HEX: Record<string, string> = {
  black: "#000000",
  cobalt: "#0450FB",
  tangerine: "#FF7700",
  violet: "#6D28D9",
  magenta: "#E855C8",
  chartreuse: "#A8C800",
  emerald: "#0FA87A",
  white: "#FFFFFF",
};

function normalizeColor(raw: unknown): string {
  if (typeof raw !== "string") return "#000000";
  const trimmed = raw.trim();
  if (PRESET_COLOR_HEX[trimmed]) return PRESET_COLOR_HEX[trimmed];
  if (/^#[0-9A-Fa-f]{6}$/.test(trimmed)) return trimmed.toUpperCase();
  return "#000000";
}

function normalizeIcon(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^lucide:[A-Za-z0-9]{1,40}$/.test(trimmed)) return trimmed;
  if (trimmed.startsWith("https://")) {
    try {
      new URL(trimmed);
      return trimmed;
    } catch {
      return null;
    }
  }
  return null;
}

function isValidLinkUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

async function requireAdmin() {
  const session = await getCurrentSession();
  if (!session || session.role !== "ADMIN") {
    return null;
  }
  return session;
}

export async function GET() {
  try {
    if (!(await requireAdmin())) {
      return NextResponse.json({ error: "Acceso no autorizado." }, { status: 403 });
    }

    const links = await prisma.marketingLink.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });

    return NextResponse.json({ links });
  } catch (error) {
    return handleApiError(error, {
      context: "ADMIN_LINKS_GET",
      message: "No se pudieron cargar los links.",
      field: "error",
    });
  }
}

export async function POST(request: Request) {
  try {
    if (!(await requireAdmin())) {
      return NextResponse.json({ error: "Acceso no autorizado." }, { status: 403 });
    }

    const body = await request.json();
    const title = typeof body?.title === "string" ? body.title.trim() : "";
    const url = typeof body?.url === "string" ? body.url.trim() : "";
    const color = normalizeColor(body?.color);
    const icon = normalizeIcon(body?.icon);
    const isActive = typeof body?.isActive === "boolean" ? body.isActive : true;

    if (!title) {
      return NextResponse.json({ error: "El título es obligatorio." }, { status: 400 });
    }
    if (!isValidLinkUrl(url)) {
      return NextResponse.json(
        { error: "La URL debe comenzar con https://, http:// o /." },
        { status: 400 }
      );
    }

    const last = await prisma.marketingLink.findFirst({
      orderBy: { sortOrder: "desc" },
      select: { sortOrder: true },
    });

    const link = await prisma.marketingLink.create({
      data: {
        title,
        url,
        color,
        icon,
        isActive,
        sortOrder: (last?.sortOrder ?? -1) + 1,
      },
    });

    return NextResponse.json({ link }, { status: 201 });
  } catch (error) {
    return handleApiError(error, {
      context: "ADMIN_LINKS_POST",
      message: "No se pudo crear el link.",
      field: "error",
    });
  }
}

export async function PATCH(request: Request) {
  try {
    if (!(await requireAdmin())) {
      return NextResponse.json({ error: "Acceso no autorizado." }, { status: 403 });
    }

    const body = await request.json();

    if (Array.isArray(body?.orderedIds)) {
      const orderedIds = body.orderedIds.filter((id: unknown): id is string => typeof id === "string" && id.length > 0);
      await prisma.$transaction(
        orderedIds.map((id: string, index: number) =>
          prisma.marketingLink.update({
            where: { id },
            data: { sortOrder: index },
          })
        )
      );
      const links = await prisma.marketingLink.findMany({
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      });
      return NextResponse.json({ links });
    }

    const id = typeof body?.id === "string" ? body.id : "";
    if (!id) {
      return NextResponse.json({ error: "ID de link inválido." }, { status: 400 });
    }

    const existing = await prisma.marketingLink.findUnique({
      where: { id },
      select: { icon: true },
    });

    const data: { title?: string; url?: string; color?: string; icon?: string | null; isActive?: boolean } = {};

    if (body.title !== undefined) {
      const title = typeof body.title === "string" ? body.title.trim() : "";
      if (!title) {
        return NextResponse.json({ error: "El título es obligatorio." }, { status: 400 });
      }
      data.title = title;
    }

    if (body.url !== undefined) {
      const url = typeof body.url === "string" ? body.url.trim() : "";
      if (!isValidLinkUrl(url)) {
        return NextResponse.json(
          { error: "La URL debe comenzar con https://, http:// o /." },
          { status: 400 }
        );
      }
      data.url = url;
    }

    if (body.color !== undefined) {
      data.color = normalizeColor(body.color);
    }

    if (body.icon !== undefined) {
      data.icon = normalizeIcon(body.icon);
    }

    if (typeof body.isActive === "boolean") {
      data.isActive = body.isActive;
    }

    const link = await prisma.marketingLink.update({
      where: { id },
      data,
    });

    if (
      existing?.icon &&
      existing.icon.startsWith("https://") &&
      body.icon !== undefined &&
      existing.icon !== data.icon
    ) {
      await deleteS3FileByUrl(existing.icon).catch(() => null);
    }

    return NextResponse.json({ link });
  } catch (error) {
    return handleApiError(error, {
      context: "ADMIN_LINKS_PATCH",
      message: "No se pudo actualizar el link.",
      field: "error",
    });
  }
}

export async function DELETE(request: Request) {
  try {
    if (!(await requireAdmin())) {
      return NextResponse.json({ error: "Acceso no autorizado." }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    let id = searchParams.get("id") || "";
    if (!id) {
      const body = await request.json().catch(() => null);
      if (typeof body?.id === "string") id = body.id;
    }

    if (!id) {
      return NextResponse.json({ error: "ID de link requerido." }, { status: 400 });
    }

    const existing = await prisma.marketingLink.findUnique({
      where: { id },
      select: { icon: true },
    });

    await prisma.marketingLink.delete({ where: { id } });

    if (existing?.icon && existing.icon.startsWith("https://")) {
      await deleteS3FileByUrl(existing.icon).catch(() => null);
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, {
      context: "ADMIN_LINKS_DELETE",
      message: "No se pudo eliminar el link.",
      field: "error",
    });
  }
}
