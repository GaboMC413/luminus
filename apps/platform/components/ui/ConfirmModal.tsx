"use client";

import React from "react";
import { AlertTriangle } from "lucide-react";
import { Modal } from "./Modal";

export interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "danger" | "warning" | "default";
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  isOpen,
  title,
  message,
  confirmLabel = "Confirmar",
  cancelLabel = "Cancelar",
  variant = "default",
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const confirmButtonClass =
    variant === "danger"
      ? "bg-rose-600 hover:bg-rose-700 text-white"
      : variant === "warning"
        ? "bg-amber-600 hover:bg-amber-700 text-white"
        : "bg-slate-900 hover:bg-slate-800 text-white";

  const iconWrapClass =
    variant === "danger"
      ? "bg-rose-50 text-rose-600 border-rose-200"
      : variant === "warning"
        ? "bg-amber-50 text-amber-600 border-amber-200"
        : "bg-slate-100 text-slate-700 border-slate-200";

  return (
    <Modal
      isOpen={isOpen}
      onClose={onCancel}
      maxWidth="440px"
      title={
        <span className="flex items-center gap-2.5">
          <span
            className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${iconWrapClass}`}
          >
            <AlertTriangle className="w-4 h-4" />
          </span>
          <span>{title}</span>
        </span>
      }
      footer={
        <>
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${confirmButtonClass}`}
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      <p className="text-sm text-slate-600 leading-relaxed font-sans">{message}</p>
    </Modal>
  );
}

export default ConfirmModal;
