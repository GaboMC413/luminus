import * as XLSX from "xlsx";

const EMAIL_ALIASES = ["correo", "email", "e-mail", "mail", "correo electrónico", "correo electronico"];
const FIRST_NAME_ALIASES = ["nombre", "first name", "firstname", "first_name", "nombre de pila"];
const LAST_NAME_ALIASES = ["apellidos", "apellido", "last name", "lastname", "last_name"];
const COUNTRY_ALIASES = ["país/región", "pais/region", "país", "pais", "country"];
const PROFESSION_ALIASES = ["profesión", "profesion", "cargo", "job title", "profession"];
const SOURCE_ALIASES = ["metodo de registro", "método de registro", "source", "origen"];
const CITY_ALIASES = ["ciudad", "city"];
const TAGS_ALIASES = ["etiquetas", "tags", "tag"];

export interface ParsedContactImportRow {
  email: string;
  firstName?: string;
  lastName?: string;
  country?: string;
  city?: string;
  profession?: string;
  source?: string;
  tags: string[];
  notes?: string;
}

export function parseSpreadsheetBuffer(buffer: Buffer, fileName: string): {
  items: ParsedContactImportRow[];
  detectedColumns: string[];
} {
  const workbook = XLSX.read(buffer, { type: "buffer" });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return { items: [], detectedColumns: [] };

  const sheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1 });
  if (rows.length < 2) return { items: [], detectedColumns: [] };

  const headerRow = rows[0].map((cell: any) => String(cell || "").trim().toLowerCase());
  const findCol = (aliases: string[]) => headerRow.findIndex((h) => aliases.includes(h));

  const emailIdx = findCol(EMAIL_ALIASES);
  if (emailIdx === -1) return { items: [], detectedColumns: headerRow.filter(Boolean) };

  const firstNameIdx = findCol(FIRST_NAME_ALIASES);
  const lastNameIdx = findCol(LAST_NAME_ALIASES);
  const countryIdx = findCol(COUNTRY_ALIASES);
  const professionIdx = findCol(PROFESSION_ALIASES);
  const sourceIdx = findCol(SOURCE_ALIASES);
  const cityIdx = findCol(CITY_ALIASES);
  const tagsIdx = findCol(TAGS_ALIASES);

  const items: ParsedContactImportRow[] = [];
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.length === 0) continue;

    const rawEmail = String(row[emailIdx] || "").trim().toLowerCase();
    if (!rawEmail || !rawEmail.includes("@")) continue;

    const firstName = firstNameIdx !== -1 ? String(row[firstNameIdx] || "").trim() : "";
    const lastName = lastNameIdx !== -1 ? String(row[lastNameIdx] || "").trim() : "";
    const country = countryIdx !== -1 ? String(row[countryIdx] || "").trim() : "";
    const profession = professionIdx !== -1 ? String(row[professionIdx] || "").trim() : "";
    const source = sourceIdx !== -1 ? String(row[sourceIdx] || "").trim() : "";
    const city = cityIdx !== -1 ? String(row[cityIdx] || "").trim() : "";
    const rawTags = tagsIdx !== -1 ? String(row[tagsIdx] || "").trim() : "";

    const tags = new Set<string>([`Importación ${fileName}`]);
    if (rawTags) {
      for (const t of rawTags.split(/[;,]/)) {
        const clean = t.trim();
        if (clean) tags.add(clean);
      }
    }

    items.push({
      email: rawEmail,
      ...(firstName ? { firstName } : {}),
      ...(lastName ? { lastName } : {}),
      ...(country ? { country } : {}),
      ...(city ? { city } : {}),
      ...(profession ? { profession } : {}),
      ...(source ? { source } : {}),
      tags: Array.from(tags),
    });
  }

  return { items, detectedColumns: headerRow.filter(Boolean) };
}
