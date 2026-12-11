"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AudienceBuilderCatalog, MarketingAudienceDTO } from "@/lib/marketing/types";
import { AudiencesManager } from "../../email-marketing/components/AudiencesManager";
import { useAdminFeedback } from "../../components/AdminFeedbackProvider";

export default function MarketingAudiencesPage() {
  const router = useRouter();
  const { notify } = useAdminFeedback();
  const [audiences, setAudiences] = useState<MarketingAudienceDTO[]>([]);
  const [catalog, setCatalog] = useState<AudienceBuilderCatalog | null>(null);
  const [loading, setLoading] = useState(true);

  const loadAudiences = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/email-marketing/audiences?catalog=1", {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setAudiences(data.audiences || []);
        if (data.catalog) setCatalog(data.catalog);
      } else {
        const errData = await res.json().catch(() => ({}));
        notify({
          type: "error",
          title: "Error al cargar audiencias",
          message: errData.error || "No se pudieron cargar las audiencias.",
        });
      }
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void loadAudiences();
  }, [loadAudiences]);

  return (
    <AudiencesManager
      audiences={audiences}
      catalog={catalog}
      loading={loading}
      onAudiencesChanged={loadAudiences}
      onUseInCampaign={(aud) =>
        router.push(`/admin/marketing/campaigns?new=1&audienceId=${encodeURIComponent(aud.id)}`)
      }
    />
  );
}
