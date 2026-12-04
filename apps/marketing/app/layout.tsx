import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { MetaPixel } from "@/components/analytics/MetaPixel";
import { GoogleAnalytics } from "@/components/analytics/GoogleAnalytics";
import { CookieConsentBanner } from "@/components/legal/CookieConsentBanner";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://luminuslatam.com";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "LUMINUS LATAM | Una red para conectar, aprender y cuidar tu bienestar",
  description: "Conecta con especialistas de distintas disciplinas, descubre espacios y participa en actividades para acompañar tu bienestar en Latinoamérica.",
  icons: {
    icon: "/ico.png",
    shortcut: "/ico.png",
    apple: "/ico.png",
  },
  openGraph: {
    title: "LUMINUS LATAM | Una red para conectar, aprender y cuidar tu bienestar",
    description: "Conecta con especialistas de distintas disciplinas, descubre espacios y participa en actividades para acompañar tu bienestar en Latinoamérica.",
    url: siteUrl,
    siteName: "LUMINUS LATAM",
    images: [
      {
        url: "/luminus_platform.jpg",
        secureUrl: `${siteUrl}/luminus_platform.jpg`,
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

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" className={`${jakarta.variable} font-sans scroll-smooth`}>
      <head>
        <link rel="preconnect" href="https://app.luminuslatam.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://app.luminuslatam.com" />
        <MetaPixel />
      </head>
      <body className="bg-white text-slate-900 antialiased selection:bg-slate-900 selection:text-white min-h-screen flex flex-col">

        {/* Google Analytics (gtag.js) — gated by cookie consent */}
        <GoogleAnalytics measurementId="G-1H9DDE1V0C" scriptId="google-analytics" />
        {children}
        <CookieConsentBanner />
      </body>
    </html>
  );
}
