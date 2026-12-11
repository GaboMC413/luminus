import { redirect } from "next/navigation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default function MarketingAudiencesRedirectPage() {
  redirect("/admin/marketing/contacts?tab=audiences");
}
