import { assertOnboarded } from "@/lib/auth/session";
import EspecialistasDirectoryClient from "./EspecialistasDirectoryClient";

export default async function EspecialistasPage() {
  await assertOnboarded("/especialistas");
  return <EspecialistasDirectoryClient />;
}
