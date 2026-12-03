import { getDbEvents } from "@/lib/events";
import youtubeVideos from "@/data/youtube_videos.json";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Hero } from "@/components/home/Hero";
import { DarkFeatureShowcase } from "@/components/home/DarkFeatureShowcase";
import { FeatureCards } from "@/components/home/FeatureCards";
import { CategoriesGrid } from "@/components/home/CategoriesGrid";
import { SpecialistsHighlight } from "@/components/specialists/SpecialistsHighlight";
import { ConversationSection } from "@/components/home/ConversationSection";
import { InterviewsSection } from "@/components/home/InterviewsSection";
import { ForSpecialistsSection } from "@/components/home/ForSpecialistsSection";
import { PricingSection } from "@/components/home/PricingSection";
import { FaqSection } from "@/components/home/FaqSection";
import { ContactBanner } from "@/components/home/ContactBanner";

import type { Metadata } from "next";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "LUMINUS LATAM | Una red para conectar, aprender y cuidar tu bienestar",
  description: "Conecta con especialistas de distintas disciplinas, descubre espacios y participa en actividades para acompañar tu bienestar en Latinoamérica.",
  alternates: { canonical: "https://luminuslatam.com" },
  openGraph: {
    title: "LUMINUS LATAM | Una red para conectar, aprender y cuidar tu bienestar",
    description: "Conecta con especialistas de distintas disciplinas, descubre espacios y participa en actividades para acompañar tu bienestar en Latinoamérica.",
    url: "https://luminuslatam.com",
    siteName: "LUMINUS LATAM",
    images: [
      {
        url: "/luminus_platform.jpg",
        secureUrl: "https://luminuslatam.com/luminus_platform.jpg",
        width: 1200,
        height: 630,
        type: "image/jpeg",
        alt: "LUMINUS LATAM | Una red para conectar, aprender y cuidar tu bienestar",
      },
    ],
    locale: "es_LA",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "LUMINUS LATAM | Una red para conectar, aprender y cuidar tu bienestar",
    description: "Conecta con especialistas de distintas disciplinas, descubre espacios y participa en actividades para acompañar tu bienestar en Latinoamérica.",
    images: ["/luminus_platform.jpg"],
  },
};

export default async function Home() {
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
    <div className="w-full min-h-screen bg-white text-slate-900 font-sans flex flex-col antialiased">
      <Navbar />
      <main className="flex-1 w-full flex flex-col pt-[64px]">
        <Hero />
        <DarkFeatureShowcase />
        <FeatureCards />
        <CategoriesGrid />
        <SpecialistsHighlight />
        <ConversationSection />
        <InterviewsSection events={events} />
        <ForSpecialistsSection />
        <PricingSection />
        <FaqSection />
        <ContactBanner />
      </main>
      <Footer />
    </div>
  );
}
