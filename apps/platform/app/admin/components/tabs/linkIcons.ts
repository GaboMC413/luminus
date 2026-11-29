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

export const PRESET_LINK_COLORS = [
  { hex: "#000000", label: "Negro" },
  { hex: "#0450FB", label: "Cobalto" },
  { hex: "#FF7700", label: "Mandarina" },
  { hex: "#6D28D9", label: "Violeta" },
  { hex: "#E855C8", label: "Magenta" },
  { hex: "#A8C800", label: "Lima" },
  { hex: "#0FA87A", label: "Esmeralda" },
  { hex: "#FFFFFF", label: "Blanco" },
] as const;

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

export function resolveLinkHex(raw?: string | null): string {
  if (!raw) return "#000000";
  const trimmed = raw.trim();
  if (LEGACY_COLOR_TO_HEX[trimmed]) return LEGACY_COLOR_TO_HEX[trimmed];
  if (/^#[0-9A-Fa-f]{6}$/.test(trimmed)) return trimmed.toUpperCase();
  return "#000000";
}

export function isLightHex(hex: string): boolean {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.72;
}

export type LucideGalleryItem = {
  name: string;
  label: string;
  keywords: string;
  Icon: LucideIcon;
};

export const LUCIDE_GALLERY: LucideGalleryItem[] = [
  { name: "Video", label: "Video", keywords: "video camara youtube", Icon: Video },
  { name: "Play", label: "Reproducir", keywords: "play stream", Icon: Play },
  { name: "Tv", label: "TV", keywords: "tv vivo", Icon: Tv },
  { name: "HeartHandshake", label: "Bienestar", keywords: "bienestar apoyo especialista", Icon: HeartHandshake },
  { name: "Heart", label: "Corazón", keywords: "amor salud", Icon: Heart },
  { name: "Users", label: "Comunidad", keywords: "comunidad grupo personas", Icon: Users },
  { name: "UserPlus", label: "Unirme", keywords: "unirme registro cuenta", Icon: UserPlus },
  { name: "Sparkles", label: "Destacado", keywords: "destacado nuevo luminus", Icon: Sparkles },
  { name: "Award", label: "Especialista", keywords: "premio certificado especialista", Icon: Award },
  { name: "Crown", label: "Membresía", keywords: "miembro mecenas premium", Icon: Crown },
  { name: "Star", label: "Estrella", keywords: "estrella favorito", Icon: Star },
  { name: "Calendar", label: "Eventos", keywords: "calendario fecha evento", Icon: Calendar },
  { name: "Clock", label: "Horario", keywords: "reloj sesion", Icon: Clock },
  { name: "Globe", label: "Web", keywords: "web sitio internet", Icon: Globe },
  { name: "Link", label: "Enlace", keywords: "link enlace", Icon: LinkIcon },
  { name: "ExternalLink", label: "Externo", keywords: "abrir externo", Icon: ExternalLink },
  { name: "ArrowUpRight", label: "Ir", keywords: "flecha ir", Icon: ArrowUpRight },
  { name: "Mail", label: "Correo", keywords: "email correo contacto", Icon: Mail },
  { name: "MessageCircle", label: "Chat", keywords: "chat whatsapp mensaje", Icon: MessageCircle },
  { name: "Phone", label: "Teléfono", keywords: "telefono llamada", Icon: Phone },
  { name: "Send", label: "Enviar", keywords: "telegram enviar", Icon: Send },
  { name: "Share2", label: "Compartir", keywords: "compartir red social", Icon: Share2 },
  { name: "BookOpen", label: "Guía", keywords: "libro guia aprender", Icon: BookOpen },
  { name: "FileText", label: "Documento", keywords: "documento pdf articulo", Icon: FileText },
  { name: "Headphones", label: "Podcast", keywords: "audio podcast", Icon: Headphones },
  { name: "Mic", label: "Entrevista", keywords: "microfono entrevista", Icon: Mic },
  { name: "Compass", label: "Explorar", keywords: "brujula explorar", Icon: Compass },
  { name: "Sun", label: "Energía", keywords: "sol luz bienestar", Icon: Sun },
  { name: "Leaf", label: "Natural", keywords: "hoja terapia natural", Icon: Leaf },
  { name: "Smile", label: "Sonrisa", keywords: "feliz bienestar", Icon: Smile },
  { name: "CheckCircle2", label: "Check", keywords: "listo verificar", Icon: CheckCircle2 },
  { name: "Gift", label: "Regalo", keywords: "regalo gratis beneficio", Icon: Gift },
  { name: "ShoppingBag", label: "Tienda", keywords: "tienda compra", Icon: ShoppingBag },
];

export const LUCIDE_ICON_MAP: Record<string, LucideIcon> = Object.fromEntries(
  LUCIDE_GALLERY.map((item) => [item.name, item.Icon])
);
