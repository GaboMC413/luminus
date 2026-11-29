"use client";

import { useState, useMemo } from "react";
import { ArrowLeft, Headset, MessageSquare } from "lucide-react";
import { AdminChat } from "../../types";
import { InputField } from "@/components/ui/InputField";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDate, formatShortTime } from "../../utils";
import { AdminBadge, AdminCard, AdminPageHeader, AdminPageShell } from "../AdminDesignSystem";
import { useAdminFeedback } from "../AdminFeedbackProvider";

interface SupportChatsTabProps {
  supportChats: AdminChat[];
  setSupportChats: React.Dispatch<React.SetStateAction<AdminChat[]>>;
}

export function SupportChatsTab({ supportChats, setSupportChats }: SupportChatsTabProps) {
  const { notify } = useAdminFeedback();
  const [supportSearch, setSupportSearch] = useState("");
  const [selectedSupportChatId, setSelectedSupportChatId] = useState<string>(supportChats[0]?.id ?? "");
  const [replyText, setReplyText] = useState("");
  const [isSendingReply, setIsSendingReply] = useState(false);
  const [showMobileDetail, setShowMobileDetail] = useState(false);

  const filteredSupportChats = useMemo(() => {
    const query = supportSearch.trim().toLowerCase();
    if (!query) return supportChats;

    return supportChats.filter((chat) => {
      const u1Name = chat.user1?.name || "";
      const u1Email = chat.user1?.email || "";
      const u2Name = chat.user2?.name || "";
      const e2Email = chat.user2?.email || "";

      return (
        u1Name.toLowerCase().includes(query) ||
        u1Email.toLowerCase().includes(query) ||
        u2Name.toLowerCase().includes(query) ||
        e2Email.toLowerCase().includes(query)
      );
    });
  }, [supportChats, supportSearch]);

  const selectedSupportChat = supportChats.find((c) => c.id === selectedSupportChatId) ?? filteredSupportChats[0] ?? null;

  async function sendSupportReply(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSupportChat || !replyText.trim() || isSendingReply) return;

    setIsSendingReply(true);

    try {
      const clientUserId =
        selectedSupportChat.user1?.email === "info@luminuslatam.com"
          ? selectedSupportChat.user2?.id
          : selectedSupportChat.user1?.id;

      if (!clientUserId) return;

      const res = await fetch(`/api/admin/chats`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientId: clientUserId,
          body: replyText.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        notify({
          type: "error",
          title: "Error al enviar",
          message: data.message || "Error al enviar el mensaje de soporte.",
        });
        return;
      }

      setSupportChats((prev) =>
        prev.map((c) =>
          c.id === selectedSupportChat.id
            ? {
                ...c,
                messages: [
                  ...c.messages,
                  {
                    id: data.data.id,
                    body: data.data.body,
                    senderId: data.data.senderId,
                    createdAt: data.data.createdAt,
                  },
                ],
              }
            : c
        )
      );

      setReplyText("");
    } catch {
      notify({
        type: "error",
        title: "Error de conexión",
        message: "No se pudo conectar con el servidor.",
      });
    } finally {
      setIsSendingReply(false);
    }
  }

  return (
    <AdminPageShell mode="split">
      <AdminPageHeader title="Soporte" />

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(340px,1fr)_1.55fr] gap-5 items-stretch flex-1 min-h-0">
        {/* Left: Support Conversations */}
        <AdminCard
          className={`${showMobileDetail ? "hidden lg:flex" : "flex"} flex-col min-w-0 h-full overflow-hidden`}
        >
          <div className="p-3.5 border-b border-slate-200/80 bg-white shrink-0">
            <InputField
              value={supportSearch}
              onChange={(event) => setSupportSearch(event.target.value)}
              placeholder="Buscar por usuario"
              className="!h-10"
            />
          </div>

          <div className="grid grid-cols-[1.5fr_110px] border-b border-slate-200/80 bg-slate-50/80 px-4 py-2.5 text-meta font-jakarta font-bold uppercase tracking-wider text-slate-500 shrink-0">
            <span>Usuario</span>
            <span>Actividad</span>
          </div>

          <div className="divide-y divide-slate-100 flex-1 overflow-y-auto min-h-0">
            {filteredSupportChats.length === 0 ? (
              <EmptyState
                icon={<Headset className="w-5 h-5" />}
                title="Sin mensajes de soporte"
              />
            ) : (
              filteredSupportChats.map((chat) => {
                const active = chat.id === selectedSupportChat?.id;
                const clientUser =
                  chat.user1?.email === "info@luminuslatam.com" ? chat.user2 : chat.user1;

                return (
                  <button
                    key={chat.id}
                    type="button"
                    onClick={() => {
                      setSelectedSupportChatId(chat.id);
                      setShowMobileDetail(true);
                    }}
                    className={`grid w-full grid-cols-[1.5fr_110px] items-center px-4 py-3 text-left transition-colors outline-none cursor-pointer border-none ${
                      active ? "bg-slate-100" : "bg-white hover:bg-slate-50"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-3 pr-2">
                      {clientUser?.avatarUrl ? (
                        <img
                          src={clientUser.avatarUrl}
                          alt=""
                          className="h-9 w-9 rounded-xl object-cover shrink-0"
                        />
                      ) : (
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-label font-bold text-slate-600 uppercase shrink-0">
                          {(clientUser?.name || "?").slice(0, 1).toUpperCase()}
                        </span>
                      )}
                      <span className="min-w-0">
                        <span className="block truncate text-label font-semibold text-slate-900">
                          {clientUser?.name || "Usuario de Soporte"}
                        </span>
                        <span className="block truncate text-meta text-slate-500">
                          {clientUser?.email || "Sin email"}
                        </span>
                      </span>
                    </span>

                    <span className="text-meta text-slate-500">
                      {formatDate(chat.updatedAt || chat.createdAt)}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </AdminCard>

        {/* Right: Chat View & Reply */}
        {selectedSupportChat ? (
          <AdminCard className={`${showMobileDetail ? "flex" : "hidden lg:flex"} flex-col min-w-0 h-full overflow-hidden`}>
            <div className="lg:hidden p-3 bg-slate-900 text-white flex items-center shrink-0">
              <button
                type="button"
                onClick={() => setShowMobileDetail(false)}
                className="flex items-center gap-2 text-label text-white hover:text-slate-200 cursor-pointer bg-transparent border-none"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Volver a la lista</span>
              </button>
            </div>

            <div className="border-b border-slate-200/80 px-5 py-4 shrink-0 bg-white flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-title-section text-slate-900 truncate">
                  {selectedSupportChat.user1?.email === "info@luminuslatam.com"
                    ? selectedSupportChat.user2?.name
                    : selectedSupportChat.user1?.name}
                </h2>
                <p className="text-meta text-slate-500 truncate mt-0.5">
                  {selectedSupportChat.user1?.email === "info@luminuslatam.com"
                    ? selectedSupportChat.user2?.email
                    : selectedSupportChat.user1?.email}
                </p>
              </div>
              <AdminBadge variant="success">Soporte</AdminBadge>
            </div>

            <div className="flex-1 bg-slate-50 p-4 overflow-y-auto flex flex-col gap-3 min-h-0">
              {!selectedSupportChat.messages || selectedSupportChat.messages.length === 0 ? (
                <EmptyState
                  icon={<MessageSquare className="w-5 h-5" />}
                  title="Sin mensajes"
                />
              ) : (
                selectedSupportChat.messages.map((msg: any, idx: number) => {
                  const isLuminusAdmin =
                    msg.senderId !==
                    (selectedSupportChat.user1?.email === "info@luminuslatam.com"
                      ? selectedSupportChat.user2?.id
                      : selectedSupportChat.user1?.id);

                  return (
                    <div
                      key={msg.id || idx}
                      className={`flex flex-col gap-1 max-w-[80%] ${
                        isLuminusAdmin ? "self-end items-end" : "self-start"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 px-1">
                        <span className="text-meta font-semibold text-slate-600">
                          {isLuminusAdmin ? "Soporte LUMINUS" : "Usuario"}
                        </span>
                        <span className="text-meta text-slate-400">
                          {formatShortTime(msg.createdAt)}
                        </span>
                      </div>
                      <div
                        className={`rounded-2xl px-4 py-2.5 text-body leading-relaxed ${
                          isLuminusAdmin
                            ? "bg-slate-900 text-white"
                            : "bg-white border border-slate-200/90 text-slate-900"
                        }`}
                      >
                        {msg.content || msg.text || msg.body}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <form onSubmit={sendSupportReply} className="p-3 border-t border-slate-200/80 bg-white flex items-center gap-2 shrink-0">
              <div className="flex-1 min-w-0">
                <InputField
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Respuesta de soporte"
                  className="!h-10"
                />
              </div>
              <Button
                type="submit"
                variant="primary"
                size="md"
                disabled={isSendingReply || !replyText.trim()}
              >
                {isSendingReply ? "Enviando..." : "Responder"}
              </Button>
            </form>
          </AdminCard>
        ) : (
          <AdminCard className="hidden lg:flex items-center justify-center p-8 h-full">
            <EmptyState
              icon={<Headset className="w-5 h-5" />}
              title="Selecciona un chat"
            />
          </AdminCard>
        )}
      </div>
    </AdminPageShell>
  );
}
