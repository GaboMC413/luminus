"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Skeleton } from "@/components/ui/Skeleton";
import { MarketingCampaignDTO } from "@/lib/marketing/types";
import { AdminCard } from "../../components/AdminDesignSystem";
import { useAdminFeedback } from "../../components/AdminFeedbackProvider";
import { CampaignAnalyticsAndSend } from "../../email-marketing/components/CampaignAnalyticsAndSend";

function MarketingSendSkeleton() {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-8 w-32" />
        <div className="flex items-center gap-2">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-10 w-36" />
        </div>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
      <AdminCard className="p-5 space-y-3">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </AdminCard>
    </div>
  );
}

function MarketingSendContent() {
  const searchParams = useSearchParams();
  const initialCampaignId = searchParams.get("campaignId") || "";
  const { notify } = useAdminFeedback();
  const [campaigns, setCampaigns] = useState<MarketingCampaignDTO[]>([]);

  const loadCampaigns = useCallback(async () => {
    const res = await fetch("/api/admin/email-marketing/campaigns", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setCampaigns(data.campaigns || []);
    } else {
      const errData = await res.json().catch(() => ({}));
      notify({
        type: "error",
        title: "Error al cargar campañas",
        message: errData.error || "No se pudieron cargar las campañas.",
      });
    }
  }, [notify]);

  useEffect(() => {
    void loadCampaigns();
  }, [loadCampaigns]);

  return (
    <CampaignAnalyticsAndSend
      campaigns={campaigns}
      initialCampaignId={initialCampaignId}
      onCampaignUpdated={loadCampaigns}
    />
  );
}

export default function MarketingSendPage() {
  return (
    <Suspense fallback={<MarketingSendSkeleton />}>
      <MarketingSendContent />
    </Suspense>
  );
}
