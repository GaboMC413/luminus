import { randomUUID } from "crypto";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth/session";
import { getStorageConfig, getS3Client, getS3PublicUrl } from "@/lib/storage/s3Client";

export const runtime = "nodejs";

const MAX_SVG_SIZE_BYTES = 200 * 1024; // 200 KB

export async function POST(request: Request) {
  try {
    const session = await getCurrentSession();

    if (!session || session.role !== "ADMIN") {
      return NextResponse.json({ error: "Acceso no autorizado." }, { status: 403 });
    }

    const body = await request.json().catch(() => null);
    const contentType = typeof body?.contentType === "string" ? body.contentType : "";
    const contentLength =
      typeof body?.contentLength === "number" && Number.isFinite(body.contentLength)
        ? body.contentLength
        : 0;

    if (contentType !== "image/svg+xml") {
      return NextResponse.json(
        { error: "Solo se permiten archivos SVG (image/svg+xml)." },
        { status: 400 }
      );
    }

    if (contentLength <= 0 || contentLength > MAX_SVG_SIZE_BYTES) {
      return NextResponse.json(
        { error: "El archivo SVG debe pesar menos de 200 KB." },
        { status: 400 }
      );
    }

    const { bucket } = getStorageConfig();
    const s3 = getS3Client();
    const key = `links/icons/${randomUUID()}.svg`;

    const command = new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      ContentType: "image/svg+xml",
      ContentLength: Math.floor(contentLength),
      CacheControl: "public, max-age=31536000, immutable",
    });

    const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 120 });
    const publicUrl = getS3PublicUrl(key);

    return NextResponse.json({ uploadUrl, key, publicUrl });
  } catch (error) {
    console.error("[S3 Link Icon Upload Error]:", error);
    return NextResponse.json(
      { error: "Error al obtener URL de subida para el SVG." },
      { status: 500 }
    );
  }
}
