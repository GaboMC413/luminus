"use client";

import React from "react";
import { Users } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { Skeleton } from "@/components/ui/Skeleton";
import { MarketingContactDTO } from "@/lib/marketing/types";
import { AdminBadge } from "../../components/AdminDesignSystem";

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
  const countLabel = loading
    ? "Cargando contactos..."
    : `${total.toLocaleString()} ${total === 1 ? "contacto activo" : "contactos activos"}`;
  const resolvedSubtitle = subtitle ? `${subtitle} · ${countLabel}` : countLabel;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      subtitle={resolvedSubtitle}
      maxWidth="820px"
      footer={
        <div className="flex justify-end w-full">
          <Button type="button" variant="secondary" size="md" onClick={onClose}>
            Cerrar
          </Button>
        </div>
      }
    >
      {loading ? (
        <div className="space-y-2.5 py-2">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : contacts.length === 0 ? (
        <EmptyState
          icon={<Users className="w-5 h-5" />}
          title="Sin contactos coincidentes"
        />
      ) : (
        <div className="border border-slate-200/90 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-label text-slate-700">
              <thead className="bg-slate-50/80 border-b border-slate-200/80 text-slate-500 uppercase text-meta font-jakarta font-bold tracking-wider">
                <tr>
                  <th className="px-4 py-3">Contacto</th>
                  <th className="px-4 py-3">Cuenta</th>
                  <th className="px-4 py-3">Ubicación</th>
                  <th className="px-4 py-3">Origen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {contacts.map((c) => {
                  const fullName = `${c.firstName || ""} ${c.lastName || ""}`.trim();
                  const tierLabel =
                    c.userTier === "MECENAS"
                      ? " · Mecenas"
                      : c.userTier === "FREE"
                        ? " · Gratuita"
                        : "";
                  return (
                    <tr key={c.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">
                          {fullName || "Sin nombre"}
                        </div>
                        <div className="text-meta text-slate-500 mt-0.5">{c.email}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5 items-center">
                          {c.isPlatformUser ? (
                            <AdminBadge variant="success">
                              Registrado{tierLabel}
                            </AdminBadge>
                          ) : (
                            <AdminBadge variant="neutral">No registrado</AdminBadge>
                          )}
                          {c.isSpecialist && (
                            <AdminBadge variant="neutral">Especialista</AdminBadge>
                          )}
                          {c.isPlatformUser && c.isOnboarded === false && (
                            <AdminBadge variant="warning">Perfil incompleto</AdminBadge>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        <div>{[c.city, c.country].filter(Boolean).join(" · ") || "—"}</div>
                        {c.profession && (
                          <div className="text-meta text-slate-400 mt-0.5">{c.profession}</div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {(c.eventsCount || 0) > 0 && (
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200/80 text-meta font-medium">
                              {c.eventsCount} {c.eventsCount === 1 ? "evento" : "eventos"}
                            </span>
                          )}
                          {c.source && (
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200/80 text-meta font-medium">
                              {c.source}
                            </span>
                          )}
                          {(c.tags || []).slice(0, 2).map((tag) => (
                            <span
                              key={tag}
                              className="px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200 text-slate-600 text-meta"
                            >
                              {tag}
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
        </div>
      )}
    </Modal>
  );
}
