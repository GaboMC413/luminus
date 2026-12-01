import { redirect } from "next/navigation";

export default async function LegacySpecialistSignUpRedirect({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const resolved = await searchParams;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(resolved)) {
    if (typeof value === "string") {
      query.set(key, value);
    } else if (Array.isArray(value)) {
      value.forEach((v) => query.append(key, v));
    }
  }
  const qs = query.toString();
  redirect(qs ? `/unirme/especialista?${qs}` : "/unirme/especialista");
}
