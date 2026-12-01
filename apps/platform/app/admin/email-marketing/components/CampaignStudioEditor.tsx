"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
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
import SelectInput from "@/components/ui/SelectInput";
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
import { AudienceBuilderModal } from "./AudienceBuilderModal";
import { AudiencePreviewModal } from "./AudiencePreviewModal";
import { useAdminFeedback } from "../../components/AdminFeedbackProvider";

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
        data = { error: `Error del servidor (HTTP ${res.status}).` };
      }
      if (!res.ok) {
        notify({
          type: "error",
          title: "Error al guardar",
          message: data.error || "Error al guardar la campaña.",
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
        if (!isReadOnly) handleSave(false);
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
        data = { error: `Error del servidor (HTTP ${res.status}).` };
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

  return (
    <div className="space-y-4">
      {/* Top Studio Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" /> Campañas
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm text-slate-900 truncate max-w-md">
                {draft.subject || "Nueva campaña"}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                  isReadOnly
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-slate-100 text-slate-700 border-slate-200"
                }`}
              >
                {isReadOnly ? "Enviada (Solo lectura)" : "Borrador editable"}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!draft.id.startsWith("new_") && (
            <button
              type="button"
              onClick={handleDuplicate}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" /> Duplicar como borrador
            </button>
          )}
          {!isReadOnly && (
            <>
              <button
                type="button"
                onClick={() => handleSave(false)}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" /> {saving ? "Guardando..." : "Guardar (Ctrl+S)"}
              </button>
              <button
                type="button"
                onClick={async () => {
                  const saved = await handleSave(true);
                  if (saved) onGoToSend(saved);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-black hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" /> Preparar Envío
              </button>
            </>
          )}
        </div>
      </div>

      {/* Metadata Strip */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs grid grid-cols-1 md:grid-cols-12 gap-3 text-xs">
        <div className="md:col-span-4">
          <label className="block font-semibold text-slate-500 uppercase mb-1">Asunto *</label>
          <input
            type="text"
            disabled={isReadOnly}
            value={draft.subject}
            onChange={(e) => setDraft({ ...draft, subject: e.target.value })}
            className="reg-input-bordered !h-10 !text-xs !rounded-xl disabled:bg-slate-50"
          />
        </div>
        <div className="md:col-span-3">
          <label className="block font-semibold text-slate-500 uppercase mb-1">Preheader (Vista previa)</label>
          <input
            type="text"
            disabled={isReadOnly}
            value={draft.previewText || ""}
            onChange={(e) => setDraft({ ...draft, previewText: e.target.value })}
            className="reg-input-bordered !h-10 !text-xs !rounded-xl disabled:bg-slate-50"
          />
        </div>
        <div className="md:col-span-3">
          <div className="flex items-center justify-between mb-1">
            <label className="block font-semibold text-slate-500 uppercase">Audiencia</label>
            <div className="flex items-center gap-1.5">
              {!isReadOnly && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingAudienceTarget(null);
                    setAudienceBuilderOpen(true);
                  }}
                  className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#2970b7] hover:underline"
                >
                  <Plus className="w-3 h-3" />
                  Crear
                </button>
              )}
              {(() => {
                const selectedAud =
                  audiences.find((a) => a.id === (draft.audienceId || audiences[0]?.id)) || null;
                if (!selectedAud) return null;
                return (
                  <>
                    {!isReadOnly && !selectedAud.isSystem && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingAudienceTarget(selectedAud);
                          setAudienceBuilderOpen(true);
                        }}
                        className="inline-flex items-center gap-0.5 text-[11px] font-medium text-slate-500 hover:text-slate-800"
                        title="Editar audiencia"
                      >
                        <Edit2 className="w-3 h-3" />
                      </button>
                    )}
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
                      className="inline-flex items-center gap-0.5 text-[11px] font-medium text-slate-500 hover:text-[#2970b7]"
                    >
                      <Eye className="w-3 h-3" />
                      Revisar ({selectedAud.contactCount.toLocaleString()})
                    </button>
                  </>
                );
              })()}
            </div>
          </div>
          <SelectInput
            value={draft.audienceId || audiences[0]?.id || ""}
            options={audiences.map((a) => ({
              value: a.id,
              label: `${a.name} (${a.contactCount.toLocaleString()})`,
            }))}
            onSelect={(val) => {
              if (isReadOnly) return;
              const found = audiences.find((a) => a.id === val);
              setDraft({ ...draft, audienceId: val, audienceName: found?.name || null });
            }}
          />
        </div>
        <div className="md:col-span-2">
          <label className="block font-semibold text-slate-500 uppercase mb-1">Plantilla</label>
          <SelectInput
            value=""
            placeholder="Cargar..."
            options={templates.map((t) => ({ value: t.id, label: t.name }))}
            onSelect={async (id) => {
              if (isReadOnly) return;
              const found = templates.find((t) => t.id === id);
              if (!found) return;
              const confirmed = await confirm({
                title: "Reemplazar HTML",
                message: "¿Reemplazar el HTML actual con esta plantilla?",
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

      {/* Studio Toolbar: Editor Modes, Snippets & Test Email */}
      <div className="bg-white px-4 py-3 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-semibold">
            <button
              type="button"
              onClick={() => setEditorMode("split")}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg cursor-pointer ${editorMode === "split" ? "bg-black text-white" : "text-slate-600"}`}
            >
              <Columns className="w-3.5 h-3.5" /> Dividido 50/50
            </button>
            <button
              type="button"
              onClick={() => setEditorMode("code")}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg cursor-pointer ${editorMode === "code" ? "bg-black text-white" : "text-slate-600"}`}
            >
              <Code className="w-3.5 h-3.5" /> Código HTML
            </button>
            <button
              type="button"
              onClick={() => setEditorMode("preview")}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg cursor-pointer ${editorMode === "preview" ? "bg-black text-white" : "text-slate-600"}`}
            >
              <Eye className="w-3.5 h-3.5" /> Vista Previa
            </button>
          </div>

          {!isReadOnly && editorMode !== "preview" && (
            <div className="flex flex-wrap items-center gap-1.5 pl-2 border-l border-slate-200">
              {["{{nombre}}", "{{link_desuscripcion}}"].map((tok) => (
                <button
                  key={tok}
                  type="button"
                  onClick={() => insertAtCursor(tok)}
                  className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-mono text-[11px] cursor-pointer"
                >
                  + {tok}
                </button>
              ))}
              {HTML_SNIPPET_PRESETS.map((snip) => (
                <button
                  key={snip.id}
                  type="button"
                  onClick={() => insertAtCursor(snip.html)}
                  className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-semibold cursor-pointer"
                >
                  + {snip.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex bg-slate-100 p-1 rounded-lg text-xs">
            <button
              type="button"
              onClick={() => setPreviewDevice("desktop")}
              className={`p-1.5 rounded cursor-pointer ${previewDevice === "desktop" ? "bg-white text-black shadow-xs" : "text-slate-500"}`}
              title="Escritorio"
            >
              <Monitor className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setPreviewDevice("mobile")}
              className={`p-1.5 rounded cursor-pointer ${previewDevice === "mobile" ? "bg-white text-black shadow-xs" : "text-slate-500"}`}
              title="Móvil"
            >
              <Smartphone className="w-3.5 h-3.5" />
            </button>
          </div>

          <input
            type="text"
            value={testEmail}
            onChange={(e) => setTestEmail(e.target.value)}
            placeholder="prueba@email.com"
            className="reg-input-bordered !h-9 !text-xs !w-48 !rounded-xl"
          />
          <button
            type="button"
            onClick={handleSendTest}
            disabled={sendingTest}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {sendingTest ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            Probar
          </button>
        </div>
      </div>

      {/* Main Split / Single Canvas */}
      <div
        className={`grid gap-4 ${
          editorMode === "split" ? "grid-cols-1 lg:grid-cols-2" : "grid-cols-1"
        }`}
      >
        {editorMode !== "preview" && (
          <div className="bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden flex flex-col h-[680px]">
            <div className="px-4 py-2.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-[11px] font-mono text-slate-400">
              <span>HTML SOURCE EDITOR</span>
              <span>{draft.htmlContent.length.toLocaleString()} caracteres</span>
            </div>
            <textarea
              ref={textareaRef}
              readOnly={isReadOnly}
              spellCheck={false}
              value={draft.htmlContent}
              onChange={(e) => setDraft({ ...draft, htmlContent: e.target.value })}
              className="flex-1 w-full bg-slate-950 text-emerald-300 font-mono text-xs p-4 focus:outline-none resize-none leading-relaxed"
            />
          </div>
        )}

        {editorMode !== "code" && (
          <div className="bg-slate-100 rounded-2xl border border-slate-200 p-4 flex items-center justify-center h-[680px] overflow-auto">
            <div
              className={`bg-white transition-all duration-200 overflow-hidden ${
                previewDevice === "mobile"
                  ? "w-[375px] h-[620px] rounded-3xl border-8 border-slate-800 shadow-2xl"
                  : "w-full h-full rounded-xl border border-slate-200 shadow-xs"
              }`}
            >
              <iframe
                title="Live HTML Email Preview"
                srcDoc={livePreviewHtml}
                className="w-full h-full border-0"
                sandbox="allow-same-origin"
              />
            </div>
          </div>
        )}
      </div>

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
