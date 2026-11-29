"use client";

import Link from "next/link";
import { ArrowLeft, Menu, User } from "lucide-react";
import { AdminTab } from "../types";
import { AdminNotificationBell } from "./AdminNotificationBell";

interface AdminHeaderProps {
  activeSectionLabel?: string;
  adminUser?: {
    name: string;
    email: string;
    avatarUrl: string;
  };
  onOpenMobileNav?: () => void;
  onSelectTab?: (tab: AdminTab) => void;
}

export function AdminHeader({
  activeSectionLabel,
  adminUser,
  onOpenMobileNav,
  onSelectTab,
}: AdminHeaderProps) {
  const displayName = adminUser?.name || "Administrador";
  const displayAvatar = adminUser?.avatarUrl || "";

  return (
    <header className="sticky top-0 z-40 w-full h-16 bg-white border-b border-slate-200/90 px-4 sm:px-6 flex items-center justify-between gap-3 shrink-0">
      {/* Left: Mobile Drawer Toggle, Logo, Admin Badge & Active Section */}
      <div className="flex items-center gap-2.5 min-w-0">
        {onOpenMobileNav && (
          <button
            type="button"
            onClick={onOpenMobileNav}
            aria-label="Abrir menú de administración"
            className="lg:hidden w-9 h-9 rounded-xl flex items-center justify-center text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer bg-transparent border border-slate-200 shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}

        <img src="/logo-luminus-black.svg" alt="Luminus" className="hidden sm:block h-5 shrink-0" />
        <img src="/iso-logo-black.svg" alt="Luminus" className="sm:hidden h-5 shrink-0" />

        <span className="px-2 py-0.5 text-meta font-jakarta font-bold tracking-wider uppercase bg-slate-100 text-slate-700 rounded-md border border-slate-200/80 shrink-0">
          Admin
        </span>

        {activeSectionLabel && (
          <div className="hidden md:flex items-center gap-2 text-label text-slate-400 min-w-0">
            <span>/</span>
            <span className="font-semibold text-slate-800 truncate">{activeSectionLabel}</span>
          </div>
        )}
      </div>

      {/* Right: Notification Bell, Admin Identity & Return to Platform */}
      <div className="flex items-center gap-2.5 shrink-0">
        <AdminNotificationBell onSelectTab={onSelectTab} />

        <div
          className="h-10 flex items-center gap-2 px-1.5 sm:pr-3 rounded-xl bg-slate-50 border border-slate-200/80 box-border"
          title={adminUser?.email}
        >
          {displayAvatar ? (
            <img
              src={displayAvatar}
              alt={displayName}
              className="w-7 h-7 rounded-lg object-cover shrink-0"
            />
          ) : (
            <div className="w-7 h-7 rounded-lg bg-slate-200/70 flex items-center justify-center shrink-0">
              <User className="w-4 h-4 text-slate-500" />
            </div>
          )}
          <span className="hidden sm:block text-label text-slate-800 max-w-36 truncate">
            {displayName}
          </span>
        </div>

        <Link
          href="/inicio"
          className="h-10 flex items-center gap-1.5 px-3.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:text-slate-900 hover:bg-slate-50 transition-colors text-label box-border"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span className="hidden sm:inline">Volver a LUMINUS</span>
        </Link>
      </div>
    </header>
  );
}
