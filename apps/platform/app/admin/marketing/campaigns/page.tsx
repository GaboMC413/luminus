"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BarChart3, Copy, Edit2, Eye, FileText, Mail, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { SearchBar } from "@/components/ui/SearchBar";
import { Skeleton } from "@/components/ui/Skeleton";
import { UnderlineTabs } from "@/components/ui/UnderlineTabs";
import { getNewsletterTemplates } from "@/lib/marketing/templates";
import {
  AudienceBuilderCatalog,
  MarketingAudienceDTO,
  MarketingCampaignDTO,
} from "@/lib/marketing/types";
import { AdminBadge, AdminCard, AdminPageHeader } from "../../components/AdminDesignSystem";
import { useAdminFeedback } from "../../components/AdminFeedbackProvider";
import { CampaignAnalyticsAndSend } from "../../email-marketing/components/CampaignAnalyticsAndSend";
import { CampaignStudioEditor } from "../../email-marketing/components/CampaignStudioEditor";

function MarketingCampaignsSkeleton() {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-10 w-36" />
      </div>
      <AdminCard className="p-5 space-y-3">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </AdminCard>
    </div>
  );
}

function MarketingCampaignsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialCampaignId = searchParams.get("campaignId") || "";
  const initialMetricsId = searchParams.get("metricsId") || "";
  const initialAudienceId = searchParams.get("audienceId") || "";
  const openNewParam = searchParams.get("new") === "1";

  const { notify, confirm } = useAdminFeedback();
  const [audiences, setAudiences] = useState<MarketingAudienceDTO[]>([]);
  const [catalog, setCatalog] = useState<AudienceBuilderCatalog | null>(null);
  const [campaigns, setCampaigns] = useState<MarketingCampaignDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [editingCampaign, setEditingCampaign] = useState<MarketingCampaignDTO | null>(null);
  const [metricsCampaignId, setMetricsCampaignId] = useState<string>(initialMetricsId);
  const [campaignFilter, setCampaignFilter] = useState<"ALL" | "DRAFT" | "COMPLETED">("ALL");
  const [isNewModalOpen, setIsNewModalOpen] = useState(openNewParam);
  const didAutoSelectRef = useRef(false);

  useEffect(() => {
    if (initialMetricsId) {
      setMetricsCampaignId(initialMetricsId);
    }
  }, [initialMetricsId]);

  const loadAudiencesAndFacets = useCallback(async () => {
    const res = await fetch("/api/admin/email-marketing/audiences?catalog=1", {
      cache: "no-store",
    });
    if (res.ok) {
      const data = await res.json();
      setAudiences(data.audiences || []);
      if (data.catalog) setCatalog(data.catalog);
    }
  }, []);

  const loadCampaigns = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/email-marketing/campaigns", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        const list: MarketingCampaignDTO[] = data.campaigns || [];
        setCampaigns(list);
        if (initialCampaignId && !didAutoSelectRef.current) {
          const match = list.find((c) => c.id === initialCampaignId);
          if (match) {
            didAutoSelectRef.current = true;
            setEditingCampaign(match);
          }
        }
      } else {
        const errData = await res.json().catch(() => ({}));
        notify({
          type: "error",
          title: "Error al cargar campañas",
          message: errData.error || "No se pudieron cargar las campañas.",
        });
      }
    } finally {
      setLoading(false);
    }
  }, [initialCampaignId, notify]);

  useEffect(() => {
    void loadAudiencesAndFacets();
    void loadCampaigns();
  }, [loadAudiencesAndFacets, loadCampaigns]);

  const templates = getNewsletterTemplates();

  const createDraftFromTemplate = (preset?: (typeof templates)[number]) => {
    const base = preset || templates[0];
    const defaultAudience =
      (initialAudienceId ? audiences.find((a) => a.id === initialAudienceId) : null) || audiences[0];
    setEditingCampaign({
      id: `new_${Date.now()}`,
      legacyId: null,
      name: base.name,
      subject: preset ? base.subject : "",
      previewText: base.previewText,
      fromName: "LUMINUS LATAM",
      fromEmail: "info@luminuslatam.com",
      htmlContent: base.html,
      audienceId: defaultAudience?.id || null,
      audienceName: defaultAudience?.name || "Todos los contactos",
      targetTags: [],
      status: "DRAFT",
      totalRecipients: 0,
      sentCount: 0,
      failedCount: 0,
      lastSentAt: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    setIsNewModalOpen(false);
  };

  const handleDuplicate = async (id: string) => {
    const res = await fetch("/api/admin/email-marketing/campaigns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "duplicate", id }),
    });
    const data = await res.json();
    if (res.ok && data.campaign) {
      await loadCampaigns();
      setEditingCampaign(data.campaign);
    }
  };

  const handleDeleteDraft = async (id: string) => {
    const confirmed = await confirm({
      title: "Eliminar borrador",
      message: "¿Eliminar este borrador? Esta acción no se puede deshacer.",
      confirmLabel: "Eliminar",
      variant: "danger",
    });
    if (!confirmed) return;
    const res = await fetch(`/api/admin/email-marketing/campaigns?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      await loadCampaigns();
      notify({ type: "success", title: "Borrador eliminado" });
    } else {
      notify({
        type: "error",
        title: "Error al eliminar",
        message: "No se pudo eliminar el borrador.",
      });
    }
  };

  const visibleCampaigns = useMemo(() => {
    return campaigns.filter((c) => {
      if (campaignFilter === "DRAFT" && c.status === "COMPLETED") return false;
      if (campaignFilter === "COMPLETED" && c.status !== "COMPLETED") return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const matchSubject = c.subject.toLowerCase().includes(q);
        const matchAudience = (c.audienceName || "").toLowerCase().includes(q);
        if (!matchSubject && !matchAudience) return false;
      }
      return true;
    });
  }, [campaigns, campaignFilter, search]);

  const pct = (num = 0, den = 0) => (den > 0 ? `${Math.round((num / den) * 1000) / 10}%` : "0%");

  if (metricsCampaignId) {
    return (
      <CampaignAnalyticsAndSend
        campaigns={campaigns}
        initialCampaignId={metricsCampaignId}
        onCampaignUpdated={loadCampaigns}
        onBack={() => {
          setMetricsCampaignId("");
          router.replace("/admin/marketing/campaigns");
          void loadCampaigns();
        }}
      />
    );
  }

  if (editingCampaign) {
    return (
      <CampaignStudioEditor
        campaign={editingCampaign}
        audiences={audiences}
        catalog={catalog}
        onAudiencesChanged={loadAudiencesAndFacets}
        onBack={() => {
          setEditingCampaign(null);
          void loadCampaigns();
        }}
        onSaved={(updated) => {
          setEditingCampaign(updated);
          void loadCampaigns();
        }}
        onDuplicated={(copy) => {
          setEditingCampaign(copy);
          void loadCampaigns();
        }}
        onGoToSend={(saved) => {
          setEditingCampaign(null);
          setMetricsCampaignId(saved.id);
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        title="Campañas"
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={() => setIsNewModalOpen(true)}
            className="gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Nueva campaña</span>
          </Button>
        }
      />

      <UnderlineTabs
        tabs={[
          { id: "ALL", label: "Todas" },
          { id: "DRAFT", label: "Borradores" },
          { id: "COMPLETED", label: "Enviadas" },
        ]}
        activeTab={campaignFilter}
        onChange={setCampaignFilter}
      />

      <AdminCard>
        <div className="p-4 border-b border-slate-200/80 bg-white flex flex-wrap items-center justify-between gap-3">
          <div className="w-full sm:w-72">
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Buscar campaña"
            />
          </div>
          <span className="text-meta text-slate-500">
            {visibleCampaigns.length}{" "}
            {visibleCampaigns.length === 1 ? "campaña" : "campañas"}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-label text-slate-700">
            <thead className="bg-slate-50/80 text-slate-500 uppercase text-meta font-jakarta font-bold tracking-wider border-b border-slate-200/80">
              <tr>
                <th className="px-5 py-3">Asunto</th>
                <th className="px-5 py-3">Estado</th>
                <th className="px-5 py-3">Audiencia</th>
                <th className="px-5 py-3">Enviados</th>
                <th className="px-5 py-3">Aperturas</th>
                <th className="px-5 py-3">Clics</th>
                <th className="px-5 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-4">
                    <div className="space-y-2.5">
                      <Skeleton className="h-10 w-full" />
                      <Skeleton className="h-10 w-full" />
                      <Skeleton className="h-10 w-full" />
                    </div>
                  </td>
                </tr>
              ) : visibleCampaigns.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-6">
                    <EmptyState
                      icon={<Mail className="w-5 h-5" />}
                      title="Sin campañas registradas"
                    />
                  </td>
                </tr>
              ) : (
                visibleCampaigns.map((cmp) => (
                  <tr key={cmp.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-5 py-3.5 font-semibold text-slate-900 max-w-xs truncate">
                      {cmp.subject}
                    </td>
                    <td className="px-5 py-3.5">
                      <AdminBadge
                        variant={
                          cmp.status === "COMPLETED"
                            ? "success"
                            : cmp.status === "SENDING"
                              ? "warning"
                              : "neutral"
                        }
                      >
                        {cmp.status === "COMPLETED"
                          ? "Enviada"
                          : cmp.status === "SENDING"
                            ? "Enviando"
                            : cmp.status === "PAUSED"
                              ? "Pausada"
                              : "Borrador"}
                      </AdminBadge>
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      {cmp.audienceName || "Todos los contactos"}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-slate-900 tabular-nums">
                      {cmp.sentCount.toLocaleString()}
                    </td>
                    <td className="px-5 py-3.5 tabular-nums">
                      {cmp.openedCount ? (
                        <span className="font-semibold text-slate-900">
                          {cmp.openedCount.toLocaleString()}{" "}
                          <span className="text-slate-500 font-normal">
                            · {pct(cmp.openedCount, cmp.deliveredCount || cmp.sentCount)}
                          </span>
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 tabular-nums">
                      {cmp.clickedCount ? (
                        <span className="font-semibold text-slate-900">
                          {cmp.clickedCount.toLocaleString()}{" "}
                          <span className="text-slate-500 font-normal">
                            · {pct(cmp.clickedCount, cmp.deliveredCount || cmp.sentCount)}
                          </span>
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="soft"
                          size="sm"
                          onClick={() => setEditingCampaign(cmp)}
                          className="gap-1"
                        >
                          {cmp.status === "COMPLETED" ? (
                            <>
                              <Eye className="w-3.5 h-3.5" />
                              <span>Ver</span>
                            </>
                          ) : (
                            <>
                              <Edit2 className="w-3.5 h-3.5" />
                              <span>Editar</span>
                            </>
                          )}
                        </Button>

                        <Button
                          type="button"
                          variant="soft"
                          size="sm"
                          onClick={() => handleDuplicate(cmp.id)}
                          className="gap-1"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>Duplicar</span>
                        </Button>

                        {cmp.status === "COMPLETED" ? (
                          <Button
                            type="button"
                            variant="soft"
                            size="sm"
                            onClick={() => setMetricsCampaignId(cmp.id)}
                            className="gap-1"
                          >
                            <BarChart3 className="w-3.5 h-3.5" />
                            <span>Ver métricas</span>
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteDraft(cmp.id)}
                            title="Eliminar borrador"
                            aria-label="Eliminar borrador"
                            className="!px-2 hover:text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </AdminCard>

      <Modal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        title="Nueva campaña"
        maxWidth="560px"
        footer={
          <div className="flex justify-end w-full">
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => setIsNewModalOpen(false)}
            >
              Cancelar
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => createDraftFromTemplate()}
            className="w-full text-left p-4 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center gap-3.5 transition-colors cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0 text-slate-700">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-title-section text-slate-900">Plantilla base LUMINUS</div>
              <div className="text-meta text-slate-500 mt-0.5">
                Diseño limpio con encabezado institucional y pie de suscripción
              </div>
            </div>
          </button>

          <div className="space-y-2">
            <div className="text-meta font-jakarta font-bold uppercase tracking-wider text-slate-500">
              Ediciones anteriores
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {templates.slice(1).map((tmpl) => (
                <button
                  key={tmpl.id}
                  type="button"
                  onClick={() => createDraftFromTemplate(tmpl)}
                  className="text-left p-3.5 rounded-xl border border-slate-200 bg-white hover:border-slate-400 hover:bg-slate-50 transition-colors cursor-pointer space-y-1"
                >
                  <div className="text-label font-semibold text-slate-900 truncate">
                    {tmpl.name}
                  </div>
                  <div className="text-meta text-slate-500 truncate">{tmpl.subject}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default function MarketingCampaignsPage() {
  return (
    <Suspense fallback={<MarketingCampaignsSkeleton />}>
      <MarketingCampaignsContent />
    </Suspense>
  );
}
