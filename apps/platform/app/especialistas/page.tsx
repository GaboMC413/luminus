import { assertOnboarded } from "@/lib/auth/session";
import {
  getSpecialistsDirectory,
  getSpecialistApplicationStatus,
} from "@/lib/queries/platformData";
import EspecialistasDirectoryClient from "./EspecialistasDirectoryClient";

export default async function EspecialistasPage() {
  const session = await assertOnboarded("/especialistas");
  const [initialSpecialists, initialApplication] = await Promise.all([
    getSpecialistsDirectory(),
    getSpecialistApplicationStatus(session.userId),
  ]);

  return (
    <EspecialistasDirectoryClient
      initialSpecialists={initialSpecialists}
      initialApplication={initialApplication}
    />
  );
}
