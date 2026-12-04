"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { PlatformLink } from "@/components/ui/PlatformLink";

export function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileDropdownOpen, setMobileDropdownOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  // Lock body scroll when mobile drawer is open
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileMenuOpen]);

  // Close menus on route change
  useEffect(() => {
    setMobileMenuOpen(false);
    setDropdownOpen(false);
  }, [pathname]);

  const handleNavClick = (id: string) => {
    setMobileMenuOpen(false);
    if (pathname !== "/") {
      router.push(`/#${id}`);
    } else {
      const element = document.getElementById(id);
      if (element) {
        element.scrollIntoView({ behavior: "smooth" });
      }
    }
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 w-full bg-white border-b border-slate-200 h-[64px]">
      <div className="w-full max-w-[1440px] mx-auto h-full flex items-center justify-between px-4 md:px-10">
        {/* Left: Logo & Navigation Links */}
        <div className="flex items-center gap-8 xl:gap-12">
          {/* Logo */}
          <Link href="/" className="flex items-center shrink-0">
            <Image
              src="/logo-luminus-black.svg"
              alt="LUMINUS"
              width={140}
              height={24}
              priority
              className="h-5 w-auto"
            />
          </Link>

          {/* Nav Links (Desktop) */}
          <nav className="hidden lg:flex items-center gap-6">
            <Link
              href="/especialistas"
              className="text-sm font-normal text-slate-800 hover:text-black transition-colors whitespace-nowrap"
            >
              Para Especialistas
            </Link>
            {/* Dropdown: Entrevistas y encuentros */}
            <div 
              className="relative"
              onMouseEnter={() => setDropdownOpen(true)}
              onMouseLeave={() => setDropdownOpen(false)}
            >
              <button
                onClick={() => setDropdownOpen(!dropdownOpen)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-normal text-slate-800 hover:bg-slate-100 hover:text-black transition-colors focus:outline-none cursor-pointer whitespace-nowrap ${
                  dropdownOpen ? "bg-slate-100 text-black" : ""
                }`}
              >
                <span>Entrevistas y encuentros</span>
                <svg 
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${dropdownOpen ? 'rotate-180' : ''}`}
                  fill="none" 
                  viewBox="0 0 24 24" 
                  stroke="currentColor" 
                  strokeWidth={2}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {dropdownOpen && (
                <div className="absolute left-0 top-full pt-1.5 z-50">
                  <div className="w-60 bg-white border border-slate-200 rounded-xl p-1.5 flex flex-col gap-0.5 text-left shadow-none">
                    <Link
                      href="/entrevistasyencuentros"
                      onClick={() => setDropdownOpen(false)}
                      className="block px-3.5 py-2.5 text-sm font-normal text-slate-800 hover:bg-slate-50 hover:text-black rounded-lg transition-colors"
                    >
                      Conoce la propuesta
                    </Link>
                    <Link
                      href="/grabaciones"
                      onClick={() => setDropdownOpen(false)}
                      className="block px-3.5 py-2.5 text-sm font-normal text-slate-800 hover:bg-slate-50 hover:text-black rounded-lg transition-colors"
                    >
                      Grabaciones
                    </Link>
                    <Link
                      href="/proximasfechas"
                      onClick={() => setDropdownOpen(false)}
                      className="block px-3.5 py-2.5 text-sm font-normal text-slate-800 hover:bg-slate-50 hover:text-black rounded-lg transition-colors"
                    >
                      Próximas fechas
                    </Link>
                  </div>
                </div>
              )}
            </div>

            <Link
              href="/preguntas-frecuentes"
              className="text-sm font-normal text-slate-800 hover:text-black transition-colors whitespace-nowrap"
            >
              Preguntas Frecuentes
            </Link>
            <Link
              href="/contacto"
              className="text-sm font-normal text-slate-800 hover:text-black transition-colors whitespace-nowrap"
            >
              Contactarnos
            </Link>
          </nav>
        </div>

        {/* Right: Auth Buttons + Mobile Hamburger Toggle grouped together */}
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2.5 md:gap-3">
            <PlatformLink
              href="https://app.luminuslatam.com/iniciar-sesion"
              className="px-5 lg:px-6 py-2 text-sm font-normal text-black border border-black rounded-xl hover:bg-slate-50 transition-colors text-center whitespace-nowrap inline-flex items-center justify-center"
            >
              Iniciar Sesión
            </PlatformLink>
            <PlatformLink
              href="https://app.luminuslatam.com/unirme"
              className="px-5 lg:px-6 py-2 text-sm font-normal text-white bg-black hover:bg-slate-800 rounded-xl transition-colors text-center whitespace-nowrap inline-flex items-center justify-center"
            >
              Unirme
            </PlatformLink>
          </div>

          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden w-11 h-11 flex items-center justify-center rounded-xl text-slate-900 hover:bg-slate-100 focus:outline-none cursor-pointer"
            aria-label="Abrir o cerrar menú de navegación"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? (
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Drawer (Full height below navbar, covering screen cleanly) */}
      {mobileMenuOpen && (
        <div className="fixed inset-x-0 top-[64px] bottom-0 bg-white z-50 px-6 pt-6 pb-[max(2.5rem,env(safe-area-inset-bottom))] flex flex-col justify-between overflow-y-auto lg:hidden">
          <div className="flex flex-col gap-4">
            <Link
              href="/especialistas"
              onClick={() => setMobileMenuOpen(false)}
              className="text-left py-2.5 text-lg font-normal text-slate-900 hover:text-black border-b border-slate-100"
            >
              Para Especialistas
            </Link>
            {/* Mobile Accordion Menu */}
            <div className="flex flex-col border-b border-slate-100 pb-1">
              <button
                onClick={() => setMobileDropdownOpen(!mobileDropdownOpen)}
                className="flex items-center justify-between py-2.5 text-lg font-normal text-slate-900 hover:text-black text-left focus:outline-none cursor-pointer"
              >
                <span>Entrevistas y encuentros</span>
                <svg 
                  className={`w-5 h-5 text-slate-500 transition-transform duration-200 ${mobileDropdownOpen ? 'rotate-180' : ''}`}
                  fill="none" 
                  viewBox="0 0 24 24" 
                  stroke="currentColor" 
                  strokeWidth={2}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              {mobileDropdownOpen && (
                <div className="flex flex-col pl-4 border-l border-slate-200 my-2 gap-2">
                  <Link
                    href="/entrevistasyencuentros"
                    onClick={() => {
                      setMobileDropdownOpen(false);
                      setMobileMenuOpen(false);
                    }}
                    className="py-2 text-base font-normal text-slate-700 hover:text-black transition-colors text-left"
                  >
                    Conoce la propuesta
                  </Link>
                  <Link
                    href="/grabaciones"
                    onClick={() => {
                      setMobileDropdownOpen(false);
                      setMobileMenuOpen(false);
                    }}
                    className="py-2 text-base font-normal text-slate-700 hover:text-black transition-colors text-left"
                  >
                    Grabaciones
                  </Link>
                  <Link
                    href="/proximasfechas"
                    onClick={() => {
                      setMobileDropdownOpen(false);
                      setMobileMenuOpen(false);
                    }}
                    className="py-2 text-base font-normal text-slate-700 hover:text-black transition-colors text-left"
                  >
                    Próximas fechas
                  </Link>
                </div>
              )}
            </div>

            <Link
              href="/preguntas-frecuentes"
              onClick={() => setMobileMenuOpen(false)}
              className="text-left py-2.5 text-lg font-normal text-slate-900 hover:text-black border-b border-slate-100"
            >
              Preguntas Frecuentes
            </Link>
            <Link
              href="/contacto"
              onClick={() => setMobileMenuOpen(false)}
              className="text-left py-2.5 text-lg font-normal text-slate-900 hover:text-black border-b border-slate-100"
            >
              Contactarnos
            </Link>
          </div>

          {/* Large Mobile CTA Buttons */}
          <div className="pt-6 flex flex-col gap-3.5 mt-auto">
            <PlatformLink
              href="https://app.luminuslatam.com/iniciar-sesion"
              className="w-full h-12 text-center text-base font-normal text-black border border-black rounded-2xl hover:bg-slate-50 transition-colors flex items-center justify-center cursor-pointer"
            >
              Iniciar Sesión
            </PlatformLink>
            <PlatformLink
              href="https://app.luminuslatam.com/unirme"
              className="w-full h-12 text-center text-base font-normal text-white bg-black hover:bg-slate-800 rounded-2xl transition-colors flex items-center justify-center shadow-sm cursor-pointer"
            >
              Unirme
            </PlatformLink>
          </div>
        </div>
      )}
    </header>
  );
}
