"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Link2,
  Plus,
  Send,
  Trash2,
  UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { InputField } from "@/components/ui/InputField";
import { Modal } from "@/components/ui/Modal";
import { SearchBar } from "@/components/ui/SearchBar";
import { SelectInput } from "@/components/ui/SelectInput";
import { Skeleton } from "@/components/ui/Skeleton";
import { UnderlineTabs } from "@/components/ui/UnderlineTabs";
import { AdminCard, AdminPageHeader } from "../../components/AdminDesignSystem";
import { useAdminFeedback } from "../../components/AdminFeedbackProvider";

type PipelineType = "SPECIALIST" | "BUSINESS" | "GENERAL";
type PipelineStage = "NEW" | "CONTACTED" | "INVITED" | "JOINED" | "DISCARDED";

interface CrmLead {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  profession: string | null;
  city: string | null;
  country: string | null;
  phone: string | null;
  socialUrl: string | null;
  source: string | null;
  tags: string[];
  notes: string | null;
  pipelineType: PipelineType;
  pipelineStage: PipelineStage;
  createdAt: string;
  updatedAt: string;
}

const PIPELINE_TABS: Array<{ id: PipelineType; label: string }> = [
  { id: "SPECIALIST", label: "Especialistas" },
  { id: "BUSINESS", label: "Empresas" },
  { id: "GENERAL", label: "General" },
];

const STAGES: Array<{ id: "ALL" | PipelineStage; label: string }> = [
  { id: "ALL", label: "Todos" },
  { id: "NEW", label: "Nuevos" },
  { id: "CONTACTED", label: "Contactados" },
  { id: "INVITED", label: "Invitados" },
  { id: "JOINED", label: "Unidos" },
  { id: "DISCARDED", label: "Descartados" },
];

const STAGE_SELECT_OPTIONS: Array<{ value: PipelineStage; label: string }> = [
  { value: "NEW", label: "Nuevo" },
  { value: "CONTACTED", label: "Contactado" },
  { value: "INVITED", label: "Invitado" },
  { value: "JOINED", label: "Unido" },
  { value: "DISCARDED", label: "Descartado" },
];

interface CrmPipelineViewProps {
  onContactsChanged?: () => void;
}

