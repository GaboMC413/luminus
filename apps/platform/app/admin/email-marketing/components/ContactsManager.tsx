"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Edit2,
  FileSpreadsheet,
  Plus,
  RefreshCw,
  Tag,
  Trash2,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { InputField } from "@/components/ui/InputField";
import { Modal } from "@/components/ui/Modal";
import { SearchBar } from "@/components/ui/SearchBar";
import { SelectInput } from "@/components/ui/SelectInput";
import { Skeleton } from "@/components/ui/Skeleton";
import { TextAreaField } from "@/components/ui/TextAreaField";
import { UnderlineTabs } from "@/components/ui/UnderlineTabs";
import { parseJsonResponse } from "@/lib/marketing/htmlTransport";
import { MarketingContactDTO, MarketingContactStatus } from "@/lib/marketing/types";
import {
  AdminBadge,
  AdminBadgeVariant,
  AdminCard,
  AdminPageHeader,
} from "../../components/AdminDesignSystem";
import { useAdminFeedback } from "../../components/AdminFeedbackProvider";

interface ContactsManagerProps {
  onContactsChanged?: () => void;
  tabsSlot?: React.ReactNode;
}

interface SyncResult {
  newContactsCount: number;
  updatedContactsCount: number;
  platformUsersCount: number;
  eventGuestsCount: number;
  unsubscribedCount: number;
  bouncedCount: number;
  awsSuppressedCount?: number;
  awsComplaintsCount?: number;
  awsBouncesCount?: number;
  totalContacts: number;
}

const STATUS_META: Record<
  MarketingContactStatus,
  { label: string; variant: AdminBadgeVariant }
> = {
  ACTIVE: { label: "Activo", variant: "success" },
  UNSUBSCRIBED: { label: "Desuscrito", variant: "warning" },
  BOUNCED: { label: "Rebotado", variant: "danger" },
  COMPLAINT: { label: "Reportado", variant: "danger" },
};

