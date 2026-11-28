import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth/session";
import { EmailMarketingStudio } from "./components/EmailMarketingStudio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function EmailMarketingPage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/auth/iniciar-sesion");
  }

  if (session.role !== "ADMIN") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F5F7FA] px-6 text-slate-950">
        <section className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-8 text-center">
          <h1 className="text-[24px] font-bold">Acceso restringido</h1>
          <p className="mt-3 text-[14px] leading-6 text-slate-500">
            Tu usuario no tiene permisos de administrador.
          </p>
        </section>
      </main>
    );
  }

  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F5F7FA] flex items-center justify-center text-sm text-slate-500">
          Cargando Estudio de Email Marketing...
        </div>
      }
    >
      <EmailMarketingStudio />
    </Suspense>
  );
}
