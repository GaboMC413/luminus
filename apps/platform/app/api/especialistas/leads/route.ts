import { NextResponse } from "next/server";
import { CrmPipelineType } from "@prisma/client";
import { ingestCrmLead } from "@/lib/marketing/crmLeads";
import { notifyAdmin } from "@/lib/admin/notifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function getCorsHeaders(origin: string | null) {
  const allowedOrigins = [
    process.env.NEXT_PUBLIC_MARKETING_URL,
    "https://luminuslatam.com",
    "https://www.luminuslatam.com",
    "http://localhost:3000",
    "http://localhost:3001",
  ].filter(Boolean) as string[];

  const allowOrigin = origin && allowedOrigins.includes(origin) ? origin : allowedOrigins[0] || "*";
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };
}

export async function OPTIONS(request: Request) {
  return new NextResponse(null, {
    status: 204,
    headers: getCorsHeaders(request.headers.get("origin")),
  });
}

export async function POST(request: Request) {
  const corsHeaders = getCorsHeaders(request.headers.get("origin"));
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ message: "Datos inválidos." }, { status: 400, headers: corsHeaders });
    }

    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const profession = typeof body.profession === "string" ? body.profession.trim() : "";
    const city = typeof body.city === "string" ? body.city.trim() : "";
    const socialUrl = typeof body.socialUrl === "string" ? body.socialUrl.trim() : "";

    if (!name || !email || !email.includes("@") || !profession || !city) {
      return NextResponse.json(
        { message: "Completa nombre, correo, profesión y ciudad." },
        { status: 400, headers: corsHeaders }
      );
    }

    const { contact } = await ingestCrmLead({
      email,
      fullName: name,
      profession,
      city,
      socialUrl: socialUrl || null,
      source: "website_especialistas",
      tags: ["specialist-lead", "web-form"],
      pipelineType: CrmPipelineType.SPECIALIST,
    });

    await notifyAdmin({
      type: "specialist_lead",
      title: "Nuevo lead de especialista (Web)",
      body: `${name} (${profession} · ${city}) dejó sus datos para sumarse.`,
      targetTab: "marketing",
      actionUrl: "/admin/marketing?tab=crm",
      metadata: { contactId: contact.id },
    });

    return NextResponse.json({ ok: true, id: contact.id }, { headers: corsHeaders });
  } catch (error) {
    console.error("[especialistas/leads] Failed to save lead:", error);
    return NextResponse.json(
      { message: "No pudimos registrar tu solicitud. Intenta nuevamente." },
      { status: 500, headers: corsHeaders }
    );
  }
}
