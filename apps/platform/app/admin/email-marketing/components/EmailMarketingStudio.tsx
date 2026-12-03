"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Copy,
  Edit2,
  Eye,
  FileText,
  Home,
  Mail,
  Plus,
  Send,
  Target,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { getNewsletterTemplates } from "@/lib/marketing/templates";
import {
  AudienceBuilderCatalog,
  MarketingAudienceDTO,
  MarketingCampaignDTO,
} from "@/lib/marketing/types";
import { ContactsManager } from "./ContactsManager";
import { AudiencesManager } from "./AudiencesManager";
import { CampaignStudioEditor } from "./CampaignStudioEditor";
import { CampaignAnalyticsAndSend } from "./CampaignAnalyticsAndSend";
import { MarketingHome } from "./MarketingHome";
import {
  AdminFeedbackProvider,
  useAdminFeedback,
} from "../../components/AdminFeedbackProvider";

type StudioTab = "home" | "contacts" | "audiences" | "campaigns" | "send";
const VALID_STUDIO_TABS: StudioTab[] = ["home", "contacts", "audiences", "campaigns", "send"];

export function EmailMarketingStudio() {
  return (
    <AdminFeedbackProvider>
      <EmailMarketingStudioShell />
    </AdminFeedbackProvider>
  );
}

