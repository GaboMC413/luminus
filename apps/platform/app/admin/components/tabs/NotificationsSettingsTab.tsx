"use client";

import { useEffect, useState } from "react";
import { Bell, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { InputField } from "@/components/ui/InputField";
import { Skeleton } from "@/components/ui/Skeleton";
import { AdminCard, AdminPageHeader, AdminPageShell } from "../AdminDesignSystem";
import { useAdminFeedback } from "../AdminFeedbackProvider";

interface RecipientItem {
  id: string;
  email: string;
  enabled: boolean;
  createdAt: string;
}

export function NotificationsSettingsTab() {
  const { notify } = useAdminFeedback();
  const [recipients, setRecipients] = useState<RecipientItem[]>([]);
  const [newEmail, setNewEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/admin/notifications/recipients", { cache: "no-store" });
        if (!res.ok) throw new Error("Error al cargar destinatarios.");
        const data = await res.json();
        if (Array.isArray(data.recipients)) {
          setRecipients(data.recipients);
        }
      } catch (err: any) {
        notify({
          type: "error",
          title: "Error",
          message: err?.message || "No se pudieron cargar los correos.",
        });
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [notify]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newEmail.trim().toLowerCase();
    if (!clean || !clean.includes("@")) {
      notify({
        type: "warning",
        title: "Correo inválido",
        message: "Ingresa un correo electrónico válido.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/notifications/recipients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: clean }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "No se pudo agregar el correo.");
      setRecipients(data.recipients);
      setNewEmail("");
      notify({
        type: "success",
        title: "Correo agregado",
        message: `${clean} recibirá notificaciones.`,
      });
    } catch (err: any) {
      notify({
        type: "error",
        title: "Error",
        message: err?.message || "No se pudo agregar el correo.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggle = async (item: RecipientItem) => {
    const nextEnabled = !item.enabled;
    setRecipients((prev) =>
      prev.map((r) => (r.email === item.email ? { ...r, enabled: nextEnabled } : r))
    );

    try {
      const res = await fetch("/api/admin/notifications/recipients", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: item.email, enabled: nextEnabled }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "No se pudo actualizar el correo.");
      setRecipients(data.recipients);
    } catch (err: any) {
      setRecipients((prev) =>
        prev.map((r) => (r.email === item.email ? { ...r, enabled: item.enabled } : r))
      );
      notify({
        type: "error",
        title: "Error",
        message: err?.message || "No se pudo actualizar el correo.",
      });
    }
  };

  const handleDelete = async (email: string) => {
    try {
      const res = await fetch(
        `/api/admin/notifications/recipients?email=${encodeURIComponent(email)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "No se pudo eliminar el correo.");
      setRecipients(data.recipients);
      notify({
        type: "success",
        title: "Correo eliminado",
        message: `${email} fue eliminado.`,
      });
    } catch (err: any) {
      notify({
        type: "error",
        title: "Error",
        message: err?.message || "No se pudo eliminar el correo.",
      });
    }
  };

  return (
    <AdminPageShell mode="settings">
      <AdminPageHeader title="Notificaciones" />

      <AdminCard className="p-5">
        <h2 className="text-title-section text-slate-900 mb-4">
          Correos receptores
        </h2>

        <form onSubmit={handleAdd} className="flex items-center gap-2.5 mb-5">
          <div className="flex-1 min-w-0">
            <InputField
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="Correo electrónico"
              className="!h-10"
            />
          </div>
          <Button type="submit" variant="primary" size="md" disabled={submitting}>
            {submitting ? "Agregando..." : "Agregar"}
          </Button>
        </form>

        {loading ? (
          <div className="space-y-2">
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
          </div>
        ) : recipients.length === 0 ? (
          <EmptyState
            icon={<Bell className="w-5 h-5" />}
            title="Sin correos configurados"
          />
        ) : (
          <div className="divide-y divide-slate-100 border border-slate-200/90 rounded-xl overflow-hidden">
            {recipients.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 px-4 py-3 bg-white hover:bg-slate-50 transition-colors"
              >
                <label className="flex items-center gap-3 flex-1 min-w-0 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={item.enabled}
                    onChange={() => handleToggle(item)}
                    className="w-4 h-4 rounded border-slate-300 text-slate-900 cursor-pointer"
                  />
                  <span
                    className={`text-body truncate ${
                      item.enabled ? "font-medium text-slate-900" : "text-slate-400 line-through"
                    }`}
                  >
                    {item.email}
                  </span>
                </label>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => handleDelete(item.email)}
                  aria-label={`Eliminar ${item.email}`}
                  className="text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </AdminCard>
    </AdminPageShell>
  );
}
