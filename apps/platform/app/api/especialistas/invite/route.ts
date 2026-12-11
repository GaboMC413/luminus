import { NextResponse } from "next/server";
import { validateSpecialistInviteToken } from "@/lib/especialistas/invites";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token") || "";

  if (!token.trim()) {
    return NextResponse.json({ valid: false }, { status: 400 });
  }

  try {
    const invite = await validateSpecialistInviteToken(token);
    if (!invite) {
      return NextResponse.json({ valid: false }, { status: 404 });
    }

    return NextResponse.json({
      valid: true,
      email: invite.email || null,
      label: invite.label || null,
    });
  } catch (error) {
    console.error("[especialistas/invite] Validation error:", error);
    return NextResponse.json({ valid: false }, { status: 500 });
  }
}
