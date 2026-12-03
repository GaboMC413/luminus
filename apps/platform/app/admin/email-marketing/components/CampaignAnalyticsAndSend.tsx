"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  BarChart3,
  Pause,
  Play,
  RefreshCw,
  Search,
  Send,
} from "lucide-react";
import SelectInput from "@/components/ui/SelectInput";
import { parseJsonResponse } from "@/lib/marketing/htmlTransport";
import { useAdminFeedback } from "../../components/AdminFeedbackProvider";
import {
  CampaignMetricsSummary,
  CampaignSendLogDTO,
  MarketingCampaignDTO,
} from "@/lib/marketing/types";

interface CampaignAnalyticsAndSendProps {
  campaigns: MarketingCampaignDTO[];
  initialCampaignId?: string;
  onCampaignUpdated: () => void;
}

export function CampaignAnalyticsAndSend({
  campaigns,
  initialCampaignId,
  onCampaignUpdated,
}: CampaignAnalyticsAndSendProps) {
  const { notify, confirm } = useAdminFeedback();
  const [selectedId, setSelectedId] = useState<string>(
    initialCampaignId || campaigns[0]?.id || ""
  );

  useEffect(() => {
    if (initialCampaignId) setSelectedId(initialCampaignId);
    else if (!selectedId && campaigns[0]?.id) setSelectedId(campaigns[0].id);
  }, [initialCampaignId, campaigns, selectedId]);

  const [metrics, setMetrics] = useState<CampaignMetricsSummary | null>(null);
  const [logs, setLogs] = useState<CampaignSendLogDTO[]>([]);
  const [logSearch, setLogSearch] = useState("");
  const [loadingStats, setLoadingStats] = useState(false);

  // Chunked batch send state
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
        fetch(`/api/admin/email-marketing/send-batch?campaignId=${selectedId}`, { cache: "no-store" }),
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
    const t = setTimeout(loadAnalytics, 180);
    return () => clearTimeout(t);
  }, [loadAnalytics]);

  const handleStartResumableSend = async () => {
    if (!selectedId) return;
    const cmp = campaigns.find((c) => c.id === selectedId);
    if (!cmp) return;

    const confirmed = await confirm({
      title: "Iniciar envío masivo",
      message: `¿Iniciar envío por lotes de "${cmp.subject}" a ${preflight?.pendingCount ?? "..."} destinatarios pendientes vía AWS SES?`,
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
        if (res.ok && res.body && (contentType.includes("text/event-stream") || contentType.includes("ndjson"))) {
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
              message: `${batchDone.sentCount} enviados, ${batchDone.failedCount} fallidos.`,
            });
          }
          continue;
        }

        const data = await parseJsonResponse<any>(res);
        if (!res.ok || !data.success) {
          notify({
            type: "error",
            title: "Error en envío por lotes",
            message: data.error || "Error durante el envío del lote.",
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
            message: `${data.sentCount} enviados, ${data.failedCount} fallidos.`,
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

  return (
    <div className="space-y-6">
      {/* Campaign Selector & Chunked Sender */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Send className="w-5 h-5 text-emerald-600" /> Envío Resumible & Métricas Reales
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Envío en tiempo real al ritmo permitido por AWS SES (~11/s), con pausa y reanudación sin duplicados.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <SelectInput
              value={selectedId}
              options={campaigns.map((c) => ({
                value: c.id,
                label: `${c.subject} (${c.status})`,
              }))}
              onSelect={(v) => setSelectedId(v)}
              className="w-full sm:w-80"
            />

            {!isSending ? (
              <button
                type="button"
                disabled={!selectedId || (preflight?.pendingCount ?? 0) === 0}
                onClick={handleStartResumableSend}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-black hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-white" />
                {preflight && preflight.pendingCount > 0
                  ? `Enviar (${preflight.pendingCount.toLocaleString()} pendientes)`
                  : "Sin pendientes"}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  pauseRequestedRef.current = true;
                }}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
              >
                <Pause className="w-3.5 h-3.5" /> Pausar envío
              </button>
            )}
          </div>
        </div>

        {progress && (() => {
          const processedTotal = Math.max(0, progress.total - progress.remaining);
          const percent = progress.total > 0 ? Math.min(100, Math.round((processedTotal / progress.total) * 100)) : 0;
          return (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-slate-800">
                <span>
                  Progreso en tiempo real ({percent}%)
                </span>
                <span className="tabular-nums">
                  {progress.sent.toLocaleString()} / {progress.total.toLocaleString()} enviados · {progress.failed} fallidos ·{" "}
                  {progress.remaining.toLocaleString()} pendientes
                </span>
              </div>
              <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-black transition-all duration-150"
                  style={{ width: `${percent}%` }}
                />
              </div>
              {(progress.lastEmail || progress.remaining > 0) && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                  <span className="truncate max-w-md">
                    {progress.lastEmail ? (
                      <>
                        Último:{" "}
                        <span className="font-mono text-slate-800">{progress.lastEmail}</span>{" "}
                        <span
                          className={
                            progress.lastStatus === "FAILED" ? "text-rose-600 font-semibold" : "text-emerald-700 font-semibold"
                          }
                        >
                          ({progress.lastStatus === "FAILED" ? "error" : "enviado"})
                        </span>
                      </>
                    ) : (
                      "Conectando con AWS SES..."
                    )}
                  </span>
                  {progress.startedAt && progress.initialRemaining && progress.remaining > 0 && (() => {
                    const elapsedSec = Math.max(1, (Date.now() - progress.startedAt) / 1000);
                    const processedNow = Math.max(0, progress.initialRemaining - progress.remaining);
                    if (processedNow < 2) return null;
                    const rate = processedNow / elapsedSec;
                    const etaSec = Math.round(progress.remaining / rate);
                    const etaLabel = etaSec >= 60 ? `${Math.floor(etaSec / 60)}m ${etaSec % 60}s` : `${etaSec}s`;
                    return (
                      <span className="tabular-nums text-slate-500">
                        {rate.toFixed(1)}/s · ~{etaLabel} restante
                      </span>
                    );
                  })()}
                </div>
              )}
            </div>
          );
        })()}
      </div>

      {/* Real PostgreSQL KPI Cards */}
      {metrics && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <div className="text-[10px] font-bold uppercase text-slate-400">Enviados</div>
            <div className="text-xl font-extrabold text-slate-900 mt-1">{metrics.totalSent.toLocaleString()}</div>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-emerald-200">
            <div className="text-[10px] font-bold uppercase text-emerald-700">Entregados</div>
            <div className="text-xl font-extrabold text-emerald-900 mt-1">
              {metrics.delivered.toLocaleString()}{" "}
              <span className="text-xs font-semibold text-emerald-700">({metrics.deliveryRate}%)</span>
            </div>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-sky-200">
            <div className="text-[10px] font-bold uppercase text-sky-700">Aperturas Únicas</div>
            <div className="text-xl font-extrabold text-sky-900 mt-1">
              {metrics.uniqueOpens.toLocaleString()}{" "}
              <span className="text-xs font-semibold text-sky-700">({metrics.openRate}%)</span>
            </div>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-indigo-200">
            <div className="text-[10px] font-bold uppercase text-indigo-700">Clics Únicos (CTR)</div>
            <div className="text-xl font-extrabold text-indigo-900 mt-1">
              {metrics.uniqueClicks.toLocaleString()}{" "}
              <span className="text-xs font-semibold text-indigo-700">({metrics.clickRate}%)</span>
            </div>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-rose-200">
            <div className="text-[10px] font-bold uppercase text-rose-700">Rebotes / Quejas</div>
            <div className="text-xl font-extrabold text-rose-900 mt-1">
              {(metrics.bounced + metrics.complained).toLocaleString()}{" "}
              <span className="text-xs font-semibold text-rose-700">({metrics.bounceRate}%)</span>
            </div>
          </div>
        </div>
      )}

      {/* Top Clicked Links */}
      {metrics && metrics.topLinks.length > 0 && (
        <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <BarChart3 className="w-4 h-4 text-indigo-600" /> Enlaces más cliqueados
          </h3>
          <div className="divide-y divide-slate-100 text-xs">
            {metrics.topLinks.map((link) => (
              <div key={link.url} className="py-2 flex items-center justify-between gap-4">
                <span className="font-mono text-slate-700 truncate">{link.url}</span>
                <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-bold shrink-0">
                  {link.clicks} clics
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Individual Delivery Logs */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="p-4 bg-slate-50/70 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Trazabilidad por Destinatario (PostgreSQL)
          </span>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Buscar email o MessageId..."
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                className="reg-input-bordered !h-8 !pl-8 !text-xs !w-56 !rounded-lg"
              />
            </div>
            <button
              type="button"
              onClick={loadAnalytics}
              className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer"
              title="Actualizar"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingStats ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto max-h-96 overflow-y-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b border-slate-200 sticky top-0">
              <tr>
                <th className="px-4 py-2.5">Destinatario</th>
                <th className="px-4 py-2.5">Estado</th>
                <th className="px-4 py-2.5">Aperturas</th>
                <th className="px-4 py-2.5">Clics</th>
                <th className="px-4 py-2.5">MessageId</th>
                <th className="px-4 py-2.5 text-right">Fecha</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                    No hay registros de envío individual para esta campaña en PostgreSQL aún.
                  </td>
                </tr>
              ) : (
                logs.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-mono text-slate-800">{l.recipient}</td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                          l.status === "BOUNCED" || l.status === "FAILED" || l.status === "COMPLAINT"
                            ? "bg-rose-50 text-rose-700 border-rose-200"
                            : "bg-emerald-50 text-emerald-700 border-emerald-200"
                        }`}
                      >
                        {l.status || "SENT"}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">{l.openCount > 0 ? `${l.openCount}x` : "—"}</td>
                    <td className="px-4 py-2.5">{l.clickCount > 0 ? `${l.clickCount}x` : "—"}</td>
                    <td className="px-4 py-2.5 font-mono text-[10px] text-slate-500 max-w-[140px] truncate" title={l.messageId || ""}>
                      {l.messageId || "—"}
                    </td>
                    <td className="px-4 py-2.5 text-right text-slate-500 whitespace-nowrap">
                      {new Date(l.createdAt).toLocaleString("es-AR", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
