import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  Crown,
  ExternalLink,
  FileText,
  Gift,
  Globe,
  Headphones,
  Heart,
  HeartHandshake,
  Leaf,
  Link as LinkIcon,
  Mail,
  MessageCircle,
  Mic,
  Phone,
  Play,
  Send,
  Share2,
  ShoppingBag,
  Smile,
  Sparkles,
  Star,
  Sun,
  Tv,
  UserPlus,
  Users,
  Video,
  type LucideIcon,
} from "lucide-react";
import { prisma } from "@/lib/db";
import { getDbEvents } from "@/lib/events";
import { LocalEventDateText } from "@/components/events/LocalEventDateText";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Links | LUMINUS LATAM",
  description: "Una red para conectar, aprender y cuidar tu bienestar.",
  alternates: { canonical: "https://luminuslatam.com/links" },
};

const LEGACY_COLOR_TO_HEX: Record<string, string> = {
  black: "#000000",
  cobalt: "#0450FB",
  tangerine: "#FF7700",
  violet: "#6D28D9",
  magenta: "#E855C8",
  chartreuse: "#A8C800",
  emerald: "#0FA87A",
  white: "#FFFFFF",
};

const LUCIDE_ICON_MAP: Record<string, LucideIcon> = {
  Video,
  Play,
  Tv,
  HeartHandshake,
  Heart,
  Users,
  UserPlus,
  Sparkles,
  Award,
  Crown,
  Star,
  Calendar,
  Clock,
  Globe,
  Link: LinkIcon,
  ExternalLink,
  ArrowUpRight,
  Mail,
  MessageCircle,
  Phone,
  Send,
  Share2,
  BookOpen,
  FileText,
  Headphones,
  Mic,
  Compass,
  Sun,
  Leaf,
  Smile,
  CheckCircle2,
  Gift,
  ShoppingBag,
};

const MONTH_NAMES_ES = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
];

function formatUpcomingMeta(dateStr?: string | null, timeText?: string | null): string {
  const cleanTime = timeText
    ? timeText
        .replace(/\s*\([^)]*GMT[^)]*\)/gi, "")
        .replace(/\s*\([^)]*UTC[^)]*\)/gi, "")
        .trim()
    : "";

  if (!dateStr) return cleanTime;

  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return cleanTime;

  const day = d.getDate();
  const month = MONTH_NAMES_ES[d.getMonth()];
  return cleanTime ? `${day} ${month} · ${cleanTime}` : `${day} ${month}`;
}

