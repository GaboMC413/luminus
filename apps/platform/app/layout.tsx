import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./app.css";
import { MetaPixel } from "@/components/analytics/MetaPixel";
import { GoogleAnalytics } from "@/components/analytics/GoogleAnalytics";
import { CookieConsentBanner } from "@/components/legal/CookieConsentBanner";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  interactiveWidget: "resizes-visual",
};

const inter = Inter({ 
  subsets: ["latin"],
  variable: "--font-inter",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
});

export const metadata: Metadata = {
  title: {
    default: "LUMINUS | Bienestar, Conexiones y Crecimiento Personal LATAM",
    template: "%s | LUMINUS"
  },
  description: "Un espacio profesional de bienestar y crecimiento en Latinoamérica. Conecta con personas afines, obtén asesoramiento de especialistas y alinea tu vida personal y laboral con propósito.",
  keywords: [
    "bienestar", 
    "crecimiento personal", 
    "conexiones significativas", 
    "salud mental", 
    "coaching", 
    "especialistas bienestar", 
    "bienestar corporativo",
    "equilibrio de vida",
    "comunidad bienestar Latinoamérica"
  ],
  authors: [{ name: "Luminus" }],
  creator: "Luminus Team",
  icons: {
    icon: [
      { url: "/ico.png", type: "image/png" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon.ico", sizes: "any" }
    ],
    apple: [
      { url: "/ico.png", type: "image/png" },
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }
    ],
  },
  manifest: "/site.webmanifest",
  openGraph: {
    title: "LUMINUS | Bienestar, Conexiones y Crecimiento Personal LATAM",
    description: "Conecta con personas y especialistas que te ayudan a cultivar bienestar, equilibrio y dirección en tu desarrollo y crecimiento personal.",
    url: "https://luminus.lat",
    siteName: "LUMINUS",
    locale: "es_LA",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "LUMINUS | Bienestar, Conexiones y Crecimiento Personal LATAM",
    description: "Tu espacio ético y profesional de bienestar en Latinoamérica. Conexiones significativas, especialistas y crecimiento personal.",
  },
};



export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <head>
        <MetaPixel />
      </head>
      <body className={`${inter.variable} ${jakarta.variable} font-sans antialiased bg-slate-50 text-slate-900`}>

        {/* Google Analytics (gtag.js) — gated by cookie consent */}
        <GoogleAnalytics measurementId="G-DJ98F91FPZ" scriptId="google-analytics-platform" />
        {children}
        <CookieConsentBanner />
      </body>
    </html>
  );
}

