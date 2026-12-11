"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeft,
  Home,
  Mail,
  Menu,
  Send,
  Target,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { AdminFeedbackProvider } from "../../components/AdminFeedbackProvider";

const NAV_ITEMS = [
  { href: "/admin/marketing", label: "Inicio", icon: Home, exact: true },
  { href: "/admin/marketing/crm", label: "CRM", icon: UserCheck, exact: false },
  { href: "/admin/marketing/contacts", label: "Contactos", icon: Users, exact: false },
  { href: "/admin/marketing/audiences", label: "Audiencias", icon: Target, exact: false },
  { href: "/admin/marketing/campaigns", label: "Campañas", icon: Mail, exact: false },
  { href: "/admin/marketing/send", label: "Envíos", icon: Send, exact: false },
];

export function MarketingCentreShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/admin/marketing";
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [isSidebarHovered, setIsSidebarHovered] = useState(false);

  const isItemActive = (item: (typeof NAV_ITEMS)[number]) =>
    item.exact
      ? pathname === item.href
      : pathname === item.href || pathname.startsWith(`${item.href}/`);

  const activeSection = NAV_ITEMS.find(isItemActive)?.label || "Inicio";

  const renderSidebarNav = (isCollapsed: boolean) => (
    <nav className="px-2.5 py-3 space-y-0.5" aria-label="Secciones de Marketing">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = isItemActive(item);

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setMobileSidebarOpen(false)}
            aria-label={item.label}
            title={isCollapsed ? item.label : undefined}
            className={`w-full h-9 rounded-xl flex items-center text-label transition-colors ${
              isCollapsed ? "justify-center px-0" : "px-2.5 gap-2.5"
            } ${
              active
                ? "bg-slate-900 text-white font-semibold"
                : "bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium"
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            {!isCollapsed && <span className="truncate">{item.label}</span>}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <AdminFeedbackProvider>
      <div className="min-h-screen bg-slate-50 text-slate-900 font-sans antialiased flex flex-col">
        <header className="sticky top-0 z-40 w-full h-16 bg-white border-b border-slate-200/90 px-4 sm:px-6 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setMobileSidebarOpen((v) => !v)}
              aria-label="Abrir navegación"
              className="lg:hidden !w-9 !h-9 !px-0 shrink-0"
            >
              <Menu className="w-4 h-4" />
            </Button>

            <Link href="/admin/marketing" className="flex items-center gap-2.5 shrink-0">
              <img src="/logo-luminus-black.svg" alt="Luminus" className="hidden sm:block h-5 shrink-0" />
              <img src="/iso-logo-black.svg" alt="Luminus" className="sm:hidden h-5 shrink-0" />
              <span className="px-2 py-0.5 text-meta font-jakarta font-bold tracking-wider uppercase bg-slate-100 text-slate-700 rounded-md border border-slate-200/80">
                Marketing
              </span>
            </Link>

            <div className="hidden md:flex items-center gap-2 text-label text-slate-400 min-w-0">
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-slate-800 truncate">{activeSection}</span>
            </div>
          </div>

          <Link
            href="/admin"
            className="h-10 inline-flex items-center gap-1.5 px-3.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:text-slate-900 hover:bg-slate-50 transition-colors text-label font-semibold shrink-0"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">Volver al panel</span>
          </Link>
        </header>

        <div className="flex-1 flex relative min-h-0">
          <div className="hidden lg:block relative w-16 shrink-0 lg:h-[calc(100vh-64px)] lg:sticky lg:top-16 z-40">
            <aside
              onMouseEnter={() => setIsSidebarHovered(true)}
              onMouseLeave={() => setIsSidebarHovered(false)}
              className={`absolute inset-y-0 left-0 flex flex-col border-r border-slate-200/90 bg-white transition-[width,box-shadow] duration-200 ${
                isSidebarHovered ? "w-60 shadow-xl" : "w-16"
              }`}
            >
              {renderSidebarNav(!isSidebarHovered)}
            </aside>
          </div>

          {mobileSidebarOpen && (
            <div
              className="fixed inset-0 z-50 bg-slate-900/40 lg:hidden flex"
              onClick={() => setMobileSidebarOpen(false)}
            >
              <aside
                className="w-64 bg-white h-full border-r border-slate-200/90 pt-3 flex flex-col"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="px-4 pb-3 border-b border-slate-100 flex items-center justify-between">
                  <span className="text-meta font-jakarta font-bold uppercase tracking-wider text-slate-500">
                    Navegación
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setMobileSidebarOpen(false)}
                    aria-label="Cerrar navegación"
                    className="!w-8 !h-8 !px-0"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
                {renderSidebarNav(false)}
              </aside>
            </div>
          )}

          <div className="flex-1 min-w-0 bg-slate-50">
            <main className="w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-5">
              {children}
            </main>
          </div>
        </div>
      </div>
    </AdminFeedbackProvider>
  );
}
