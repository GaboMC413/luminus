"use client";

import { useState, useMemo } from "react";
import { ArrowLeft, ArrowLeftRight, MessageSquare } from "lucide-react";
import { AdminChat } from "../../types";
import { InputField } from "@/components/ui/InputField";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDate, formatShortTime } from "../../utils";
import { AdminCard, AdminPageHeader, AdminPageShell } from "../AdminDesignSystem";

interface ChatsTabProps {
  chats: AdminChat[];
}

export function ChatsTab({ chats }: ChatsTabProps) {
  const [chatSearch, setChatSearch] = useState("");
  const [selectedChatId, setSelectedChatId] = useState<string>(chats[0]?.id ?? "");
  const [showMobileDetail, setShowMobileDetail] = useState(false);

  const filteredChats = useMemo(() => {
    const query = chatSearch.trim().toLowerCase();
    if (!query) return chats;

    return chats.filter((chat) => {
      const u1 = chat.user1?.name || "";
      const e1 = chat.user1?.email || "";
      const u2 = chat.user2?.name || "";
      const e2 = chat.user2?.email || "";

      return (
        u1.toLowerCase().includes(query) ||
        e1.toLowerCase().includes(query) ||
        u2.toLowerCase().includes(query) ||
        e2.toLowerCase().includes(query)
      );
    });
  }, [chats, chatSearch]);

  const selectedChat = chats.find((c) => c.id === selectedChatId) ?? filteredChats[0] ?? null;

  return (
    <AdminPageShell mode="split">
      <AdminPageHeader title="Registros de Chats" />

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(340px,1fr)_1.55fr] gap-5 items-stretch flex-1 min-h-0">
        {/* Left: Conversations List */}
        <AdminCard
          className={`${showMobileDetail ? "hidden lg:flex" : "flex"} flex-col min-w-0 h-full overflow-hidden`}
        >
          <div className="p-3.5 border-b border-slate-200/80 bg-white shrink-0">
            <InputField
              value={chatSearch}
              onChange={(event) => setChatSearch(event.target.value)}
              placeholder="Buscar por usuario o email"
              className="!h-10"
            />
          </div>

          <div className="grid grid-cols-[1fr_1fr_100px] border-b border-slate-200/80 bg-slate-50/80 px-4 py-2.5 text-meta font-jakarta font-bold uppercase tracking-wider text-slate-500 shrink-0">
            <span>Iniciador</span>
            <span>Contactado</span>
            <span>Fecha</span>
          </div>

          <div className="divide-y divide-slate-100 flex-1 overflow-y-auto min-h-0">
            {filteredChats.length === 0 ? (
              <EmptyState
                icon={<MessageSquare className="w-5 h-5" />}
                title="Sin conversaciones"
              />
            ) : (
              filteredChats.map((chat) => {
                const active = chat.id === selectedChat?.id;

                return (
                  <button
                    key={chat.id}
                    type="button"
                    onClick={() => {
                      setSelectedChatId(chat.id);
                      setShowMobileDetail(true);
                    }}
                    className={`grid w-full grid-cols-[1fr_1fr_100px] items-center px-4 py-3 text-left transition-colors outline-none border-none cursor-pointer ${
                      active ? "bg-slate-100" : "bg-white hover:bg-slate-50"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5 pr-2">
                      {chat.user1?.avatarUrl ? (
                        <img src={chat.user1.avatarUrl} alt="" className="h-8 w-8 rounded-xl object-cover shrink-0" />
                      ) : (
                        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-label font-bold text-slate-600 uppercase shrink-0">
                          {(chat.user1?.name || "?").slice(0, 1).toUpperCase()}
                        </span>
                      )}
                      <span className="min-w-0">
                        <span className="block truncate text-label font-semibold text-slate-900">
                          {chat.user1?.name || "Desconocido"}
                        </span>
                        <span className="block truncate text-meta text-slate-500">
                          {chat.user1?.email || "Sin email"}
                        </span>
                      </span>
                    </span>

                    <span className="flex min-w-0 items-center gap-2.5 pr-2">
                      {chat.user2?.avatarUrl ? (
                        <img src={chat.user2.avatarUrl} alt="" className="h-8 w-8 rounded-xl object-cover shrink-0" />
                      ) : (
                        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-label font-bold text-slate-600 uppercase shrink-0">
                          {(chat.user2?.name || "?").slice(0, 1).toUpperCase()}
                        </span>
                      )}
                      <span className="min-w-0">
                        <span className="block truncate text-label font-semibold text-slate-900">
                          {chat.user2?.name || "Desconocido"}
                        </span>
                        <span className="block truncate text-meta text-slate-500">
                          {chat.user2?.email || "Sin email"}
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

        {/* Right: Chat Transcript */}
        {selectedChat ? (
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

            <div className="border-b border-slate-200/80 px-5 py-4 shrink-0 bg-white flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-title-section text-slate-900 min-w-0">
                <span className="truncate">{selectedChat.user1?.name || "Usuario 1"}</span>
                <ArrowLeftRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="truncate">{selectedChat.user2?.name || "Usuario 2"}</span>
              </div>
              <span className="text-meta text-slate-500 shrink-0">
                {selectedChat.messages?.length || 0} mensajes
              </span>
            </div>

            <div className="flex-1 bg-slate-50 p-4 overflow-y-auto flex flex-col gap-3 min-h-0">
              {!selectedChat.messages || selectedChat.messages.length === 0 ? (
                <EmptyState
                  icon={<MessageSquare className="w-5 h-5" />}
                  title="Sin mensajes"
                />
              ) : (
                selectedChat.messages.map((msg: any, idx: number) => {
                  const isUser1 = msg.senderId === selectedChat.user1?.id;
                  const senderName = isUser1 ? selectedChat.user1?.name : selectedChat.user2?.name;

                  return (
                    <div
                      key={msg.id || idx}
                      className={`flex flex-col gap-1 max-w-[80%] ${
                        isUser1 ? "self-start" : "self-end items-end"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 px-1">
                        <span className="text-meta font-semibold text-slate-600">{senderName}</span>
                        <span className="text-meta text-slate-400">
                          {formatShortTime(msg.createdAt)}
                        </span>
                      </div>
                      <div
                        className={`rounded-2xl px-4 py-2.5 text-body leading-relaxed ${
                          isUser1
                            ? "bg-white border border-slate-200/90 text-slate-900"
                            : "bg-slate-900 text-white"
                        }`}
                      >
                        {msg.content || msg.text || msg.body}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </AdminCard>
        ) : (
          <AdminCard className="hidden lg:flex items-center justify-center p-8 h-full">
            <EmptyState
              icon={<MessageSquare className="w-5 h-5" />}
              title="Selecciona un chat"
            />
          </AdminCard>
        )}
      </div>
    </AdminPageShell>
  );
}
