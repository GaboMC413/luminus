"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Edit2,
  FileSpreadsheet,
  Plus,
  RefreshCw,
  Search,
  Tag,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import SelectInput from "@/components/ui/SelectInput";
import { encodeHtmlBase64, parseJsonResponse } from "@/lib/marketing/htmlTransport";
import { MarketingContactDTO, MarketingContactStatus } from "@/lib/marketing/types";

interface ContactsManagerProps {
  onContactsChanged?: () => void;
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

const STATUS_BADGE: Record<MarketingContactStatus, { label: string; cls: string }> = {
  ACTIVE: { label: "Activo", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  UNSUBSCRIBED: { label: "Desuscrito", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  BOUNCED: { label: "Rebotado", cls: "bg-rose-50 text-rose-700 border-rose-200" },
  COMPLAINT: { label: "Queja/Spam", cls: "bg-rose-100 text-rose-900 border-rose-300" },
};

export function ContactsManager({ onContactsChanged }: ContactsManagerProps) {
  const [contacts, setContacts] = useState<MarketingContactDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [counts, setCounts] = useState({ total: 0, active: 0, unsubscribed: 0, bounced: 0, complaint: 0 });
  const [facets, setFacets] = useState<{
    countries: string[];
    sources: string[];
    professions: string[];
    tags: string[];
  }>({ countries: [], sources: [], professions: [], tags: [] });

  // Filters & Pagination
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [countryFilter, setCountryFilter] = useState("ALL");
  const [sourceFilter, setSourceFilter] = useState("ALL");
  const [tagFilter, setTagFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState<"recent" | "oldest" | "name_asc" | "email_asc">("recent");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalFiltered, setTotalFiltered] = useState(0);

  // Selection & Bulk Actions
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkTagInput, setBulkTagInput] = useState("");

  // Add/Edit Modal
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

  // Import Modal
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [importMode, setImportMode] = useState<"file" | "text">("file");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [importPreview, setImportPreview] = useState<{
    totalItemsFound: number;
    detectedColumns: string[];
    sample: Array<{ email: string; firstName?: string; lastName?: string; country?: string; profession?: string }>;
  } | null>(null);
  const [importing, setImporting] = useState(false);
  const [csvText, setCsvText] = useState("");

  // Sync DB + SES
  const [syncing, setSyncing] = useState(false);
  const [syncModal, setSyncModal] = useState<SyncResult | null>(null);
  const [restoringBackup, setRestoringBackup] = useState(false);
  const [restoreProgress, setRestoreProgress] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);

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
        setApiError(null);
        setContacts(data.contacts || []);
        setCounts(data.counts || { total: 0, active: 0, unsubscribed: 0, bounced: 0, complaint: 0 });
        setFacets(data.facets || { countries: [], sources: [], professions: [], tags: [] });
        setTotalPages(data.pagination?.totalPages || 1);
        setTotalFiltered(data.pagination?.total || 0);
      } else {
        const errData = await res.json().catch(() => ({}));
        setApiError(errData.error || `Error al cargar contactos (HTTP ${res.status}).`);
      }
    } catch {
      setApiError("No se pudo conectar con el servidor de marketing.");
    } finally {
      setLoading(false);
    }
  }, [page, sortBy, statusFilter, countryFilter, sourceFilter, tagFilter, search]);

  useEffect(() => {
    const t = setTimeout(fetchContacts, 180);
    return () => clearTimeout(t);
  }, [fetchContacts]);

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    const tags = form.tags.split(",").map((t) => t.trim()).filter(Boolean);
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
      alert(data.error || "No se pudo guardar el contacto.");
      return;
    }
    setIsFormOpen(false);
    setEditing(null);
    await fetchContacts();
    onContactsChanged?.();
  };

  const handleDelete = async (id: string) => {
    if (!confirm("¿Eliminar este contacto permanentemente?")) return;
    const res = await fetch(`/api/admin/email-marketing/contacts?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      await fetchContacts();
      onContactsChanged?.();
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
        alert(`Importación completada: ${data.added} nuevos, ${data.updated} actualizados.`);
        setIsImportOpen(false);
        setSelectedFiles([]);
        setImportPreview(null);
        await fetchContacts();
        onContactsChanged?.();
      } else {
        alert(data.error || "Error al importar archivos.");
      }
    } finally {
      setImporting(false);
    }
  };

  const handleCsvTextImport = async () => {
    const lines = csvText.split("\n").map((l) => l.trim()).filter(Boolean);
    const items = lines
      .filter((l) => !l.toLowerCase().startsWith("email"))
      .map((line) => {
        const parts = line.split(",").map((p) => p.trim().replace(/^["']|["']$/g, ""));
        return {
          email: parts[0] || "",
          firstName: parts[1] || "",
          lastName: parts[2] || "",
          country: parts[3] || "",
          tags: parts[4] ? parts[4].split(";").map((t) => t.trim()) : ["Importación CSV"],
        };
      })
      .filter((i) => i.email.includes("@"));

    if (items.length === 0) {
      alert("No se encontraron correos válidos.");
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
        alert(`Importación exitosa: ${data.added} agregados, ${data.updated} actualizados.`);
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
      const res = await fetch("/api/admin/email-marketing/contacts/sync-database", { method: "POST" });
      const data = await res.json();
      if (res.ok && data.success) {
        if (data.reconcile) {
          alert(data.message || "Sincronización completada.");
        } else {
          setSyncModal(data);
        }
        await fetchContacts();
        onContactsChanged?.();
      } else {
        alert(data.error || "No se pudo sincronizar.");
      }
    } finally {
      setSyncing(false);
    }
  };

  const postRestoreChunk = async (payload: Record<string, unknown>) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30_000);
    try {
      const res = await fetch("/api/admin/email-marketing/restore-backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      const text = await res.text();
      let data: any = {};
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        data = { error: `Respuesta inesperada del servidor (HTTP ${res.status}).` };
      }
      if (!res.ok) {
        throw new Error(data.error || `Error HTTP ${res.status} al restaurar respaldo.`);
      }
      return data;
    } finally {
      clearTimeout(timer);
    }
  };

  const handleRestoreBackupFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (files.length === 0) return;

    setRestoringBackup(true);
    setRestoreProgress("Leyendo archivos...");
    try {
      let audiences: any[] = [];
      let campaigns: any[] = [];
      let contacts: any[] = [];

      for (const f of files) {
        const parsed = JSON.parse(await f.text());
        if (!Array.isArray(parsed)) {
          throw new Error(`El archivo ${f.name} no contiene un arreglo JSON válido.`);
        }
        const lower = f.name.toLowerCase();
        if (lower.includes("audience")) audiences = parsed;
        else if (lower.includes("campaign")) campaigns = parsed;
        else if (lower.includes("contact")) contacts = parsed;
      }

      if (audiences.length === 0 && campaigns.length === 0 && contacts.length === 0) {
        throw new Error("No se encontraron registros en los archivos seleccionados.");
      }

      let audiencesRestored = 0;
      let campaignsRestored = 0;
      let contactsRestored = 0;

      if (audiences.length > 0 || campaigns.length > 0) {
        setRestoreProgress(
          `Restaurando ${audiences.length} audiencias y ${campaigns.length} campañas...`
        );
        const metaRes = await postRestoreChunk({
          audiences,
          campaigns: campaigns.map(({ htmlContent, ...rest }) => ({
            ...rest,
            ...(typeof htmlContent === "string"
              ? { htmlContentBase64: encodeHtmlBase64(htmlContent) }
              : {}),
          })),
          skipReconcile: contacts.length > 0,
        });
        audiencesRestored = metaRes.audiencesRestored || 0;
        campaignsRestored = metaRes.campaignsRestored || 0;
      }

      if (contacts.length > 0) {
        const CHUNK_SIZE = 250;
        for (let i = 0; i < contacts.length; i += CHUNK_SIZE) {
          const chunk = contacts.slice(i, i + CHUNK_SIZE);
          const isLast = i + CHUNK_SIZE >= contacts.length;
          const pct = Math.round(((i + chunk.length) / contacts.length) * 100);
          setRestoreProgress(
            `Restaurando ${(i + chunk.length).toLocaleString()} / ${contacts.length.toLocaleString()} contactos (${pct}%)...`
          );
          const res = await postRestoreChunk({
            contacts: chunk,
            skipReconcile: !isLast,
          });
          contactsRestored += res.contactsRestored || chunk.length;
        }
      }

      alert(
        `Respaldo restaurado: ${contactsRestored.toLocaleString()} contactos, ${audiencesRestored} audiencias y ${campaignsRestored} campañas.`
      );
      await fetchContacts();
      onContactsChanged?.();
    } catch (err: any) {
      const msg =
        err?.name === "AbortError"
          ? "La solicitud tardó demasiado. Intenta nuevamente."
          : err?.message || "No se pudo restaurar el respaldo.";
      alert(msg);
    } finally {
      setRestoringBackup(false);
      setRestoreProgress(null);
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

  return (
    <div className="space-y-5">
      {apiError && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
          {apiError}
        </div>
      )}
      {restoreProgress && (
        <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-[#2970b7] text-xs font-semibold flex items-center gap-2">
          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          <span>{restoreProgress}</span>
        </div>
      )}
      <input
        ref={backupInputRef}
        type="file"
        multiple
        accept=".json,application/json"
        onChange={handleRestoreBackupFiles}
        className="hidden"
      />
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="font-bold text-slate-900">{counts.total.toLocaleString()} totales</span>
          <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
            {counts.active.toLocaleString()} activos
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-semibold">
            {counts.unsubscribed.toLocaleString()} desuscritos
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-semibold">
            {(counts.bounced + counts.complaint).toLocaleString()} rebotes/quejas
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={exportCsvUrl}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition"
          >
            <Download className="w-3.5 h-3.5" /> Exportar CSV
          </a>
          <button
            type="button"
            onClick={() => backupInputRef.current?.click()}
            disabled={restoringBackup}
            title="Sube contacts.json, audiences.json y campaigns.json desde .local-data/email-marketing"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
          >
            <Upload className="w-3.5 h-3.5 text-[#2970b7]" />
            {restoringBackup ? restoreProgress || "Restaurando..." : "Restaurar Respaldo JSON"}
          </button>
          <button
            type="button"
            onClick={() => setIsImportOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" /> Importar Excel/CSV
          </button>
          <button
            type="button"
            onClick={handleSyncDatabase}
            disabled={syncing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
            {syncing ? "Sincronizando..." : "Actualizar Base & SES"}
          </button>
          <button
            type="button"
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
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-black hover:bg-slate-800 text-white text-xs font-semibold transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Nuevo contacto
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por nombre, correo, país, profesión o etiqueta..."
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              className="w-full pl-10 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-slate-400 focus:bg-white"
            />
          </div>
          <SelectInput
            value={sortBy}
            options={[
              { label: "Más recientes", value: "recent" },
              { label: "Más antiguos", value: "oldest" },
              { label: "Nombre (A - Z)", value: "name_asc" },
              { label: "Email (A - Z)", value: "email_asc" },
            ]}
            onSelect={(val: any) => {
              setPage(1);
              setSortBy(val);
            }}
            className="w-full sm:w-48"
          />
        </div>

        <div className="flex flex-wrap gap-2.5 pt-2 border-t border-slate-100">
          <SelectInput
            value={statusFilter}
            options={[
              { label: "Todos los estados", value: "ALL" },
              { label: "Activos", value: "ACTIVE" },
              { label: "Desuscritos", value: "UNSUBSCRIBED" },
              { label: "Rebotados", value: "BOUNCED" },
              { label: "Quejas (Spam)", value: "COMPLAINT" },
            ]}
            onSelect={(v) => {
              setPage(1);
              setStatusFilter(v);
            }}
            className="w-full sm:w-44"
          />
          <SelectInput
            value={countryFilter}
            options={[
              { label: "Todos los países", value: "ALL" },
              ...facets.countries.map((c) => ({ label: c, value: c })),
            ]}
            onSelect={(v) => {
              setPage(1);
              setCountryFilter(v);
            }}
            className="w-full sm:w-44"
          />
          <SelectInput
            value={sourceFilter}
            options={[
              { label: "Todos los orígenes", value: "ALL" },
              ...facets.sources.map((s) => ({ label: s, value: s })),
            ]}
            onSelect={(v) => {
              setPage(1);
              setSourceFilter(v);
            }}
            className="w-full sm:w-44"
          />
          <SelectInput
            value={tagFilter}
            options={[
              { label: "Todas las etiquetas", value: "ALL" },
              ...facets.tags.map((t) => ({ label: t, value: t })),
            ]}
            onSelect={(v) => {
              setPage(1);
              setTagFilter(v);
            }}
            className="w-full sm:w-48"
          />
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.size > 0 && (
        <div className="bg-slate-900 text-white px-4 py-3 rounded-2xl flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="font-semibold">{selectedIds.size} contacto(s) seleccionados</span>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              placeholder="Etiqueta..."
              value={bulkTagInput}
              onChange={(e) => setBulkTagInput(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white text-xs w-36"
            />
            <button
              type="button"
              onClick={() => bulkTagInput.trim() && handleBulkAction({ action: "bulk_tag", tag: bulkTagInput, mode: "add" })}
              className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 font-semibold cursor-pointer inline-flex items-center gap-1"
            >
              <Tag className="w-3.5 h-3.5" /> Añadir etiqueta
            </button>
            <button
              type="button"
              onClick={() => handleBulkAction({ action: "bulk_status", status: "UNSUBSCRIBED" })}
              className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 font-semibold cursor-pointer"
            >
              Marcar Desuscrito
            </button>
            <button
              type="button"
              onClick={() => confirm(`¿Eliminar ${selectedIds.size} contactos?`) && handleBulkAction({ action: "bulk_delete" })}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 font-semibold cursor-pointer"
            >
              Eliminar
            </button>
          </div>
        </div>
      )}

      {/* Contacts Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="px-6 py-3 bg-slate-50/70 border-b border-slate-200 text-xs text-slate-500 flex items-center justify-between">
          <span>Mostrando {contacts.length} de {totalFiltered.toLocaleString()} resultados</span>
          <span>Página {page} de {totalPages}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] font-semibold tracking-wider border-b border-slate-200">
              <tr>
                <th className="px-4 py-3.5 w-8">
                  <input
                    type="checkbox"
                    checked={allOnPageSelected}
                    onChange={(e) => {
                      const next = new Set(selectedIds);
                      if (e.target.checked) contacts.forEach((c) => next.add(c.id));
                      else contacts.forEach((c) => next.delete(c.id));
                      setSelectedIds(next);
                    }}
                  />
                </th>
                <th className="px-4 py-3.5">Contacto</th>
                <th className="px-4 py-3.5">Ubicación</th>
                <th className="px-4 py-3.5">Profesión</th>
                <th className="px-4 py-3.5">Origen</th>
                <th className="px-4 py-3.5">Etiquetas</th>
                <th className="px-4 py-3.5">Estado</th>
                <th className="px-4 py-3.5 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-slate-400">
                    Cargando contactos...
                  </td>
                </tr>
              ) : contacts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-slate-400">
                    <Users className="w-8 h-8 mx-auto mb-2 opacity-30" />
                    No se encontraron contactos.
                  </td>
                </tr>
              ) : (
                contacts.map((c) => {
                  const badge = STATUS_BADGE[c.status] || STATUS_BADGE.ACTIVE;
                  return (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(c.id)}
                          onChange={(e) => {
                            const next = new Set(selectedIds);
                            if (e.target.checked) next.add(c.id);
                            else next.delete(c.id);
                            setSelectedIds(next);
                          }}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">
                          {c.firstName || c.lastName ? `${c.firstName} ${c.lastName}`.trim() : "Sin nombre"}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500">{c.email}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {c.country || "-"}
                        {c.city ? <span className="block text-[10px] text-slate-400">{c.city}</span> : null}
                      </td>
                      <td className="px-4 py-3 text-slate-600 max-w-[160px] truncate">{c.profession || "-"}</td>
                      <td className="px-4 py-3">
                        {c.source ? (
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 text-[11px]">
                            {c.source}
                          </span>
                        ) : (
                          "-"
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1 max-w-[200px]">
                          {(c.tags || []).slice(0, 3).map((t) => (
                            <span key={t} className="px-2 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200 text-[10px] font-medium">
                              {t}
                            </span>
                          ))}
                          {(c.tags || []).length > 3 && (
                            <span className="text-[10px] text-slate-400">+{c.tags.length - 3}</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badge.cls}`} title={c.bounceReason || undefined}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right space-x-1 whitespace-nowrap">
                        <button
                          type="button"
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
                          className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-900 cursor-pointer"
                          title="Editar"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(c.id)}
                          className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-500 hover:text-rose-600 cursor-pointer"
                          title="Eliminar"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="px-6 py-3 border-t border-slate-200 bg-slate-50/50 flex items-center justify-between">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Anterior
            </button>
            <span className="text-xs text-slate-500">
              Página {page} de {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              Siguiente <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Add / Edit Contact Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editing ? "Editar contacto" : "Nuevo contacto"}
              </h3>
              <button type="button" onClick={() => setIsFormOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveContact} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-500 uppercase mb-1">Email *</label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="reg-input-bordered !h-10 !text-xs !rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-500 uppercase mb-1">Nombre</label>
                  <input
                    type="text"
                    value={form.firstName}
                    onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                    className="reg-input-bordered !h-10 !text-xs !rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-500 uppercase mb-1">Apellido</label>
                  <input
                    type="text"
                    value={form.lastName}
                    onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                    className="reg-input-bordered !h-10 !text-xs !rounded-xl"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-500 uppercase mb-1">País</label>
                  <input
                    type="text"
                    value={form.country}
                    onChange={(e) => setForm({ ...form, country: e.target.value })}
                    className="reg-input-bordered !h-10 !text-xs !rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-500 uppercase mb-1">Ciudad</label>
                  <input
                    type="text"
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    className="reg-input-bordered !h-10 !text-xs !rounded-xl"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-500 uppercase mb-1">Profesión</label>
                  <input
                    type="text"
                    value={form.profession}
                    onChange={(e) => setForm({ ...form, profession: e.target.value })}
                    className="reg-input-bordered !h-10 !text-xs !rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-500 uppercase mb-1">Origen</label>
                  <input
                    type="text"
                    value={form.source}
                    onChange={(e) => setForm({ ...form, source: e.target.value })}
                    className="reg-input-bordered !h-10 !text-xs !rounded-xl"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-500 uppercase mb-1">Estado</label>
                  <SelectInput
                    value={form.status}
                    options={[
                      { label: "Activo", value: "ACTIVE" },
                      { label: "Desuscrito", value: "UNSUBSCRIBED" },
                      { label: "Rebotado", value: "BOUNCED" },
                      { label: "Queja / Spam", value: "COMPLAINT" },
                    ]}
                    onSelect={(v: any) => setForm({ ...form, status: v })}
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-500 uppercase mb-1">Etiquetas (coma)</label>
                  <input
                    type="text"
                    value={form.tags}
                    onChange={(e) => setForm({ ...form, tags: e.target.value })}
                    className="reg-input-bordered !h-10 !text-xs !rounded-xl"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setIsFormOpen(false)} className="px-4 py-2 rounded-xl text-slate-600 font-semibold cursor-pointer">
                  Cancelar
                </button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-black text-white font-semibold cursor-pointer">
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Import Modal */}
      {isImportOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Importar contactos</h3>
              <button type="button" onClick={() => setIsImportOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex gap-2 p-1 bg-slate-100 rounded-xl text-xs font-semibold">
              <button
                type="button"
                onClick={() => setImportMode("file")}
                className={`flex-1 py-1.5 rounded-lg cursor-pointer ${importMode === "file" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500"}`}
              >
                Archivo Excel / CSV
              </button>
              <button
                type="button"
                onClick={() => setImportMode("text")}
                className={`flex-1 py-1.5 rounded-lg cursor-pointer ${importMode === "text" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500"}`}
              >
                Pegar texto CSV
              </button>
            </div>

            {importMode === "file" ? (
              <div className="space-y-3">
                <label className="block border-2 border-dashed border-slate-200 hover:border-black rounded-2xl p-6 text-center cursor-pointer bg-slate-50">
                  <FileSpreadsheet className="w-8 h-8 mx-auto mb-2 text-slate-400" />
                  <div className="text-xs font-semibold text-slate-800">
                    {selectedFiles.length > 0 ? `${selectedFiles.length} archivo(s) seleccionados` : "Seleccionar .xlsx, .xls o .csv"}
                  </div>
                  <input
                    type="file"
                    multiple
                    accept=".xlsx,.xls,.csv,.txt"
                    className="hidden"
                    onChange={(e) => e.target.files && handlePreviewFiles(Array.from(e.target.files))}
                  />
                </label>

                {importPreview && (
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-2">
                    <div className="font-bold text-slate-900">
                      Vista previa: {importPreview.totalItemsFound.toLocaleString()} contactos válidos detectados
                    </div>
                    <div className="text-slate-500">
                      Columnas: {importPreview.detectedColumns.join(", ")}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <textarea
                rows={6}
                placeholder="email, nombre, apellido, pais, etiqueta1;etiqueta2"
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                className="reg-input-bordered !h-auto p-3 !text-xs font-mono !rounded-xl"
              />
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button type="button" onClick={() => setIsImportOpen(false)} className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 cursor-pointer">
                Cancelar
              </button>
              <button
                type="button"
                disabled={importing || (importMode === "file" && selectedFiles.length === 0)}
                onClick={importMode === "file" ? handleCommitFileImport : handleCsvTextImport}
                className="px-5 py-2 rounded-xl bg-black text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                {importing ? "Importando..." : "Importar ahora"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sync Result Modal */}
      {syncModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-2xl space-y-4 text-xs">
            <h3 className="text-base font-bold text-slate-900">Sincronización completada</h3>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                <div className="text-emerald-700 font-semibold">Nuevos</div>
                <div className="text-lg font-extrabold text-emerald-900">+{syncModal.newContactsCount}</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-slate-500 font-semibold">Actualizados</div>
                <div className="text-lg font-extrabold text-slate-900">{syncModal.updatedContactsCount}</div>
              </div>
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                <div className="text-amber-700 font-semibold">Desuscritos</div>
                <div className="text-lg font-extrabold text-amber-900">{syncModal.unsubscribedCount}</div>
              </div>
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200">
                <div className="text-rose-700 font-semibold">Rebotes / Supresión</div>
                <div className="text-lg font-extrabold text-rose-900">{syncModal.bouncedCount}</div>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-900 text-white flex items-center justify-between">
              <span>Total en PostgreSQL</span>
              <span className="font-extrabold text-emerald-400">{syncModal.totalContacts.toLocaleString()}</span>
            </div>
            <button
              type="button"
              onClick={() => setSyncModal(null)}
              className="w-full py-2.5 rounded-xl bg-black text-white font-semibold cursor-pointer"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
