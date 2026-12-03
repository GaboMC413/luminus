"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const EXTERNAL_CONTACT_URL = "https://luminuslatam.com/contacto";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const pathname = usePathname();
  const isOnInicio = !pathname || pathname === "/" || pathname.startsWith("/inicio");

  useEffect(() => {
    console.error("[PlatformErrorBoundary]", { digest: error.digest ?? null });
  }, [error]);

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-12 bg-slate-50">
      <div className="max-w-md w-full rounded-2xl bg-white border border-slate-200/90 p-8 text-center shadow-none">
        <h1 className="text-xl font-semibold font-jakarta text-slate-900 mb-2">
          Algo salió mal
        </h1>
        <p className="text-sm text-slate-600 mb-6">
          Ocurrió un problema inesperado al cargar esta sección. Por favor, intenta nuevamente.
        </p>
        {error.digest ? (
          <p className="text-xs text-slate-400 mb-6 font-mono">
            Código de referencia: {error.digest}
          </p>
        ) : null}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="w-full sm:w-auto h-11 px-6 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors cursor-pointer border-none shadow-none"
          >
            Reintentar
          </button>
          {isOnInicio ? (
            <a
              href={EXTERNAL_CONTACT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto h-11 px-6 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors inline-flex items-center justify-center shadow-none"
            >
              Contáctanos
            </a>
          ) : (
            <Link
              href="/inicio"
              className="w-full sm:w-auto h-11 px-6 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors inline-flex items-center justify-center shadow-none"
            >
              Volver al inicio
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
