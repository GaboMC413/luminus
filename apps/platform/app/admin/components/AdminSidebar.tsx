"use client";

import { useState } from "react";
import {
  Bell,
  Calendar,
  CalendarCheck,
  ChevronDown,
  ChevronRight,
  CreditCard,
  ExternalLink,
  FileText,
  Headset,
  HeartHandshake,
  History,
  HouseHeart,
  Inbox,
  LayoutGrid,
  Link2,
  Mail,
  Megaphone,
  MessageSquare,
  Search,
  UserCircle,
  X,
} from "lucide-react";
import { AdminTab } from "../types";

export const ADMIN_TAB_LABELS: Record<AdminTab, string> = {
  usuarios: "Usuarios",
  suscripciones: "Suscripciones",
  especialistas: "Especialistas",
  espacios: "Espacios",
  sesiones: "Sesiones introductorias",
  eventos: "Eventos",
  publicaciones: "Publicaciones",
  soporte: "Soporte",
  contacto: "Contacto web",
  busquedas: "Búsquedas de la red",
  emails: "Correos enviados",
  chats: "Registros de chats",
  logs: "Historial de acciones",
  categorias: "Categorías",
  notificaciones: "Notificaciones",
  marketing: "Email marketing",
  links: "Links",
};

interface NavItem {
  id?: AdminTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
  upcoming?: boolean;
  onClick?: () => void;
}

