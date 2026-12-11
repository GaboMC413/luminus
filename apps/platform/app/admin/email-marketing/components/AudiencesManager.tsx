"use client";

import React, { useMemo, useState } from "react";
import { Edit2, Eye, Mail, Plus, Target, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { SearchBar } from "@/components/ui/SearchBar";
import { Skeleton } from "@/components/ui/Skeleton";
import {
  AudienceBuilderCatalog,
  AudienceFilters,
  MarketingAudienceDTO,
  MarketingContactDTO,
} from "@/lib/marketing/types";
import { AdminBadge, AdminCard, AdminPageHeader } from "../../components/AdminDesignSystem";
import { useAdminFeedback } from "../../components/AdminFeedbackProvider";
import { AudienceBuilderModal } from "./AudienceBuilderModal";
import { AudiencePreviewModal } from "./AudiencePreviewModal";

interface AudiencesManagerProps {
  audiences: MarketingAudienceDTO[];
  catalog: AudienceBuilderCatalog | null;
  loading?: boolean;
  pageTitle?: string;
  tabsSlot?: React.ReactNode;
  onAudiencesChanged: () => void;
  onUseInCampaign: (audience: MarketingAudienceDTO) => void;
}

function summarizeFilters(f: AudienceFilters): string[] {
  const pills: string[] = [];
  if (f.registrationStatus === "REGISTERED") pills.push("Registrados");
  if (f.registrationStatus === "NOT_REGISTERED") pills.push("No registrados");
  if (f.onboardingStatus === "ONBOARDED") pills.push("Perfil completo");
  if (f.onboardingStatus === "INCOMPLETE") pills.push("Perfil incompleto");
  if (f.userTier === "FREE") pills.push("Membresía gratuita");
  if (f.userTier === "MECENAS") pills.push("Mecenas");
  if (f.specialistRole === "SPECIALIST") pills.push("Especialistas");
  if (f.specialistRole === "NON_SPECIALIST") pills.push("Miembros generales");
  if (f.specialistRole === "POSTULATION_PENDING") pills.push("Postulación pendiente");
  if (f.interestCategoryIds?.length) {
    const n = f.interestCategoryIds.length;
    pills.push(`${n} ${n === 1 ? "interés" : "intereses"}`);
  }
  if (f.eventParticipation === "ANY_EVENT") pills.push("Inscritos en eventos");
  if (f.eventParticipation === "UPCOMING_EVENTS") pills.push("Próximos eventos");
  if (f.eventParticipation === "PAST_EVENTS") pills.push("Eventos pasados");
  if (f.eventParticipation === "NO_EVENTS") pills.push("Sin eventos");
  if (f.eventParticipation === "SPECIFIC_EVENTS" && f.includeEventIds?.length) {
    const n = f.includeEventIds.length;
    pills.push(`${n} ${n === 1 ? "evento" : "eventos"}`);
  }
  if (f.excludeEventIds?.length) {
    const n = f.excludeEventIds.length;
    pills.push(`Excluye ${n} ${n === 1 ? "evento" : "eventos"}`);
  }
  if (f.eventAttendance === "ATTENDED") pills.push("Asistió");
  if (f.eventAttendance === "NO_SHOW") pills.push("No asistió");
  if (f.countries?.length) pills.push(`País: ${f.countries.join(", ")}`);
  if (f.cities?.length) pills.push(`Ciudad: ${f.cities.join(", ")}`);
  if (f.professions?.length) pills.push(`Profesión: ${f.professions.join(", ")}`);
  if (f.sources?.length) pills.push(`Origen: ${f.sources.join(", ")}`);
  if (f.tags?.length) pills.push(`Etiquetas: ${f.tags.join(", ")}`);
  if (f.excludeTags?.length) pills.push(`Excluye: ${f.excludeTags.join(", ")}`);
  if (f.engagement === "OPENED_ANY") pills.push("Abrió correos");
  if (f.engagement === "CLICKED_ANY") pills.push("Hizo clic");
  if (f.engagement === "NEVER_OPENED") pills.push("Sin aperturas");
  if (f.createdAfter) pills.push(`Desde ${f.createdAfter.slice(0, 10)}`);
  if (f.createdBefore) pills.push(`Hasta ${f.createdBefore.slice(0, 10)}`);
  return pills;
}

export function AudiencesManager({
  audiences,
  catalog,
  loading = false,
  pageTitle = "Audiencias",
  tabsSlot,
  onAudiencesChanged,
  onUseInCampaign,
}: AudiencesManagerProps) {
  const { notify, confirm } = useAdminFeedback();
  const [search, setSearch] = useState("");
  const [builderOpen, setBuilderOpen] = useState(false);
  const [editing, setEditing] = useState<MarketingAudienceDTO | null>(null);
  const [previewTarget, setPreviewTarget] = useState<{
    open: boolean;
    title: string;
    total: number;
    contacts: MarketingContactDTO[];
    loading: boolean;
  }>({ open: false, title: "", total: 0, contacts: [], loading: false });

  const filteredAudiences = useMemo(() => {
    if (!search.trim()) return audiences;
    const q = search.trim().toLowerCase();
    return audiences.filter(
      (aud) =>
        aud.name.toLowerCase().includes(q) ||
        (aud.description || "").toLowerCase().includes(q)
    );
  }, [audiences, search]);

  const openPreview = async (aud: MarketingAudienceDTO) => {
    setPreviewTarget({
      open: true,
      title: aud.name,
      total: aud.contactCount,
      contacts: [],
      loading: true,
    });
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
      notify({
        type: "error",
        title: "Error al eliminar",
        message: "No se pudo eliminar la audiencia.",
      });
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        title={pageTitle}
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={() => {
              setEditing(null);
              setBuilderOpen(true);
            }}
            className="gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Nueva audiencia</span>
          </Button>
        }
      />

      {tabsSlot}

      <AdminCard>
        <div className="p-4 border-b border-slate-200/80 bg-white flex flex-wrap items-center justify-between gap-3">
          <div className="w-full sm:w-72">
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Buscar audiencia"
            />
          </div>
          <span className="text-meta text-slate-500">
            {filteredAudiences.length}{" "}
            {filteredAudiences.length === 1 ? "audiencia" : "audiencias"}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-label text-slate-700">
            <thead className="bg-slate-50/80 text-slate-500 uppercase text-meta font-jakarta font-bold tracking-wider border-b border-slate-200/80">
              <tr>
                <th className="px-5 py-3">Audiencia</th>
                <th className="px-5 py-3">Criterios</th>
                <th className="px-5 py-3">Contactos</th>
                <th className="px-5 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={4} className="px-5 py-4">
                    <div className="space-y-2.5">
                      <Skeleton className="h-10 w-full" />
                      <Skeleton className="h-10 w-full" />
                      <Skeleton className="h-10 w-full" />
                    </div>
                  </td>
                </tr>
              ) : filteredAudiences.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-6">
                    <EmptyState
                      icon={<Target className="w-5 h-5" />}
                      title="Sin audiencias registradas"
                    />
                  </td>
                </tr>
              ) : (
                filteredAudiences.map((aud) => {
                  const filterPills = summarizeFilters(aud.filters || {});
                  return (
                    <tr key={aud.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-5 py-3.5 max-w-xs">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-slate-900">{aud.name}</span>
                          {aud.isSystem && <AdminBadge variant="neutral">Base</AdminBadge>}
                        </div>
                        {aud.description && (
                          <div className="text-meta text-slate-500 mt-0.5 truncate">
                            {aud.description}
                          </div>
                        )}
                      </td>

                      <td className="px-5 py-3.5">
                        <div className="flex flex-wrap gap-1.5 max-w-md">
                          {filterPills.length === 0 ? (
                            <span className="text-meta text-slate-500">Toda la base activa</span>
                          ) : (
                            filterPills.map((pill) => (
                              <span
                                key={pill}
                                className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200/80 text-meta font-medium"
                              >
                                {pill}
                              </span>
                            ))
                          )}
                        </div>
                      </td>

                      <td className="px-5 py-3.5 font-semibold text-slate-900 tabular-nums">
                        {aud.contactCount.toLocaleString()}
                      </td>

                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="soft"
                            size="sm"
                            onClick={() => openPreview(aud)}
                            className="gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Ver contactos</span>
                          </Button>

                          <Button
                            type="button"
                            variant="soft"
                            size="sm"
                            onClick={() => onUseInCampaign(aud)}
                            className="gap-1"
                          >
                            <Mail className="w-3.5 h-3.5" />
                            <span>Crear campaña</span>
                          </Button>

                          {!aud.isSystem && (
                            <>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setEditing(aud);
                                  setBuilderOpen(true);
                                }}
                                title="Editar audiencia"
                                aria-label="Editar audiencia"
                                className="!px-2"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </Button>

                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => handleDelete(aud)}
                                title="Eliminar audiencia"
                                aria-label="Eliminar audiencia"
                                className="!px-2 hover:text-rose-600 hover:bg-rose-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </AdminCard>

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
