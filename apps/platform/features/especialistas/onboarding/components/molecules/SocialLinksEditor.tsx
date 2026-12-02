"use client";

import React from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { InputField } from "@/components/ui/InputField";
import { SelectInput } from "@/components/ui/SelectInput";
import { SocialLink } from "../../types";
import { isValidUrl, normalizeSocialLinkByPlatform } from "@/utils/socialLinks";

const ALL_PLATFORMS = ["Instagram", "LinkedIn", "YouTube", "Facebook", "X", "Website"];

export { isValidUrl };

const getSocialPlaceholder = (platform: string): string => {
  if (!platform) return "Enlace del perfil";
  switch (platform.toLowerCase()) {
    case "youtube":
      return "Usuario o enlace de YouTube";
    case "instagram":
      return "Usuario o enlace de Instagram";
    case "facebook":
      return "Usuario o enlace de Facebook";
    case "linkedin":
      return "Usuario o enlace de LinkedIn";
    case "x":
    case "twitter":
      return "Usuario o enlace de X";
    case "website":
      return "Sitio web";
    default:
      return "Enlace del perfil";
  }
};

export interface SocialLinksEditorProps {
  links: SocialLink[];
  onChange: (links: SocialLink[]) => void;
  errorField?: string | null;
  onClearError?: () => void;
  className?: string;
}

export function SocialLinksEditor({
  links,
  onChange,
  errorField,
  onClearError,
  className = "",
}: SocialLinksEditorProps) {
  const handleLinkChange = (index: number, field: keyof SocialLink, value: string) => {
    const updated = [...links];
    const nextItem = { ...updated[index], [field]: value };
    if (field === "platform" && nextItem.url.trim()) {
      const normalized = normalizeSocialLinkByPlatform(value, nextItem.url);
      if (normalized) nextItem.url = normalized;
    }
    updated[index] = nextItem;
    onChange(updated);
    if (onClearError) onClearError();
  };

  const handleUrlBlur = (index: number) => {
    const current = links[index];
    const rawUrl = current?.url?.trim();
    if (!rawUrl || !current?.platform) return;
    const normalized = normalizeSocialLinkByPlatform(current.platform, rawUrl);
    if (normalized && normalized !== current.url) {
      const updated = [...links];
      updated[index] = { ...current, url: normalized };
      onChange(updated);
    }
  };

  const handleAdd = () => {
    onChange([...links, { platform: "", url: "" }]);
  };

  const handleRemove = (index: number) => {
    onChange(links.filter((_, i) => i !== index));
    if (onClearError) onClearError();
  };

  return (
    <div className={`flex flex-col gap-3 ${className}`}>
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold text-slate-700 font-jakarta leading-none select-none">
          Redes profesionales
        </label>
      </div>

      <div className="flex flex-col gap-2.5">
        {links.map((link, idx) => {
          const isError = errorField === `socialLink_${idx}`;
          const supportsHandle = ["instagram", "linkedin", "facebook", "youtube", "x", "twitter"].includes(
            link.platform.toLowerCase()
          );
          return (
            <div key={idx} className="flex items-start gap-2 animate-in fade-in duration-150">
              <div className="w-36 sm:w-40 shrink-0">
                <SelectInput
                  value={link.platform}
                  options={ALL_PLATFORMS}
                  placeholder="Plataforma"
                  onSelect={(val) => handleLinkChange(idx, "platform", val)}
                />
              </div>

              <div className="flex-1">
                <InputField
                  id={`social-input-${idx}`}
                  type={supportsHandle ? "text" : "url"}
                  value={link.url}
                  onChange={(e) => handleLinkChange(idx, "url", e.target.value)}
                  onBlur={() => handleUrlBlur(idx)}
                  placeholder={getSocialPlaceholder(link.platform)}
                  error={
                    isError
                      ? supportsHandle
                        ? "Ingresa un usuario o enlace válido"
                        : "Ingresa una URL válida"
                      : undefined
                  }
                />
              </div>

              {links.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleRemove(idx)}
                  className="h-11 w-11 shrink-0 flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors border border-transparent cursor-pointer"
                  title="Eliminar red social"
                  aria-label="Eliminar red social"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {links.length < 5 && (
        <div className="pt-1">
          <Button
            type="button"
            onClick={handleAdd}
            variant="soft"
            size="sm"
            className="gap-1.5 self-start"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Agregar otra red</span>
          </Button>
        </div>
      )}
    </div>
  );
}

export default SocialLinksEditor;
