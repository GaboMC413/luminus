"use client";

import React, { useState } from "react";
import { CheckCircle2, X } from "lucide-react";

const PLATFORM_URL = (
  process.env.NEXT_PUBLIC_PLATFORM_URL || "https://app.luminuslatam.com"
).replace(/\/+$/, "");

interface SpecialistLeadFormButtonProps {
  label?: string;
  className?: string;
}

export function SpecialistLeadFormButton({
  label = "Quiero ser parte",
  className = "flex sm:inline-flex items-center justify-center py-3.5 px-8 text-base font-normal text-slate-950 bg-white hover:bg-slate-100 rounded-2xl text-center w-full sm:w-auto sm:min-w-[240px] transition-colors cursor-pointer",
}: SpecialistLeadFormButtonProps) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [profession, setProfession] = useState("");
  const [city, setCity] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`${PLATFORM_URL}/api/especialistas/leads`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, profession, city }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || "No pudimos enviar tus datos. Intenta nuevamente.");
      }

      if (typeof window !== "undefined" && typeof (window as any).fbq === "function") {
        (window as any).fbq("track", "Lead", {
          content_name: "Specialist Interest",
          content_category: profession,
        });
      }

      setSubmitted(true);
    } catch (err: any) {
      setError(err.message || "Error al enviar tu solicitud.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        {label}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 text-left"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white text-slate-900 rounded-2xl border border-slate-200 p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-950">
                  Postúlate a la Red de Especialistas
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Déjanos tus datos básicos y te enviaremos tu enlace de acceso directo.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Cerrar"
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {submitted ? (
              <div className="py-6 text-center space-y-3">
                <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                <p className="text-sm font-semibold text-slate-900">
                  Recibimos tus datos
                </p>
                <p className="text-xs text-slate-500">
                  Nuestro equipo revisará tu perfil y te enviará la invitación a tu correo.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setSubmitted(false);
                    setName("");
                    setEmail("");
                    setProfession("");
                    setCity("");
                  }}
                  className="mt-2 px-5 py-2.5 rounded-xl bg-black text-white text-xs font-semibold cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3">
                {error && (
                  <p className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                    {error}
                  </p>
                )}

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Nombre completo</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Nombre y apellido"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:border-slate-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Correo electrónico</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Correo electrónico"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:border-slate-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">
                    Profesión o especialidad
                  </label>
                  <input
                    type="text"
                    required
                    value={profession}
                    onChange={(e) => setProfession(e.target.value)}
                    placeholder="Profesión o especialidad"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:border-slate-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Ciudad</label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Ciudad"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:border-slate-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl bg-black hover:bg-slate-800 text-white text-sm font-semibold transition cursor-pointer disabled:opacity-50"
                >
                  {loading ? "Enviando..." : "Enviar solicitud"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