export function CrmPipelineView({ onContactsChanged }: CrmPipelineViewProps) {
  const { notify, confirm } = useAdminFeedback();
  const [pipelineType, setPipelineType] = useState<PipelineType>("SPECIALIST");
  const [stageFilter, setStageFilter] = useState<"ALL" | PipelineStage>("ALL");
  const [search, setSearch] = useState("");
  const [leads, setLeads] = useState<CrmLead[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newProfession, setNewProfession] = useState("");
  const [newCity, setNewCity] = useState("");
  const [newSocialUrl, setNewSocialUrl] = useState("");

  const [isCampaignLinkOpen, setIsCampaignLinkOpen] = useState(false);
  const [campaignLabel, setCampaignLabel] = useState("");
  const [campaignMaxUses, setCampaignMaxUses] = useState("50");
  const [generatedCampaignUrl, setGeneratedCampaignUrl] = useState("");

  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");

  const loadLeads = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        pipelineType,
        stage: stageFilter,
        ...(search.trim() ? { search: search.trim() } : {}),
      });
      const res = await fetch(`/api/admin/crm/leads?${qs.toString()}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Error al cargar prospectos.");
      setLeads(data.leads || []);
      setCounts(data.counts || {});
    } catch (err: any) {
      notify({ type: "error", title: "Error en CRM", message: err.message });
    } finally {
      setLoading(false);
    }
  }, [pipelineType, stageFilter, search, notify]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadLeads();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadLeads]);

  const copyText = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      notify({ type: "error", title: "No se pudo copiar", message: "Copia el enlace manualmente." });
    }
  };

  const handleStageChange = async (leadId: string, nextStage: PipelineStage) => {
    setBusyId(leadId);
    try {
      const res = await fetch("/api/admin/crm/leads", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: leadId, pipelineStage: nextStage }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "No se pudo cambiar la etapa.");
      await loadLeads();
    } catch (err: any) {
      notify({ type: "error", title: "Error", message: err.message });
    } finally {
      setBusyId(null);
    }
  };

  const handleSendInvite = async (lead: CrmLead, sendEmail: boolean) => {
    setBusyId(lead.id);
    try {
      const res = await fetch("/api/admin/crm/leads", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: lead.id, action: "send_invite", sendEmail }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "No se pudo generar la invitación.");

      if (data.inviteUrl) {
        await copyText(data.inviteUrl, lead.id);
      }

      notify({
        type: "success",
        title: sendEmail && data.emailSent ? "Invitación enviada" : "Enlace copiado",
        message:
          sendEmail && data.emailSent
            ? `Se envió la invitación a ${lead.email} y se copió el enlace.`
            : "Enlace copiado al portapapeles.",
      });
      await loadLeads();
      onContactsChanged?.();
    } catch (err: any) {
      notify({ type: "error", title: "Error", message: err.message });
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveNote = async (leadId: string) => {
    setBusyId(leadId);
    try {
      const res = await fetch("/api/admin/crm/leads", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: leadId, notes: noteDraft }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "No se pudo guardar la nota.");
      setEditingNoteId(null);
      await loadLeads();
    } catch (err: any) {
      notify({ type: "error", title: "Error", message: err.message });
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveLead = async (lead: CrmLead) => {
    const confirmed = await confirm({
      title: "Archivar prospecto",
      message: `¿Quitar a ${lead.email} del CRM? Seguirá disponible en Contactos.`,
      confirmLabel: "Archivar",
      cancelLabel: "Cancelar",
      variant: "danger",
    });
    if (!confirmed) return;

    setBusyId(lead.id);
    try {
      const res = await fetch(`/api/admin/crm/leads?id=${lead.id}&mode=archive`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "No se pudo archivar el prospecto.");
      await loadLeads();
      onContactsChanged?.();
    } catch (err: any) {
      notify({ type: "error", title: "Error", message: err.message });
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmail.trim()) return;
    setBusyId("create-lead");
    try {
      const res = await fetch("/api/admin/crm/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName,
          email: newEmail,
          profession: newProfession,
          city: newCity,
          socialUrl: newSocialUrl,
          pipelineType,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "No se pudo registrar el prospecto.");
      setIsAddOpen(false);
      setNewName("");
      setNewEmail("");
      setNewProfession("");
      setNewCity("");
      setNewSocialUrl("");
      await loadLeads();
      onContactsChanged?.();
      notify({ type: "success", title: "Prospecto agregado" });
    } catch (err: any) {
      notify({ type: "error", title: "Error", message: err.message });
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateCampaignLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyId("campaign-link");
    try {
      const res = await fetch("/api/admin/especialistas/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: campaignLabel.trim() || "Invitación Especialistas",
          maxUses: Math.max(1, parseInt(campaignMaxUses || "50", 10)),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "No se pudo generar el enlace.");
      const url = data.invites?.[0]?.inviteUrl || "";
      setGeneratedCampaignUrl(url);
      if (url) await copyText(url, "campaign-link");
      notify({ type: "success", title: "Enlace generado", message: "Enlace copiado al portapapeles." });
    } catch (err: any) {
      notify({ type: "error", title: "Error", message: err.message });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        title="CRM"
        actions={
          <>
            {pipelineType === "SPECIALIST" && (
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={() => {
                  setGeneratedCampaignUrl("");
                  setIsCampaignLinkOpen(true);
                }}
                className="gap-1.5"
              >
                <Link2 className="w-4 h-4" />
                <span>Enlace de invitación</span>
              </Button>
            )}

            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => setIsAddOpen(true)}
              className="gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo prospecto</span>
            </Button>
          </>
        }
      />

      <UnderlineTabs
        tabs={PIPELINE_TABS}
        activeTab={pipelineType}
        onChange={(next) => {
          setPipelineType(next);
          setStageFilter("ALL");
        }}
      />

      <AdminCard>
        <div className="p-4 border-b border-slate-200/80 bg-white flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="w-full lg:w-72">
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Buscar prospecto"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {STAGES.map((st) => {
              const active = stageFilter === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStageFilter(st.id)}
                  className={`h-8.5 inline-flex items-center gap-1.5 px-3 rounded-full text-label border transition-colors cursor-pointer ${
                    active
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  <span>{st.label}</span>
                  <span className={`tabular-nums ${active ? "text-slate-300" : "text-slate-400"}`}>
                    {counts[st.id] ?? 0}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-label text-slate-700">
            <thead className="bg-slate-50/80 text-slate-500 uppercase text-meta font-jakarta font-bold tracking-wider border-b border-slate-200/80">
              <tr>
                <th className="px-5 py-3">Prospecto</th>
                <th className="px-5 py-3">Perfil</th>
                <th className="px-5 py-3">Origen</th>
                <th className="px-5 py-3">Etapa</th>
                <th className="px-5 py-3">Nota</th>
                <th className="px-5 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-4">
                    <div className="space-y-2.5">
                      <Skeleton className="h-10 w-full" />
                      <Skeleton className="h-10 w-full" />
                      <Skeleton className="h-10 w-full" />
                    </div>
                  </td>
                </tr>
              ) : leads.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-6">
                    <EmptyState
                      icon={<UserCheck className="w-5 h-5" />}
                      title="Sin prospectos registrados"
                    />
                  </td>
                </tr>
              ) : (
                leads.map((lead) => {
                  const fullName =
                    [lead.firstName, lead.lastName].filter(Boolean).join(" ").trim() || "Sin nombre";
                  const profileSummary =
                    [lead.profession, lead.city].filter(Boolean).join(" · ") || "—";
                  const isBusy = busyId === lead.id;

                  return (
                    <tr key={lead.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900">{fullName}</span>
                          {lead.socialUrl && (
                            <a
                              href={
                                lead.socialUrl.startsWith("http")
                                  ? lead.socialUrl
                                  : `https://${lead.socialUrl}`
                              }
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-meta text-slate-500 hover:text-slate-900"
                              title="Abrir perfil externo"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </div>
                        <div className="text-meta text-slate-500 mt-0.5">{lead.email}</div>
                      </td>

                      <td className="px-5 py-3.5 text-slate-600 max-w-xs truncate">
                        {profileSummary}
                      </td>

                      <td className="px-5 py-3.5">
                        {lead.source ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200/80 text-meta font-medium">
                            {lead.source}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      <td className="px-5 py-3.5">
                        <div className="w-36">
                          <SelectInput
                            size="sm"
                            value={lead.pipelineStage}
                            disabled={isBusy}
                            options={STAGE_SELECT_OPTIONS}
                            onSelect={(val) => handleStageChange(lead.id, val as PipelineStage)}
                          />
                        </div>
                      </td>

                      <td className="px-5 py-3.5 max-w-xs">
                        {editingNoteId === lead.id ? (
                          <div className="flex items-center gap-1.5">
                            <InputField
                              value={noteDraft}
                              onChange={(e) => setNoteDraft(e.target.value)}
                              placeholder="Nota interna"
                              className="!h-8.5"
                            />
                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => handleSaveNote(lead.id)}
                            >
                              Guardar
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => setEditingNoteId(null)}
                            >
                              Cancelar
                            </Button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingNoteId(lead.id);
                              setNoteDraft(lead.notes || "");
                            }}
                            className="text-left text-meta text-slate-500 hover:text-slate-900 truncate max-w-xs block cursor-pointer bg-transparent border-none p-0"
                          >
                            {lead.notes ? lead.notes : "Agregar nota"}
                          </button>
                        )}
                      </td>

                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {pipelineType === "SPECIALIST" && lead.pipelineStage !== "JOINED" && (
                            <>
                              <Button
                                type="button"
                                variant="soft"
                                size="sm"
                                disabled={isBusy}
                                onClick={() => handleSendInvite(lead, true)}
                                className="gap-1"
                              >
                                <Send className="w-3.5 h-3.5" />
                                <span>Invitar</span>
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={isBusy}
                                onClick={() => handleSendInvite(lead, false)}
                                title="Copiar enlace de invitación"
                                aria-label="Copiar enlace de invitación"
                                className="!px-2"
                              >
                                {copiedId === lead.id ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </Button>
                            </>
                          )}

                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => handleRemoveLead(lead)}
                            title="Archivar prospecto"
                            aria-label="Archivar prospecto"
                            className="!px-2 hover:text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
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

      <Modal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        title="Nuevo prospecto"
        maxWidth="460px"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button type="button" variant="secondary" size="md" onClick={() => setIsAddOpen(false)}>
              Cancelar
            </Button>
            <Button
              type="submit"
              form="crm-add-lead-form"
              variant="primary"
              size="md"
              disabled={busyId === "create-lead"}
            >
              {busyId === "create-lead" ? "Guardando..." : "Guardar prospecto"}
            </Button>
          </div>
        }
      >
        <form id="crm-add-lead-form" onSubmit={handleCreateLead} className="space-y-3.5">
          <InputField
            label="Nombre completo"
            placeholder="Nombre completo"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
          />
          <InputField
            label="Correo electrónico"
            type="email"
            required
            placeholder="Correo electrónico"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <InputField
              label="Especialidad"
              placeholder="Especialidad"
              value={newProfession}
              onChange={(e) => setNewProfession(e.target.value)}
            />
            <InputField
              label="Ciudad"
              placeholder="Ciudad"
              value={newCity}
              onChange={(e) => setNewCity(e.target.value)}
            />
          </div>
          <InputField
            label="Enlace de perfil"
            placeholder="Enlace de perfil"
            value={newSocialUrl}
            onChange={(e) => setNewSocialUrl(e.target.value)}
          />
        </form>
      </Modal>

      <Modal
        isOpen={isCampaignLinkOpen}
        onClose={() => setIsCampaignLinkOpen(false)}
        title="Enlace de invitación"
        maxWidth="460px"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => setIsCampaignLinkOpen(false)}
            >
              Cerrar
            </Button>
            <Button
              type="submit"
              form="crm-campaign-link-form"
              variant="primary"
              size="md"
              disabled={busyId === "campaign-link"}
            >
              {busyId === "campaign-link" ? "Generando..." : "Generar y copiar"}
            </Button>
          </div>
        }
      >
        <form id="crm-campaign-link-form" onSubmit={handleCreateCampaignLink} className="space-y-3.5">
          <InputField
            label="Nombre de referencia"
            placeholder="Nombre de referencia"
            value={campaignLabel}
            onChange={(e) => setCampaignLabel(e.target.value)}
          />
          <InputField
            label="Límite de usos"
            type="number"
            min={1}
            max={1000}
            placeholder="Límite de usos"
            value={campaignMaxUses}
            onChange={(e) => setCampaignMaxUses(e.target.value)}
          />
          {generatedCampaignUrl && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-meta break-all text-slate-700">
              {generatedCampaignUrl}
            </div>
          )}
        </form>
      </Modal>
    </div>
  );
}
