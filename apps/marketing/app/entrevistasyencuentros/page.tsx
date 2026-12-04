import type { Metadata } from "next";
import { getDbEvents } from "@/lib/events";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { EventsHero } from "@/components/events/EventsHero";
import { EventsOverviewCard } from "@/components/events/EventsOverviewCard";
import { InterviewsSection } from "@/components/home/InterviewsSection";
import { EventsVoicesCallout } from "@/components/events/EventsVoicesCallout";
import { EventsFormatsGrid } from "@/components/events/EventsFormatsGrid";
import { EventsFaq } from "@/components/events/EventsFaq";
import { EventsClosingCta } from "@/components/events/EventsClosingCta";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Entrevistas y Encuentros | LUMINUS LATAM",
  description: "Participa en conversaciones en vivo, talleres y contenidos grabados junto a especialistas de toda la región. Nuevas miradas sobre el bienestar.",
  alternates: { canonical: "https://luminuslatam.com/entrevistasyencuentros" },
  openGraph: {
    title: "Entrevistas y Encuentros | LUMINUS LATAM",
    description: "Participa en conversaciones en vivo, talleres y contenidos grabados junto a especialistas de toda la región. Nuevas miradas sobre el bienestar.",
    url: "https://luminuslatam.com/entrevistasyencuentros",
    siteName: "LUMINUS LATAM",
    images: [
      {
        url: "/luminus_events.jpg",
        secureUrl: "https://luminuslatam.com/luminus_events.jpg",
        width: 1200,
        height: 630,
        type: "image/jpeg",
        alt: "Entrevistas y Encuentros | LUMINUS LATAM",
      },
    ],
    locale: "es_LA",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Entrevistas y Encuentros | LUMINUS LATAM",
    description: "Participa en conversaciones en vivo, talleres y contenidos grabados junto a especialistas de toda la región. Nuevas miradas sobre el bienestar.",
    images: ["/luminus_events.jpg"],
  },
};

export default async function EntrevistasYEncuentrosPage() {
  const dbEvents = await getDbEvents();
  const events = Array.isArray(dbEvents) ? dbEvents : [];

  return (
    <main className="w-full min-h-screen bg-white flex flex-col justify-start items-start">
      <Navbar />
      <div className="w-full pt-[64px]">
        <EventsHero />
        <EventsOverviewCard />
        <InterviewsSection
          events={events}
          isGrid={false}
          title="Entrevistas disponibles para ver en cualquier momento"
        />
        <EventsVoicesCallout />
        <EventsFormatsGrid />
        <EventsFaq />
        <EventsClosingCta />
      </div>
      <Footer />
    </main>
  );
}
