import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth/session";
import { AdminCard } from "../components/AdminDesignSystem";
import { MarketingCentreShell } from "./components/MarketingCentreShell";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function MarketingCentreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/auth/iniciar-sesion");
  }

  if (session.role !== "ADMIN") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6 text-slate-900">
        <AdminCard className="w-full max-w-md p-8 text-center">
          <h1 className="text-title-page text-slate-900">Acceso restringido</h1>
          <p className="mt-3 text-body text-slate-500">
            Tu usuario no tiene permisos de administrador.
          </p>
        </AdminCard>
      </main>
    );
  }

  return <MarketingCentreShell>{children}</MarketingCentreShell>;
}