export function ContactsManager({ onContactsChanged, tabsSlot }: ContactsManagerProps) {
  const { notify, confirm } = useAdminFeedback();
  const [contacts, setContacts] = useState<MarketingContactDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [counts, setCounts] = useState({
    total: 0,
    active: 0,
    unsubscribed: 0,
    bounced: 0,
    complaint: 0,
  });
  const [facets, setFacets] = useState<{
    countries: string[];
    sources: string[];
    professions: string[];
    tags: string[];
  }>({ countries: [], sources: [], professions: [], tags: [] });

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [countryFilter, setCountryFilter] = useState("ALL");
  const [sourceFilter, setSourceFilter] = useState("ALL");
  const [tagFilter, setTagFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState<"recent" | "oldest" | "name_asc" | "email_asc">("recent");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalFiltered, setTotalFiltered] = useState(0);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkTagInput, setBulkTagInput] = useState("");

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editing, setEditing] = useState<MarketingContactDTO | null>(null);
  const [form, setForm] = useState({
    email: "",
    firstName: "",
    lastName: "",
    country: "",
    city: "",
    profession: "",
    source: "",
    tags: "",
    status: "ACTIVE" as MarketingContactStatus,
    notes: "",
  });

  const [isImportOpen, setIsImportOpen] = useState(false);
  const [importMode, setImportMode] = useState<"file" | "text">("file");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [importPreview, setImportPreview] = useState<{
    totalItemsFound: number;
    detectedColumns: string[];
    sample: Array<{
      email: string;
      firstName?: string;
      lastName?: string;
      country?: string;
      profession?: string;
    }>;
  } | null>(null);
  const [importing, setImporting] = useState(false);
  const [csvText, setCsvText] = useState("");

  const [syncing, setSyncing] = useState(false);
  const [syncModal, setSyncModal] = useState<SyncResult | null>(null);

  const fetchContacts = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        pageSize: "50",
        sortBy,
        status: statusFilter,
        country: countryFilter,
        source: sourceFilter,
        tag: tagFilter,
        ...(search.trim() ? { search: search.trim() } : {}),
      });
      const res = await fetch(`/api/admin/email-marketing/contacts?${qs.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setContacts(data.contacts || []);
        setCounts(
          data.counts || { total: 0, active: 0, unsubscribed: 0, bounced: 0, complaint: 0 }
        );
        setFacets(data.facets || { countries: [], sources: [], professions: [], tags: [] });
        setTotalPages(data.pagination?.totalPages || 1);
        setTotalFiltered(data.pagination?.total || 0);
      } else {
        const errData = await res.json().catch(() => ({}));
        notify({
          type: "error",
          title: "Error al cargar contactos",
          message: errData.error || "No se pudo cargar la lista de contactos.",
        });
      }
    } catch {
      notify({
        type: "error",
        title: "Error de conexión",
        message: "No se pudo conectar con el servidor.",
      });
    } finally {
      setLoading(false);
    }
  }, [page, sortBy, statusFilter, countryFilter, sourceFilter, tagFilter, search, notify]);

  useEffect(() => {
    const t = setTimeout(() => {
      void fetchContacts();
    }, 180);
    return () => clearTimeout(t);
  }, [fetchContacts]);

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    const tags = form.tags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    const res = await fetch("/api/admin/email-marketing/contacts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: editing?.id,
        email: form.email,
        firstName: form.firstName,
        lastName: form.lastName,
        country: form.country,
        city: form.city,
        profession: form.profession,
        source: form.source,
        tags,
        status: form.status,
        notes: form.notes,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify({
        type: "error",
        title: "Error al guardar",
        message: data.error || "No se pudo guardar el contacto.",
      });
      return;
    }
    setIsFormOpen(false);
    setEditing(null);
    await fetchContacts();
    onContactsChanged?.();
    notify({ type: "success", title: "Contacto guardado" });
  };

  const handleDelete = async (id: string) => {
    const confirmed = await confirm({
      title: "Eliminar contacto",
      message: "¿Eliminar este contacto permanentemente?",
      confirmLabel: "Eliminar",
      variant: "danger",
    });
    if (!confirmed) return;
    const res = await fetch(`/api/admin/email-marketing/contacts?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      await fetchContacts();
      onContactsChanged?.();
      notify({ type: "success", title: "Contacto eliminado" });
    }
  };

  const handleBulkAction = async (payload: Record<string, any>) => {
    if (selectedIds.size === 0) return;
    const res = await fetch("/api/admin/email-marketing/contacts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, ids: Array.from(selectedIds) }),
    });
    if (res.ok) {
      setSelectedIds(new Set());
      setBulkTagInput("");
      await fetchContacts();
      onContactsChanged?.();
    }
  };

  const handlePreviewFiles = async (files: File[]) => {
    setSelectedFiles(files);
    setImportPreview(null);
    if (files.length === 0) return;
    const formData = new FormData();
    files.forEach((f) => formData.append("files", f));
    const res = await fetch("/api/admin/email-marketing/contacts/import-file?preview=true", {
      method: "POST",
      body: formData,
    });
    const data = await res.json();
    if (res.ok && data.success) {
      setImportPreview({
        totalItemsFound: data.totalItemsFound,
        detectedColumns: data.detectedColumns || [],
        sample: data.sample || [],
      });
    }
  };

  const handleCommitFileImport = async () => {
    if (selectedFiles.length === 0) return;
    setImporting(true);
    try {
      const formData = new FormData();
      selectedFiles.forEach((f) => formData.append("files", f));
      const res = await fetch("/api/admin/email-marketing/contacts/import-file", {
        method: "POST",
        body: formData,
      });
      const data = await parseJsonResponse<any>(res);
      if (res.ok && data.success) {
        notify({
          type: "success",
          title: "Importación completada",
          message: `${data.added} nuevos · ${data.updated} actualizados.`,
        });
        setIsImportOpen(false);
        setSelectedFiles([]);
        setImportPreview(null);
        await fetchContacts();
        onContactsChanged?.();
      } else {
        notify({
          type: "error",
          title: "Error al importar",
          message: data.error || "Error al importar archivos.",
        });
      }
    } finally {
      setImporting(false);
    }
  };

  const handleCsvTextImport = async () => {
    const lines = csvText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    const items = lines
      .filter((l) => !l.toLowerCase().startsWith("email"))
      .map((line) => {
        const parts = line.split(",").map((p) => p.trim().replace(/^["']|["']$/g, ""));
        return {
          email: parts[0] || "",
          firstName: parts[1] || "",
          lastName: parts[2] || "",
          country: parts[3] || "",
          tags: parts[4] ? parts[4].split(";").map((t) => t.trim()) : ["Importación"],
        };
      })
      .filter((i) => i.email.includes("@"));

    if (items.length === 0) {
      notify({
        type: "warning",
        title: "Sin correos válidos",
        message: "No se encontraron correos válidos en el listado.",
      });
      return;
    }
    setImporting(true);
    try {
      const res = await fetch("/api/admin/email-marketing/contacts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "bulk_import", items }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        notify({
          type: "success",
          title: "Importación completada",
          message: `${data.added} agregados · ${data.updated} actualizados.`,
        });
        setIsImportOpen(false);
        setCsvText("");
        await fetchContacts();
        onContactsChanged?.();
      }
    } finally {
      setImporting(false);
    }
  };

  const handleSyncDatabase = async () => {
    setSyncing(true);
    try {
      const res = await fetch("/api/admin/email-marketing/contacts/sync-database", {
        method: "POST",
      });
      const data = await res.json();
      if (res.ok && data.success) {
        if (data.reconcile) {
          notify({
            type: data.sesError ? "warning" : "success",
            title: "Sincronización completada",
            message: "Los contactos fueron actualizados.",
          });
        } else {
          setSyncModal(data);
        }
        await fetchContacts();
        onContactsChanged?.();
      } else {
        notify({
          type: "error",
          title: "Error al sincronizar",
          message: data.error || "No se pudo sincronizar.",
        });
      }
    } finally {
      setSyncing(false);
    }
  };

  const exportCsvUrl = `/api/admin/email-marketing/contacts?${new URLSearchParams({
    format: "csv",
    status: statusFilter,
    country: countryFilter,
    source: sourceFilter,
    tag: tagFilter,
    ...(search.trim() ? { search: search.trim() } : {}),
  }).toString()}`;

  const allOnPageSelected = contacts.length > 0 && contacts.every((c) => selectedIds.has(c.id));
  const hasActiveFilters =
    Boolean(search.trim()) ||
    statusFilter !== "ALL" ||
    countryFilter !== "ALL" ||
    sourceFilter !== "ALL" ||
    tagFilter !== "ALL";

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        title="Contactos"
        actions={
          <>
            <a
              href={exportCsvUrl}
              className="h-10 inline-flex items-center gap-1.5 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 text-label font-semibold transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Exportar</span>
            </a>

            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => setIsImportOpen(true)}
              className="gap-1.5"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Importar</span>
            </Button>

            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={handleSyncDatabase}
              disabled={syncing}
              className="gap-1.5"
            >
              <RefreshCw className={`w-4 h-4 ${syncing ? "animate-spin" : ""}`} />
              <span>{syncing ? "Sincronizando..." : "Sincronizar"}</span>
            </Button>

            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => {
                setEditing(null);
                setForm({
                  email: "",
                  firstName: "",
                  lastName: "",
                  country: "",
                  city: "",
                  profession: "",
                  source: "",
                  tags: "",
                  status: "ACTIVE",
                  notes: "",
                });
                setIsFormOpen(true);
              }}
              className="gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo contacto</span>
            </Button>
          </>
        }
      />

      {tabsSlot}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <AdminCard className="p-4">
          <div className="text-meta font-jakarta font-bold uppercase tracking-wider text-slate-500">
            Totales
          </div>
          <div className="mt-1.5 text-title-page text-slate-900 tabular-nums">
            {counts.total.toLocaleString()}
          </div>
        </AdminCard>

        <AdminCard className="p-4">
          <div className="text-meta font-jakarta font-bold uppercase tracking-wider text-slate-500">
            Activos
          </div>
          <div className="mt-1.5 text-title-page text-slate-900 tabular-nums">
            {counts.active.toLocaleString()}
          </div>
        </AdminCard>

        <AdminCard className="p-4">
          <div className="text-meta font-jakarta font-bold uppercase tracking-wider text-slate-500">
            Desuscritos
          </div>
          <div className="mt-1.5 text-title-page text-slate-900 tabular-nums">
            {counts.unsubscribed.toLocaleString()}
          </div>
        </AdminCard>

        <AdminCard className="p-4">
          <div className="text-meta font-jakarta font-bold uppercase tracking-wider text-slate-500">
            Rebotes y bajas
          </div>
          <div className="mt-1.5 text-title-page text-slate-900 tabular-nums">
            {(counts.bounced + counts.complaint).toLocaleString()}
          </div>
        </AdminCard>
      </div>

      <AdminCard>
        <div className="p-4 border-b border-slate-200/80 bg-white space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="flex-1">
              <SearchBar
                value={search}
                onChange={(val) => {
                  setPage(1);
                  setSearch(val);
                }}
                placeholder="Buscar contacto"
              />
            </div>

            <div className="w-full sm:w-52">
              <SelectInput
                value={sortBy}
                options={[
                  { label: "Más recientes", value: "recent" },
                  { label: "Más antiguos", value: "oldest" },
                  { label: "Nombre alfabético", value: "name_asc" },
                  { label: "Correo alfabético", value: "email_asc" },
                ]}
                onSelect={(val) => {
                  setPage(1);
                  setSortBy(val as typeof sortBy);
                }}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="w-full sm:w-44">
              <SelectInput
                size="sm"
                value={statusFilter}
                options={[
                  { label: "Todos los estados", value: "ALL" },
                  { label: "Activos", value: "ACTIVE" },
                  { label: "Desuscritos", value: "UNSUBSCRIBED" },
                  { label: "Rebotados", value: "BOUNCED" },
                  { label: "Reportados", value: "COMPLAINT" },
                ]}
                onSelect={(v) => {
                  setPage(1);
                  setStatusFilter(v);
                }}
              />
            </div>

            <div className="w-full sm:w-44">
              <SelectInput
                size="sm"
                value={countryFilter}
                options={[
                  { label: "Todos los países", value: "ALL" },
                  ...facets.countries.map((c) => ({ label: c, value: c })),
                ]}
                onSelect={(v) => {
                  setPage(1);
                  setCountryFilter(v);
                }}
              />
            </div>

            <div className="w-full sm:w-44">
              <SelectInput
                size="sm"
                value={sourceFilter}
                options={[
                  { label: "Todos los orígenes", value: "ALL" },
                  ...facets.sources.map((s) => ({ label: s, value: s })),
                ]}
                onSelect={(v) => {
                  setPage(1);
                  setSourceFilter(v);
                }}
              />
            </div>

            <div className="w-full sm:w-48">
              <SelectInput
                size="sm"
                value={tagFilter}
                options={[
                  { label: "Todas las etiquetas", value: "ALL" },
                  ...facets.tags.map((t) => ({ label: t, value: t })),
                ]}
                onSelect={(v) => {
                  setPage(1);
                  setTagFilter(v);
                }}
              />
            </div>

            {hasActiveFilters && (
              <Button
                type="button"
                variant="soft"
                size="sm"
                onClick={() => {
                  setPage(1);
                  setSearch("");
                  setStatusFilter("ALL");
                  setCountryFilter("ALL");
                  setSourceFilter("ALL");
                  setTagFilter("ALL");
                }}
              >
                Limpiar filtros
              </Button>
            )}
          </div>
        </div>

        {selectedIds.size > 0 && (
          <div className="bg-slate-900 text-white px-5 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 text-label">
            <span className="font-semibold">
              {selectedIds.size}{" "}
              {selectedIds.size === 1 ? "contacto seleccionado" : "contactos seleccionados"}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                placeholder="Etiqueta"
                value={bulkTagInput}
                onChange={(e) => setBulkTagInput(e.target.value)}
                className="h-8.5 px-3 rounded-xl bg-slate-800 border border-slate-700 text-white placeholder:text-slate-400 text-label w-40 focus:outline-none focus:border-slate-500"
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() =>
                  bulkTagInput.trim() &&
                  handleBulkAction({ action: "bulk_tag", tag: bulkTagInput, mode: "add" })
                }
                className="gap-1"
              >
                <Tag className="w-3.5 h-3.5" />
                <span>Agregar etiqueta</span>
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => handleBulkAction({ action: "bulk_status", status: "UNSUBSCRIBED" })}
              >
                Marcar desuscrito
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={async () => {
                  const label =
                    selectedIds.size === 1
                      ? "1 contacto seleccionado"
                      : `${selectedIds.size} contactos seleccionados`;
                  const confirmed = await confirm({
                    title: "Eliminar contactos",
                    message: `¿Eliminar ${label}?`,
                    confirmLabel: "Eliminar",
                    variant: "danger",
                  });
                  if (confirmed) handleBulkAction({ action: "bulk_delete" });
                }}
              >
                Eliminar
              </Button>
            </div>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-label text-slate-700">
            <thead className="bg-slate-50/80 text-slate-500 uppercase text-meta font-jakarta font-bold tracking-wider border-b border-slate-200/80">
              <tr>
                <th className="px-5 py-3 w-10">
                  <input
                    type="checkbox"
                    aria-label="Seleccionar página actual"
                    checked={allOnPageSelected}
                    onChange={(e) => {
                      const next = new Set(selectedIds);
                      if (e.target.checked) contacts.forEach((c) => next.add(c.id));
                      else contacts.forEach((c) => next.delete(c.id));
                      setSelectedIds(next);
                    }}
                  />
                </th>
                <th className="px-5 py-3">Contacto</th>
                <th className="px-5 py-3">Ubicación</th>
                <th className="px-5 py-3">Profesión</th>
                <th className="px-5 py-3">Origen</th>
                <th className="px-5 py-3">Etiquetas</th>
                <th className="px-5 py-3">Estado</th>
                <th className="px-5 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-5 py-4">
                    <div className="space-y-2.5">
                      <Skeleton className="h-10 w-full" />
                      <Skeleton className="h-10 w-full" />
                      <Skeleton className="h-10 w-full" />
                    </div>
                  </td>
                </tr>
              ) : contacts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-6">
                    <EmptyState
                      icon={<Users className="w-5 h-5" />}
                      title="Sin contactos encontrados"
                    />
                  </td>
                </tr>
              ) : (
                contacts.map((c) => {
                  const statusMeta = STATUS_META[c.status] || STATUS_META.ACTIVE;
                  const locationText = [c.city, c.country].filter(Boolean).join(" · ") || "—";
                  return (
                    <tr key={c.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-5 py-3.5">
                        <input
                          type="checkbox"
                          aria-label={`Seleccionar ${c.email}`}
                          checked={selectedIds.has(c.id)}
                          onChange={(e) => {
                            const next = new Set(selectedIds);
                            if (e.target.checked) next.add(c.id);
                            else next.delete(c.id);
                            setSelectedIds(next);
                          }}
                        />
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-slate-900">
                          {c.firstName || c.lastName
                            ? `${c.firstName} ${c.lastName}`.trim()
                            : "Sin nombre"}
                        </div>
                        <div className="text-meta text-slate-500 mt-0.5">{c.email}</div>
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">{locationText}</td>
                      <td className="px-5 py-3.5 text-slate-600 max-w-44 truncate">
                        {c.profession || "—"}
                      </td>
                      <td className="px-5 py-3.5">
                        {c.source ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200/80 text-meta font-medium">
                            {c.source}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex flex-wrap gap-1 max-w-52">
                          {(c.tags || []).slice(0, 3).map((t) => (
                            <span
                              key={t}
                              className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200/80 text-meta font-medium"
                            >
                              {t}
                            </span>
                          ))}
                          {(c.tags || []).length > 3 && (
                            <span className="text-meta text-slate-400">
                              +{c.tags.length - 3}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <span title={c.bounceReason || undefined}>
                          <AdminBadge variant={statusMeta.variant}>{statusMeta.label}</AdminBadge>
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setEditing(c);
                              setForm({
                                email: c.email,
                                firstName: c.firstName,
                                lastName: c.lastName,
                                country: c.country || "",
                                city: c.city || "",
                                profession: c.profession || "",
                                source: c.source || "",
                                tags: (c.tags || []).join(", "),
                                status: c.status,
                                notes: c.notes || "",
                              });
                              setIsFormOpen(true);
                            }}
                            title="Editar contacto"
                            aria-label="Editar contacto"
                            className="!px-2"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(c.id)}
                            title="Eliminar contacto"
                            aria-label="Eliminar contacto"
                            className="!px-2 hover:text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3 border-t border-slate-200/80 bg-white flex flex-wrap items-center justify-between gap-3 text-meta text-slate-500">
          <span>
            Mostrando {contacts.length} de {totalFiltered.toLocaleString()} contactos
          </span>

          {totalPages > 1 && (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="gap-1"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Anterior</span>
              </Button>
              <span className="tabular-nums px-1">
                Página {page} de {totalPages}
              </span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="gap-1"
              >
                <span>Siguiente</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          )}
        </div>
      </AdminCard>

      <Modal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editing ? "Editar contacto" : "Nuevo contacto"}
        maxWidth="500px"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button type="button" variant="secondary" size="md" onClick={() => setIsFormOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" form="marketing-contact-form" variant="primary" size="md">
              Guardar contacto
            </Button>
          </div>
        }
      >
        <form id="marketing-contact-form" onSubmit={handleSaveContact} className="space-y-3.5">
          <InputField
            label="Correo electrónico"
            type="email"
            required
            placeholder="Correo electrónico"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <InputField
              label="Nombre"
              placeholder="Nombre"
              value={form.firstName}
              onChange={(e) => setForm({ ...form, firstName: e.target.value })}
            />
            <InputField
              label="Apellido"
              placeholder="Apellido"
              value={form.lastName}
              onChange={(e) => setForm({ ...form, lastName: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <InputField
              label="País"
              placeholder="País"
              value={form.country}
              onChange={(e) => setForm({ ...form, country: e.target.value })}
            />
            <InputField
              label="Ciudad"
              placeholder="Ciudad"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <InputField
              label="Profesión"
              placeholder="Profesión"
              value={form.profession}
              onChange={(e) => setForm({ ...form, profession: e.target.value })}
            />
            <InputField
              label="Origen"
              placeholder="Origen"
              value={form.source}
              onChange={(e) => setForm({ ...form, source: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SelectInput
              label="Estado"
              value={form.status}
              options={[
                { label: "Activo", value: "ACTIVE" },
                { label: "Desuscrito", value: "UNSUBSCRIBED" },
                { label: "Rebotado", value: "BOUNCED" },
                { label: "Reportado", value: "COMPLAINT" },
              ]}
              onSelect={(v) => setForm({ ...form, status: v as MarketingContactStatus })}
            />
            <InputField
              label="Etiquetas"
              placeholder="Etiquetas separadas por comas"
              value={form.tags}
              onChange={(e) => setForm({ ...form, tags: e.target.value })}
            />
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        title="Importar contactos"
        maxWidth="520px"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => setIsImportOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              disabled={importing || (importMode === "file" && selectedFiles.length === 0)}
              onClick={importMode === "file" ? handleCommitFileImport : handleCsvTextImport}
            >
              {importing ? "Importando..." : "Importar contactos"}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <UnderlineTabs
            tabs={[
              { id: "file", label: "Subir archivo" },
              { id: "text", label: "Pegar texto" },
            ]}
            activeTab={importMode}
            onChange={(mode) => setImportMode(mode)}
          />

          {importMode === "file" ? (
            <div className="space-y-3">
              <label className="block border border-dashed border-slate-300 hover:border-slate-500 rounded-2xl p-6 text-center cursor-pointer bg-slate-50 transition-colors">
                <FileSpreadsheet className="w-7 h-7 mx-auto mb-2 text-slate-400" />
                <div className="text-label font-semibold text-slate-800">
                  {selectedFiles.length > 0
                    ? `${selectedFiles.length} ${
                        selectedFiles.length === 1
                          ? "archivo seleccionado"
                          : "archivos seleccionados"
                      }`
                    : "Seleccionar planilla de contactos"}
                </div>
                <input
                  type="file"
                  multiple
                  accept=".xlsx,.xls,.csv,.txt"
                  className="hidden"
                  onChange={(e) =>
                    e.target.files && handlePreviewFiles(Array.from(e.target.files))
                  }
                />
              </label>

              {importPreview && (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="text-label font-semibold text-slate-900">
                    {importPreview.totalItemsFound.toLocaleString()} contactos detectados
                  </div>
                  <div className="text-meta text-slate-500">
                    Columnas: {importPreview.detectedColumns.join(", ")}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <TextAreaField
              label="Listado de contactos"
              placeholder="Listado de contactos"
              helperText="Una fila por contacto con correo, nombre, apellido, país y etiquetas"
              rows={6}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
            />
          )}
        </div>
      </Modal>

      <Modal
        isOpen={Boolean(syncModal)}
        onClose={() => setSyncModal(null)}
        title="Sincronización completada"
        maxWidth="460px"
        footer={
          <div className="flex justify-end w-full">
            <Button type="button" variant="primary" size="md" onClick={() => setSyncModal(null)}>
              Cerrar
            </Button>
          </div>
        }
      >
        {syncModal && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-meta text-slate-500">Nuevos</div>
                <div className="text-title-page text-slate-900 tabular-nums mt-0.5">
                  +{syncModal.newContactsCount.toLocaleString()}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-meta text-slate-500">Actualizados</div>
                <div className="text-title-page text-slate-900 tabular-nums mt-0.5">
                  {syncModal.updatedContactsCount.toLocaleString()}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-meta text-slate-500">Desuscritos</div>
                <div className="text-title-page text-slate-900 tabular-nums mt-0.5">
                  {syncModal.unsubscribedCount.toLocaleString()}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-meta text-slate-500">Rebotes y bajas</div>
                <div className="text-title-page text-slate-900 tabular-nums mt-0.5">
                  {syncModal.bouncedCount.toLocaleString()}
                </div>
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-900 text-white flex items-center justify-between">
              <span className="text-label font-semibold">Total de contactos</span>
              <span className="text-title-section font-bold tabular-nums">
                {syncModal.totalContacts.toLocaleString()}
              </span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
