"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Code,
  Columns,
  Copy,
  Edit2,
  Eye,
  Monitor,
  Plus,
  RefreshCw,
  Save,
  Send,
  Smartphone,
} from "lucide-react";
import { BackButton, Button } from "@/components/ui/Button";
import { InputField } from "@/components/ui/InputField";
import { SelectInput } from "@/components/ui/SelectInput";
import {
  getNewsletterTemplates,
  HTML_SNIPPET_PRESETS,
  syncPreheaderHtml,
} from "@/lib/marketing/templates";
import { encodeHtmlForTransport, parseJsonResponse } from "@/lib/marketing/htmlTransport";
import {
  AudienceBuilderCatalog,
  MarketingAudienceDTO,
  MarketingCampaignDTO,
  MarketingContactDTO,
} from "@/lib/marketing/types";
import { AdminBadge, AdminCard } from "../../components/AdminDesignSystem";
import { useAdminFeedback } from "../../components/AdminFeedbackProvider";
import { AudienceBuilderModal } from "./AudienceBuilderModal";
import { AudiencePreviewModal } from "./AudiencePreviewModal";

interface CampaignStudioEditorProps {
  campaign: MarketingCampaignDTO;
  audiences: MarketingAudienceDTO[];
  catalog?: AudienceBuilderCatalog | null;
  onAudiencesChanged?: () => void;
  onBack: () => void;
  onSaved: (updated: MarketingCampaignDTO) => void;
  onDuplicated: (copy: MarketingCampaignDTO) => void;
  onGoToSend: (savedCampaign: MarketingCampaignDTO) => void;
}

const VARIABLE_TOKENS = [
  { label: "Nombre", token: "{{nombre}}" },
  { label: "Enlace de baja", token: "{{link_desuscripcion}}" },
];

