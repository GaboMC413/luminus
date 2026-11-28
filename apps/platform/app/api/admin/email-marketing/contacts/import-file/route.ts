import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin/requireAdmin";
import { bulkImportMarketingContacts } from "@/lib/marketing/service";
import { ParsedContactImportRow, parseSpreadsheetBuffer } from "@/lib/marketing/spreadsheet";
import { handleApiError } from "@/lib/errors/server-error";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const previewOnly = searchParams.get("preview") === "true";

    const formData = await req.formData();
    let files = formData.getAll("files") as File[];
    if (!files || files.length === 0) {
      const single = formData.get("file") as File | null;
      if (single) files = [single];
    }

    if (!files || files.length === 0) {
      return NextResponse.json({ error: "No se seleccionó ningún archivo." }, { status: 400 });
    }

    const allItems: ParsedContactImportRow[] = [];
    const processedFileNames: string[] = [];
    const detectedColumnsSet = new Set<string>();

    for (const file of files) {
      const buffer = Buffer.from(await file.arrayBuffer());
      const { items, detectedColumns } = await parseSpreadsheetBuffer(buffer, file.name);
      detectedColumns.forEach((c) => detectedColumnsSet.add(c));
      if (items.length > 0) {
        allItems.push(...items);
        processedFileNames.push(file.name);
      }
    }

    if (allItems.length === 0) {
      return NextResponse.json(
        { error: "No se encontraron correos válidos en los archivos seleccionados." },
        { status: 400 }
      );
    }

    if (previewOnly) {
      return NextResponse.json({
        success: true,
        preview: true,
        totalItemsFound: allItems.length,
        detectedColumns: Array.from(detectedColumnsSet),
        sample: allItems.slice(0, 5),
      });
    }

    const result = await bulkImportMarketingContacts(allItems);

    return NextResponse.json({
      success: true,
      processedFilesCount: processedFileNames.length,
      fileNames: processedFileNames,
      totalItemsFound: allItems.length,
      ...result,
    });
  } catch (error) {
    return handleApiError(error, {
      context: "POST /api/admin/email-marketing/contacts/import-file",
      message: "Error al procesar los archivos de contactos.",
      field: "error",
    });
  }
}
