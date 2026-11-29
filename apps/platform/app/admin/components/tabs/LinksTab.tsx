"use client";

import { useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Search, Upload, X } from "lucide-react";
import { AdminMarketingLink } from "../../types";
import { AdminCard, AdminPageHeader, AdminPageShell } from "../AdminDesignSystem";
import { useAdminFeedback } from "../AdminFeedbackProvider";
import { Modal } from "@/components/ui/Modal";
import {
  LUCIDE_GALLERY,
  LUCIDE_ICON_MAP,
  PRESET_LINK_COLORS,
  isLightHex,
  resolveLinkHex,
} from "./linkIcons";

type LinksTabProps = {
  initialLinks: AdminMarketingLink[];
};

type IconMode = "none" | "lucide" | "svg";

function LinkIconPreview({ icon, className = "w-5 h-5" }: { icon?: string | null; className?: string }) {
  if (!icon) return null;
  if (icon.startsWith("https://")) {
    return <img src={icon} alt="" className={`${className} object-contain shrink-0`} />;
  }
  if (icon.startsWith("lucide:")) {
    const name = icon.slice(7);
    const Icon = LUCIDE_ICON_MAP[name];
    if (Icon) return <Icon className={`${className} shrink-0`} />;
  }
  return null;
}

export function LinksTab({ initialLinks }: LinksTabProps) {
  const { notify, confirm } = useAdminFeedback();
  const [links, setLinks] = useState<AdminMarketingLink[]>(initialLinks);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Modal state (shared for create & edit)
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [color, setColor] = useState("#000000");
  const [hexInput, setHexInput] = useState("#000000");
  const [iconMode, setIconMode] = useState<IconMode>("none");
  const [selectedIcon, setSelectedIcon] = useState<string | null>(null);
  const [iconSearch, setIconSearch] = useState("");
  const [uploadingSvg, setUploadingSvg] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filteredGallery = useMemo(() => {
    const q = iconSearch.trim().toLowerCase();
    if (!q) return LUCIDE_GALLERY;
    return LUCIDE_GALLERY.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.label.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q)
    );
  }, [iconSearch]);

  const openCreateModal = () => {
    setEditingId(null);
    setTitle("");
    setUrl("");
    setColor("#000000");
    setHexInput("#000000");
    setIconMode("none");
    setSelectedIcon(null);
    setIconSearch("");
    setModalOpen(true);
  };

  const openEditModal = (link: AdminMarketingLink) => {
    const hex = resolveLinkHex(link.color);
    setEditingId(link.id);
    setTitle(link.title);
    setUrl(link.url);
    setColor(hex);
    setHexInput(hex);
    setIconSearch("");
    if (link.icon?.startsWith("https://")) {
      setIconMode("svg");
      setSelectedIcon(link.icon);
    } else if (link.icon?.startsWith("lucide:")) {
      setIconMode("lucide");
      setSelectedIcon(link.icon);
    } else {
      setIconMode("none");
      setSelectedIcon(null);
    }
    setModalOpen(true);
  };

  const handleHexChange = (value: string) => {
    setHexInput(value);
    const normalized = value.startsWith("#") ? value : `#${value}`;
    if (/^#[0-9A-Fa-f]{6}$/.test(normalized)) {
      setColor(normalized.toUpperCase());
    }
  };

  const handleSelectColor = (hex: string) => {
    const upper = hex.toUpperCase();
    setColor(upper);
    setHexInput(upper);
  };

  const handleSvgUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (file.type !== "image/svg+xml" && !file.name.toLowerCase().endsWith(".svg")) {
      notify({
        type: "warning",
        title: "Formato inválido",
        message: "Selecciona un archivo .svg válido.",
      });
      return;
    }

    if (file.size > 200 * 1024) {
      notify({
        type: "warning",
        title: "Archivo demasiado grande",
        message: "El SVG debe pesar menos de 200 KB.",
      });
      return;
    }

    setUploadingSvg(true);
    try {
      const presignRes = await fetch("/api/admin/links/icon-upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contentType: "image/svg+xml",
          contentLength: file.size,
        }),
      });
      const presignData = await presignRes.json();
      if (!presignRes.ok) {
        throw new Error(presignData.error || "No se pudo preparar la subida.");
      }

      const uploadRes = await fetch(presignData.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": "image/svg+xml" },
        body: file,
      });
      if (!uploadRes.ok) {
        throw new Error("No se pudo subir el archivo SVG.");
      }

      setIconMode("svg");
      setSelectedIcon(presignData.publicUrl);
      notify({
        type: "success",
        title: "SVG subido",
        message: "El icono se subió correctamente.",
      });
    } catch (err: unknown) {
      notify({
        type: "error",
        title: "Error al subir SVG",
        message: err instanceof Error ? err.message : "No se pudo subir el icono.",
      });
    } finally {
      setUploadingSvg(false);
    }
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanUrl = url.trim();

    if (!cleanTitle || !cleanUrl) {
      notify({
        type: "warning",
        title: "Campos requeridos",
        message: "El título y la URL son obligatorios.",
      });
      return;
    }

    const finalIcon = iconMode === "none" ? null : selectedIcon;

    setSaving(true);
    try {
      const isEdit = Boolean(editingId);
      const res = await fetch("/api/admin/links", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(isEdit ? { id: editingId } : {}),
          title: cleanTitle,
          url: cleanUrl,
          color,
          icon: finalIcon,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "No se pudo guardar el link.");
      }

      if (isEdit) {
        setLinks((prev) => prev.map((item) => (item.id === editingId ? data.link : item)));
      } else {
        setLinks((prev) => [...prev, data.link]);
      }

      setModalOpen(false);
      notify({
        type: "success",
        title: isEdit ? "Link actualizado" : "Link agregado",
        message: `"${data.link.title}" guardado correctamente.`,
      });
    } catch (err: unknown) {
      notify({
        type: "error",
        title: "Error",
        message: err instanceof Error ? err.message : "No se pudo guardar el link.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (link: AdminMarketingLink) => {
    setBusyId(link.id);
    try {
      const res = await fetch("/api/admin/links", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: link.id, isActive: !link.isActive }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "No se pudo cambiar el estado.");
      }
      setLinks((prev) => prev.map((item) => (item.id === link.id ? data.link : item)));
    } catch (err: unknown) {
      notify({
        type: "error",
        title: "Error",
        message: err instanceof Error ? err.message : "No se pudo cambiar el estado.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= links.length) return;

    const reordered = [...links];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);
    const previous = links;
    setLinks(reordered);

    try {
      const res = await fetch("/api/admin/links", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderedIds: reordered.map((item) => item.id) }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "No se pudo reordenar.");
      }
      if (Array.isArray(data.links)) {
        setLinks(data.links);
      }
    } catch (err: unknown) {
      setLinks(previous);
      notify({
        type: "error",
        title: "Error",
        message: err instanceof Error ? err.message : "No se pudo reordenar los links.",
      });
    }
  };

  const handleDelete = async (link: AdminMarketingLink) => {
    const confirmed = await confirm({
      title: "Eliminar link",
      message: `¿Seguro que deseas eliminar "${link.title}"?`,
      confirmLabel: "Eliminar",
      cancelLabel: "Cancelar",
      variant: "danger",
    });
    if (!confirmed) return;

    setBusyId(link.id);
    try {
      const res = await fetch(`/api/admin/links?id=${encodeURIComponent(link.id)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "No se pudo eliminar el link.");
      }
      setLinks((prev) => prev.filter((item) => item.id !== link.id));
      notify({
        type: "success",
        title: "Link eliminado",
        message: `Se eliminó "${link.title}".`,
      });
    } catch (err: unknown) {
      notify({
        type: "error",
        title: "Error",
        message: err instanceof Error ? err.message : "No se pudo eliminar el link.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const previewLight = isLightHex(color);

  return (
    <AdminPageShell mode="scroll">
      <AdminPageHeader
        title="Links públicos"
        actions={
          <div className="flex items-center gap-3">
            <span className="text-meta text-slate-500">
              {links.filter((l) => l.isActive).length} activos / {links.length} total
            </span>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl bg-black text-white text-sm font-semibold hover:bg-neutral-800 transition-colors cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Agregar link</span>
            </button>
          </div>
        }
      />

      <AdminCard>
        {links.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Todavía no hay links cargados.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {links.map((link, index) => {
              const isBusy = busyId === link.id;
              const hex = resolveLinkHex(link.color);

              return (
                <div
                  key={link.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/50 transition-colors"
                >
                  <div className="min-w-0 flex-1 flex items-center gap-3">
                    <span
                      className="w-4 h-4 rounded-full shrink-0 border border-slate-200"
                      style={{ backgroundColor: hex }}
                    />
                    <LinkIconPreview icon={link.icon} className="w-4 h-4 text-slate-700" />
                    <div className="min-w-0">
                      <span
                        className={`text-sm font-semibold block truncate ${
                          link.isActive ? "text-slate-900" : "text-slate-400 line-through"
                        }`}
                      >
                        {link.title}
                      </span>
                      <p className="text-xs text-slate-500 truncate mt-0.5">{link.url}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={index === 0 || isBusy}
                      onClick={() => handleMove(index, -1)}
                      title="Subir"
                      className="w-8 h-8 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={index === links.length - 1 || isBusy}
                      onClick={() => handleMove(index, 1)}
                      title="Bajar"
                      className="w-8 h-8 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleToggleActive(link)}
                      className={`h-8 px-2.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                        link.isActive
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                          : "border-slate-200 bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {link.isActive ? "Activo" : "Oculto"}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => openEditModal(link)}
                      className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDelete(link)}
                      className="h-8 px-2.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100 cursor-pointer"
                    >
                      Eliminar
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </AdminCard>

      <Modal
        isOpen={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editingId ? "Editar link" : "Agregar link"}
        maxWidth="560px"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <button
              type="button"
              disabled={saving}
              onClick={() => setModalOpen(false)}
              className="h-10 px-4 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="admin-link-form"
              disabled={saving || uploadingSvg}
              className="h-10 px-5 rounded-xl bg-black text-white text-sm font-semibold hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
            >
              {saving ? "Guardando..." : "Guardar"}
            </button>
          </div>
        }
      >
        <form id="admin-link-form" onSubmit={handleSaveModal} className="space-y-5">
          {/* Live button preview */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80">
            <div
              className={`w-full py-3.5 px-6 text-base font-normal rounded-2xl flex items-center justify-center gap-2.5 text-center transition-colors ${
                previewLight ? "border border-slate-200" : ""
              }`}
              style={{
                backgroundColor: color,
                color: previewLight ? "#0F172A" : "#FFFFFF",
              }}
            >
              {iconMode !== "none" && <LinkIconPreview icon={selectedIcon} className="w-5 h-5" />}
              <span>{title.trim() || "Título del botón"}</span>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Título del botón
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Título del botón"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">URL</label>
              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="URL"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-slate-900"
              />
            </div>
          </div>

          {/* Color picker: native + HEX + LUMINUS swatches */}
          <div className="space-y-2.5">
            <label className="block text-xs font-semibold text-slate-700">Color</label>
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-2 h-10 px-2.5 rounded-xl border border-slate-200 bg-white">
                <input
                  type="color"
                  value={color}
                  onChange={(e) => handleSelectColor(e.target.value)}
                  aria-label="Selector de color"
                  className="w-6 h-6 rounded-md border-0 bg-transparent p-0 cursor-pointer"
                />
                <input
                  type="text"
                  value={hexInput}
                  onChange={(e) => handleHexChange(e.target.value)}
                  maxLength={7}
                  placeholder="#000000"
                  className="w-20 text-xs font-mono text-slate-800 outline-none uppercase"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {PRESET_LINK_COLORS.map((preset) => {
                  const active = color === preset.hex;
                  return (
                    <button
                      key={preset.hex}
                      type="button"
                      title={preset.label}
                      aria-label={preset.label}
                      onClick={() => handleSelectColor(preset.hex)}
                      className={`w-6 h-6 rounded-full border border-slate-200 transition-transform cursor-pointer ${
                        active ? "ring-2 ring-offset-2 ring-slate-900 scale-105" : "hover:scale-105"
                      }`}
                      style={{ backgroundColor: preset.hex }}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          {/* Icon selector: None / Lucide gallery / Custom SVG */}
          <div className="space-y-3">
            <label className="block text-xs font-semibold text-slate-700">Icono</label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "none", label: "Sin icono" },
                  { id: "lucide", label: "Galería Lucide" },
                  { id: "svg", label: "Subir SVG" },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => {
                    setIconMode(mode.id);
                    if (mode.id === "none") setSelectedIcon(null);
                  }}
                  className={`h-9 px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                    iconMode === mode.id
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>

            {iconMode === "lucide" && (
              <div className="space-y-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/50">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={iconSearch}
                    onChange={(e) => setIconSearch(e.target.value)}
                    placeholder="Buscar icono"
                    className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 bg-white text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:border-slate-900"
                  />
                </div>
                <div className="grid grid-cols-6 sm:grid-cols-9 gap-1.5 max-h-40 overflow-y-auto pr-1">
                  {filteredGallery.map((item) => {
                    const value = `lucide:${item.name}`;
                    const active = selectedIcon === value;
                    const Icon = item.Icon;
                    return (
                      <button
                        key={item.name}
                        type="button"
                        title={item.label}
                        aria-label={item.label}
                        onClick={() => setSelectedIcon(value)}
                        className={`h-9 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                          active
                            ? "bg-slate-900 text-white border-slate-900"
                            : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {iconMode === "svg" && (
              <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/50 flex items-center justify-between gap-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".svg,image/svg+xml"
                  onChange={handleSvgUpload}
                  className="hidden"
                />
                <div className="flex items-center gap-3 min-w-0">
                  {selectedIcon?.startsWith("https://") ? (
                    <div className="w-9 h-9 rounded-lg border border-slate-200 bg-white flex items-center justify-center shrink-0">
                      <img src={selectedIcon} alt="" className="w-5 h-5 object-contain" />
                    </div>
                  ) : null}
                  <span className="text-xs text-slate-600 truncate">
                    {uploadingSvg
                      ? "Subiendo SVG..."
                      : selectedIcon?.startsWith("https://")
                        ? "SVG cargado"
                        : "Selecciona un archivo .svg"}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {selectedIcon?.startsWith("https://") && (
                    <button
                      type="button"
                      onClick={() => setSelectedIcon(null)}
                      aria-label="Quitar SVG"
                      className="w-8 h-8 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={uploadingSvg}
                    onClick={() => fileInputRef.current?.click()}
                    className="h-8 px-3 rounded-lg border border-slate-200 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-100 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{selectedIcon?.startsWith("https://") ? "Cambiar" : "Subir SVG"}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </form>
      </Modal>
    </AdminPageShell>
  );
}
