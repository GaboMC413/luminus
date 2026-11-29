import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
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

  try {
    links = await prisma.marketingLink.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: { id: true, title: true, url: true, color: true, icon: true },
    });
  } catch (error) {
    console.error("[Marketing /links Error]:", error);
  }

  return (
    <main className="min-h-screen bg-white flex flex-col">
      <div className="w-full pt-14 pb-10 px-6 bg-[linear-gradient(180deg,rgba(255,255,255,0.75)_0%,#ffffff_100%),linear-gradient(90deg,#FF7700_0%,#E855C8_33%,#0450FB_66%,#A8C800_100%)]">
        <div className="w-full max-w-md mx-auto flex flex-col items-center text-center gap-4">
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
          <p className="text-body-medium font-normal text-slate-800 max-w-sm">
            Una red para conectar, aprender y cuidar tu bienestar
          </p>
        </div>
      </div>

      <div className="w-full max-w-md mx-auto px-6 pb-16 pt-2 flex-1">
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
      </div>
    </main>
  );
}
