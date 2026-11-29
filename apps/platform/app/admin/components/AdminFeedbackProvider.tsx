"use client";

import React, { createContext, useCallback, useContext, useRef, useState } from "react";
import { Toast, ToastProps } from "@/components/ui/Toast";
import { ConfirmModal } from "@/components/ui/ConfirmModal";

export interface NotifyOptions {
  title: string;
  message?: string;
  type?: ToastProps["type"];
  autoCloseMs?: number;
}

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "danger" | "warning" | "default";
}

interface AdminFeedbackContextValue {
  notify: (options: NotifyOptions) => void;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
}

const AdminFeedbackContext = createContext<AdminFeedbackContextValue | null>(null);

export function AdminFeedbackProvider({ children }: { children: React.ReactNode }) {
  const [toastState, setToastState] = useState<
    NotifyOptions & { isOpen: boolean; key: number }
  >({
    isOpen: false,
    title: "",
    type: "info",
    key: 0,
  });

  const [confirmState, setConfirmState] = useState<
    (ConfirmOptions & { isOpen: boolean }) | null
  >(null);
  const resolverRef = useRef<((value: boolean) => void) | null>(null);

  const notify = useCallback((options: NotifyOptions) => {
    setToastState((prev) => ({
      ...options,
      isOpen: true,
      key: prev.key + 1,
    }));
  }, []);

  const confirm = useCallback((options: ConfirmOptions) => {
    if (resolverRef.current) {
      resolverRef.current(false);
      resolverRef.current = null;
    }
    setConfirmState({ ...options, isOpen: true });
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
    });
  }, []);

  const handleConfirmClose = useCallback((accepted: boolean) => {
    setConfirmState(null);
    if (resolverRef.current) {
      resolverRef.current(accepted);
      resolverRef.current = null;
    }
  }, []);

  return (
    <AdminFeedbackContext.Provider value={{ notify, confirm }}>
      {children}

      <Toast
        key={toastState.key}
        isOpen={toastState.isOpen}
        onClose={() => setToastState((prev) => ({ ...prev, isOpen: false }))}
        title={toastState.title}
        message={toastState.message}
        type={toastState.type || "info"}
        autoCloseMs={toastState.autoCloseMs}
      />

      {confirmState && (
        <ConfirmModal
          isOpen={confirmState.isOpen}
          title={confirmState.title}
          message={confirmState.message}
          confirmLabel={confirmState.confirmLabel}
          cancelLabel={confirmState.cancelLabel}
          variant={confirmState.variant}
          onConfirm={() => handleConfirmClose(true)}
          onCancel={() => handleConfirmClose(false)}
        />
      )}
    </AdminFeedbackContext.Provider>
  );
}

export function useAdminFeedback(): AdminFeedbackContextValue {
  const ctx = useContext(AdminFeedbackContext);
  if (!ctx) {
    throw new Error("useAdminFeedback must be used within AdminFeedbackProvider");
  }
  return ctx;
}
