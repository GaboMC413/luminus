import SpecialistSignUpWizard from "@/features/auth/SpecialistSignUpWizard";
import { getSessionUserSnapshot } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Únete como Especialista — LUMINUS",
  description: "Sé parte de la red de especialistas y profesionales del bienestar en Latinoamérica.",
};

export default async function UnirmeEspecialistaPage() {
  try {
    const snapshot = await getSessionUserSnapshot();
    if (snapshot?.active && (snapshot.onboarded || snapshot.hasSpecialistFlow)) {
      redirect("/especialistas/unirme");
    }
  } catch (error: any) {
    if (error && typeof error === "object" && "digest" in error) {
      throw error;
    }
  }

  return <SpecialistSignUpWizard />;
}
