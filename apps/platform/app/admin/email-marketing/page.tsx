import { redirect } from "next/navigation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TAB_MAP: Record<string, string> = {
  crm: "/admin/marketing/crm",
  contacts: "/admin/marketing/contacts",
  audiences: "/admin/marketing/contacts?tab=audiences",
  campaigns: "/admin/marketing/campaigns",
  send: "/admin/marketing/campaigns",
};

export default async function EmailMarketingRedirectPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const rawTab = typeof params?.tab === "string" ? params.tab : "";
  const target = TAB_MAP[rawTab] || "/admin/marketing";

  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params || {})) {
    if (k !== "tab" && typeof v === "string") qs.set(k, v);
  }
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  redirect(`${target}${suffix}`);
}
