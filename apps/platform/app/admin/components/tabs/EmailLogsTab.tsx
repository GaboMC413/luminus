"use client";

import { useState, useMemo, useEffect } from "react";
import { CircleAlert, Mail, Megaphone } from "lucide-react";
import { AdminEmailLog } from "../../types";
import { InputField } from "@/components/ui/InputField";
import { SelectInput } from "@/components/ui/SelectInput";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { UnderlineTabs } from "@/components/ui/UnderlineTabs";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatShortTime, getPresetStartDate } from "../../utils";
import { AdminBadge, AdminCard, AdminPageHeader, AdminPageShell } from "../AdminDesignSystem";

import {
  renderWelcomeEmailHtml,
  renderPasswordResetEmailHtml,
  renderEmailChangeVerificationHtml,
  renderContactNotificationEmailHtml,
  renderEventRegistrationEmailHtml,
  renderSpecialistApprovedEmailHtml,
  SPECIALIST_APPROVED_EMAIL_SUBJECT,
  renderMecenasWelcomeEmailHtml,
  renderMecenasUpgradeEmailHtml,
  renderMembershipCanceledEmailHtml,
  renderMembershipSwitchAnnualEmailHtml,
  renderMembershipSwitchMonthlyEmailHtml,
  renderIntroSessionEmailHtml,
  getIntroSessionEmailSubject,
} from "@/lib/mails";

interface EmailLogsTabProps {
  emailLogs: AdminEmailLog[];
}

