"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { Link2, Pause, Play, RefreshCw, Send } from "lucide-react";
import { BackButton, Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { SearchBar } from "@/components/ui/SearchBar";
import { SelectInput } from "@/components/ui/SelectInput";
import { Skeleton } from "@/components/ui/Skeleton";
import { UnderlineTabs } from "@/components/ui/UnderlineTabs";
import { parseJsonResponse } from "@/lib/marketing/htmlTransport";
import {
  CampaignMetricsSummary,
  CampaignSendLogDTO,
  MarketingCampaignDTO,
  MarketingCampaignStatus,
} from "@/lib/marketing/types";
import {
  AdminBadge,
  AdminBadgeVariant,
  AdminCard,
} from "../../components/AdminDesignSystem";
import { useAdminFeedback } from "../../components/AdminFeedbackProvider";

interface CampaignAnalyticsAndSendProps {
  campaigns: MarketingCampaignDTO[];
  initialCampaignId?: string;
  onCampaignUpdated: () => void;
  onBack?: () => void;
}

function formatCampaignStatus(status: MarketingCampaignStatus): string {
  if (status === "COMPLETED") return "Enviada";
  if (status === "SENDING") return "Enviando";
  if (status === "PAUSED") return "Pausada";
  return "Borrador";
}

function formatDeliveryLogBadge(status?: string | null): {
  label: string;
  variant: AdminBadgeVariant;
} {
  const normalized = (status || "SENT").toUpperCase();
  if (normalized === "BOUNCED") return { label: "Rebotado", variant: "danger" };
  if (normalized === "COMPLAINT") return { label: "Reportado", variant: "danger" };
  if (normalized === "FAILED") return { label: "Con error", variant: "danger" };
  if (normalized === "DELIVERED") return { label: "Entregado", variant: "success" };
  return { label: "Enviado", variant: "success" };
}

export function CampaignAnalyticsAndSend({
  campaigns,
  initialCampaignId,
  onCampaignUpdated,
  onBack,
}: CampaignAnalyticsAndSendProps) {
  const { notify, confirm } = useAdminFeedback();
  const [selectedId, setSelectedId] = useState<string>(
    initialCampaignId || campaigns[0]?.id || ""
  );
  const [detailTab, setDetailTab] = useState<"logs" | "links">("logs");

  useEffect(() => {
    if (initialCampaignId) setSelectedId(initialCampaignId);
    else if (!selectedId && campaigns[0]?.id) setSelectedId(campaigns[0].id);
  }, [initialCampaignId, campaigns, selectedId]);

  const [metrics, setMetrics] = useState<CampaignMetricsSummary | null>(null);
  const [logs, setLogs] = useState<CampaignSendLogDTO[]>([]);
  const [logSearch, setLogSearch] = useState("");
  const [loadingStats, setLoadingStats] = useState(false);

  const [preflight, setPreflight] = useState<{
    totalEligible: number;
    pendingCount: number;
    alreadySentCount?: number;
  } | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [progress, setProgress] = useState<{
    sent: number;
    failed: number;
    total: number;
    remaining: number;
    lastEmail?: string;
    lastStatus?: "SUCCESS" | "FAILED";
    startedAt?: number;
    initialRemaining?: number;
  } | null>(null);
  const pauseRequestedRef = useRef(false);

  const loadAnalytics = useCallback(async () => {
    if (!selectedId) return;
    setLoadingStats(true);
    try {
      const qs = new URLSearchParams({
        campaignId: selectedId,
        ...(logSearch.trim() ? { search: logSearch.trim() } : {}),
      });
      const [statsRes, preRes] = await Promise.all([
        fetch(`/api/admin/email-marketing/campaigns?${qs.toString()}`, { cache: "no-store" }),
        fetch(`/api/admin/email-marketing/send-batch?campaignId=${selectedId}`, {
          cache: "no-store",
        }),
      ]);
      if (statsRes.ok) {
        const data = await statsRes.json();
        setMetrics(data.metrics || null);
        setLogs(data.logs || []);
      }
      if (preRes.ok) {
        const pData = await preRes.json();
        setPreflight({
          totalEligible: pData.totalEligible ?? 0,
          pendingCount: pData.pendingCount ?? 0,
        });
      }
    } finally {
      setLoadingStats(false);
    }
  }, [selectedId, logSearch]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadAnalytics();
    }, 180);
    return () => clearTimeout(t);
  }, [loadAnalytics]);

  const handleStartResumableSend = async () => {
    if (!selectedId) return;
    const cmp = campaigns.find((c) => c.id === selectedId);
    if (!cmp) return;

    const pendingCount = preflight?.pendingCount ?? 0;
    const recipientText =
      pendingCount === 1
        ? "1 destinatario pendiente"
        : `${pendingCount.toLocaleString()} destinatarios pendientes`;

    const confirmed = await confirm({
      title: "Iniciar envío de campaña",
      message: `¿Iniciar el envío de "${cmp.subject}" a ${recipientText}?`,
      confirmLabel: "Iniciar envío",
      variant: "warning",
    });
    if (!confirmed) {
      return;
    }

    pauseRequestedRef.current = false;
    setIsSending(true);
    const startedAt = Date.now();
    const initialRemaining = preflight?.pendingCount ?? 0;
    const initialTotal = preflight?.totalEligible ?? initialRemaining;
    const initialSent = preflight?.alreadySentCount ?? 0;

    setProgress({
      sent: initialSent,
      failed: 0,
      total: initialTotal,
      remaining: initialRemaining,
      startedAt,
      initialRemaining,
    });

    try {
      let keepGoing = true;
      while (keepGoing && !pauseRequestedRef.current) {
        const res = await fetch("/api/admin/email-marketing/send-batch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ campaignId: selectedId, batchSize: 25, stream: true }),
        });

        const contentType = res.headers.get("content-type") || "";
        if (
          res.ok &&
          res.body &&
          (contentType.includes("text/event-stream") || contentType.includes("ndjson"))
        ) {
          const isSse = contentType.includes("text/event-stream");
          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buffer = "";
          let batchDone: any = null;
          let streamError: string | null = null;

          const processPayload = (rawJson: string) => {
            if (!rawJson.trim()) return;
            const ev = JSON.parse(rawJson);
            if (ev.type === "progress") {
              setProgress({
                sent: ev.sentCount,
                failed: ev.failedCount,
                total: ev.totalRecipients,
                remaining: ev.remaining,
                lastEmail: ev.lastEmail,
                lastStatus: ev.lastStatus,
                startedAt,
                initialRemaining,
              });
            } else if (ev.type === "done") {
              batchDone = ev;
            } else if (ev.type === "error") {
              streamError = ev.error || "Error durante el envío.";
            }
          };

          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });

            if (isSse) {
              const frames = buffer.split(/\r?\n\r?\n/);
              buffer = frames.pop() ?? "";
              for (const frame of frames) {
                for (const line of frame.split(/\r?\n/)) {
                  if (line.startsWith("data:")) {
                    processPayload(line.slice(5));
                  }
                }
              }
            } else {
              const lines = buffer.split("\n");
              buffer = lines.pop() ?? "";
              for (const line of lines) {
                processPayload(line);
              }
            }
          }

          if (streamError || !batchDone?.success) {
            notify({
              type: "error",
              title: "Error en envío",
              message: streamError || "Error durante el envío.",
            });
            break;
          }

          setProgress((prev) => ({
            sent: batchDone.sentCount,
            failed: batchDone.failedCount,
            total: batchDone.totalRecipients,
            remaining: batchDone.remaining,
            lastEmail: prev?.lastEmail,
            lastStatus: prev?.lastStatus,
            startedAt,
            initialRemaining,
          }));

          await loadAnalytics();

          if (batchDone.status === "COMPLETED" || batchDone.remaining === 0) {
            keepGoing = false;
            notify({
              type: "success",
              title: "Envío completado",
              message: `${batchDone.sentCount} enviados · ${batchDone.failedCount} con error.`,
            });
          }
          continue;
        }

        const data = await parseJsonResponse<any>(res);
        if (!res.ok || !data.success) {
          notify({
            type: "error",
            title: "Error en envío",
            message: data.error || "No se pudo completar el lote de envío.",
          });
          break;
        }
        setProgress({
          sent: data.sentCount,
          failed: data.failedCount,
          total: data.totalRecipients,
          remaining: data.remaining,
          startedAt,
          initialRemaining,
        });
        if (data.status === "COMPLETED" || data.remaining === 0) {
          keepGoing = false;
          notify({
            type: "success",
            title: "Envío completado",
            message: `${data.sentCount} enviados · ${data.failedCount} con error.`,
          });
        }
      }

      if (pauseRequestedRef.current) {
        await fetch("/api/admin/email-marketing/send-batch", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ campaignId: selectedId, status: "PAUSED" }),
        });
        notify({
          type: "info",
          title: "Envío pausado",
          message: "Puedes reanudarlo en cualquier momento sin duplicar correos.",
        });
      }

      await loadAnalytics();
      onCampaignUpdated();
    } finally {
      setIsSending(false);
    }
  };

  const hasTopLinks = Boolean(metrics && metrics.topLinks.length > 0);
  const pendingCount = preflight?.pendingCount ?? 0;
  const selectedCampaign = campaigns.find((c) => c.id === selectedId) || null;

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {onBack && <BackButton onClick={onBack} title="Volver a campañas" />}
          <h1 className="text-title-page text-slate-900 truncate max-w-lg">
            {selectedCampaign ? selectedCampaign.subject : "Métricas de campaña"}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!onBack && (
            <div className="w-full sm:w-80">
              <SelectInput
                value={selectedId}
                placeholder="Seleccionar campaña"
                options={campaigns.map((c) => ({
                  value: c.id,
                  label: `${c.subject} · ${formatCampaignStatus(c.status)}`,
                }))}
                onSelect={(v) => {
                  setSelectedId(v);
                  setDetailTab("logs");
                }}
              />
            </div>
          )}

          {!isSending ? (
            <Button
              type="button"
              variant="primary"
              size="md"
              disabled={!selectedId || pendingCount === 0}
              onClick={handleStartResumableSend}
              className="gap-1.5"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>
                {pendingCount > 0
                  ? `Enviar a ${pendingCount.toLocaleString()} ${
                      pendingCount === 1 ? "destinatario" : "destinatarios"
                    }`
                  : "Sin pendientes"}
              </span>
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => {
                pauseRequestedRef.current = true;
              }}
              className="gap-1.5"
            >
              <Pause className="w-3.5 h-3.5" />
              <span>Pausar envío</span>
            </Button>
          )}
        </div>
      </header>

      {progress &&
        (() => {
          const processedTotal = Math.max(0, progress.total - progress.remaining);
          const percent =
            progress.total > 0
              ? Math.min(100, Math.round((processedTotal / progress.total) * 100))
              : 0;
          return (
            <AdminCard className="p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-label text-slate-900">
                <span className="font-semibold">Progreso de envío · {percent}%</span>
                <span className="tabular-nums text-slate-600 font-normal">
                  {progress.sent.toLocaleString()} de {progress.total.toLocaleString()} enviados ·{" "}
                  {progress.failed} con error · {progress.remaining.toLocaleString()} pendientes
                </span>
              </div>
              <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-slate-900 transition-all duration-150"
                  style={{ width: `${percent}%` }}
                />
              </div>
              {(progress.lastEmail || progress.remaining > 0) && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-meta text-slate-500">
                  <span className="truncate max-w-md">
                    {progress.lastEmail ? (
                      <>
                        Último: <span className="text-slate-800">{progress.lastEmail}</span> ·{" "}
                        <span
                          className={
                            progress.lastStatus === "FAILED"
                              ? "text-rose-600 font-semibold"
                              : "text-emerald-700 font-semibold"
                          }
                        >
                          {progress.lastStatus === "FAILED" ? "con error" : "enviado"}
                        </span>
                      </>
                    ) : (
                      "Preparando envío..."
                    )}
                  </span>
                  {progress.startedAt &&
                    progress.initialRemaining &&
                    progress.remaining > 0 &&
                    (() => {
                      const elapsedSec = Math.max(1, (Date.now() - progress.startedAt) / 1000);
                      const processedNow = Math.max(
                        0,
                        progress.initialRemaining - progress.remaining
                      );
                      if (processedNow < 2) return null;
                      const rate = processedNow / elapsedSec;
                      const etaSec = Math.round(progress.remaining / rate);
                      const etaLabel =
                        etaSec >= 60
                          ? `${Math.floor(etaSec / 60)}m ${etaSec % 60}s`
                          : `${etaSec}s`;
                      return (
                        <span className="tabular-nums text-slate-500">
                          {rate.toFixed(1)} por segundo · {etaLabel} restantes
                        </span>
                      );
                    })()}
                </div>
              )}
            </AdminCard>
          );
        })()}

      {metrics && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <AdminCard className="p-4">
            <div className="text-meta font-jakarta font-bold uppercase tracking-wider text-slate-500">
              Enviados
            </div>
            <div className="mt-1.5 text-title-page text-slate-900 tabular-nums">
              {metrics.totalSent.toLocaleString()}
            </div>
          </AdminCard>

          <AdminCard className="p-4">
            <div className="text-meta font-jakarta font-bold uppercase tracking-wider text-slate-500">
              Entregados
            </div>
            <div className="mt-1.5 text-title-page text-slate-900 tabular-nums">
              {metrics.delivered.toLocaleString()}
            </div>
            <div className="mt-1 text-meta text-slate-500 tabular-nums">
              {metrics.deliveryRate}% de entrega
            </div>
          </AdminCard>

          <AdminCard className="p-4">
            <div className="text-meta font-jakarta font-bold uppercase tracking-wider text-slate-500">
              Aperturas únicas
            </div>
            <div className="mt-1.5 text-title-page text-slate-900 tabular-nums">
              {metrics.uniqueOpens.toLocaleString()}
            </div>
            <div className="mt-1 text-meta text-slate-500 tabular-nums">
              {metrics.openRate}% de apertura
            </div>
          </AdminCard>

          <AdminCard className="p-4">
            <div className="text-meta font-jakarta font-bold uppercase tracking-wider text-slate-500">
              Clics únicos
            </div>
            <div className="mt-1.5 text-title-page text-slate-900 tabular-nums">
              {metrics.uniqueClicks.toLocaleString()}
            </div>
            <div className="mt-1 text-meta text-slate-500 tabular-nums">
              {metrics.clickRate}% de clics
            </div>
          </AdminCard>

          <AdminCard className="p-4">
            <div className="text-meta font-jakarta font-bold uppercase tracking-wider text-slate-500">
              Rebotes y bajas
            </div>
            <div className="mt-1.5 text-title-page text-slate-900 tabular-nums">
              {(metrics.bounced + metrics.complained).toLocaleString()}
            </div>
            <div className="mt-1 text-meta text-slate-500 tabular-nums">
              {metrics.bounceRate}% de rebote
            </div>
          </AdminCard>
        </div>
      )}

      <AdminCard>
        {hasTopLinks && (
          <div className="px-5 pt-3 bg-white">
            <UnderlineTabs
              tabs={[
                { id: "logs", label: "Historial de entregas" },
                { id: "links", label: "Enlaces con clics" },
              ]}
              activeTab={detailTab}
              onChange={setDetailTab}
            />
          </div>
        )}

        {detailTab === "links" && hasTopLinks && metrics ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-label text-slate-700">
              <thead className="bg-slate-50/80 text-slate-500 uppercase text-meta font-jakarta font-bold tracking-wider border-b border-slate-200/80">
                <tr>
                  <th className="px-5 py-3">Enlace</th>
                  <th className="px-5 py-3 text-right">Clics</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {metrics.topLinks.map((link) => (
                  <tr key={link.url} className="hover:bg-slate-50 transition-colors">
                    <td className="px-5 py-3.5 text-slate-800 max-w-xl truncate">
                      <span className="inline-flex items-center gap-2">
                        <Link2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{link.url}</span>
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap tabular-nums">
                      <AdminBadge variant="neutral">
                        {link.clicks.toLocaleString()}{" "}
                        {link.clicks === 1 ? "clic" : "clics"}
                      </AdminBadge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <>
            <div className="p-4 border-b border-slate-200/80 bg-white flex flex-wrap items-center justify-between gap-3">
              <div className="w-full sm:w-72">
                <SearchBar
                  value={logSearch}
                  onChange={setLogSearch}
                  placeholder="Buscar destinatario"
                />
              </div>

              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={loadAnalytics}
                disabled={loadingStats}
                className="gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingStats ? "animate-spin" : ""}`} />
                <span>Actualizar</span>
              </Button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-label text-slate-700">
                <thead className="bg-slate-50/80 text-slate-500 uppercase text-meta font-jakarta font-bold tracking-wider border-b border-slate-200/80">
                  <tr>
                    <th className="px-5 py-3">Destinatario</th>
                    <th className="px-5 py-3">Estado</th>
                    <th className="px-5 py-3">Aperturas</th>
                    <th className="px-5 py-3">Clics</th>
                    <th className="px-5 py-3 text-right">Fecha</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loadingStats && logs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-4">
                        <div className="space-y-2.5">
                          <Skeleton className="h-10 w-full" />
                          <Skeleton className="h-10 w-full" />
                          <Skeleton className="h-10 w-full" />
                        </div>
                      </td>
                    </tr>
                  ) : logs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-6">
                        <EmptyState
                          icon={<Send className="w-5 h-5" />}
                          title="Sin envíos registrados"
                        />
                      </td>
                    </tr>
                  ) : (
                    logs.map((l) => {
                      const badge = formatDeliveryLogBadge(l.status);
                      return (
                        <tr key={l.id} className="hover:bg-slate-50 transition-colors">
                          <td className="px-5 py-3.5 font-medium text-slate-900">{l.recipient}</td>
                          <td className="px-5 py-3.5">
                            <AdminBadge variant={badge.variant}>{badge.label}</AdminBadge>
                          </td>
                          <td className="px-5 py-3.5 tabular-nums text-slate-700">
                            {l.openCount > 0 ? l.openCount.toLocaleString() : "—"}
                          </td>
                          <td className="px-5 py-3.5 tabular-nums text-slate-700">
                            {l.clickCount > 0 ? l.clickCount.toLocaleString() : "—"}
                          </td>
                          <td className="px-5 py-3.5 text-right text-meta text-slate-500 whitespace-nowrap tabular-nums">
                            {new Date(l.createdAt).toLocaleString("es-AR", {
                              day: "2-digit",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </AdminCard>
    </div>
  );
}
