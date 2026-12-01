import SpecialistSignUpWizard from "@/features/auth/SpecialistSignUpWizard";
import { getCurrentSession } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Únete como Especialista — LUMINUS",
  description: "Sé parte de la red de especialistas y profesionales del bienestar en Latinoamérica.",
};

export default async function UnirmeEspecialistaPage() {
  const session = await getCurrentSession();
  if (session) {
    const { prisma } = await import("@/lib/db");
    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: {
        status: true,
        profile: { select: { isOnboarded: true } },
        specialistProfile: { select: { userId: true } },
        specialistPostulations: { select: { id: true }, take: 1 },
      },
    });

    const alreadyOnboardedOrApplied =
      user?.status === "active" &&
      (Boolean(user.profile?.isOnboarded) ||
        Boolean(user.specialistProfile) ||
        user.specialistPostulations.length > 0);

    if (alreadyOnboardedOrApplied) {
      redirect("/especialistas/unirme");
    }
  }

  return <SpecialistSignUpWizard />;
}