const templatesData = {
  welcome: {
    name: "Bienvenida a LUMINUS (Welcome Email)",
    subject: "¡Te damos la bienvenida a LUMINUS!",
    htmlBody: renderWelcomeEmailHtml("Usuario LUMINUS"),
  },
  recovery: {
    name: "Restablecer contraseña (Password Recovery)",
    subject: "Codigo de recuperacion de LUMINUS",
    htmlBody: renderPasswordResetEmailHtml("123456"),
  },
  emailChange: {
    name: "Confirmar Email (Email Change Verification)",
    subject: "Codigo para confirmar tu email de LUMINUS",
    htmlBody: renderEmailChangeVerificationHtml("654321"),
  },
  contact: {
    name: "Notificación de Contacto (Contact Request)",
    subject: "Nuevo mensaje de contacto de Gabriel Montenegro",
    htmlBody: renderContactNotificationEmailHtml({
      nombre: "Gabriel",
      apellido: "Montenegro",
      email: "gabrielmedcap@hotmail.com",
      telefono: "+54 9 11 2345-6789",
      motivo: "Consulta General / Especialistas",
      mensaje: "Hola, me gustaría recibir más información.",
    }),
  },
  eventRegistration: {
    name: "Confirmación de Inscripción a Evento (Event Registration)",
    subject: "[LUMINUS] Confirmación de inscripción: Sexualidad sin tabúes",
    htmlBody: renderEventRegistrationEmailHtml({
      firstName: "Gabriel",
      eventTitle: "Sexualidad sin tabúes: cuerpo, vínculos y comunicación",
      eventCoverUrl: "https://luminuslatam.com/images/placeholder-event.jpg",
      eventDate: "2026-09-19T18:00:00.000Z",
      timeText: "18:00 hs (GMT-3)",
      speakerName: "Dra. Sofía Martínez",
      youtubeUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      source: "web",
    }),
  },
  specialistApproved: {
    name: "Aprobación de Especialista (Specialist Approved)",
    subject: SPECIALIST_APPROVED_EMAIL_SUBJECT,
    htmlBody: renderSpecialistApprovedEmailHtml({
      name: "Sofía Martínez",
      title: "Lic. en Psicología",
      specialty: "Psicología Clínica",
      selectedAreas: ["Bienestar Emocional", "Mindfulness"],
      clinicName: "Espacio Calma",
      coursesCount: 2,
    }),
  },
  mecenasWelcome: {
    name: "Bienvenida Mecenas",
    subject: "¡Ya eres Mecenas de LUMINUS!",
    htmlBody: renderMecenasWelcomeEmailHtml({ name: "Gabriel", interval: "month" }),
  },
  mecenasUpgrade: {
    name: "Upgrade a Mecenas",
    subject: "Gracias por convertirte en Mecenas de LUMINUS",
    htmlBody: renderMecenasUpgradeEmailHtml({ name: "Gabriel", interval: "year" }),
  },
  membershipCanceled: {
    name: "Cancelación de Membresía",
    subject: "Confirmación de cancelación de membresía Mecenas",
    htmlBody: renderMembershipCanceledEmailHtml({
      name: "Gabriel",
      accessUntilDate: "15 de diciembre de 2026",
    }),
  },
  membershipSwitchAnnual: {
    name: "Cambio a Plan Anual",
    subject: "Cambio programado a Mecenas Anual",
    htmlBody: renderMembershipSwitchAnnualEmailHtml({
      name: "Gabriel",
      effectiveDate: "15 de diciembre de 2026",
    }),
  },
  membershipSwitchMonthly: {
    name: "Cambio a Plan Mensual",
    subject: "Cambio programado a Mecenas Mensual",
    htmlBody: renderMembershipSwitchMonthlyEmailHtml({
      name: "Gabriel",
      periodEndDate: "15 de diciembre de 2026",
    }),
  },
  introSessionRequested: {
    name: "Sesión Intro: Solicitud (Especialista)",
    subject: getIntroSessionEmailSubject({
      variant: "requested_specialist",
      recipientName: "Dra. Sofía Martínez",
      counterpartyName: "Gabriel",
      friendlyDate: "martes 18 de noviembre",
      startTime: "10:00",
      timezone: "America/Montevideo",
    }),
    htmlBody: renderIntroSessionEmailHtml({
      variant: "requested_specialist",
      recipientName: "Dra. Sofía Martínez",
      counterpartyName: "Gabriel",
      friendlyDate: "martes 18 de noviembre",
      startTime: "10:00",
      timezone: "America/Montevideo",
      note: "Me gustaría conversar sobre manejo del estrés.",
    }),
  },
  introSessionAccepted: {
    name: "Sesión Intro: Confirmada (Miembro)",
    subject: getIntroSessionEmailSubject({
      variant: "accepted_requester",
      recipientName: "Gabriel",
      counterpartyName: "Dra. Sofía Martínez",
      friendlyDate: "martes 18 de noviembre",
      startTime: "10:00",
      timezone: "America/Montevideo",
    }),
    htmlBody: renderIntroSessionEmailHtml({
      variant: "accepted_requester",
      recipientName: "Gabriel",
      counterpartyName: "Dra. Sofía Martínez",
      friendlyDate: "martes 18 de noviembre",
      startTime: "10:00",
      timezone: "America/Montevideo",
      meetingLink: "https://luminus.whereby.com/ejemplo-sala",
    }),
  },
};

type TemplateKey = keyof typeof templatesData;