function resolveHex(raw?: string | null): string {
  if (!raw) return "#000000";
  const trimmed = raw.trim();
  if (LEGACY_COLOR_TO_HEX[trimmed]) return LEGACY_COLOR_TO_HEX[trimmed];
  if (/^#[0-9A-Fa-f]{6}$/.test(trimmed)) return trimmed.toUpperCase();
  return "#000000";
}

function isLightHex(hex: string): boolean {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.72;
}

function renderLinkIcon(icon?: string | null) {
  if (!icon) return null;
  if (icon.startsWith("https://")) {
    return <img src={icon} alt="" className="w-5 h-5 object-contain shrink-0" />;
  }
  if (icon.startsWith("lucide:")) {
    const Icon = LUCIDE_ICON_MAP[icon.slice(7)];
    if (Icon) return <Icon className="w-5 h-5 shrink-0" />;
  }
  return null;
}

export default async function LinksPage() {
  let links: { id: string; title: string; url: string; color: string; icon: string | null }[] = [];
  let upcomingEvents: any[] = [];

  const [linksResult, eventsResult] = await Promise.allSettled([
    prisma.marketingLink.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: { id: true, title: true, url: true, color: true, icon: true },
    }),
    getDbEvents({ type: "upcoming" }),
  ]);

  if (linksResult.status === "fulfilled") {
    links = linksResult.value;
  } else {
    console.error("[Marketing /links Error] Failed loading links:", linksResult.reason);
  }

  if (eventsResult.status === "fulfilled") {
    const eventsRes = eventsResult.value;
    upcomingEvents = Array.isArray(eventsRes)
      ? [...eventsRes].sort((a, b) => {
          const dA = a.date ? new Date(a.date).getTime() : 0;
          const dB = b.date ? new Date(b.date).getTime() : 0;
          return dA - dB;
        })
      : [];
  } else {
    console.error("[Marketing /links Error] Failed loading events:", eventsResult.reason);
  }

  const nextEvent = upcomingEvents[0] ?? null;

  return (
    <main className="min-h-screen bg-white flex flex-col">
      <div className="w-full pt-14 pb-8 px-6 bg-[linear-gradient(180deg,rgba(255,255,255,0.75)_0%,#ffffff_100%),linear-gradient(90deg,#FF7700_0%,#E855C8_33%,#0450FB_66%,#A8C800_100%)]">
        <div className="w-full max-w-md mx-auto flex flex-col items-center text-center">
          <Link href="/" className="transition-transform duration-200 hover:scale-[1.01]">
            <Image
              src="/logo-luminus-black.svg"
              alt="LUMINUS LATAM"
              width={157}
              height={20}
              className="h-6 w-auto"
              priority
            />
          </Link>
        </div>
      </div>

      <div className="w-full max-w-md mx-auto px-6 pb-16 pt-2 flex-1 flex flex-col gap-6">
        {nextEvent && (() => {
          const eventSlug = nextEvent.slug || nextEvent.id;
          const coverUrl = nextEvent.coverUrl || nextEvent.cover_url || "/placeholder-video.jpg";
          const metaText = formatUpcomingMeta(nextEvent.date, nextEvent.timeText || nextEvent.time_text);
          const isoDate =
            nextEvent.date instanceof Date
              ? nextEvent.date.toISOString()
              : nextEvent.date
                ? String(nextEvent.date)
                : null;

          return (
            <div className="w-full bg-slate-50 border border-slate-200 hover:border-slate-300 rounded-2xl overflow-hidden transition-colors flex flex-col shadow-none">
              <Link
                href={`/proximasfechas/${eventSlug}`}
                className="w-full aspect-video relative overflow-hidden bg-slate-100 block"
              >
                <Image
                  src={coverUrl}
                  alt={nextEvent.title}
                  fill
                  className="object-cover object-center"
                  sizes="(max-width: 640px) 100vw, 448px"
                  unoptimized
                />
              </Link>

              <div className="p-5 flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {metaText && (
                    <span className="text-xs font-semibold text-slate-900">
                      <LocalEventDateText
                        date={isoDate}
                        timeText={nextEvent.timeText || nextEvent.time_text}
                        fallback={metaText}
                      />
                    </span>
                  )}
                  <span className="inline-flex items-center px-2.5 py-1 bg-white text-slate-700 rounded-full text-xs font-medium border border-slate-200">
                    {nextEvent.location || "Estreno en YouTube"}
                  </span>
                </div>

                <Link href={`/proximasfechas/${eventSlug}`} className="block">
                  <h3 className="text-lg font-semibold text-slate-900 leading-snug hover:text-black transition-colors">
                    {nextEvent.title}
                  </h3>
                </Link>

                {nextEvent.speaker_name && (
                  <p className="text-sm font-medium text-slate-600">
                    Con {nextEvent.speaker_name}
                  </p>
                )}

                <Link
                  href={`/proximasfechas/${eventSlug}`}
                  className="mt-1 w-full py-3 px-5 bg-black hover:bg-slate-800 text-white font-normal rounded-2xl text-sm transition-colors flex items-center justify-center gap-2 shadow-none"
                >
                  <span>Inscribirme</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          );
        })()}

        <nav aria-label="Links de LUMINUS" className="w-full flex flex-col gap-3.5">
          {links.map((link) => {
            const isExternal = link.url.startsWith("http://") || link.url.startsWith("https://");
            const hex = resolveHex(link.color);
            const light = isLightHex(hex);
            const className = `w-full py-3.5 px-6 text-base font-normal rounded-2xl shadow-none transition-opacity hover:opacity-95 flex items-center justify-center gap-2.5 text-center ${
              light ? "border border-slate-200" : ""
            }`;
            const style = {
              backgroundColor: hex,
              color: light ? "#0F172A" : "#FFFFFF",
            };

            const content = (
              <>
                {renderLinkIcon(link.icon)}
                <span>{link.title}</span>
              </>
            );

            if (isExternal) {
              return (
                <a
                  key={link.id}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={className}
                  style={style}
                >
                  {content}
                </a>
              );
            }

            return (
              <Link key={link.id} href={link.url} className={className} style={style}>
                {content}
              </Link>
            );
          })}
        </nav>

        <footer className="mt-auto pt-4 text-center">
          <p className="text-sm font-normal text-slate-500">
            Una red para conectar, aprender y cuidar tu bienestar
          </p>
        </footer>
      </div>
    </main>
  );
}
