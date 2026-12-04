import { Suspense } from "react";
import AccountCreationView from "@/features/membership/AccountCreationView";
import { PageLoader } from "@/components/ui/PageLoader";
import { getSessionUserSnapshot } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Crea tu cuenta — LUMINUS",
  description: "Únete a la red LUMINUS para conectar con personas conscientes en Latinoamérica.",
};

export default async function UnirmeCrearCuentaPage() {
  try {
    const snapshot = await getSessionUserSnapshot();
    if (snapshot?.active && snapshot.onboarded) {
      redirect("/inicio");
    }
  } catch (error: any) {
    if (error && typeof error === "object" && "digest" in error) {
      throw error;
    }
  }

  return (
    <Suspense fallback={<PageLoader className="min-h-screen" />}>
      <AccountCreationView />
    </Suspense>
  );
}
