import { assertOnboarded } from "@/lib/auth/session";
import { getPastEvents } from "@/lib/queries/platformData";
import GrabacionesClient from "./GrabacionesClient";

export default async function GrabacionesPage() {
  await assertOnboarded("/grabaciones");
  const initialRecordings = await getPastEvents();
  return <GrabacionesClient initialRecordings={initialRecordings} />;
}
