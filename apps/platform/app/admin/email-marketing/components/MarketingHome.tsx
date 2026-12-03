"use client";

import { useEffect, useState, useCallback } from "react";
import { Copy, Mail, Plus, RefreshCw, Target, Users } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { AdminBadge, AdminCard, AdminPageHeader } from "../../components/AdminDesignSystem";
import { useAdminFeedback } from "../../components/AdminFeedbackProvider";
import { MarketingCampaignDTO, MarketingDashboardSummary } from "@/lib/marketing/types";

interface AwsMetrics {
  sentLast24Hours: number;
  max24HourSend: number;
  maxSendRate: number;
  productionAccessEnabled: boolean;
  sendingEnabled: boolean;
}

interface MarketingHomeProps {
  onNavigateTab: (tab: "contacts" | "audiences" | "campaigns" | "send") => void;
  onNewCampaign: () => void;
  onEditCampaign: (campaign: MarketingCampaignDTO) => void;
  onViewMetrics: (campaignId: string) => void;
  onDuplicateCampaign: (campaignId: string) => Promise<void>;
}

export function MarketingHome({
  onNavigateTab,
  onNewCampaign,
  onEditCampaign,
  onViewMetrics,
  onDuplicateCampaign,
}: MarketingHomeProps) {
  const { notify } = useAdminFeedback();
  const [summary, setSummary] = useState<MarketingDashboardSummary | null>(null);
  const [awsMetrics, setAwsMetrics] = useState<AwsMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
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
    try {
      const res = await fetch("/api/admin/email-marketing/contacts/sync-database", {
        method: "POST",
      });
      const data = await res.json();
      if (res.ok && data.success) {
        notify({
          type: data.sesError ? "warning" : "success",
          title: "Sincronización completada",
          message: data.message || "Base de datos y supresiones SES sincronizadas.",
        });
        await loadSummary();
      } else {
        notify({
          type: "error",
          title: "Error al sincronizar",
          message: data.error || "No se pudo sincronizar la base.",
        });
      }
    } catch {
      notify({
        type: "error",
        title: "Error de conexión",
        message: "Error de conexión al sincronizar.",
      });
    } finally {
      setSyncing(false);
    }
  };

  const handleDuplicate = async (cmp: MarketingCampaignDTO) => {
    setDuplicatingId(cmp.id);
    try {
      await onDuplicateCampaign(cmp.id);
      await loadSummary();
    } finally {
      setDuplicatingId(null);
    }
  };

  const pct = (num = 0, den = 0) => (den > 0 ? `${Math.round((num / den) * 1000) / 10}%` : "0%");

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Email Marketing"
        actions={
          <>
            <Button type="button" variant="secondary" size="md" onClick={handleSyncAll} disabled={syncing}>
              <RefreshCw className={`w-4 h-4 mr-1.5 ${syncing ? "animate-spin" : ""}`} />
              <span>{syncing ? "Sincronizando..." : "Sincronizar SES"}</span>
            </Button>

            <button
              type="button"
              onClick={() => onNavigateTab("contacts")}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-label font-semibold transition-colors cursor-pointer"
            >
              <Users className="w-4 h-4" />
              <span>Contactos</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab("campaigns")}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-slate-900 hover:bg-black text-white text-label font-semibold transition-colors cursor-pointer"
            >
              <Mail className="w-4 h-4" />
              <span>Campañas</span>
            </button>
          </>
        }
      />

      {/* Restrained Neutral Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <AdminCard className="p-4">
          <div className="text-meta font-jakarta font-bold uppercase tracking-wider text-slate-500">
            Contactos Activos
          </div>
          <div className="mt-1 text-title-page text-slate-900">
            {loading ? "—" : (summary?.contacts.active ?? 0).toLocaleString()}
          </div>
          <div className="mt-0.5 text-meta text-slate-400">
            de {(summary?.contacts.total ?? 0).toLocaleString()} totales
          </div>
        </AdminCard>

        <AdminCard className="p-4">
          <div className="text-meta font-jakarta font-bold uppercase tracking-wider text-slate-500">
            Desuscritos
          </div>
          <div className="mt-1 text-title-page text-slate-900">
            {loading ? "—" : (summary?.contacts.unsubscribed ?? 0).toLocaleString()}
          </div>
          <div className="mt-0.5 text-meta text-slate-400">Excluidos</div>
        </AdminCard>

        <AdminCard className="p-4">
          <div className="text-meta font-jakarta font-bold uppercase tracking-wider text-slate-500">
            Rebotes / Quejas
          </div>
          <div className="mt-1 text-title-page text-slate-900">
            {loading
              ? "—"
              : ((summary?.contacts.bounced ?? 0) + (summary?.contacts.complaint ?? 0)).toLocaleString()}
          </div>
          <div className="mt-0.5 text-meta text-slate-400">Supresión SES</div>
        </AdminCard>

        <AdminCard className="p-4">
          <div className="text-meta font-jakarta font-bold uppercase tracking-wider text-slate-500">
            Audiencias
          </div>
          <div className="mt-1 text-title-page text-slate-900">
            {loading ? "—" : summary?.audiencesCount ?? 0}
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab("audiences")}
            className="mt-0.5 inline-flex items-center gap-1 text-meta font-semibold text-slate-700 hover:underline bg-transparent border-none p-0 cursor-pointer"
          >
            <Target className="w-3 h-3" />
            <span>Ver segmentos →</span>
          </button>
        </AdminCard>

        <AdminCard className="p-4">
          <div className="text-meta font-jakarta font-bold uppercase tracking-wider text-slate-500">
            Cuota SES (24h)
          </div>
          <div className="mt-1 text-title-page text-slate-900">
            {awsMetrics ? `${awsMetrics.sentLast24Hours.toLocaleString()}` : "—"}
          </div>
          <div className="mt-0.5 text-meta text-slate-400">
            {awsMetrics
              ? `Límite ${awsMetrics.max24HourSend.toLocaleString()}`
              : "SES no conectado"}
          </div>
        </AdminCard>
      </div>

      {/* Recent Campaigns Table */}
      <AdminCard>
        <div className="px-5 py-4 border-b border-slate-200/80 bg-white flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-title-section text-slate-900">Campañas Recientes</h2>
          <button
            type="button"
            onClick={onNewCampaign}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-slate-900 hover:bg-black text-white text-label font-semibold transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nueva Campaña</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-label text-slate-700">
            <thead className="bg-slate-50/80 text-slate-500 uppercase text-meta font-jakarta font-bold tracking-wider border-b border-slate-200/80">
              <tr>
                <th className="px-5 py-3">Asunto</th>
                <th className="px-5 py-3">Estado</th>
                <th className="px-5 py-3">Audiencia</th>
                <th className="px-5 py-3">Enviados</th>
                <th className="px-5 py-3">Aperturas</th>
                <th className="px-5 py-3">Clics</th>
                <th className="px-5 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-4">
                    <div className="space-y-2.5">
                      <Skeleton className="h-9 w-full" />
                      <Skeleton className="h-9 w-full" />
                      <Skeleton className="h-9 w-full" />
                    </div>
                  </td>
                </tr>
              ) : !summary || summary.recentCampaigns.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-6">
                    <EmptyState
                      icon={<Mail className="w-5 h-5" />}
                      title="Sin campañas registradas"
                    />
                  </td>
                </tr>
              ) : (
                summary.recentCampaigns.map((cmp) => (
                  <tr key={cmp.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-5 py-3.5 font-semibold text-slate-900 max-w-xs truncate">
                      {cmp.subject}
                    </td>
                    <td className="px-5 py-3.5">
                      <AdminBadge
                        variant={
                          cmp.status === "COMPLETED"
                            ? "success"
                            : cmp.status === "SENDING"
                            ? "warning"
                            : "neutral"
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
                    <td className="px-5 py-3.5 text-slate-600">
                      {cmp.audienceName || "Todos"}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-slate-900">
                      {cmp.sentCount.toLocaleString()}
                    </td>
                    <td className="px-5 py-3.5">
                      {cmp.openedCount ? (
                        <span className="font-semibold text-slate-900">
                          {cmp.openedCount} ({pct(cmp.openedCount, cmp.deliveredCount || cmp.sentCount)})
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      {cmp.clickedCount ? (
                        <span className="font-semibold text-slate-900">
                          {cmp.clickedCount} ({pct(cmp.clickedCount, cmp.deliveredCount || cmp.sentCount)})
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            cmp.status === "COMPLETED" ? onViewMetrics(cmp.id) : onEditCampaign(cmp)
                          }
                          className="inline-flex items-center h-8 px-3 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 text-label font-medium transition-colors cursor-pointer"
                        >
                          {cmp.status === "COMPLETED" ? "Métricas" : "Editar"}
                        </button>
                        <Button
                          type="button"
                          variant="soft"
                          size="sm"
                          onClick={() => handleDuplicate(cmp)}
                          disabled={duplicatingId === cmp.id}
                        >
                          <Copy className="w-3.5 h-3.5 mr-1" />
                          <span>{duplicatingId === cmp.id ? "Copiando..." : "Duplicar"}</span>
                        </Button>
                      </div>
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
