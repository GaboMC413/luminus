"use client";

import { useEffect, useState, useCallback } from "react";
import { AdminBadge, AdminCard } from "../AdminDesignSystem";
import { MarketingCampaignDTO, MarketingDashboardSummary } from "@/lib/marketing/types";

interface AwsMetrics {
  sentLast24Hours: number;
  max24HourSend: number;
  maxSendRate: number;
  productionAccessEnabled: boolean;
  sendingEnabled: boolean;
}

export function MarketingTab() {
  const [summary, setSummary] = useState<MarketingDashboardSummary | null>(null);
  const [awsMetrics, setAwsMetrics] = useState<AwsMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/email-marketing/summary", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setSummary(data.summary || null);
        setAwsMetrics(data.awsMetrics || null);
      }
    } catch (err) {
      console.error("Failed to load marketing summary:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const handleSyncAll = async () => {
    setSyncing(true);
    setSyncMessage(null);
    try {
      const res = await fetch("/api/admin/email-marketing/contacts/sync-database", {
        method: "POST",
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSyncMessage(
          `Base sincronizada: ${data.totalContacts.toLocaleString()} contactos (${data.newContactsCount} nuevos, ${data.unsubscribedCount} desuscritos, ${data.bouncedCount} rebotados).`
        );
        await loadSummary();
      } else {
        setSyncMessage(data.error || "No se pudo sincronizar la base.");
      }
    } catch {
      setSyncMessage("Error de conexión al sincronizar.");
    } finally {
      setSyncing(false);
    }
  };

  const handleDuplicate = async (cmp: MarketingCampaignDTO) => {
    setDuplicatingId(cmp.id);
    try {
      const res = await fetch("/api/admin/email-marketing/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "duplicate", id: cmp.id }),
      });
      const data = await res.json();
      if (res.ok && data.campaign?.id) {
        window.open(`/admin/email-marketing?tab=campaigns&campaignId=${data.campaign.id}`, "_blank", "noopener");
        await loadSummary();
      }
    } finally {
      setDuplicatingId(null);
    }
  };

  const pct = (num = 0, den = 0) => (den > 0 ? `${Math.round((num / den) * 1000) / 10}%` : "0%");

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-6 py-8">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold leading-tight font-jakarta">Email Marketing</h1>
          <p className="mt-1 text-[14px] text-slate-500">
            Contactos, audiencias segmentadas, campañas HTML y métricas reales de AWS SES
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleSyncAll}
            disabled={syncing}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
          >
            <span className={`material-symbols-rounded text-[18px] ${syncing ? "animate-spin" : ""}`}>sync</span>
            <span>{syncing ? "Sincronizando..." : "Actualizar Base & SES"}</span>
          </button>

          <a
            href="/admin/email-marketing?tab=contacts"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition"
          >
            <span className="material-symbols-rounded text-[18px]">group</span>
            <span>Gestionar Contactos</span>
          </a>

          <a
            href="/admin/email-marketing?tab=campaigns"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-black hover:bg-slate-800 text-white text-xs font-semibold transition shadow-xs"
          >
            <span className="material-symbols-rounded text-[18px]">open_in_new</span>
            <span>Abrir Estudio de Campañas</span>
          </a>
        </div>
      </header>

      {syncMessage && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center justify-between">
          <span>{syncMessage}</span>
          <button
            type="button"
            onClick={() => setSyncMessage(null)}
            className="text-emerald-700 hover:text-emerald-950 font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <AdminCard className="p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Contactos Activos</div>
          <div className="mt-1.5 text-2xl font-extrabold text-slate-900">
            {loading ? "—" : (summary?.contacts.active ?? 0).toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            de {(summary?.contacts.total ?? 0).toLocaleString()} totales
          </div>
        </AdminCard>

        <AdminCard className="p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-amber-600">Desuscritos</div>
          <div className="mt-1.5 text-2xl font-extrabold text-amber-700">
            {loading ? "—" : (summary?.contacts.unsubscribed ?? 0).toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Excluidos automáticamente</div>
        </AdminCard>

        <AdminCard className="p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-rose-600">Rebotes / Quejas</div>
          <div className="mt-1.5 text-2xl font-extrabold text-rose-700">
            {loading
              ? "—"
              : ((summary?.contacts.bounced ?? 0) + (summary?.contacts.complaint ?? 0)).toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Lista de supresión SES</div>
        </AdminCard>

        <AdminCard className="p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">Audiencias</div>
          <div className="mt-1.5 text-2xl font-extrabold text-indigo-700">
            {loading ? "—" : summary?.audiencesCount ?? 0}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            <a
              href="/admin/email-marketing?tab=audiences"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:underline text-indigo-600 font-semibold"
            >
              Revisar segmentos →
            </a>
          </div>
        </AdminCard>

        <AdminCard className="p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">Cuota AWS SES (24h)</div>
          <div className="mt-1.5 text-2xl font-extrabold text-slate-900">
            {awsMetrics ? `${awsMetrics.sentLast24Hours.toLocaleString()}` : "—"}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {awsMetrics
              ? `Límite ${awsMetrics.max24HourSend.toLocaleString()} · ${awsMetrics.maxSendRate}/s`
              : "SES no conectado"}
          </div>
        </AdminCard>
      </div>

      {/* Recent Campaigns Table */}
      <AdminCard>
        <div className="px-6 py-4 border-b border-slate-200/80 bg-slate-50/60 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 font-jakarta">Campañas Recientes</h2>
            <p className="text-xs text-slate-500">
              Abre cualquier borrador para editar su HTML, o duplica una campaña enviada para reutilizar su diseño.
            </p>
          </div>
          <a
            href="/admin/email-marketing?tab=campaigns&new=1"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-black hover:bg-slate-800 text-white text-xs font-semibold transition"
          >
            <span className="material-symbols-rounded text-[16px]">add</span>
            <span>Nueva Campaña</span>
          </a>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] font-semibold tracking-wider border-b border-slate-200">
              <tr>
                <th className="px-6 py-3.5">Asunto</th>
                <th className="px-6 py-3.5">Estado</th>
                <th className="px-6 py-3.5">Audiencia</th>
                <th className="px-6 py-3.5">Enviados</th>
                <th className="px-6 py-3.5">Aperturas</th>
                <th className="px-6 py-3.5">Clics</th>
                <th className="px-6 py-3.5 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-slate-400">
                    Cargando campañas...
                  </td>
                </tr>
              ) : !summary || summary.recentCampaigns.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-slate-400">
                    Aún no hay campañas registradas.
                  </td>
                </tr>
              ) : (
                summary.recentCampaigns.map((cmp) => (
                  <tr key={cmp.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-6 py-3.5 font-semibold text-slate-900 max-w-xs truncate">
                      {cmp.subject}
                    </td>
                    <td className="px-6 py-3.5">
                      <AdminBadge
                        variant={
                          cmp.status === "COMPLETED"
                            ? "active"
                            : cmp.status === "SENDING"
                            ? "pending"
                            : "default"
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
                    <td className="px-6 py-3.5 text-slate-600">
                      {cmp.audienceName || "Todos los contactos"}
                    </td>
                    <td className="px-6 py-3.5 font-semibold text-slate-900">
                      {cmp.sentCount.toLocaleString()}
                    </td>
                    <td className="px-6 py-3.5">
                      {cmp.openedCount ? (
                        <span className="font-semibold text-sky-700">
                          {cmp.openedCount} ({pct(cmp.openedCount, cmp.deliveredCount || cmp.sentCount)})
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-6 py-3.5">
                      {cmp.clickedCount ? (
                        <span className="font-semibold text-indigo-700">
                          {cmp.clickedCount} ({pct(cmp.clickedCount, cmp.deliveredCount || cmp.sentCount)})
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-6 py-3.5 text-right space-x-2 whitespace-nowrap">
                      <a
                        href={`/admin/email-marketing?tab=campaigns&campaignId=${cmp.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold transition"
                      >
                        <span className="material-symbols-rounded text-[15px]">
                          {cmp.status === "COMPLETED" ? "analytics" : "code"}
                        </span>
                        <span>{cmp.status === "COMPLETED" ? "Métricas" : "Editar HTML"}</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => handleDuplicate(cmp)}
                        disabled={duplicatingId === cmp.id}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold transition cursor-pointer disabled:opacity-50"
                      >
                        <span className="material-symbols-rounded text-[15px]">content_copy</span>
                        <span>{duplicatingId === cmp.id ? "Copiando..." : "Duplicar"}</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </AdminCard>
    </div>
  );
}
