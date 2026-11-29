"use client";

import React, { useState } from "react";
import { ChevronRight, Edit2, Eye, Plus, Target, Trash2 } from "lucide-react";
import {
  AudienceBuilderCatalog,
  AudienceFilters,
  MarketingAudienceDTO,
  MarketingContactDTO,
} from "@/lib/marketing/types";
import { AudienceBuilderModal } from "./AudienceBuilderModal";
import { AudiencePreviewModal } from "./AudiencePreviewModal";
import { useAdminFeedback } from "../../components/AdminFeedbackProvider";

interface AudiencesManagerProps {
  audiences: MarketingAudienceDTO[];
  catalog: AudienceBuilderCatalog | null;
  onAudiencesChanged: () => void;
  onUseInCampaign: (audience: MarketingAudienceDTO) => void;
}

function summarizeFilters(f: AudienceFilters): string[] {
  const pills: string[] = [];
  if (f.registrationStatus === "REGISTERED") pills.push("Registrados en plataforma");
  if (f.registrationStatus === "NOT_REGISTERED") pills.push("No registrados");
  if (f.onboardingStatus === "ONBOARDED") pills.push("Onboarding completo");
  if (f.onboardingStatus === "INCOMPLETE") pills.push("Sin onboarding");
  if (f.userTier && f.userTier !== "ALL") pills.push(`Plan: ${f.userTier}`);
  if (f.specialistRole === "SPECIALIST") pills.push("Especialistas");
  if (f.specialistRole === "NON_SPECIALIST") pills.push("No especialistas");
  if (f.specialistRole === "POSTULATION_PENDING") pills.push("Postulación pendiente");
  if (f.interestCategoryIds?.length) pills.push(`${f.interestCategoryIds.length} intereses`);
  if (f.eventParticipation === "ANY_EVENT") pills.push("Inscritos en eventos");
  if (f.eventParticipation === "UPCOMING_EVENTS") pills.push("Próximos eventos");
  if (f.eventParticipation === "PAST_EVENTS") pills.push("Eventos pasados");
  if (f.eventParticipation === "NO_EVENTS") pills.push("Sin eventos");
  if (f.eventParticipation === "SPECIFIC_EVENTS" && f.includeEventIds?.length) {
    pills.push(`${f.includeEventIds.length} evento(s)`);
  }
  if (f.excludeEventIds?.length) pills.push(`Excluye ${f.excludeEventIds.length} evento(s)`);
  if (f.eventAttendance === "ATTENDED") pills.push("Asistió");
  if (f.eventAttendance === "NO_SHOW") pills.push("No asistió");
  if (f.countries?.length) pills.push(`País: ${f.countries.join(", ")}`);
  if (f.cities?.length) pills.push(`Ciudad: ${f.cities.join(", ")}`);
  if (f.professions?.length) pills.push(`Profesión: ${f.professions.join(", ")}`);
  if (f.sources?.length) pills.push(`Origen: ${f.sources.join(", ")}`);
  if (f.tags?.length) pills.push(`Tags: ${f.tags.join(", ")}`);
  if (f.excludeTags?.length) pills.push(`Sin tags: ${f.excludeTags.join(", ")}`);
  if (f.engagement === "OPENED_ANY") pills.push("Abrió correo");
  if (f.engagement === "CLICKED_ANY") pills.push("Hizo clic");
  if (f.engagement === "NEVER_OPENED") pills.push("Nunca abrió");
  if (f.createdAfter) pills.push(`Desde ${f.createdAfter.slice(0, 10)}`);
  if (f.createdBefore) pills.push(`Hasta ${f.createdBefore.slice(0, 10)}`);
  return pills;
}

