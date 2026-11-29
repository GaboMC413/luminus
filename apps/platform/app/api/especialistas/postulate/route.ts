import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth/session";
import { verifyUploadedResume } from "@/lib/resumeStorage";
import {
  normalizeInstagramInput,
  normalizeLinkedinInput,
  normalizeWebsiteUrl,
} from "@/utils/socialLinks";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ message: "No autorizado." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const {
      specialty,
      title,
      bio,
      institution,
      selectedAreas,
      clinicData,
      sessionsData,
      resumeKey,
      resumeContentType,
      resumeSize,
      linkedinUrl,
      instagramUrl,
      websiteUrl,
      courses,
    } = body;

    if (!specialty || !title || !bio) {
      return NextResponse.json({ message: "Campos obligatorios faltantes." }, { status: 400 });
    }

    const { prisma } = await import("@/lib/db");

    // Check if there is already an active specialist profile
    const existingProfile = await prisma.specialistProfile.findUnique({
      where: { userId: session.userId },
    });

    if (existingProfile) {
      return NextResponse.json({ message: "Ya eres un especialista registrado." }, { status: 400 });
    }

    // Check if user already has an application under review
    const existingPostulation = await prisma.specialistPostulation.findFirst({
      where: {
        userId: session.userId,
        status: { in: ["pending", "accepted"] },
      },
    });

    if (existingPostulation) {
      return NextResponse.json(
        { message: "Ya tienes una aplicación en revisión." },
        { status: 400 }
      );
    }

    let storedResumeKey: string | null = null;
    if (resumeKey) {
      if (typeof resumeKey !== "string") {
        return NextResponse.json({ message: "Referencia de currículum inválida." }, { status: 400 });
      }

      try {
        await verifyUploadedResume({
          key: resumeKey,
          userId: session.userId,
          expectedContentType: typeof resumeContentType === "string" ? resumeContentType : undefined,
          expectedSize: typeof resumeSize === "number" ? resumeSize : undefined,
        });
        storedResumeKey = resumeKey;
      } catch (error) {
        console.error("Resume validation failed:", error);
        return NextResponse.json(
          { message: "No pudimos validar el currículum subido. Vuelve a seleccionarlo e intenta nuevamente." },
          { status: 400 },
        );
      }
    }

    const safeLinkedinUrl =
      typeof linkedinUrl === "string" && linkedinUrl.trim()
        ? normalizeLinkedinInput(linkedinUrl.trim())
        : null;
    const safeInstagramUrl =
      typeof instagramUrl === "string" && instagramUrl.trim()
        ? normalizeInstagramInput(instagramUrl.trim())
        : null;
    const safeWebsiteUrl =
      typeof websiteUrl === "string" && websiteUrl.trim()
        ? normalizeWebsiteUrl(websiteUrl.trim())
        : null;

    const sanitizedCourses = Array.isArray(courses)
      ? courses.map((c: any) => ({
          ...c,
          url: typeof c?.url === "string" && c.url.trim() ? normalizeWebsiteUrl(c.url.trim()) : null,
          coverUrl:
            typeof c?.coverUrl === "string" && c.coverUrl.trim()
              ? normalizeWebsiteUrl(c.coverUrl.trim())
              : null,
        }))
      : undefined;

    const sanitizedClinicData =
      clinicData && typeof clinicData === "object"
        ? {
            ...clinicData,
            clinicWebsite:
              typeof clinicData.clinicWebsite === "string" && clinicData.clinicWebsite.trim()
                ? normalizeWebsiteUrl(clinicData.clinicWebsite.trim())
                : null,
            googleMapsUrl:
              typeof clinicData.googleMapsUrl === "string" && clinicData.googleMapsUrl.trim()
                ? normalizeWebsiteUrl(clinicData.googleMapsUrl.trim())
                : null,
          }
        : undefined;

    // Create a new application
    const postulation = await prisma.specialistPostulation.create({
      data: {
        userId: session.userId,
        specialty,
        title,
        clinicName: clinicData?.clinicName || null,
        bio,
        linkedinUrl: safeLinkedinUrl,
        instagramUrl: safeInstagramUrl,
        websiteUrl: safeWebsiteUrl,
        courses: sanitizedCourses,
        status: "pending",
        institution: institution || null,
        selectedAreas: selectedAreas ? selectedAreas : undefined,
        clinicData: sanitizedClinicData,
        sessionsData: sessionsData ? sessionsData : undefined,
        resumeUrl: storedResumeKey,
      },
    });

    // Mark user profile as onboarded so assertOnboarded allows access to /comunidad
    await prisma.userProfile.upsert({
      where: { userId: session.userId },
      create: {
        userId: session.userId,
        isOnboarded: true,
      },
      update: {
        isOnboarded: true,
      },
    });

    const { notifyAdmin } = await import("@/lib/admin/notifications");
    await notifyAdmin({
      type: "specialist_postulation",
      title: "Nueva postulación de especialista",
      body: `${session.email} postuló como ${specialty} (${title}).`,
      targetTab: "especialistas",
      metadata: {
        postulationId: postulation.id,
        userId: session.userId,
        specialty,
      },
    });

    return NextResponse.json({ ok: true, postulation });
  } catch (error) {
    console.error("Failed to submit application:", error);
    return NextResponse.json({ message: "Error al enviar la aplicación." }, { status: 500 });
  }
}
