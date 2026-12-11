"use client";

import { useRouter } from "next/navigation";
import { MarketingHome } from "../email-marketing/components/MarketingHome";

const TAB_ROUTES: Record<string, string> = {
  crm: "/admin/marketing/crm",
  contacts: "/admin/marketing/contacts",
  audiences: "/admin/marketing/contacts?tab=audiences",
  campaigns: "/admin/marketing/campaigns",
  send: "/admin/marketing/campaigns",
};

export default function MarketingCentreHomePage() {
  const router = useRouter();

  const handleDuplicate = async (id: string) => {
    const res = await fetch("/api/admin/email-marketing/campaigns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "duplicate", id }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.campaign?.id) {
      router.push(`/admin/marketing/campaigns?campaignId=${encodeURIComponent(data.campaign.id)}`);
    }
  };

  return (
    <MarketingHome
      onNavigateTab={(tab) => router.push(TAB_ROUTES[tab] || "/admin/marketing")}
      onNewCampaign={() => router.push("/admin/marketing/campaigns?new=1")}
      onEditCampaign={(cmp) =>
        router.push(`/admin/marketing/campaigns?campaignId=${encodeURIComponent(cmp.id)}`)
      }
      onViewMetrics={(campaignId) =>
        router.push(`/admin/marketing/campaigns?metricsId=${encodeURIComponent(campaignId)}`)
      }
      onDuplicateCampaign={handleDuplicate}
    />
  );
}
