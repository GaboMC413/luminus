"use client";

import { useState, useMemo } from "react";
import { ReceiptText } from "lucide-react";
import { AdminLog } from "../../types";
import { InputField } from "@/components/ui/InputField";
import { SelectInput } from "@/components/ui/SelectInput";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { getActionBadge, renderLogDetails, formatShortTime, getPresetStartDate, fieldValue } from "../../utils";
import { AdminCard, AdminPageHeader, AdminPageShell } from "../AdminDesignSystem";

interface LogsTabProps {
  logs: AdminLog[];
}

export function LogsTab({ logs }: LogsTabProps) {
  const [logSearch, setLogSearch] = useState("");
  const [logAction, setLogAction] = useState("all");
  const [logDatePreset, setLogDatePreset] = useState("all");
  const [logStartDate, setLogStartDate] = useState("");
  const [logEndDate, setLogEndDate] = useState("");

  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      if (logSearch.trim()) {
        const query = logSearch.trim().toLowerCase();
        const full = log.user.profile.fullName || `${log.user.profile.firstName} ${log.user.profile.lastName}`;
        const email = log.user.email || "";
        const details = log.details || "";
        const matchUser = full.toLowerCase().includes(query) || email.toLowerCase().includes(query);
        const matchDetails = details.toLowerCase().includes(query);

        if (!matchUser && !matchDetails) return false;
      }

      if (logAction !== "all" && log.action !== logAction) {
        return false;
      }

      const createdAt = new Date(log.createdAt);
      if (logDatePreset !== "all") {
        if (logDatePreset === "custom") {
          if (logStartDate) {
            const start = new Date(logStartDate);
            start.setHours(0, 0, 0, 0);
            if (createdAt < start) return false;
          }
          if (logEndDate) {
            const end = new Date(logEndDate);
            end.setHours(23, 59, 59, 999);
            if (createdAt > end) return false;
          }
        } else {
          const startDate = getPresetStartDate(logDatePreset);
          if (startDate && createdAt < startDate) return false;
        }
      }

      return true;
    });
  }, [logs, logSearch, logAction, logDatePreset, logStartDate, logEndDate]);

  const hasActiveFilters =
    logSearch !== "" ||
    logAction !== "all" ||
    logDatePreset !== "all" ||
    logStartDate !== "" ||
    logEndDate !== "";

  return (
    <AdminPageShell mode="scroll">
      <AdminPageHeader
        title="Historial de Acciones"
        actions={
          <span className="text-meta text-slate-500">
            {filteredLogs.length} acciones
          </span>
        }
      />

      <AdminCard>
        {/* Integrated Filter Toolbar */}
        <div className="p-3.5 border-b border-slate-200/80 bg-white flex flex-wrap items-center gap-2.5">
          <div className="flex-1 min-w-56">
            <InputField
              value={logSearch}
              onChange={(e) => setLogSearch(e.target.value)}
              placeholder="Buscar por usuario, email o detalles"
              className="!h-10"
            />
          </div>

          <div className="min-w-44">
            <SelectInput
              value={logAction}
              options={[
                { label: "Todas las acciones", value: "all" },
                { label: "Registro", value: "USER_CREATED" },
                { label: "Login", value: "LOGIN" },
                { label: "Solicitó Conexión", value: "REQUEST_CONNECTION" },
                { label: "Aceptó Conexión", value: "ACCEPT_CONNECTION" },
                { label: "Primer Contacto", value: "FIRST_CONTACT" },
                { label: "Eliminó Chat", value: "DELETE_CHAT" },
                { label: "Silenció", value: "MUTE_USER" },
                { label: "Reactivó Chat", value: "UNMUTE_USER" },
                { label: "Bloqueó", value: "BLOCK_USER" },
                { label: "Desbloqueó", value: "UNBLOCK_USER" },
                { label: "Rechazó Red", value: "NETWORK_REJECT" },
                { label: "Canceló Solicitud", value: "CANCEL_CONNECTION_REQUEST" },
                { label: "Eliminó Red", value: "NETWORK_DELETION" },
                { label: "Actualizó Perfil", value: "UPDATE_PROFILE" },
                { label: "Mecenas Activado", value: "MEMBERSHIP_ACTIVATED" },
              ]}
              onSelect={(val) => setLogAction(val)}
              className="!h-10 text-xs"
            />
          </div>

          <div className="min-w-40">
            <SelectInput
              value={logDatePreset}
              options={[
                { label: "Todo el tiempo", value: "all" },
                { label: "Esta semana", value: "week" },
                { label: "Este mes", value: "month" },
                { label: "Últimos 6 meses", value: "6months" },
                { label: "Este año", value: "year" },
                { label: "Trimestre actual", value: "quarter" },
                { label: "Fechas fijas", value: "custom" },
              ]}
              onSelect={(val) => setLogDatePreset(val)}
              className="!h-10 text-xs"
            />
          </div>

          {logDatePreset === "custom" && (
            <>
              <div className="w-36">
                <InputField
                  type="date"
                  value={logStartDate}
                  onChange={(e) => setLogStartDate(e.target.value)}
                  className="!h-10"
                />
              </div>
              <div className="w-36">
                <InputField
                  type="date"
                  value={logEndDate}
                  onChange={(e) => setLogEndDate(e.target.value)}
                  className="!h-10"
                />
              </div>
            </>
          )}

          {hasActiveFilters && (
            <Button
              type="button"
              variant="soft"
              size="sm"
              onClick={() => {
                setLogSearch("");
                setLogAction("all");
                setLogDatePreset("all");
                setLogStartDate("");
                setLogEndDate("");
              }}
            >
              Limpiar
            </Button>
          )}
        </div>

        <div className="grid grid-cols-[1.5fr_1.2fr_2fr_170px] border-b border-slate-200/80 bg-slate-50/80 px-4 py-2.5 text-meta font-jakarta font-bold uppercase tracking-wider text-slate-500">
          <span>Usuario</span>
          <span>Acción</span>
          <span>Detalles</span>
          <span>Fecha y Hora</span>
        </div>

        <div className="max-h-[680px] overflow-y-auto divide-y divide-slate-100">
          {filteredLogs.length === 0 ? (
            <EmptyState
              icon={<ReceiptText className="w-5 h-5" />}
              title="Sin registros"
            />
          ) : (
            filteredLogs.map((log) => (
              <div
                key={log.id}
                className="grid w-full grid-cols-[1.5fr_1.2fr_2fr_170px] items-center px-4 py-3 text-left transition-colors hover:bg-slate-50 bg-white"
              >
                <span className="flex min-w-0 items-center gap-3 pr-2">
                  {log.user.profile.avatarUrl ? (
                    <img
                      src={log.user.profile.avatarUrl}
                      alt=""
                      className="h-9 w-9 rounded-xl object-cover shrink-0"
                    />
                  ) : (
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-label font-bold text-slate-600 uppercase shrink-0">
                      {(log.user.profile.fullName || log.user.email).slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <span className="min-w-0">
                    <span className="block truncate text-label font-semibold text-slate-900">
                      {fieldValue(
                        log.user.profile.fullName ||
                          `${log.user.profile.firstName} ${log.user.profile.lastName}`
                      )}
                    </span>
                    <span className="block truncate text-meta text-slate-500">{log.user.email}</span>
                  </span>
                </span>

                <span>{getActionBadge(log.action)}</span>

                <span
                  className="text-slate-600 truncate pr-4 text-meta"
                  title={renderLogDetails(log.action, log.details)}
                >
                  {renderLogDetails(log.action, log.details)}
                </span>

                <span className="text-slate-500 text-meta">{formatShortTime(log.createdAt)}</span>
              </div>
            ))
          )}
        </div>
      </AdminCard>
    </AdminPageShell>
  );
}
