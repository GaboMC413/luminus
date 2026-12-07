"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { CheckCircle2, Clock } from "lucide-react";

interface ApplicationStatusViewProps {
  status?: "pending_review" | "approved" | "rejected";
  createdAt?: string | null;
  email?: string | null;
  onReapply?: () => void;
}

export function ApplicationStatusView({
  status = "pending_review",
  createdAt,
  email,
  onReapply,
}: ApplicationStatusViewProps) {
  const router = useRouter();
  const isApproved = status === "approved";
  const isRejected = status === "rejected";

  const formattedDate = createdAt
    ? new Date(createdAt).toLocaleDateString("es-ES", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      })
    : null;

  return (
    <div className="flex flex-col gap-6 animate-in fade-in duration-300">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-title-page text-slate-900">
          {isApproved
            ? "Ya formas parte de la Red de Especialistas"
            : isRejected ? "Tu aplicación no fue aprobada" : "Tu aplicación está en revisión"}
        </h1>
        <p className="text-body text-slate-600">
          {isApproved
            ? "Tu perfil profesional está activo en LUMINUS."
            : isRejected ? "Puedes revisar y enviar una nueva aplicación cuando estés listo."
              : "Nuestro Consejo de Expertos está evaluando tu perfil profesional."}
        </p>
      </div>

      <div className="flex flex-col gap-3 text-body text-slate-600">
        {isApproved ? (
          <p>
            Desde tu perfil puedes editar tus áreas de acompañamiento, configurar tus horarios de sesiones introductorias, publicar espacios de atención y compartir talleres o cursos.
          </p>
        ) : isRejected ? (
          <p>Gracias por tu interés en formar parte de la red. Puedes actualizar tu información y volver a postularte.</p>
        ) : (
          <>
            <p>
              Recibimos tu aplicación correctamente. Revisaremos tu formación, experiencia y enfoque profesional antes de confirmar tu incorporación a la red.
            </p>
            <p>
              Te enviaremos un correo cuando haya novedades o si necesitamos información adicional.
            </p>
          </>
        )}
      </div>

      <div className="flex flex-col gap-3 p-5 bg-white border border-slate-200/90 rounded-2xl shadow-none">
        <div className="flex justify-between items-center py-1 border-b border-slate-100">
          <span className="text-body text-slate-500">Estado</span>
          <div className="inline-flex items-center gap-1.5 text-emerald-700 text-label">
            {isApproved ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Aprobada</span>
              </>
            ) : isRejected ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-slate-500" />
                <span>No aprobada</span>
              </>
            ) : (
              <>
                <Clock className="w-4 h-4 text-emerald-700" />
                <span>En revisión</span>
              </>
            )}
          </div>
        </div>
        {formattedDate && (
          <div className="flex justify-between items-center py-1 border-b border-slate-100">
            <span className="text-body text-slate-500">
              {isApproved ? "Fecha de incorporación" : "Fecha de envío"}
            </span>
            <span className="text-label text-slate-900">{formattedDate}</span>
          </div>
        )}

        {email && (
          <div className="flex justify-between items-center py-1">
            <span className="text-body text-slate-500">Correo de contacto</span>
            <span className="text-label text-slate-900 truncate max-w-60 sm:max-w-80">
              {email}
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-3 mt-1">
        {isApproved ? (
          <>
            <Button
              onClick={() => router.push("/perfil-usuario")}
              variant="primary"
              className="w-full sm:w-auto px-6"
            >
              Ir a mi perfil profesional
            </Button>
            <Button
              onClick={() => router.push("/especialistas")}
              variant="secondary"
              className="w-full sm:w-auto px-5"
            >
              Ver directorio
            </Button>
          </>
        ) : isRejected ? (
          <>
            <Button onClick={onReapply} variant="primary" className="w-full sm:w-auto px-6">
              Enviar nueva aplicación
            </Button>
            <Button onClick={() => router.push("/especialistas")} variant="secondary" className="w-full sm:w-auto px-5">
              Volver a especialistas
            </Button>
          </>
        ) : (
          <>
            <Button
              onClick={() => router.push("/especialistas")}
              variant="primary"
              className="w-full sm:w-auto px-6"
            >
              Volver a especialistas
            </Button>
            <Button
              onClick={() => router.push("/inicio")}
              variant="ghost"
              className="w-full sm:w-auto"
            >
              Ir al inicio
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
