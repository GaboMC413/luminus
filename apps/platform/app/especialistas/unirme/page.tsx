import { redirect } from "next/navigation";
import { assertOnboarded, getCurrentSession } from "@/lib/auth/session";
import SpecialistUnirmeClient from "./SpecialistUnirmeClient";

export default async function SpecialistUnirmePage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/unirme/especialista");
  }

  await assertOnboarded("/especialistas/unirme");
  return <SpecialistUnirmeClient />;
}
