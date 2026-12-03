"use client";

import { useEffect } from "react";

const EXTERNAL_CONTACT_URL = "https://luminuslatam.com/contacto";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[PlatformGlobalError]", { digest: error.digest ?? null });
  }, [error]);

  return (
    <html lang="es">
      <body className="min-h-screen flex items-center justify-center px-4 py-12 bg-slate-50 text-slate-900 font-sans antialiased">
        <div className="max-w-md w-full rounded-2xl bg-white border border-slate-200/90 p-8 text-center shadow-none">
          <h1 className="text-xl font-semibold text-slate-900 mb-2">
            No pudimos cargar la plataforma
          </h1>
          <p className="text-sm text-slate-600 mb-6">
            Ocurrió un error inesperado. Nuestro equipo ya puede rastrear este incidente.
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
            <a
              href={EXTERNAL_CONTACT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto h-11 px-6 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors inline-flex items-center justify-center shadow-none"
            >
              Contáctanos
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
