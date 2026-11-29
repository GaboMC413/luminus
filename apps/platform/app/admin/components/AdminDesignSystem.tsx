"use client";

import React from "react";

export interface AdminPageShellProps {
  mode?: "split" | "scroll" | "settings";
  children: React.ReactNode;
  className?: string;
}

export function AdminPageShell({
  mode = "scroll",
  children,
  className = "",
}: AdminPageShellProps) {
  const modeClass =
    mode === "split"
      ? "w-full px-4 sm:px-6 lg:px-8 py-6 lg:h-[calc(100vh-64px)] lg:overflow-hidden flex flex-col gap-5 box-border"
      : mode === "settings"
        ? "w-full max-w-3xl px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-5 box-border"
        : "w-full px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-5 box-border";

  return <div className={`${modeClass} ${className}`}>{children}</div>;
}

export interface AdminPageHeaderProps {
  title: string;
  actions?: React.ReactNode;
  className?: string;
}

export function AdminPageHeader({
  title,
  actions,
  className = "",
}: AdminPageHeaderProps) {
  return (
    <header
      className={`flex flex-wrap items-center justify-between gap-3 shrink-0 ${className}`}
    >
      <h1 className="text-title-page">{title}</h1>
      {actions && (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      )}
    </header>
  );
}

export interface AdminCardProps {
  children: React.ReactNode;
  className?: string;
}

export function AdminCard({ children, className = "" }: AdminCardProps) {
  return (
    <div
      className={`bg-white rounded-2xl border border-slate-200/90 shadow-none overflow-hidden ${className}`}
    >
      {children}
    </div>
  );
}

export type AdminBadgeVariant =
  | "neutral"
  | "success"
  | "warning"
  | "danger"
  | "active"
  | "pending"
  | "disabled"
  | "deleted"
  | "admin"
  | "specialist"
  | "user"
  | "plan"
  | "ghost"
  | "default";

export interface AdminBadgeProps {
  variant?: AdminBadgeVariant;
  children: React.ReactNode;
  className?: string;
}

export function AdminBadge({
  variant = "neutral",
  children,
  className = "",
}: AdminBadgeProps) {
  const tone =
    variant === "success" || variant === "active"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200/80"
      : variant === "warning" || variant === "pending"
        ? "bg-amber-50 text-amber-700 border-amber-200/80"
        : variant === "danger" || variant === "deleted"
          ? "bg-rose-50 text-rose-700 border-rose-200/80"
          : "bg-slate-100 text-slate-700 border-slate-200/80";

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-meta font-jakarta font-semibold border whitespace-nowrap ${tone} ${className}`}
    >
      {children}
    </span>
  );
}

export interface AdminDetailRowProps {
  label: string;
  value: React.ReactNode;
  subValue?: React.ReactNode;
  className?: string;
}

export function AdminDetailRow({
  label,
  value,
  subValue,
  className = "",
}: AdminDetailRowProps) {
  return (
    <div
      className={`flex items-start justify-between gap-4 py-2.5 px-3 border-b border-slate-100 last:border-0 ${className}`}
    >
      <span className="text-label text-slate-500 shrink-0 pt-0.5">{label}</span>
      <div className="text-right min-w-0 flex-1">
        <span className="text-body text-slate-900 font-medium block truncate">
          {value || "-"}
        </span>
        {subValue && (
          <span className="text-meta text-slate-500 block truncate mt-0.5">
            {subValue}
          </span>
        )}
      </div>
    </div>
  );
}

export interface AdminSectionHeaderProps {
  title: string;
  action?: React.ReactNode;
  className?: string;
}

export function AdminSectionHeader({
  title,
  action,
  className = "",
}: AdminSectionHeaderProps) {
  return (
    <div className={`flex items-center justify-between gap-4 mb-3 ${className}`}>
      <h2 className="text-title-section text-slate-900">{title}</h2>
      {action && <div>{action}</div>}
    </div>
  );
}