function EmailMarketingStudioShell() {
  const { notify, confirm } = useAdminFeedback();
  const searchParams = useSearchParams();
  const rawTab = searchParams.get("tab") as StudioTab | null;
  const initialTab: StudioTab = rawTab && VALID_STUDIO_TABS.includes(rawTab) ? rawTab : "home";
  const initialCampaignId = searchParams.get("campaignId") || "";
  const openNewParam = searchParams.get("new") === "1";

  const [activeTab, setActiveTab] = useState<StudioTab>(initialTab);
  const [audiences, setAudiences] = useState<MarketingAudienceDTO[]>([]);
  const [catalog, setCatalog] = useState<AudienceBuilderCatalog | null>(null);
  const [campaigns, setCampaigns] = useState<MarketingCampaignDTO[]>([]);

  const [editingCampaign, setEditingCampaign] = useState<MarketingCampaignDTO | null>(null);
  const [selectedAnalyticsId, setSelectedAnalyticsId] = useState<string>(initialCampaignId);
  const [campaignFilter, setCampaignFilter] = useState<"ALL" | "DRAFT" | "COMPLETED">("ALL");
  const [isNewCampaignModalOpen, setIsNewCampaignModalOpen] = useState(openNewParam);
  const didAutoSelectInitialCampaignRef = useRef(false);

  const loadAudiencesAndFacets = useCallback(async () => {
    const audRes = await fetch("/api/admin/email-marketing/audiences?catalog=1", {
      cache: "no-store",
    });
    if (audRes.ok) {
      const aData = await audRes.json();
      setAudiences(aData.audiences || []);
      if (aData.catalog) setCatalog(aData.catalog);
    } else {
      const errData = await audRes.json().catch(() => ({}));
      const baseMsg = errData.error || `Error al cargar audiencias (HTTP ${audRes.status}).`;
      notify({
        type: "error",
        title: "Error al cargar audiencias",
        message: errData.errorId ? `${baseMsg} [ID: ${errData.errorId}]` : baseMsg,
      });
    }
  }, [notify]);

  const loadCampaigns = useCallback(async () => {
    const res = await fetch("/api/admin/email-marketing/campaigns", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      const list: MarketingCampaignDTO[] = data.campaigns || [];
      setCampaigns(list);
      if (initialCampaignId && !didAutoSelectInitialCampaignRef.current) {
        const match = list.find((c) => c.id === initialCampaignId);
        if (match) {
          didAutoSelectInitialCampaignRef.current = true;
          setEditingCampaign(match);
        }
      }
    } else {
      const errData = await res.json().catch(() => ({}));
      const baseMsg = errData.error || `Error al cargar campañas (HTTP ${res.status}).`;
      notify({
        type: "error",
        title: "Error al cargar campañas",
        message: errData.errorId ? `${baseMsg} [ID: ${errData.errorId}]` : baseMsg,
      });
    }
  }, [initialCampaignId, notify]);

  useEffect(() => {
    loadAudiencesAndFacets();
    loadCampaigns();
  }, [loadAudiencesAndFacets, loadCampaigns]);

  const templates = getNewsletterTemplates();

  const createDraftFromTemplate = (preset?: (typeof templates)[number], audience?: MarketingAudienceDTO) => {
    const base = preset || templates[0];
    const defaultAudience = audience || audiences[0];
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
      audienceName: defaultAudience?.name || "Todos los Contactos",
      targetTags: [],
      status: "DRAFT",
      totalRecipients: 0,
      sentCount: 0,
      failedCount: 0,
      lastSentAt: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    setActiveTab("campaigns");
    setIsNewCampaignModalOpen(false);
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
      setActiveTab("campaigns");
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
      notify({ type: "error", title: "Error al eliminar", message: "No se pudo eliminar el borrador." });
    }
  };

  const visibleCampaigns = campaigns.filter((c) => {
    if (campaignFilter === "DRAFT") return c.status !== "COMPLETED";
    if (campaignFilter === "COMPLETED") return c.status === "COMPLETED";
    return true;
  });

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-slate-900 font-sans antialiased">
      {/* Studio Top Bar */}
      <header className="sticky top-0 z-40 w-full h-[64px] bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setActiveTab("home");
              setEditingCampaign(null);
            }}
            className="flex items-center gap-2.5 bg-transparent border-none p-0 cursor-pointer"
          >
            <img src="/logo-luminus-black.svg" alt="Luminus" className="h-[20px]" />
          </button>
          <span className="px-2.5 py-0.5 text-[11px] font-bold tracking-wider uppercase bg-slate-100 text-slate-700 rounded-md border border-slate-200">
            Estudio de Marketing
          </span>
        </div>

        <nav className="flex items-center gap-1.5">
          {[
            { id: "home" as StudioTab, label: "Inicio", icon: Home },
            { id: "contacts" as StudioTab, label: "Contactos", icon: Users },
            { id: "audiences" as StudioTab, label: `Audiencias (${audiences.length})`, icon: Target },
            { id: "campaigns" as StudioTab, label: `Campañas (${campaigns.length})`, icon: Mail },
            { id: "send" as StudioTab, label: "Envíos & Métricas", icon: Send },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  if (tab.id !== "campaigns") setEditingCampaign(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  active
                    ? "bg-black text-white shadow-xs"
                    : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{tab.label}</span>
              </button>
            );
          })}

          <Link
            href="/admin"
            className="ml-2 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Volver al Admin</span>
          </Link>
        </nav>
      </header>

      <main className="max-w-[1440px] mx-auto p-4 sm:p-6 space-y-6">
        {activeTab === "home" && (
          <MarketingHome
            onNavigateTab={(tab) => {
              setActiveTab(tab);
              setEditingCampaign(null);
            }}
            onNewCampaign={() => setIsNewCampaignModalOpen(true)}
            onEditCampaign={(cmp) => {
              setEditingCampaign(cmp);
              setActiveTab("campaigns");
            }}
            onViewMetrics={(campaignId) => {
              setSelectedAnalyticsId(campaignId);
              setEditingCampaign(null);
              setActiveTab("send");
            }}
            onDuplicateCampaign={handleDuplicate}
          />
        )}

        {activeTab === "contacts" && (
          <ContactsManager
            onContactsChanged={() => {
              loadAudiencesAndFacets();
              loadCampaigns();
            }}
          />
        )}

        {activeTab === "audiences" && (
          <AudiencesManager
            audiences={audiences}
            catalog={catalog}
            onAudiencesChanged={loadAudiencesAndFacets}
            onUseInCampaign={(aud) => createDraftFromTemplate(templates[0], aud)}
          />
        )}

        {activeTab === "campaigns" &&
          (editingCampaign ? (
            <CampaignStudioEditor
              campaign={editingCampaign}
              audiences={audiences}
              catalog={catalog}
              onAudiencesChanged={loadAudiencesAndFacets}
              onBack={() => {
                setEditingCampaign(null);
                loadCampaigns();
              }}
              onSaved={(updated) => {
                setEditingCampaign(updated);
                loadCampaigns();
              }}
              onDuplicated={(copy) => {
                setEditingCampaign(copy);
                loadCampaigns();
              }}
              onGoToSend={(saved) => {
                setSelectedAnalyticsId(saved.id);
                setEditingCampaign(null);
                setActiveTab("send");
                loadCampaigns();
              }}
            />
          ) : (
            <div className="space-y-5">
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  <div>
                    <h1 className="text-lg font-bold text-slate-900">Campañas</h1>
                    <p className="text-xs text-slate-500">Edita HTML en vivo o duplica cualquier campaña pasada.</p>
                  </div>
                  <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-semibold">
                    {(["ALL", "DRAFT", "COMPLETED"] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setCampaignFilter(f)}
                        className={`px-3 py-1 rounded-lg cursor-pointer ${
                          campaignFilter === f ? "bg-white text-slate-900 shadow-xs" : "text-slate-500"
                        }`}
                      >
                        {f === "ALL" ? "Todas" : f === "DRAFT" ? "Borradores" : "Enviadas"}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsNewCampaignModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-black hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Nueva Campaña
                </button>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-700">
                    <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] font-semibold border-b border-slate-200">
                      <tr>
                        <th className="px-6 py-3.5">Asunto</th>
                        <th className="px-6 py-3.5">Estado</th>
                        <th className="px-6 py-3.5">Audiencia</th>
                        <th className="px-6 py-3.5">Enviados / Aperturas / Clics</th>
                        <th className="px-6 py-3.5 text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {visibleCampaigns.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-6 py-12 text-center text-slate-400">
                            No hay campañas en esta categoría.
                          </td>
                        </tr>
                      ) : (
                        visibleCampaigns.map((cmp) => (
                          <tr key={cmp.id} className="hover:bg-slate-50/70">
                            <td className="px-6 py-4 font-semibold text-slate-900">{cmp.subject}</td>
                            <td className="px-6 py-4">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                                  cmp.status === "COMPLETED"
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                    : "bg-slate-100 text-slate-700 border-slate-200"
                                }`}
                              >
                                {cmp.status === "COMPLETED" ? "Enviada" : cmp.status === "PAUSED" ? "Pausada" : "Borrador"}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-slate-600">{cmp.audienceName || "Todos los Contactos"}</td>
                            <td className="px-6 py-4 text-slate-600">
                              {cmp.sentCount.toLocaleString()} env · {cmp.openedCount ?? 0} aper · {cmp.clickedCount ?? 0} clics
                            </td>
                            <td className="px-6 py-4 text-right space-x-1.5 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setEditingCampaign(cmp)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-700 cursor-pointer"
                              >
                                {cmp.status === "COMPLETED" ? (
                                  <>
                                    <Eye className="w-3.5 h-3.5" /> Ver HTML
                                  </>
                                ) : (
                                  <>
                                    <Edit2 className="w-3.5 h-3.5" /> Editar HTML
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDuplicate(cmp.id)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-700 cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5" /> Duplicar
                              </button>
                              {cmp.status === "COMPLETED" && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedAnalyticsId(cmp.id);
                                    setActiveTab("send");
                                  }}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold cursor-pointer"
                                >
                                  Métricas
                                </button>
                              )}
                              {cmp.status !== "COMPLETED" && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteDraft(cmp.id)}
                                  className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 cursor-pointer"
                                  title="Eliminar borrador"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ))}

        {activeTab === "send" && (
          <CampaignAnalyticsAndSend
            campaigns={campaigns}
            initialCampaignId={selectedAnalyticsId}
            onCampaignUpdated={loadCampaigns}
          />
        )}
      </main>

      {/* Create Campaign Modal */}
      {isNewCampaignModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-xl w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Nueva campaña</h3>
              <button
                type="button"
                onClick={() => setIsNewCampaignModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => createDraftFromTemplate()}
              className="w-full text-left p-4 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center gap-3 cursor-pointer"
            >
              <FileText className="w-5 h-5 text-slate-700" />
              <div>
                <div className="font-bold text-sm text-slate-900">Plantilla Limpia LUMINUS (Base)</div>
                <div className="text-xs text-slate-500">Estructura oficial con logo, preheader, CTA y link de desuscripción.</div>
              </div>
            </button>

            <div className="text-xs font-bold uppercase text-slate-400 pt-1">O partir de un newsletter anterior</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-64 overflow-y-auto">
              {templates.slice(1).map((tmpl) => (
                <button
                  key={tmpl.id}
                  type="button"
                  onClick={() => createDraftFromTemplate(tmpl)}
                  className="text-left p-3 rounded-xl border border-slate-200 hover:border-black hover:bg-slate-50 cursor-pointer space-y-1"
                >
                  <div className="font-semibold text-xs text-slate-900">{tmpl.name}</div>
                  <div className="text-[11px] text-slate-500 truncate">{tmpl.subject}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