export function AudiencesManager({
  audiences,
  catalog,
  onAudiencesChanged,
  onUseInCampaign,
}: AudiencesManagerProps) {
  const { notify, confirm } = useAdminFeedback();
  const [builderOpen, setBuilderOpen] = useState(false);
  const [editing, setEditing] = useState<MarketingAudienceDTO | null>(null);
  const [previewTarget, setPreviewTarget] = useState<{
    open: boolean;
    title: string;
    total: number;
    contacts: MarketingContactDTO[];
    loading: boolean;
  }>({ open: false, title: "", total: 0, contacts: [], loading: false });

  const openPreview = async (aud: MarketingAudienceDTO) => {
    setPreviewTarget({ open: true, title: aud.name, total: aud.contactCount, contacts: [], loading: true });
    const res = await fetch(`/api/admin/email-marketing/audiences?previewId=${aud.id}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const data = await res.json();
      setPreviewTarget({
        open: true,
        title: aud.name,
        total: data.total ?? 0,
        contacts: data.contacts || [],
        loading: false,
      });
    } else {
      setPreviewTarget((prev) => ({ ...prev, loading: false }));
    }
  };

  const handleDelete = async (aud: MarketingAudienceDTO) => {
    if (aud.isSystem) return;
    const confirmed = await confirm({
      title: "Eliminar audiencia",
      message: `¿Eliminar la audiencia "${aud.name}"?`,
      confirmLabel: "Eliminar",
      variant: "danger",
    });
    if (!confirmed) return;
    const res = await fetch(`/api/admin/email-marketing/audiences?id=${aud.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      onAudiencesChanged();
      notify({ type: "success", title: "Audiencia eliminada", message: aud.name });
    } else {
      notify({ type: "error", title: "Error al eliminar", message: "No se pudo eliminar la audiencia." });
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Audiencias y Segmentos Dinámicos</h2>
          <p className="text-xs text-slate-500">
            Sincronizados automáticamente con usuarios, perfiles, onboarding, planes y eventos en tiempo real.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setBuilderOpen(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#2970b7] hover:bg-[#1f5c99] text-white rounded-xl text-xs font-semibold transition-colors shadow-xs"
        >
          <Plus className="w-4 h-4" />
          Nueva Audiencia
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {audiences.map((aud) => {
          const filterPills = summarizeFilters(aud.filters || {});
          return (
            <div
              key={aud.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-100 text-[#2970b7] flex items-center justify-center shrink-0">
                      <Target className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm leading-tight">{aud.name}</h3>
                      {aud.isSystem && (
                        <span className="inline-block mt-0.5 text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 bg-slate-100 text-slate-500 rounded">
                          Sistema
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xl font-bold text-slate-900">
                      {aud.contactCount.toLocaleString()}
                    </div>
                    <div className="text-[11px] text-slate-400">elegibles</div>
                  </div>
                </div>

                {aud.description && <p className="text-xs text-slate-500">{aud.description}</p>}

                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {filterPills.map((pill) => (
                    <span
                      key={pill}
                      className="px-2 py-0.5 rounded-md bg-blue-50 text-[#2970b7] border border-blue-100"
                    >
                      {pill}
                    </span>
                  ))}
                  {filterPills.length === 0 && (
                    <span className="text-slate-400 italic">Toda la base activa</span>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openPreview(aud)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Ver
                  </button>
                  {!aud.isSystem && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(aud);
                          setBuilderOpen(true);
                        }}
                        className="p-1.5 text-slate-500 hover:text-[#2970b7] hover:bg-blue-50 rounded-lg"
                        title="Editar"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(aud)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                        title="Eliminar"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onUseInCampaign(aud)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-medium transition-colors"
                >
                  Crear campaña
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <AudienceBuilderModal
        isOpen={builderOpen}
        editingAudience={editing}
        catalog={catalog}
        onClose={() => setBuilderOpen(false)}
        onSaved={() => onAudiencesChanged()}
      />

      <AudiencePreviewModal
        isOpen={previewTarget.open}
        title={previewTarget.title}
        total={previewTarget.total}
        contacts={previewTarget.contacts}
        loading={previewTarget.loading}
        onClose={() => setPreviewTarget((prev) => ({ ...prev, open: false }))}
      />
    </div>
  );
}
