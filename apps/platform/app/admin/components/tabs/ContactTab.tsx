"use client";

import { useState, useEffect } from "react";
import { AdminContactMessage } from "../../types";
import { useAdminFeedback } from "../AdminFeedbackProvider";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { InputField } from "@/components/ui/InputField";
import { Modal } from "@/components/ui/Modal";
import { Skeleton } from "@/components/ui/Skeleton";
import { UnderlineTabs } from "@/components/ui/UnderlineTabs";
import { AdminBadge, AdminCard, AdminPageHeader, AdminPageShell } from "../AdminDesignSystem";
import {
  Mail,
  Phone,
  Globe,
  MessageSquare,
  ChevronRight,
  X,
} from "lucide-react";

type ContactTabProps = {
  messages: AdminContactMessage[];
};

export function ContactTab({ messages }: ContactTabProps) {
  const { notify } = useAdminFeedback();
  const [subTab, setSubTab] = useState<"mensajes" | "destinatarios">("mensajes");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedMessage, setSelectedMessage] = useState<AdminContactMessage | null>(null);

  // Recipient management states
  const [recipients, setRecipients] = useState<string[]>([
    "gabrielmedcap@hotmail.com",
    "info@luminuslatam.com",
  ]);
  const [newEmail, setNewEmail] = useState("");
  const [isLoadingRecipients, setIsLoadingRecipients] = useState(false);
  const [isAddingRecipient, setIsAddingRecipient] = useState(false);

  useEffect(() => {
    async function loadRecipients() {
      setIsLoadingRecipients(true);
      try {
        const res = await fetch("/api/admin/contact/recipients");
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.recipients)) {
            setRecipients(data.recipients);
          }
        }
      } catch (err) {
        console.error("Error loading recipients:", err);
      } finally {
        setIsLoadingRecipients(false);
      }
    }
    loadRecipients();
  }, []);

  const handleAddRecipient = async (e: React.FormEvent) => {
    e.preventDefault();

    const clean = newEmail.trim().toLowerCase();
    if (!clean || !clean.includes("@")) {
      notify({
        type: "warning",
        title: "Correo inválido",
        message: "Por favor ingresa un correo válido.",
      });
      return;
    }

    if (recipients.includes(clean)) {
      notify({
        type: "warning",
        title: "Correo duplicado",
        message: "Este correo ya está en la lista de destinatarios.",
      });
      return;
    }

    setIsAddingRecipient(true);
    try {
      const res = await fetch("/api/admin/contact/recipients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: clean }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Error al agregar destinatario.");
      }

      setRecipients(data.recipients);
      setNewEmail("");
      notify({
        type: "success",
        title: "Destinatario agregado",
        message: `Se agregó ${clean} a las notificaciones.`,
      });
    } catch (err: any) {
      notify({
        type: "error",
        title: "Error al agregar",
        message: err.message || "No se pudo agregar el correo.",
      });
    } finally {
      setIsAddingRecipient(false);
    }
  };

  const handleRemoveRecipient = async (emailToRemove: string) => {
    if (recipients.length <= 1) {
      notify({
        type: "warning",
        title: "Mínimo requerido",
        message: "Debe haber al menos un correo receptor configurado.",
      });
      return;
    }

    try {
      const res = await fetch(`/api/admin/contact/recipients?email=${encodeURIComponent(emailToRemove)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Error al eliminar destinatario.");
      }

      setRecipients(data.recipients);
      notify({
        type: "success",
        title: "Destinatario eliminado",
        message: `Se eliminó ${emailToRemove} de las notificaciones.`,
      });
    } catch (err: any) {
      notify({
        type: "error",
        title: "Error al eliminar",
        message: err.message || "No se pudo eliminar el correo.",
      });
    }
  };

  const filteredMessages = messages.filter((msg) => {
    const term = searchTerm.toLowerCase();
    return (
      msg.nombre.toLowerCase().includes(term) ||
      msg.apellido.toLowerCase().includes(term) ||
      msg.email.toLowerCase().includes(term) ||
      msg.motivo.toLowerCase().includes(term) ||
      msg.mensaje.toLowerCase().includes(term)
    );
  });

  return (
    <AdminPageShell mode="scroll">
      <AdminPageHeader
        title="Contacto web"
        actions={
          <span className="text-meta text-slate-500">
            {messages.length} mensajes
          </span>
        }
      />

      <UnderlineTabs
        tabs={[
          { id: "mensajes", label: `Mensajes (${messages.length})` },
          { id: "destinatarios", label: `Destinatarios (${recipients.length})` },
        ]}
        activeTab={subTab}
        onChange={(next) => setSubTab(next)}
      />

      {subTab === "destinatarios" ? (
        <AdminCard className="max-w-3xl p-5 space-y-4">
          <h2 className="text-title-section text-slate-900">
            Destinatarios de copia
          </h2>

          <form onSubmit={handleAddRecipient} className="flex items-center gap-2.5">
            <div className="flex-1 min-w-0">
              <InputField
                type="email"
                placeholder="Correo electrónico"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                className="!h-10"
              />
            </div>
            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={isAddingRecipient || !newEmail.trim()}
            >
              {isAddingRecipient ? "Agregando..." : "Agregar"}
            </Button>
          </form>

          {isLoadingRecipients ? (
            <div className="space-y-2">
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-2/3" />
            </div>
          ) : recipients.length === 0 ? (
            <EmptyState icon={<Mail className="w-5 h-5" />} title="Sin destinatarios" />
          ) : (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {recipients.map((email) => (
                <div
                  key={email}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-label text-slate-700"
                >
                  <span className="font-mono text-meta">{email}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveRecipient(email)}
                    aria-label={`Eliminar ${email}`}
                    className="w-4 h-4 rounded-full flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer bg-transparent border-none"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </AdminCard>
      ) : (
        <AdminCard>
          <div className="p-3.5 border-b border-slate-200/80 bg-white">
            <InputField
              type="text"
              placeholder="Buscar por nombre, email o motivo"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="!h-10 max-w-sm"
            />
          </div>

          {filteredMessages.length === 0 ? (
            <EmptyState
              icon={<MessageSquare className="w-5 h-5" />}
              title="Sin mensajes"
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200/80 text-meta font-jakarta font-bold text-slate-500 uppercase tracking-wider">
                    <th className="px-5 py-3">Remitente</th>
                    <th className="px-5 py-3">Motivo</th>
                    <th className="px-5 py-3">Mensaje</th>
                    <th className="px-5 py-3">Fecha</th>
                    <th className="px-5 py-3 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-body">
                  {filteredMessages.map((msg) => (
                    <tr
                      key={msg.id}
                      onClick={() => setSelectedMessage(msg)}
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="px-5 py-3.5">
                        <div className="text-label font-semibold text-slate-900">
                          {msg.nombre} {msg.apellido}
                        </div>
                        <div className="text-meta text-slate-500 font-mono mt-0.5">{msg.email}</div>
                      </td>
                      <td className="px-5 py-3.5">
                        <AdminBadge variant="neutral">{msg.motivo}</AdminBadge>
                      </td>
                      <td className="px-5 py-3.5 max-w-xs truncate text-slate-600 text-label font-normal">
                        {msg.mensaje}
                      </td>
                      <td className="px-5 py-3.5 text-meta text-slate-500 whitespace-nowrap">
                        {new Date(msg.createdAt).toLocaleDateString("es-ES", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <span className="inline-flex items-center text-label font-semibold text-slate-700">
                          Ver <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </AdminCard>
      )}

      {/* Message Details Modal */}
      <Modal
        isOpen={Boolean(selectedMessage)}
        onClose={() => setSelectedMessage(null)}
        maxWidth="540px"
        title={
          selectedMessage ? (
            <div className="flex flex-col gap-1.5">
              <AdminBadge variant="neutral" className="self-start">
                {selectedMessage.motivo}
              </AdminBadge>
              <span>
                {selectedMessage.nombre} {selectedMessage.apellido}
              </span>
            </div>
          ) : null
        }
        footer={
          selectedMessage ? (
            <div className="w-full flex items-center justify-between gap-3 text-meta">
              <span className="text-slate-400">
                {new Date(selectedMessage.createdAt).toLocaleString("es-ES", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </span>
              <a
                href={`mailto:${selectedMessage.email}?subject=Re: Consulta LUMINUS - ${selectedMessage.motivo}`}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-slate-900 hover:bg-black text-white text-label font-semibold transition-colors"
              >
                <Mail className="w-3.5 h-3.5" /> Responder
              </a>
            </div>
          ) : null
        }
      >
        {selectedMessage && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-4 text-meta text-slate-500">
              <span className="flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-slate-400" />
                <a
                  href={`mailto:${selectedMessage.email}`}
                  className="text-slate-900 underline font-mono"
                >
                  {selectedMessage.email}
                </a>
              </span>
              {selectedMessage.telefono && (
                <span className="flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  <span>{selectedMessage.telefono}</span>
                </span>
              )}
              {selectedMessage.pais && (
                <span className="flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-slate-400" />
                  <span>{selectedMessage.pais}</span>
                </span>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 text-body text-slate-700 leading-relaxed whitespace-pre-wrap">
              {selectedMessage.mensaje}
            </div>
          </div>
        )}
      </Modal>
    </AdminPageShell>
  );
}
