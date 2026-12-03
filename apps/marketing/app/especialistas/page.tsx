import type { Metadata } from "next";
import { getDbEvents } from "@/lib/events";
import youtubeVideos from "@/data/youtube_videos.json";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { SpecialistsHero } from "@/components/specialists/SpecialistsHero";
import { SpecialistsOverviewCard } from "@/components/specialists/SpecialistsOverviewCard";
import { SpecialistsInterviewsSection } from "@/components/specialists/SpecialistsInterviewsSection";
import { SpecialistsDisciplines } from "@/components/specialists/SpecialistsDisciplines";
import { SpecialistsPlatformFeatures } from "@/components/specialists/SpecialistsPlatformFeatures";
import { SpecialistsControlBanner } from "@/components/specialists/SpecialistsControlBanner";
import { SpecialistsProcessSteps } from "@/components/specialists/SpecialistsProcessSteps";
import { SpecialistsFaq } from "@/components/specialists/SpecialistsFaq";
import { SpecialistsClosingCta } from "@/components/specialists/SpecialistsClosingCta";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Forma parte de la Red de Especialistas | LUMINUS LATAM",
  description: "Presenta tu trabajo, ofrece sesiones introductorias y conecta con personas en toda Latinoamérica sin perder tu independencia. Postularte hoy es simple y sin costo.",
  alternates: { canonical: "https://luminuslatam.com/especialistas" },
  openGraph: {
    title: "Forma parte de la Red de Especialistas | LUMINUS LATAM",
    description: "Presenta tu trabajo, ofrece sesiones introductorias y conecta con personas en toda Latinoamérica sin perder tu independencia. Postularte hoy es simple y sin costo.",
    url: "https://luminuslatam.com/especialistas",
    siteName: "LUMINUS LATAM",
    images: [
      {
        url: "/og-especialistas.png",
        secureUrl: "https://luminuslatam.com/og-especialistas.png",
        width: 1200,
        height: 630,
        type: "image/png",
        alt: "Forma parte de la Red de Especialistas | LUMINUS LATAM",
      },
    ],
    locale: "es_LA",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Forma parte de la Red de Especialistas | LUMINUS LATAM",
    description: "Presenta tu trabajo, ofrece sesiones introductorias y conecta con personas en toda Latinoamérica sin perder tu independencia. Postularte hoy es simple y sin costo.",
    images: ["/og-especialistas.png"],
  },
};

export default async function SpecialistsPage() {
  let dbEvents: any[] = [];
  const jsonEvents: any[] = Array.isArray(youtubeVideos) ? youtubeVideos : [];

  // 1. Fetch from DB
  const rawDb = await getDbEvents();
  if (Array.isArray(rawDb) && rawDb.length > 0) {
    dbEvents = rawDb;
  }

  // Deduplicate: DB events take priority over jsonEvents
  const dbKeys = new Set<string>();
  dbEvents.forEach((item) => {
    const youtubeId = item.youtubeId || item.youtube_id;
    if (youtubeId) dbKeys.add(youtubeId);
    if (item.slug) dbKeys.add(item.slug);
    if (item.title) dbKeys.add(item.title.trim().toLowerCase());
  });

  const filteredJsonEvents = jsonEvents.filter((item) => {
    if (item.youtube_id && dbKeys.has(item.youtube_id)) return false;
    if (item.slug && dbKeys.has(item.slug)) return false;
    if (item.title && dbKeys.has(item.title.trim().toLowerCase())) return false;
    return true;
  });

  const events = [...dbEvents, ...filteredJsonEvents];

  return (
    <main className="w-full min-h-screen bg-white flex flex-col justify-start items-start">
      <Navbar />
      <div className="w-full pt-[64px]">
        <SpecialistsHero />
        <SpecialistsOverviewCard />
        <SpecialistsInterviewsSection
          events={events}
          title="Una red que ya reúne distintas miradas"
          subtitle="Especialistas de diferentes áreas ya participan en LUMINUS, compartiendo su experiencia y acercando nuevos enfoques sobre el bienestar."
        />
        <SpecialistsPlatformFeatures />
        <SpecialistsControlBanner />
        <SpecialistsProcessSteps />
        <SpecialistsFaq />
        <SpecialistsClosingCta />
      </div>
      <Footer />
    </main>
  );
}
