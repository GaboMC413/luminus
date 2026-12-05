import Image from "next/image";
import Link from "next/link";
import { CookieSettingsButton } from "@/components/legal/CookieConsentBanner";

export function Footer() {
  return (
    <footer className="w-full bg-white border-t border-slate-200 pt-8 pb-8 md:pt-10 md:pb-10 text-slate-800">
      <div className="max-w-[1440px] mx-auto px-4 md:px-10">
        {/* Top Grid: Brand + Navigation Columns */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-10 pb-8">
          {/* Brand Column */}
          <div className="md:col-span-4 flex flex-col items-start gap-4">
            <Link href="/" className="inline-flex items-center">
              <Image
                src="/logo-luminus-black.svg"
                alt="LUMINUS"
                width={140}
                height={24}
                className="h-5 w-auto"
              />
            </Link>
            <p className="text-sm text-slate-600 leading-relaxed max-w-xs">
              Una red para conectar, aprender y cuidar tu bienestar en Latinoamérica.
            </p>
            <div className="flex items-center gap-2.5 pt-1">
              <a
                href="https://www.youtube.com/@luminus_latam"
                target="_blank"
                rel="noopener noreferrer"
                className="p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 hover:border-slate-300 text-slate-600 hover:text-slate-900 transition-colors"
                aria-label="YouTube"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M19.615 3.184c-3.604-.246-11.631-.245-15.23 0-3.897.266-4.356 2.62-4.385 8.816.029 6.185.484 8.549 4.385 8.816 3.6.245 11.626.246 15.23 0 3.897-.266 4.356-2.62 4.385-8.816-.029-6.185-.484-8.549-4.385-8.816zm-10.615 12.816v-8l8 3.993-8 4.007z" />
                </svg>
              </a>
              <a
                href="https://www.instagram.com/luminus_latam/"
                target="_blank"
                rel="noopener noreferrer"
                className="p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 hover:border-slate-300 text-slate-600 hover:text-slate-900 transition-colors"
                aria-label="Instagram"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                </svg>
              </a>
              <a
                href="https://www.linkedin.com/in/gabrielmedcap/"
                target="_blank"
                rel="noopener noreferrer"
                className="p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 hover:border-slate-300 text-slate-600 hover:text-slate-900 transition-colors"
                aria-label="LinkedIn"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
                </svg>
              </a>
            </div>
          </div>

          {/* Navigation Columns */}
          <div className="md:col-span-8 grid grid-cols-2 sm:grid-cols-3 gap-8">
            {/* Explorar */}
            <div className="flex flex-col gap-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
                Explorar
              </h3>
              <nav aria-label="Explorar" className="flex flex-col items-start gap-2.5 text-sm text-slate-600">
                <Link href="/especialistas" className="hover:text-slate-900 transition-colors">
                  Para Especialistas
                </Link>
                <Link href="/proximasfechas" className="hover:text-slate-900 transition-colors">
                  Próximas fechas
                </Link>
                <Link href="/grabaciones" className="hover:text-slate-900 transition-colors">
                  Grabaciones
                </Link>
                <Link href="/sobre-nosotros" className="hover:text-slate-900 transition-colors">
                  Sobre nosotros
                </Link>
              </nav>
            </div>

            {/* Soporte */}
            <div className="flex flex-col gap-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
                Soporte
              </h3>
              <nav aria-label="Soporte" className="flex flex-col items-start gap-2.5 text-sm text-slate-600">
                <Link href="/preguntas-frecuentes" className="hover:text-slate-900 transition-colors">
                  Preguntas Frecuentes
                </Link>
                <Link href="/contacto" className="hover:text-slate-900 transition-colors">
                  Contáctanos
                </Link>
              </nav>
            </div>

            {/* Legal */}
            <div className="col-span-2 sm:col-span-1 flex flex-col gap-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
                Legal
              </h3>
              <nav aria-label="Legal" className="flex flex-col items-start gap-2.5 text-sm text-slate-600">
                <Link href="/legal" className="hover:text-slate-900 transition-colors">
                  Centro Legal
                </Link>
                <Link href="/legal/terminos" className="hover:text-slate-900 transition-colors">
                  Términos y Condiciones
                </Link>
                <Link href="/legal/condiciones-especialistas" className="hover:text-slate-900 transition-colors">
                  Condiciones Especialistas
                </Link>
                <Link href="/legal/privacidad" className="hover:text-slate-900 transition-colors">
                  Política de privacidad
                </Link>
                <Link href="/legal/cookies" className="hover:text-slate-900 transition-colors">
                  Política de cookies
                </Link>
                <CookieSettingsButton />
              </nav>
            </div>
          </div>
        </div>

        {/* Bottom Copyright Bar */}
        <div className="pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-slate-500">
          <p>© 2026 LUMINUS Latam.</p>
        </div>
      </div>
    </footer>
  );
}
