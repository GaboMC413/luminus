"use client";

import { useEffect, useState, useCallback } from "react";
import {
  ArrowRight,
  Copy,
  Link2,
  Mail,
  Plus,
  RefreshCw,
  Send,
  Target,
  UserCheck,
  Users,
} from "lucide-react";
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

interface CrmSummary {
  total: number;
  newCount: number;
  invitedCount: number;
  joinedCount: number;
}

interface MarketingHomeProps {
  onNavigateTab: (tab: "crm" | "contacts" | "audiences" | "campaigns" | "send") => void;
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
  const [crmSummary, setCrmSummary] = useState<CrmSummary | null>(null);
  const [activeInvites, setActiveInvites] = useState<number | null>(null);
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
        setCrmSummary(data.crm || null);
        setActiveInvites(typeof data.activeInvites === "number" ? data.activeInvites : null);
      }
    } catch (err) {
      console.error("Failed to load marketing summary:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSummary();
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
          message: "Los contactos y estados de entrega fueron actualizados.",
        });
        await loadSummary();
      } else {
        notify({
          type: "error",
          title: "Error al sincronizar",
          message: data.error || "No se pudo sincronizar la lista de contactos.",
        });
      }
    } catch {
      notify({
        type: "error",
        title: "Error de conexión",
        message: "No se pudo completar la sincronización.",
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
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        title="Inicio"
        actions={
          <>
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={handleSyncAll}
              disabled={syncing}
              className="gap-1.5"
            >
              <RefreshCw className={`w-4 h-4 ${syncing ? "animate-spin" : ""}`} />
              <span>{syncing ? "Sincronizando..." : "Sincronizar contactos"}</span>
            </Button>

            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={onNewCampaign}
              className="gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Nueva campaña</span>
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <button
          type="button"
          onClick={() => onNavigateTab("crm")}
          className="text-left bg-white rounded-2xl border border-slate-200/90 hover:border-slate-300 p-4 shadow-none transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-meta font-jakarta font-bold uppercase tracking-wider text-slate-500">
            <span>CRM</span>
            <UserCheck className="w-3.5 h-3.5 text-slate-400" />
          </div>
          <div className="mt-1.5 text-title-page text-slate-900 tabular-nums">
            {loading ? "—" : (crmSummary?.total ?? 0).toLocaleString()}
          </div>
          <div className="mt-1 text-meta text-slate-500 flex items-center justify-between gap-1">
            <span className="truncate">
              {loading
                ? "—"
                : `${crmSummary?.newCount ?? 0} nuevos · ${crmSummary?.invitedCount ?? 0} invitados`}
            </span>
            <ArrowRight className="w-3 h-3 shrink-0 text-slate-400" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab("contacts")}
          className="text-left bg-white rounded-2xl border border-slate-200/90 hover:border-slate-300 p-4 shadow-none transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-meta font-jakarta font-bold uppercase tracking-wider text-slate-500">
            <span>Contactos activos</span>
            <Users className="w-3.5 h-3.5 text-slate-400" />
          </div>
          <div className="mt-1.5 text-title-page text-slate-900 tabular-nums">
            {loading ? "—" : (summary?.contacts.active ?? 0).toLocaleString()}
          </div>
          <div className="mt-1 text-meta text-slate-500 flex items-center justify-between gap-1">
            <span className="truncate">
              {loading
                ? "—"
                : `de ${(summary?.contacts.total ?? 0).toLocaleString()} · ${(
                    (summary?.contacts.bounced ?? 0) + (summary?.contacts.complaint ?? 0)
                  ).toLocaleString()} bajas`}
            </span>
            <ArrowRight className="w-3 h-3 shrink-0 text-slate-400" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab("audiences")}
          className="text-left bg-white rounded-2xl border border-slate-200/90 hover:border-slate-300 p-4 shadow-none transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-meta font-jakarta font-bold uppercase tracking-wider text-slate-500">
            <span>Audiencias</span>
            <Target className="w-3.5 h-3.5 text-slate-400" />
          </div>
          <div className="mt-1.5 text-title-page text-slate-900 tabular-nums">
            {loading ? "—" : summary?.audiencesCount ?? 0}
          </div>
          <div className="mt-1 text-meta text-slate-500 flex items-center justify-between gap-1">
            <span className="truncate">Segmentos activos</span>
            <ArrowRight className="w-3 h-3 shrink-0 text-slate-400" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab("send")}
          className="text-left bg-white rounded-2xl border border-slate-200/90 hover:border-slate-300 p-4 shadow-none transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-meta font-jakarta font-bold uppercase tracking-wider text-slate-500">
            <span>Envíos recientes</span>
            <Send className="w-3.5 h-3.5 text-slate-400" />
          </div>
          <div className="mt-1.5 text-title-page text-slate-900 tabular-nums">
            {awsMetrics ? awsMetrics.sentLast24Hours.toLocaleString() : "—"}
          </div>
          <div className="mt-1 text-meta text-slate-500 flex items-center justify-between gap-1">
            <span className="truncate">
              {awsMetrics
                ? `Límite diario ${awsMetrics.max24HourSend.toLocaleString()}`
                : "Sin conexión"}
            </span>
            <ArrowRight className="w-3 h-3 shrink-0 text-slate-400" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab("crm")}
          className="text-left bg-white rounded-2xl border border-slate-200/90 hover:border-slate-300 p-4 shadow-none transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-meta font-jakarta font-bold uppercase tracking-wider text-slate-500">
            <span>Invitaciones activas</span>
            <Link2 className="w-3.5 h-3.5 text-slate-400" />
          </div>
          <div className="mt-1.5 text-title-page text-slate-900 tabular-nums">
            {loading ? "—" : activeInvites ?? 0}
          </div>
          <div className="mt-1 text-meta text-slate-500 flex items-center justify-between gap-1">
            <span className="truncate">
              {loading ? "—" : `${crmSummary?.joinedCount ?? 0} unidos desde CRM`}
            </span>
            <ArrowRight className="w-3 h-3 shrink-0 text-slate-400" />
          </div>
        </button>
      </div>

      <AdminCard>
        <div className="px-5 py-4 border-b border-slate-200/80 bg-white flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-title-section text-slate-900">Campañas recientes</h2>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onNavigateTab("campaigns")}
          >
            Ver todas
          </Button>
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
                      {cmp.audienceName || "Todos los contactos"}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-slate-900 tabular-nums">
                      {cmp.sentCount.toLocaleString()}
                    </td>
                    <td className="px-5 py-3.5 tabular-nums">
                      {cmp.openedCount ? (
                        <span className="font-semibold text-slate-900">
                          {cmp.openedCount.toLocaleString()}{" "}
                          <span className="text-slate-500 font-normal">
                            · {pct(cmp.openedCount, cmp.deliveredCount || cmp.sentCount)}
                          </span>
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 tabular-nums">
                      {cmp.clickedCount ? (
                        <span className="font-semibold text-slate-900">
                          {cmp.clickedCount.toLocaleString()}{" "}
                          <span className="text-slate-500 font-normal">
                            · {pct(cmp.clickedCount, cmp.deliveredCount || cmp.sentCount)}
                          </span>
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="soft"
                          size="sm"
                          onClick={() =>
                            cmp.status === "COMPLETED" ? onViewMetrics(cmp.id) : onEditCampaign(cmp)
                          }
                        >
                          {cmp.status === "COMPLETED" ? "Ver envío" : "Editar"}
                        </Button>
                        <Button
                          type="button"
                          variant="soft"
                          size="sm"
                          onClick={() => handleDuplicate(cmp)}
                          disabled={duplicatingId === cmp.id}
                          className="gap-1"
                        >
                          <Copy className="w-3.5 h-3.5" />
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
