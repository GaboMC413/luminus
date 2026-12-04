import { assertOnboarded } from "@/lib/auth/session";
import InicioClient from "./InicioClient";

export default async function InicioPage() {
  await assertOnboarded("/inicio");
  return <InicioClient />;
}