export function CampaignStudioEditor({
  campaign,
  audiences,
  catalog = null,
  onAudiencesChanged,
  onBack,
  onSaved,
  onDuplicated,
  onGoToSend,
}: CampaignStudioEditorProps) {
  const { notify, confirm } = useAdminFeedback();
  const [draft, setDraft] = useState<MarketingCampaignDTO>(campaign);
  const [editorMode, setEditorMode] = useState<"split" | "code" | "preview">("split");
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "mobile">("desktop");
  const [saving, setSaving] = useState(false);
  const [testEmail, setTestEmail] = useState("gabrielmedcap@hotmail.com");
  const [sendingTest, setSendingTest] = useState(false);
  const [audienceBuilderOpen, setAudienceBuilderOpen] = useState(false);
  const [editingAudienceTarget, setEditingAudienceTarget] =
    useState<MarketingAudienceDTO | null>(null);
  const [previewAudienceState, setPreviewAudienceState] = useState<{
    open: boolean;
    title: string;
    total: number;
    contacts: MarketingContactDTO[];
    loading: boolean;
  }>({ open: false, title: "", total: 0, contacts: [], loading: false });
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    setDraft(campaign);
  }, [campaign]);

  const isReadOnly = draft.status === "COMPLETED";
  const templates = getNewsletterTemplates();

  const handleSave = async (silent = false): Promise<MarketingCampaignDTO | null> => {
    if (!draft.subject.trim()) {
      notify({
        type: "warning",
        title: "Asunto obligatorio",
        message: "Ingresa un asunto antes de guardar la campaña.",
      });
      return null;
    }
    setSaving(true);
    try {
      const htmlPayload = await encodeHtmlForTransport(draft.htmlContent);
      const res = await fetch("/api/admin/email-marketing/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: draft.id.startsWith("new_") ? undefined : draft.id,
          name: draft.name,
          subject: draft.subject,
          previewText: draft.previewText,
          fromName: draft.fromName,
          fromEmail: draft.fromEmail,
          ...htmlPayload,
          audienceId: draft.audienceId,
          targetTags: draft.targetTags,
        }),
      });
      const rawText = await res.text();
      let data: any = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        data = { error: "No se pudo procesar la respuesta del servidor." };
      }
      if (!res.ok) {
        notify({
          type: "error",
          title: "Error al guardar",
          message: data.error || "No se pudo guardar la campaña.",
        });
        return null;
      }
      setDraft(data.campaign);
      onSaved(data.campaign);
      if (!silent) {
        notify({ type: "success", title: "Borrador guardado" });
      }
      return data.campaign;
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (!isReadOnly) void handleSave(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const handleDuplicate = async () => {
    if (draft.id.startsWith("new_")) return;
    const res = await fetch("/api/admin/email-marketing/campaigns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "duplicate", id: draft.id }),
    });
    const data = await parseJsonResponse<any>(res);
    if (res.ok && data.campaign) {
      onDuplicated(data.campaign);
    }
  };

  const insertAtCursor = (snippet: string) => {
    if (isReadOnly) return;
    const el = textareaRef.current;
    if (!el) {
      setDraft((prev) => ({ ...prev, htmlContent: `${prev.htmlContent}${snippet}` }));
      return;
    }
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    const nextHtml = el.value.slice(0, start) + snippet + el.value.slice(end);
    setDraft((prev) => ({ ...prev, htmlContent: nextHtml }));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + snippet.length, start + snippet.length);
    });
  };

  const handleSendTest = async () => {
    if (!testEmail.trim()) return;
    setSendingTest(true);
    try {
      const htmlPayload = await encodeHtmlForTransport(draft.htmlContent);
      const res = await fetch("/api/admin/email-marketing/send-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toEmail: testEmail,
          subject: draft.subject || "Prueba LUMINUS",
          previewText: draft.previewText,
          fromName: draft.fromName,
          fromEmail: draft.fromEmail,
          ...htmlPayload,
          campaignId: draft.id.startsWith("new_") ? undefined : draft.id,
        }),
      });
      const rawText = await res.text();
      let data: any = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        data = { error: "Error al procesar la respuesta del servidor." };
      }
      if (res.ok && data.success) {
        notify({
          type: "success",
          title: "Correo de prueba enviado",
          message: `Enviado a ${testEmail}`,
        });
      } else {
        notify({
          type: "error",
          title: "Error al enviar prueba",
          message: data.error || "No se pudo enviar el correo de prueba.",
        });
      }
    } finally {
      setSendingTest(false);
    }
  };

  const livePreviewHtml = syncPreheaderHtml(draft.htmlContent, draft.previewText)
    .replace(/\{\{\s*(?:nombre|firstName)\s*\}\}/gi, "Gabriel")
    .replace(/\{\{\s*(?:apellido|lastName)\s*\}\}/gi, "Medero")
    .replace(/\{\{\s*email\s*\}\}/gi, "gabriel@luminuslatam.com")
    .replace(/\{\{\s*(?:link_desuscripcion|unsubscribeUrl)\s*\}\}/gi, "#desuscribir");

  const selectedAud =
    audiences.find((a) => a.id === (draft.audienceId || audiences[0]?.id)) || null;

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <BackButton onClick={onBack} title="Volver a campañas" />
          <div className="flex items-center gap-2.5 min-w-0">
            <h1 className="text-title-page text-slate-900 truncate max-w-lg">
              {draft.subject || "Nueva campaña"}
            </h1>
            <AdminBadge variant={isReadOnly ? "success" : "neutral"}>
              {isReadOnly ? "Enviada" : "Borrador"}
            </AdminBadge>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!draft.id.startsWith("new_") && (
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={handleDuplicate}
              className="gap-1.5"
            >
              <Copy className="w-4 h-4" />
              <span>Duplicar</span>
            </Button>
          )}
          {!isReadOnly && (
            <>
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={() => handleSave(false)}
                disabled={saving}
                className="gap-1.5"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? "Guardando..." : "Guardar borrador"}</span>
              </Button>
              <Button
                type="button"
                variant="primary"
                size="md"
                onClick={async () => {
                  const saved = await handleSave(true);
                  if (saved) onGoToSend(saved);
                }}
                className="gap-1.5"
              >
                <Send className="w-4 h-4" />
                <span>Preparar envío</span>
              </Button>
            </>
          )}
        </div>
      </header>

      <AdminCard className="p-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end">
          <div className="md:col-span-4">
            <InputField
              label="Asunto"
              placeholder="Asunto del correo"
              disabled={isReadOnly}
              value={draft.subject}
              onChange={(e) => setDraft({ ...draft, subject: e.target.value })}
            />
          </div>

          <div className="md:col-span-3">
            <InputField
              label="Texto previo"
              placeholder="Texto previo en bandeja"
              disabled={isReadOnly}
              value={draft.previewText || ""}
              onChange={(e) => setDraft({ ...draft, previewText: e.target.value })}
            />
          </div>

          <div className="md:col-span-3">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-form-label">Audiencia</span>
              <div className="flex items-center gap-2">
                {!isReadOnly && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingAudienceTarget(null);
                      setAudienceBuilderOpen(true);
                    }}
                    className="inline-flex items-center gap-0.5 text-meta font-semibold text-slate-600 hover:text-slate-900 cursor-pointer bg-transparent border-none p-0"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Crear</span>
                  </button>
                )}
                {selectedAud && !isReadOnly && !selectedAud.isSystem && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingAudienceTarget(selectedAud);
                      setAudienceBuilderOpen(true);
                    }}
                    className="inline-flex items-center gap-0.5 text-meta font-medium text-slate-500 hover:text-slate-900 cursor-pointer bg-transparent border-none p-0"
                    title="Editar audiencia"
                  >
                    <Edit2 className="w-3 h-3" />
                  </button>
                )}
                {selectedAud && (
                  <button
                    type="button"
                    onClick={async () => {
                      setPreviewAudienceState({
                        open: true,
                        title: selectedAud.name,
                        total: selectedAud.contactCount,
                        contacts: [],
                        loading: true,
                      });
                      const res = await fetch(
                        `/api/admin/email-marketing/audiences?previewId=${selectedAud.id}`,
                        { cache: "no-store" }
                      );
                      if (res.ok) {
                        const data = await res.json();
                        setPreviewAudienceState({
                          open: true,
                          title: selectedAud.name,
                          total: data.total ?? 0,
                          contacts: data.contacts || [],
                          loading: false,
                        });
                      } else {
                        setPreviewAudienceState((prev) => ({ ...prev, loading: false }));
                      }
                    }}
                    className="inline-flex items-center gap-0.5 text-meta font-medium text-slate-500 hover:text-slate-900 cursor-pointer bg-transparent border-none p-0"
                  >
                    <Eye className="w-3 h-3" />
                    <span>Ver</span>
                  </button>
                )}
              </div>
            </div>
            <SelectInput
              disabled={isReadOnly}
              value={draft.audienceId || audiences[0]?.id || ""}
              options={audiences.map((a) => ({
                value: a.id,
                label: `${a.name} · ${a.contactCount.toLocaleString()} ${
                  a.contactCount === 1 ? "contacto" : "contactos"
                }`,
              }))}
              onSelect={(val) => {
                if (isReadOnly) return;
                const found = audiences.find((a) => a.id === val);
                setDraft({ ...draft, audienceId: val, audienceName: found?.name || null });
              }}
            />
          </div>

          <div className="md:col-span-2">
            <SelectInput
              label="Plantilla"
              value=""
              placeholder="Seleccionar"
              disabled={isReadOnly}
              options={templates.map((t) => ({ value: t.id, label: t.name }))}
              onSelect={async (id) => {
                if (isReadOnly) return;
                const found = templates.find((t) => t.id === id);
                if (!found) return;
                const confirmed = await confirm({
                  title: "Reemplazar contenido",
                  message: "¿Reemplazar el diseño actual con esta plantilla?",
                  confirmLabel: "Reemplazar",
                  variant: "warning",
                });
                if (confirmed) {
                  setDraft({
                    ...draft,
                    subject: draft.subject || found.subject,
                    previewText: found.previewText,
                    htmlContent: found.html,
                  });
                }
              }}
            />
          </div>
        </div>
      </AdminCard>

      <AdminCard>
        <div className="px-4 py-3 border-b border-slate-200/80 bg-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setEditorMode("split")}
                className={`h-8 inline-flex items-center gap-1.5 px-3 rounded-lg text-label transition-colors cursor-pointer ${
                  editorMode === "split"
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Columns className="w-3.5 h-3.5" />
                <span>Vista dividida</span>
              </button>
              <button
                type="button"
                onClick={() => setEditorMode("preview")}
                className={`h-8 inline-flex items-center gap-1.5 px-3 rounded-lg text-label transition-colors cursor-pointer ${
                  editorMode === "preview"
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Vista previa</span>
              </button>
              <button
                type="button"
                onClick={() => setEditorMode("code")}
                className={`h-8 inline-flex items-center gap-1.5 px-3 rounded-lg text-label transition-colors cursor-pointer ${
                  editorMode === "code"
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Code className="w-3.5 h-3.5" />
                <span>Código</span>
              </button>
            </div>

            {!isReadOnly && editorMode !== "preview" && (
              <div className="flex flex-wrap items-center gap-1.5 pl-2 border-l border-slate-200">
                {VARIABLE_TOKENS.map((item) => (
                  <Button
                    key={item.token}
                    type="button"
                    variant="soft"
                    size="sm"
                    onClick={() => insertAtCursor(item.token)}
                  >
                    + {item.label}
                  </Button>
                ))}
                {HTML_SNIPPET_PRESETS.map((snip) => (
                  <Button
                    key={snip.id}
                    type="button"
                    variant="soft"
                    size="sm"
                    onClick={() => insertAtCursor(snip.html)}
                  >
                    + {snip.label}
                  </Button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setPreviewDevice("desktop")}
                className={`w-8 h-8 inline-flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                  previewDevice === "desktop"
                    ? "bg-white text-slate-900"
                    : "text-slate-500 hover:text-slate-900"
                }`}
                title="Vista escritorio"
                aria-label="Vista escritorio"
              >
                <Monitor className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setPreviewDevice("mobile")}
                className={`w-8 h-8 inline-flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                  previewDevice === "mobile"
                    ? "bg-white text-slate-900"
                    : "text-slate-500 hover:text-slate-900"
                }`}
                title="Vista móvil"
                aria-label="Vista móvil"
              >
                <Smartphone className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="w-48">
              <InputField
                placeholder="Correo de prueba"
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                className="!h-9"
              />
            </div>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleSendTest}
              disabled={sendingTest}
              className="!h-9 gap-1.5"
            >
              {sendingTest ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>Enviar prueba</span>
            </Button>
          </div>
        </div>

        <div
          className={`grid ${
            editorMode === "split"
              ? "grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200/80"
              : "grid-cols-1"
          }`}
        >
          {editorMode !== "preview" && (
            <div className="bg-slate-950 flex flex-col h-[640px]">
              <div className="px-4 py-2.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-meta text-slate-400">
                <span>Código del correo</span>
                <span className="tabular-nums">
                  {draft.htmlContent.length.toLocaleString()} caracteres
                </span>
              </div>
              <textarea
                ref={textareaRef}
                readOnly={isReadOnly}
                spellCheck={false}
                value={draft.htmlContent}
                onChange={(e) => setDraft({ ...draft, htmlContent: e.target.value })}
                className="flex-1 w-full bg-slate-950 text-slate-100 font-mono text-xs p-4 focus:outline-none resize-none leading-relaxed"
              />
            </div>
          )}

          {editorMode !== "code" && (
            <div className="bg-slate-50 p-4 flex items-center justify-center h-[640px] overflow-auto">
              <div
                className={`bg-white transition-all duration-200 overflow-hidden shadow-none ${
                  previewDevice === "mobile"
                    ? "w-[375px] h-[600px] rounded-3xl border-4 border-slate-800"
                    : "w-full h-full rounded-xl border border-slate-200"
                }`}
              >
                <iframe
                  title="Vista previa del correo"
                  srcDoc={livePreviewHtml}
                  className="w-full h-full border-0"
                  sandbox="allow-same-origin"
                />
              </div>
            </div>
          )}
        </div>
      </AdminCard>

      <AudienceBuilderModal
        isOpen={audienceBuilderOpen}
        editingAudience={editingAudienceTarget}
        catalog={catalog}
        onClose={() => setAudienceBuilderOpen(false)}
        onSaved={(saved) => {
          onAudiencesChanged?.();
          setDraft((prev) => ({
            ...prev,
            audienceId: saved.id,
            audienceName: saved.name,
          }));
        }}
      />

      <AudiencePreviewModal
        isOpen={previewAudienceState.open}
        title={previewAudienceState.title}
        total={previewAudienceState.total}
        contacts={previewAudienceState.contacts}
        loading={previewAudienceState.loading}
        onClose={() => setPreviewAudienceState((prev) => ({ ...prev, open: false }))}
      />
    </div>
  );
}