interface AdminSidebarProps {
  activeTab: AdminTab;
  setActiveTab: (tab: AdminTab) => void;
  pendingSuggestionsCount: number;
  pendingPostsCount?: number;
  pendingSessionsCount?: number;
  onSelectCategories?: () => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export function AdminSidebar({
  activeTab,
  setActiveTab,
  pendingSuggestionsCount,
  pendingPostsCount = 0,
  pendingSessionsCount = 0,
  onSelectCategories,
  mobileOpen = false,
  onCloseMobile,
}: AdminSidebarProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [registrosOpen, setRegistrosOpen] = useState(false);
  const [ajustesOpen, setAjustesOpen] = useState(false);

  const selectTab = (tab: AdminTab, extra?: () => void) => {
    setActiveTab(tab);
    extra?.();
    onCloseMobile?.();
  };

  const coreItems: NavItem[] = [
    { id: "usuarios", label: "Usuarios", icon: UserCircle, onClick: () => selectTab("usuarios") },
    { id: "suscripciones", label: "Suscripciones", icon: CreditCard, onClick: () => selectTab("suscripciones") },
    { id: "especialistas", label: "Especialistas", icon: HeartHandshake, onClick: () => selectTab("especialistas") },
    { id: "espacios", label: "Espacios", icon: HouseHeart, onClick: () => selectTab("espacios") },
    {
      id: "sesiones",
      label: "Sesiones introductorias",
      icon: CalendarCheck,
      badge: pendingSessionsCount,
      onClick: () => selectTab("sesiones"),
    },
    { id: "eventos", label: "Eventos", icon: Calendar, onClick: () => selectTab("eventos") },
    {
      id: "publicaciones",
      label: "Publicaciones",
      icon: FileText,
      badge: pendingPostsCount,
      onClick: () => selectTab("publicaciones"),
    },
    { id: "soporte", label: "Soporte", icon: Headset, onClick: () => selectTab("soporte") },
    { id: "contacto", label: "Contacto web", icon: Inbox, onClick: () => selectTab("contacto") },
  ];

  const registrosItems: NavItem[] = [
    { id: "busquedas", label: "Búsquedas de la red", icon: Search, onClick: () => selectTab("busquedas") },
    { id: "emails", label: "Correos enviados", icon: Mail, onClick: () => selectTab("emails") },
    { id: "chats", label: "Registros de chats", icon: MessageSquare, onClick: () => selectTab("chats") },
    { id: "logs", label: "Historial de acciones", icon: History, onClick: () => selectTab("logs") },
  ];

  const ajustesItems: NavItem[] = [
    {
      id: "categorias",
      label: "Categorías",
      icon: LayoutGrid,
      onClick: () => selectTab("categorias", onSelectCategories),
    },
    {
      id: "notificaciones",
      label: "Notificaciones",
      icon: Bell,
      onClick: () => selectTab("notificaciones"),
    },
    { id: "links", label: "Links", icon: Link2, onClick: () => selectTab("links") },
  ];

  const renderItem = (item: NavItem, isCollapsed: boolean, indented = false) => {
    const isActive = Boolean(item.id && activeTab === item.id);
    const hasBadge = Boolean(item.badge && item.badge > 0);
    const Icon = item.icon;

    return (
      <div key={item.label} className="relative group">
        <button
          type="button"
          disabled={item.upcoming}
          onClick={item.onClick}
          aria-label={item.label}
          className={`w-full h-9 rounded-xl flex items-center transition-colors border-none outline-none text-label relative ${
            isCollapsed ? "justify-center px-0" : indented ? "pl-3 pr-2.5 gap-2.5" : "px-2.5 gap-2.5"
          } ${
            item.upcoming
              ? "text-slate-400 cursor-not-allowed opacity-70 bg-transparent"
              : isActive
                ? "bg-slate-900 text-white font-semibold cursor-pointer"
                : "bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer font-medium"
          }`}
        >
          <Icon className="w-4 h-4 shrink-0" />

          {!isCollapsed && (
            <span className="truncate flex-1 text-left">{item.label}</span>
          )}

          {!isCollapsed && hasBadge && (
            <span
              className={`px-1.5 py-0.5 rounded-full text-meta font-bold leading-none shrink-0 ${
                isActive ? "bg-amber-400 text-slate-900" : "bg-amber-500 text-white"
              }`}
            >
              {item.badge}
            </span>
          )}

          {isCollapsed && hasBadge && (
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-amber-500 ring-2 ring-white" />
          )}
        </button>
      </div>
    );
  };

  const renderGroup = (
    title: string,
    items: NavItem[],
    isOpen: boolean,
    toggle: () => void,
    isCollapsed: boolean
  ) => (
    <div className="pt-2">
      {!isCollapsed ? (
        <button
          type="button"
          onClick={toggle}
          className="w-full px-2.5 py-1.5 flex items-center justify-between text-meta font-jakarta font-bold uppercase tracking-wider text-slate-400 hover:text-slate-700 cursor-pointer bg-transparent border-none"
        >
          <span>{title}</span>
          {isOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        </button>
      ) : isOpen ? (
        <div className="my-1.5 mx-2 border-t border-slate-200/80" />
      ) : null}
      {isOpen && (
        <div className="space-y-0.5 mt-0.5">
          {items.map((item) => renderItem(item, isCollapsed, !isCollapsed))}
        </div>
      )}
    </div>
  );

  const renderNavContent = (isCollapsed: boolean) => (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-0.5">
        {coreItems.map((item) => renderItem(item, isCollapsed))}

        {renderGroup("Registros", registrosItems, registrosOpen, () => setRegistrosOpen((v) => !v), isCollapsed)}
        {renderGroup("Ajustes", ajustesItems, ajustesOpen, () => setAjustesOpen((v) => !v), isCollapsed)}

        <div className="pt-3">
          <a
            href="/admin/email-marketing"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onCloseMobile?.()}
            aria-label="Email marketing (abrir en nueva pestaña)"
            className={`w-full h-9 rounded-xl flex items-center transition-colors border border-slate-200 bg-slate-50/80 hover:bg-slate-100 hover:border-slate-300 text-slate-800 font-semibold text-label outline-none ${
              isCollapsed ? "justify-center px-0" : "px-2.5 gap-2.5"
            }`}
          >
            <Megaphone className="w-4 h-4 shrink-0 text-slate-700" />
            {!isCollapsed && (
              <>
                <span className="truncate flex-1 text-left">Email marketing</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              </>
            )}
          </a>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar: fixed w-16 layout slot, expands as overlay on hover */}
      <div className="hidden lg:block relative w-16 shrink-0 lg:h-[calc(100vh-64px)] lg:sticky lg:top-16 z-40">
        <aside
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          className={`absolute inset-y-0 left-0 flex flex-col border-r border-slate-200/90 bg-white transition-[width,box-shadow] duration-200 ${
            isHovered ? "w-60 shadow-xl" : "w-16"
          }`}
        >
          {renderNavContent(!isHovered)}
        </aside>
      </div>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative w-72 max-w-[85vw] h-full bg-white border-r border-slate-200 flex flex-col z-10 animate-in slide-in-from-left duration-200">
            <div className="h-16 px-4 border-b border-slate-200 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <img src="/logo-luminus-black.svg" alt="Luminus" className="h-4" />
                <span className="px-2 py-0.5 text-meta font-jakarta font-bold uppercase tracking-wider bg-slate-100 text-slate-700 rounded-md border border-slate-200">
                  Admin
                </span>
              </div>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Cerrar menú"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer bg-transparent border-none"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 min-h-0">{renderNavContent(false)}</div>
          </aside>
        </div>
      )}
    </>
  );
}
