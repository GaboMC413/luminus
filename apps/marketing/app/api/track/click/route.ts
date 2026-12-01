import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isHttpUrl(urlString: string): boolean {
  try {
    const parsed = new URL(urlString);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  const rawUrl = searchParams.get("url") || searchParams.get("target");

  const defaultDestination = "https://luminuslatam.com";
  let targetUrl = defaultDestination;

  if (rawUrl) {
    try {
      const decoded = decodeURIComponent(rawUrl).trim();
      if (isHttpUrl(decoded)) {
        targetUrl = decoded;
      }
    } catch {
      if (isHttpUrl(rawUrl.trim())) {
        targetUrl = rawUrl.trim();
      }
    }
  }

  if (id && id.length > 5) {
    try {
      await prisma.sentEmailLog.update({
        where: { id },
        data: {
          clickCount: { increment: 1 },
          clickedAt: new Date(),
          lastClickedUrl: targetUrl.slice(0, 500),
        },
      });
    } catch {
      // Ignore if log ID is missing or pruned
    }
  }

  return NextResponse.redirect(targetUrl, 302);
}