export function EmailLogsTab({ emailLogs }: EmailLogsTabProps) {
  const [emailSubTab, setEmailSubTab] = useState<"historial" | "plantillas">("historial");
  const [emailSearch, setEmailSearch] = useState("");
  const [emailDatePreset, setEmailDatePreset] = useState("all");
  const [emailStartDate, setEmailStartDate] = useState("");
  const [emailEndDate, setEmailEndDate] = useState("");
  const [selectedEmailLogId, setSelectedEmailLogId] = useState<string>(emailLogs[0]?.id ?? "");
  const [selectedTemplate, setSelectedTemplate] = useState<TemplateKey>("welcome");
  const [showTraceModal, setShowTraceModal] = useState<boolean>(false);
  const [copiedLog, setCopiedLog] = useState<boolean>(false);
  const [htmlCache, setHtmlCache] = useState<Record<string, string | null>>({});
  const [loadingHtmlId, setLoadingHtmlId] = useState<string | null>(null);

  const filteredEmailLogs = useMemo(() => {
    return emailLogs.filter((log) => {
      // 1. Text filter
      if (emailSearch.trim()) {
        const query = emailSearch.trim().toLowerCase();
        const matchRecipient = log.recipient.toLowerCase().includes(query);
        const matchSubject = log.subject.toLowerCase().includes(query);
        if (!matchRecipient && !matchSubject) return false;
      }

      // 2. Date filter
      const createdAt = new Date(log.createdAt);
      if (emailDatePreset !== "all") {
        if (emailDatePreset === "custom") {
          if (emailStartDate) {
            const start = new Date(emailStartDate);
            start.setHours(0, 0, 0, 0);
            if (createdAt < start) return false;
          }
          if (emailEndDate) {
            const end = new Date(emailEndDate);
            end.setHours(23, 59, 59, 999);
            if (createdAt > end) return false;
          }
        } else {
          const startDate = getPresetStartDate(emailDatePreset);
          if (startDate && createdAt < startDate) return false;
        }
      }

      return true;
    });
  }, [emailLogs, emailSearch, emailDatePreset, emailStartDate, emailEndDate]);

  const selectedEmailLog = emailLogs.find((log) => log.id === selectedEmailLogId) ?? filteredEmailLogs[0] ?? null;

  useEffect(() => {
    const targetId = selectedEmailLog?.id;
    if (!targetId) return;
    if (selectedEmailLog.htmlBody) return;
    if (Object.prototype.hasOwnProperty.call(htmlCache, targetId)) return;

    let cancelled = false;
    setLoadingHtmlId(targetId);

    fetch(`/api/admin/emails/${targetId}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) return null;
        const data = await res.json();
        return typeof data.htmlBody === "string" ? data.htmlBody : null;
      })
      .then((html) => {
        if (!cancelled) {
          setHtmlCache((prev) => ({ ...prev, [targetId]: html }));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setHtmlCache((prev) => ({ ...prev, [targetId]: null }));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingHtmlId((prev) => (prev === targetId ? null : prev));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedEmailLog?.id, selectedEmailLog?.htmlBody, htmlCache]);

  const resolvedHtmlBody = selectedEmailLog
    ? selectedEmailLog.htmlBody || htmlCache[selectedEmailLog.id] || ""
    : "";

  const hasActiveFilters =
    emailSearch !== "" ||
    emailDatePreset !== "all" ||
    emailStartDate !== "" ||
    emailEndDate !== "";

  // Parse metadata if present
  const parsedMetadata = useMemo(() => {
    if (!selectedEmailLog?.metadata) return null;
    try {
      return JSON.parse(selectedEmailLog.metadata);
    } catch {
      return null;
    }
  }, [selectedEmailLog]);

  return (
    <AdminPageShell mode="split">
      <AdminPageHeader
        title="Correos enviados"
        actions={
          <a
            href="/admin/email-marketing"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-slate-900 hover:bg-black text-white text-label font-semibold transition-colors"
          >
            <Megaphone className="w-4 h-4" />
            <span>Estudio de Email Marketing</span>
          </a>
        }
      />

      <UnderlineTabs
        tabs={[
          { id: "historial", label: "Historial de Envíos" },
          { id: "plantillas", label: "Plantillas" },
        ]}
        activeTab={emailSubTab}
        onChange={(next) => setEmailSubTab(next)}
      />

      {emailSubTab === "historial" ? (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(340px,1fr)_1.45fr] gap-5 items-stretch flex-1 min-h-0">
          {/* Left side list with integrated filters */}
          <AdminCard className="flex flex-col min-w-0 h-full overflow-hidden">
            <div className="p-3.5 border-b border-slate-200/80 bg-white flex flex-wrap items-center gap-2.5 shrink-0">
              <div className="flex-1 min-w-44">
                <InputField
                  placeholder="Buscar correo o asunto"
                  value={emailSearch}
                  onChange={(e) => setEmailSearch(e.target.value)}
                  className="!h-10"
                />
              </div>

              <div className="min-w-36">
                <SelectInput
                  value={emailDatePreset}
                  onSelect={(value) => setEmailDatePreset(value)}
                  options={[
                    { value: "all", label: "Todo el historial" },
                    { value: "today", label: "Hoy" },
                    { value: "7days", label: "Últimos 7 días" },
                    { value: "30days", label: "Últimos 30 días" },
                    { value: "custom", label: "Rango" },
                  ]}
                  className="!h-10 text-xs"
                />
              </div>

              {hasActiveFilters && (
                <Button
                  type="button"
                  variant="soft"
                  size="sm"
                  onClick={() => {
                    setEmailSearch("");
                    setEmailDatePreset("all");
                    setEmailStartDate("");
                    setEmailEndDate("");
                  }}
                >
                  Limpiar
                </Button>
              )}

              {emailDatePreset === "custom" && (
                <div className="w-full grid grid-cols-2 gap-2">
                  <InputField
                    type="date"
                    value={emailStartDate}
                    onChange={(e) => setEmailStartDate(e.target.value)}
                    className="!h-9"
                  />
                  <InputField
                    type="date"
                    value={emailEndDate}
                    onChange={(e) => setEmailEndDate(e.target.value)}
                    className="!h-9"
                  />
                </div>
              )}
            </div>

            <div className="border-b border-slate-200/80 bg-slate-50/80 px-4 py-2.5 text-meta font-jakarta font-bold uppercase tracking-wider text-slate-500 grid grid-cols-[150px_minmax(0,1fr)_125px] items-center gap-3 shrink-0">
              <span>Destinatario</span>
              <span>Asunto</span>
              <span className="text-right">Fecha</span>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 min-h-0">
              {filteredEmailLogs.length === 0 ? (
                <EmptyState
                  icon={<Mail className="w-5 h-5" />}
                  title="Sin correos enviados"
                />
              ) : (
                filteredEmailLogs.map((log) => {
                  const active = log.id === selectedEmailLog?.id;
                  const isRealSuccess = Boolean(log.messageId);
                  const isLocalPreview = log.status === "LOCAL_PREVIEW";
                  const isFailed = log.status === "FAILED" || (!isRealSuccess && !isLocalPreview);

                  const dotColorClass = isLocalPreview
                    ? "bg-amber-500"
                    : isFailed
                    ? "bg-rose-500"
                    : "bg-emerald-500";

                  return (
                    <button
                      key={log.id}
                      type="button"
                      onClick={() => setSelectedEmailLogId(log.id)}
                      className={`grid w-full grid-cols-[150px_minmax(0,1fr)_125px] items-center gap-3 px-4 py-3 text-left transition-colors outline-none border-none cursor-pointer ${
                        active ? "bg-slate-100" : "bg-white hover:bg-slate-50"
                      }`}
                    >
                      <span className="truncate font-semibold text-slate-900 text-label flex items-center gap-2 min-w-0">
                        <span className={`w-2 h-2 rounded-full ${dotColorClass} shrink-0`} />
                        <span className="truncate">{log.recipient}</span>
                      </span>
                      <span className="truncate text-slate-600 text-label font-normal min-w-0">{log.subject}</span>
                      <span className="text-slate-500 text-meta font-mono text-right shrink-0 whitespace-nowrap">
                        {formatShortTime(log.createdAt)}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </AdminCard>

          {/* HTML Email Reader side-panel */}
          {selectedEmailLog ? (
            <AdminCard className="flex flex-col min-w-0 h-full overflow-hidden">
              <div className="border-b border-slate-200/80 p-5 shrink-0 bg-white flex flex-col gap-2">
                <h2 className="text-title-section text-slate-900 leading-tight">
                  {selectedEmailLog.subject}
                </h2>

                <div className="flex items-center justify-between gap-4 text-meta text-slate-500">
                  <p className="truncate">
                    <span className="font-semibold text-slate-700">Para:</span> {selectedEmailLog.recipient}
                  </p>
                  <p className="shrink-0">
                    {formatShortTime(selectedEmailLog.createdAt)}
                  </p>
                </div>

                <div className="flex items-center gap-3 pt-0.5">
                  {selectedEmailLog.status === "FAILED" || (!selectedEmailLog.messageId && selectedEmailLog.status !== "LOCAL_PREVIEW") ? (
                    <AdminBadge variant="danger">Fallo de Envío</AdminBadge>
                  ) : selectedEmailLog.status === "LOCAL_PREVIEW" ? (
                    <AdminBadge variant="warning">Preview Local</AdminBadge>
                  ) : (
                    <AdminBadge variant="success">AWS SES Enviado</AdminBadge>
                  )}

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowTraceModal(true)}
                  >
                    Ver log
                  </Button>
                </div>
              </div>

              <div className="flex-1 bg-slate-50 p-4 overflow-hidden flex flex-col min-h-0">
                {loadingHtmlId === selectedEmailLog.id ? (
                  <div className="w-full h-full border border-slate-200 rounded-xl bg-white p-6 space-y-3">
                    <Skeleton className="h-6 w-2/3" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-5/6" />
                    <Skeleton className="h-32 w-full" />
                  </div>
                ) : (
                  <iframe
                    title="Visualización de Mail"
                    srcDoc={resolvedHtmlBody || `<div style="font-family: system-ui, -apple-system, sans-serif; padding: 40px 20px; text-align: center; color: #64748b; background-color: #ffffff;"><h3 style="margin: 0 0 8px 0; color: #1e293b; font-size: 16px;">Vista previa no disponible</h3><p style="margin: 0; font-size: 13px;">El cuerpo de este correo no fue almacenado.</p></div>`}
                    className="w-full h-full border border-slate-200 rounded-xl bg-white flex-1"
                    sandbox="allow-same-origin"
                  />
                )}
              </div>

              {showTraceModal && (() => {
                const rawLogText = parsedMetadata?.rawLog || [
                  `=== LOG TÉCNICO DE ENVÍO LUMINUS ===`,
                  `[LOG ID]:           ${selectedEmailLog.id}`,
                  `[TIMESTAMP]:        ${selectedEmailLog.createdAt}`,
                  `[DESTINATARIO(S)]:  ${selectedEmailLog.recipient}`,
                  `[ASUNTO]:           ${selectedEmailLog.subject}`,
                  `[REGION AWS]:       ${parsedMetadata?.region || "us-east-1"}`,
                  `[CONFIG SET]:       ${parsedMetadata?.configurationSet || "Ninguno"}`,
                  `[ESTADO REGISTRADO]: ${selectedEmailLog.status || "SIN_ESTADO"}`,
                  `[MESSAGE ID AWS]:   ${selectedEmailLog.messageId || "N/A (No generado / fallo en llamada)"}`,
                  `[DETALLE DE ERROR]: ${selectedEmailLog.errorDetails || "Ninguno"}`,
                  `====================================`,
                ].join("\n");

                const isRealSuccess = Boolean(selectedEmailLog.messageId);
                const isLocalPreview = selectedEmailLog.status === "LOCAL_PREVIEW";
                const isFailed = selectedEmailLog.status === "FAILED" || (!isRealSuccess && !isLocalPreview);

                return (
                  <Modal
                    isOpen={showTraceModal}
                    onClose={() => setShowTraceModal(false)}
                    maxWidth="680px"
                    title={
                      <div className="flex flex-wrap items-center gap-2">
                        <span>Log del Correo</span>
                        {isLocalPreview ? (
                          <AdminBadge variant="warning">Preview Local</AdminBadge>
                        ) : isFailed ? (
                          <AdminBadge variant="danger">Sin Confirmación AWS</AdminBadge>
                        ) : (
                          <AdminBadge variant="success">AWS SES Enviado</AdminBadge>
                        )}
                      </div>
                    }
                    subtitle={<span className="font-mono text-meta">ID: {selectedEmailLog.id}</span>}
                    footer={
                      <div className="w-full flex items-center justify-between gap-3">
                        <Button
                          type="button"
                          variant="secondary"
                          size="md"
                          onClick={() => {
                            navigator.clipboard.writeText(rawLogText);
                            setCopiedLog(true);
                            setTimeout(() => setCopiedLog(false), 2000);
                          }}
                        >
                          {copiedLog ? "Copiado" : "Copiar Log"}
                        </Button>

                        <Button
                          type="button"
                          variant="primary"
                          size="md"
                          onClick={() => setShowTraceModal(false)}
                        >
                          Cerrar
                        </Button>
                      </div>
                    }
                  >
                    <div className="space-y-4 text-left">
                      <div className="bg-slate-900 rounded-xl p-4 border border-slate-800 space-y-2">
                        <span className="text-meta font-mono text-emerald-400 font-bold uppercase tracking-wider block">
                          Log Técnico
                        </span>
                        <pre className="text-meta font-mono text-emerald-300 bg-slate-950 p-3 rounded-lg border border-slate-800/80 whitespace-pre-wrap break-all overflow-x-auto select-all leading-relaxed">
                          {rawLogText}
                        </pre>
                      </div>

                      <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 space-y-2.5">
                        <h4 className="text-meta font-jakarta font-bold text-slate-600 uppercase tracking-wider">
                          AWS SES
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-label">
                          <div>
                            <span className="text-slate-400 block">Message ID:</span>
                            <span className="font-mono font-medium text-slate-800 break-all">
                              {selectedEmailLog.messageId || "N/A"}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 block">Remitente:</span>
                            <span className="font-medium text-slate-800 break-all">
                              {parsedMetadata?.sender || "LUMINUS LATAM"}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 block">Región:</span>
                            <span className="font-medium text-slate-800">{parsedMetadata?.region || "us-east-1"}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 block">ConfigurationSet:</span>
                            <span className="font-medium text-slate-800">{parsedMetadata?.configurationSet || "Ninguno"}</span>
                          </div>
                        </div>
                      </div>

                      {(selectedEmailLog.status === "FAILED" || selectedEmailLog.errorDetails) && (
                        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 space-y-1.5">
                          <div className="flex items-center gap-2 text-rose-800 font-semibold text-label">
                            <CircleAlert className="w-4 h-4" />
                            <span>Detalle del Error</span>
                          </div>
                          <pre className="text-meta font-mono bg-white p-3 rounded-lg border border-rose-200 text-rose-900 whitespace-pre-wrap break-all overflow-x-auto">
                            {selectedEmailLog.errorDetails || "Error indeterminado durante la llamada a AWS SES."}
                          </pre>
                        </div>
                      )}
                    </div>
                  </Modal>
                );
              })()}
            </AdminCard>
          ) : (
            <AdminCard className="hidden lg:flex items-center justify-center p-8 h-full">
              <EmptyState
                icon={<Mail className="w-5 h-5" />}
                title="Selecciona un correo"
              />
            </AdminCard>
          )}
        </div>
      ) : (
        /* Templates Preview Sub-tab */
        <div className="grid grid-cols-1 lg:grid-cols-[280px_minmax(0,1fr)] gap-5 items-stretch flex-1 min-h-0">
          <AdminCard className="flex flex-col min-w-0 h-full overflow-hidden">
            <div className="border-b border-slate-200/80 bg-slate-50/80 px-4 py-2.5 text-meta font-jakarta font-bold uppercase tracking-wider text-slate-500 shrink-0">
              Plantillas
            </div>
            <div className="flex flex-col p-2 gap-1 bg-white flex-1 overflow-y-auto min-h-0">
              {(Object.entries(templatesData) as [TemplateKey, (typeof templatesData)[TemplateKey]][]).map(
                ([key, tpl]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedTemplate(key)}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl text-label font-semibold transition-colors cursor-pointer border-none outline-none ${
                      selectedTemplate === key
                        ? "bg-slate-900 text-white"
                        : "bg-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                  >
                    {tpl.name}
                  </button>
                )
              )}
            </div>
          </AdminCard>

          <AdminCard className="flex flex-col min-w-0 h-full overflow-hidden">
            <div className="border-b border-slate-200/80 p-5 shrink-0 bg-white">
              <h2 className="text-title-section text-slate-900">
                {templatesData[selectedTemplate].name}
              </h2>
              <p className="text-meta text-slate-500 mt-1">
                Asunto: {templatesData[selectedTemplate].subject}
              </p>
            </div>
            <div className="flex-1 bg-slate-50 p-4 overflow-hidden flex flex-col min-h-0">
              <iframe
                title="Vista Previa de Plantilla"
                srcDoc={templatesData[selectedTemplate].htmlBody}
                className="w-full h-full border border-slate-200 rounded-xl bg-white flex-1"
                sandbox="allow-same-origin"
              />
            </div>
          </AdminCard>
        </div>
      )}
    </AdminPageShell>
  );
}
