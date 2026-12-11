"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Skeleton } from "@/components/ui/Skeleton";
import { UnderlineTabs } from "@/components/ui/UnderlineTabs";
import { AudienceBuilderCatalog, MarketingAudienceDTO } from "@/lib/marketing/types";
import { AdminCard } from "../../components/AdminDesignSystem";
import { useAdminFeedback } from "../../components/AdminFeedbackProvider";
import { AudiencesManager } from "../../email-marketing/components/AudiencesManager";
import { ContactsManager } from "../../email-marketing/components/ContactsManager";

type ContactsTab = "contacts" | "audiences";

function ContactsWorkspaceSkeleton() {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-8 w-36" />
        <Skeleton className="h-10 w-44" />
      </div>
      <Skeleton className="h-9 w-56" />
      <AdminCard className="p-5 space-y-3">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </AdminCard>
    </div>
  );
}

function MarketingContactsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeTab: ContactsTab =
    searchParams.get("tab") === "audiences" ? "audiences" : "contacts";

  const { notify } = useAdminFeedback();
  const [audiences, setAudiences] = useState<MarketingAudienceDTO[]>([]);
  const [catalog, setCatalog] = useState<AudienceBuilderCatalog | null>(null);
  const [loadingAudiences, setLoadingAudiences] = useState(false);
  const [audiencesLoaded, setAudiencesLoaded] = useState(false);

  const loadAudiences = useCallback(async () => {
    setLoadingAudiences(true);
    try {
      const res = await fetch("/api/admin/email-marketing/audiences?catalog=1", {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setAudiences(data.audiences || []);
        if (data.catalog) setCatalog(data.catalog);
        setAudiencesLoaded(true);
      } else {
        const errData = await res.json().catch(() => ({}));
        notify({
          type: "error",
          title: "Error al cargar audiencias",
          message: errData.error || "No se pudieron cargar las audiencias.",
        });
      }
    } finally {
      setLoadingAudiences(false);
    }
  }, [notify]);

  useEffect(() => {
    if (activeTab === "audiences" && !audiencesLoaded) {
      void loadAudiences();
    }
  }, [activeTab, audiencesLoaded, loadAudiences]);

  const handleTabChange = (nextTab: ContactsTab) => {
    if (nextTab === "audiences") {
      router.push("/admin/marketing/contacts?tab=audiences");
    } else {
      router.push("/admin/marketing/contacts");
    }
  };

  const tabsNode = (
    <UnderlineTabs
      tabs={[
        { id: "contacts", label: "Contactos" },
        { id: "audiences", label: "Audiencias" },
      ]}
      activeTab={activeTab}
      onChange={handleTabChange}
    />
  );

  if (activeTab === "audiences") {
    return (
      <AudiencesManager
        audiences={audiences}
        catalog={catalog}
        loading={loadingAudiences && !audiencesLoaded}
        pageTitle="Contactos"
        tabsSlot={tabsNode}
        onAudiencesChanged={loadAudiences}
        onUseInCampaign={(aud) =>
          router.push(`/admin/marketing/campaigns?new=1&audienceId=${encodeURIComponent(aud.id)}`)
        }
      />
    );
  }

  return (
    <ContactsManager
      tabsSlot={tabsNode}
      onContactsChanged={() => {
        if (audiencesLoaded) {
          void loadAudiences();
        }
      }}
    />
  );
}

export default function MarketingContactsPage() {
  return (
    <Suspense fallback={<ContactsWorkspaceSkeleton />}>
      <MarketingContactsContent />
    </Suspense>
  );
}
