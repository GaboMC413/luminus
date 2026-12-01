import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin/requireAdmin";
import { sendCampaignTestEmails } from "@/lib/marketing/sender";
import { resolveHtmlFromPayload } from "@/lib/marketing/htmlTransport";
import { handleApiError } from "@/lib/errors/server-error";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  try {
    const body = await req.json();
    const htmlContent = await resolveHtmlFromPayload(body);
    if (!body.toEmail || !body.subject || !htmlContent) {
      return NextResponse.json(
        { error: "Los campos destinatario, asunto y HTML son obligatorios." },
        { status: 400 }
      );
    }

    const result = await sendCampaignTestEmails({
      toEmail: body.toEmail,
      subject: body.subject,
      previewText: body.previewText,
      fromEmail: body.fromEmail || process.env.SES_FROM_EMAIL || "info@luminuslatam.com",
      fromName: body.fromName || "LUMINUS LATAM",
      htmlContent,
      campaignId: body.campaignId,
    });

    if (!result.success) {
      return NextResponse.json({ error: result.error || "Fallo el envío de prueba." }, { status: 400 });
    }

    return NextResponse.json({ success: true, messageId: result.messageId });
  } catch (error) {
    return handleApiError(error, {
      context: "POST /api/admin/email-marketing/send-test",
      message: "Error al enviar el correo de prueba.",
      field: "error",
    });
  }
}
