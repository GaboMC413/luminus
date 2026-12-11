import { redirect } from "next/navigation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function MarketingSendRedirectPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const campaignId = typeof params?.campaignId === "string" ? params.campaignId : "";
  if (campaignId) {
    redirect(`/admin/marketing/campaigns?metricsId=${encodeURIComponent(campaignId)}`);
  }
  redirect("/admin/marketing/campaigns");
}
