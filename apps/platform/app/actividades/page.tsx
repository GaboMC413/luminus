import { assertOnboarded } from "@/lib/auth/session";
import { getUpcomingEvents, getUserInscriptions } from "@/lib/queries/platformData";
import ActividadesClient from "./ActividadesClient";

export default async function ActividadesPage() {
  const session = await assertOnboarded("/actividades");
  const [initialUpcoming, initialInscribed] = await Promise.all([
    getUpcomingEvents(session.email),
    getUserInscriptions(session.email),
  ]);

  return (
    <ActividadesClient
      initialUpcoming={initialUpcoming}
      initialInscribed={initialInscribed}
    />
  );
}
