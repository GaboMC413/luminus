"use client";

import React from "react";
import { X, Users, CheckCircle2, Calendar, Award } from "lucide-react";
import { MarketingContactDTO } from "@/lib/marketing/types";

interface AudiencePreviewModalProps {
  isOpen: boolean;
  title: string;
  subtitle?: string;
  total: number;
  contacts: MarketingContactDTO[];
  loading: boolean;
  onClose: () => void;
}

export function AudiencePreviewModal({
  isOpen,
  title,
  subtitle,
  total,
  contacts,
  loading,
  onClose,
}: AudiencePreviewModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[85vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200 text-[#2970b7] flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h4 className="font-bold text-slate-900 text-base">{title}</h4>
              <p className="text-xs text-slate-500">
                {subtitle ? `${subtitle} · ` : ""}
                {loading
                  ? "Calculando destinatarios..."
                  : `${total.toLocaleString()} contactos activos elegibles (mostrando hasta ${contacts.length})`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-6 flex-1">
          {loading ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Evaluando filtros en base de datos en tiempo real...
            </div>
          ) : contacts.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              No hay contactos activos que coincidan con estos filtros.
            </div>
          ) : (
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-semibold">
                  <tr>
                    <th className="px-4 py-3">Contacto</th>
                    <th className="px-4 py-3">Plataforma</th>
                    <th className="px-4 py-3">Ubicación y Profesión</th>
                    <th className="px-4 py-3">Eventos / Origen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {contacts.map((c) => {
                    const fullName = `${c.firstName || ""} ${c.lastName || ""}`.trim();
                    return (
                      <tr key={c.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">
                            {fullName || "Sin nombre"}
                          </div>
                          <div className="text-slate-500">{c.email}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1.5 items-center">
                            {c.isPlatformUser ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">
                                <CheckCircle2 className="w-3 h-3" />
                                Registrado{c.userTier ? ` (${c.userTier})` : ""}
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-slate-200 font-medium">
                                No registrado
                              </span>
                            )}
                            {c.isSpecialist && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-200 font-medium">
                                <Award className="w-3 h-3" />
                                Especialista
                              </span>
                            )}
                            {c.isPlatformUser && c.isOnboarded === false && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200">
                                Sin onboarding
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          <div>{[c.city, c.country].filter(Boolean).join(", ") || "—"}</div>
                          {c.profession && (
                            <div className="text-[11px] text-slate-400">{c.profession}</div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {(c.eventsCount || 0) > 0 && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-[#2970b7] border border-blue-200 font-medium">
                                <Calendar className="w-3 h-3" />
                                {c.eventsCount} {c.eventsCount === 1 ? "evento" : "eventos"}
                              </span>
                            )}
                            {c.source && (
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                                {c.source}
                              </span>
                            )}
                            {(c.tags || []).slice(0, 2).map((tag) => (
                              <span
                                key={tag}
                                className="px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200 text-slate-600"
                              >
                                #{tag}
                              </span>
                            ))}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
