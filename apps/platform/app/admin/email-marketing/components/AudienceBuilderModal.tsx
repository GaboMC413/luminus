"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Eye, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { InputField } from "@/components/ui/InputField";
import { Modal } from "@/components/ui/Modal";
import { SearchBar } from "@/components/ui/SearchBar";
import {
  AudienceBuilderCatalog,
  AudienceFilters,
  MarketingAudienceDTO,
  MarketingContactDTO,
} from "@/lib/marketing/types";
import { useAdminFeedback } from "../../components/AdminFeedbackProvider";
import { AudiencePreviewModal } from "./AudiencePreviewModal";

interface AudienceBuilderModalProps {
  isOpen: boolean;
  editingAudience: MarketingAudienceDTO | null;
  catalog: AudienceBuilderCatalog | null;
  onClose: () => void;
  onSaved: (saved: MarketingAudienceDTO) => void;
}

const DEFAULT_FILTERS: AudienceFilters = {
  registrationStatus: "ALL",
  onboardingStatus: "ALL",
  userTier: "ALL",
  specialistRole: "ALL",
  eventParticipation: "ALL",
  eventAttendance: "ALL",
  engagement: "ALL",
};

const QUICK_PRESETS: Array<{ label: string; filters: AudienceFilters }> = [
  {
    label: "Registrados",
    filters: { ...DEFAULT_FILTERS, registrationStatus: "REGISTERED" },
  },
  {
    label: "No registrados",
    filters: { ...DEFAULT_FILTERS, registrationStatus: "NOT_REGISTERED" },
  },
  {
    label: "Perfil incompleto",
    filters: {
      ...DEFAULT_FILTERS,
      registrationStatus: "REGISTERED",
      onboardingStatus: "INCOMPLETE",
    },
  },
  {
    label: "Inscritos en eventos",
    filters: { ...DEFAULT_FILTERS, eventParticipation: "ANY_EVENT" },
  },
  {
    label: "Especialistas",
    filters: {
      ...DEFAULT_FILTERS,
      registrationStatus: "REGISTERED",
      specialistRole: "SPECIALIST",
    },
  },
  {
    label: "Mecenas",
    filters: {
      ...DEFAULT_FILTERS,
      registrationStatus: "REGISTERED",
      userTier: "MECENAS",
    },
  },
];

function toggleArrayValue(list: string[] | undefined, value: string): string[] | undefined {
  const current = list || [];
  const next = current.includes(value)
    ? current.filter((v) => v !== value)
    : [...current, value];
  return next.length > 0 ? next : undefined;
}

function formatSelectionHeading(title: string, count: number) {
  return count > 0 ? `${title} · ${count}` : title;
}

export function AudienceBuilderModal({
  isOpen,
  editingAudience,
  catalog,
  onClose,
  onSaved,
}: AudienceBuilderModalProps) {
  const { notify } = useAdminFeedback();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [filters, setFilters] = useState<AudienceFilters>(DEFAULT_FILTERS);
  const [liveCount, setLiveCount] = useState<number | null>(null);
  const [counting, setCounting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [eventSearch, setEventSearch] = useState("");
  const [excludeEventSearch, setExcludeEventSearch] = useState("");
  const [previewState, setPreviewState] = useState<{
    open: boolean;
    loading: boolean;
    total: number;
    contacts: MarketingContactDTO[];
  }>({ open: false, loading: false, total: 0, contacts: [] });

  useEffect(() => {
    if (!isOpen) return;
    if (editingAudience) {
      setName(editingAudience.name);
      setDescription(editingAudience.description || "");
      setFilters({ ...DEFAULT_FILTERS, ...editingAudience.filters });
    } else {
      setName("");
      setDescription("");
      setFilters(DEFAULT_FILTERS);
    }
    setEventSearch("");
    setExcludeEventSearch("");
  }, [isOpen, editingAudience]);

  const fetchPreview = useCallback(async (f: AudienceFilters, openModal: boolean) => {
    setCounting(true);
    if (openModal) {
      setPreviewState((prev) => ({ ...prev, open: true, loading: true }));
    }
    try {
      const res = await fetch("/api/admin/email-marketing/audiences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "preview", filters: f }),
      });
      if (res.ok) {
        const data = await res.json();
        setLiveCount(data.total ?? 0);
        if (openModal) {
          setPreviewState({
            open: true,
            loading: false,
            total: data.total ?? 0,
            contacts: data.contacts || [],
          });
        }
      }
    } finally {
      setCounting(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => {
      void fetchPreview(filters, false);
    }, 220);
    return () => clearTimeout(timer);
  }, [isOpen, filters, fetchPreview]);

  const filteredIncludeEvents = useMemo(() => {
    const events = catalog?.events || [];
    if (!eventSearch.trim()) return events;
    const q = eventSearch.trim().toLowerCase();
    return events.filter((e) => e.title.toLowerCase().includes(q));
  }, [catalog?.events, eventSearch]);

  const filteredExcludeEvents = useMemo(() => {
    const events = catalog?.events || [];
    if (!excludeEventSearch.trim()) return events;
    const q = excludeEventSearch.trim().toLowerCase();
    return events.filter((e) => e.title.toLowerCase().includes(q));
  }, [catalog?.events, excludeEventSearch]);

  const handleSave = async () => {
    if (!name.trim()) {
      notify({
        type: "warning",
        title: "Nombre requerido",
        message: "Ingresa un nombre para la audiencia.",
      });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/admin/email-marketing/audiences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingAudience?.id,
          name: name.trim(),
          description: description.trim() || null,
          filters,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify({
          type: "error",
          title: "Error al guardar",
          message: data.error || "No se pudo guardar la audiencia.",
        });
        return;
      }
      onSaved(data.audience);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const pillClass = (active: boolean) =>
    `h-8.5 px-3 rounded-xl text-label border transition-colors cursor-pointer ${
      active
        ? "bg-slate-900 text-white border-slate-900"
        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-slate-900"
    }`;

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={editingAudience ? "Editar audiencia" : "Nueva audiencia"}
        maxWidth="860px"
        footer={
          <div className="w-full flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-label font-semibold text-slate-800 tabular-nums">
                {counting || liveCount === null
                  ? "Calculando contactos..."
                  : `${liveCount.toLocaleString()} ${
                      liveCount === 1 ? "contacto estimado" : "contactos estimados"
                    }`}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setFilters(DEFAULT_FILTERS)}
                className="gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Limpiar filtros</span>
              </Button>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={() => fetchPreview(filters, true)}
                className="gap-1.5"
              >
                <Eye className="w-4 h-4" />
                <span>Ver muestra</span>
              </Button>
              <Button type="button" variant="secondary" size="md" onClick={onClose}>
                Cancelar
              </Button>
              <Button
                type="button"
                variant="primary"
                size="md"
                onClick={handleSave}
                disabled={saving}
              >
                {saving ? "Guardando..." : "Guardar audiencia"}
              </Button>
            </div>
          </div>
        }
      >
        <div className="space-y-5">
          <div>
            <div className="text-meta font-jakarta font-bold uppercase tracking-wider text-slate-500 mb-2">
              Segmentos rápidos
            </div>
            <div className="flex flex-wrap gap-2">
              {QUICK_PRESETS.map((preset) => (
                <Button
                  key={preset.label}
                  type="button"
                  variant="soft"
                  size="sm"
                  onClick={() => {
                    setFilters(preset.filters);
                    if (!name.trim()) setName(preset.label);
                  }}
                >
                  {preset.label}
                </Button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-200/90">
            <InputField
              label="Nombre de la audiencia"
              placeholder="Nombre de la audiencia"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <InputField
              label="Descripción"
              placeholder="Descripción breve"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="border border-slate-200/90 rounded-2xl p-4 space-y-4">
            <h4 className="text-title-section text-slate-900">Estado en plataforma</h4>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <div className="text-label text-slate-600 mb-1.5">Registro</div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { val: "ALL", label: "Todos" },
                      { val: "REGISTERED", label: "Registrados" },
                      { val: "NOT_REGISTERED", label: "No registrados" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setFilters({ ...filters, registrationStatus: opt.val })}
                      className={pillClass((filters.registrationStatus || "ALL") === opt.val)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-label text-slate-600 mb-1.5">Perfil inicial</div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { val: "ALL", label: "Todos" },
                      { val: "ONBOARDED", label: "Completo" },
                      { val: "INCOMPLETE", label: "Incompleto" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setFilters({ ...filters, onboardingStatus: opt.val })}
                      className={pillClass((filters.onboardingStatus || "ALL") === opt.val)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-label text-slate-600 mb-1.5">Membresía</div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { val: "ALL", label: "Todos" },
                      { val: "FREE", label: "Gratuita" },
                      { val: "MECENAS", label: "Mecenas" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setFilters({ ...filters, userTier: opt.val })}
                      className={pillClass((filters.userTier || "ALL") === opt.val)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-label text-slate-600 mb-1.5">Rol</div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { val: "ALL", label: "Todos" },
                      { val: "SPECIALIST", label: "Especialistas" },
                      { val: "NON_SPECIALIST", label: "Miembros generales" },
                      { val: "POSTULATION_PENDING", label: "Postulación pendiente" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setFilters({ ...filters, specialistRole: opt.val })}
                      className={pillClass((filters.specialistRole || "ALL") === opt.val)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {catalog && catalog.interestCategories.length > 0 && (
              <div>
                <div className="text-label text-slate-600 mb-1.5">Intereses</div>
                <div className="flex flex-wrap gap-1.5">
                  {catalog.interestCategories.map((cat) => {
                    const active = (filters.interestCategoryIds || []).includes(cat.id);
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() =>
                          setFilters({
                            ...filters,
                            interestCategoryIds: toggleArrayValue(
                              filters.interestCategoryIds,
                              cat.id
                            ),
                          })
                        }
                        className={pillClass(active)}
                      >
                        {cat.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="border border-slate-200/90 rounded-2xl p-4 space-y-4">
            <h4 className="text-title-section text-slate-900">Eventos</h4>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <div className="text-label text-slate-600 mb-1.5">Participación</div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { val: "ALL", label: "Cualquiera" },
                      { val: "ANY_EVENT", label: "Algún evento" },
                      { val: "UPCOMING_EVENTS", label: "Próximos" },
                      { val: "PAST_EVENTS", label: "Pasados" },
                      { val: "SPECIFIC_EVENTS", label: "Específicos" },
                      { val: "NO_EVENTS", label: "Sin eventos" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setFilters({ ...filters, eventParticipation: opt.val })}
                      className={pillClass((filters.eventParticipation || "ALL") === opt.val)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-label text-slate-600 mb-1.5">Asistencia</div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { val: "ALL", label: "Todos" },
                      { val: "ATTENDED", label: "Asistió" },
                      { val: "NO_SHOW", label: "No asistió" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setFilters({ ...filters, eventAttendance: opt.val })}
                      className={pillClass((filters.eventAttendance || "ALL") === opt.val)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {filters.eventParticipation === "SPECIFIC_EVENTS" && catalog && (
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-label text-slate-700">
                    {formatSelectionHeading(
                      "Eventos incluidos",
                      (filters.includeEventIds || []).length
                    )}
                  </span>
                  <div className="w-full sm:w-64">
                    <SearchBar
                      value={eventSearch}
                      onChange={setEventSearch}
                      placeholder="Buscar evento"
                    />
                  </div>
                </div>
                <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                  {filteredIncludeEvents.map((ev) => {
                    const checked = (filters.includeEventIds || []).includes(ev.id);
                    return (
                      <label
                        key={ev.id}
                        className="flex items-center justify-between px-2.5 py-1.5 rounded-xl hover:bg-white cursor-pointer text-label"
                      >
                        <span className="flex items-center gap-2 text-slate-700">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setFilters({
                                ...filters,
                                includeEventIds: toggleArrayValue(filters.includeEventIds, ev.id),
                              })
                            }
                          />
                          <span className="font-medium">{ev.title}</span>
                        </span>
                        <span className="text-meta text-slate-400 tabular-nums">
                          {ev.inscriptionCount} inscritos
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {catalog && catalog.events.length > 0 && (
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-label text-slate-700">
                    {formatSelectionHeading(
                      "Eventos excluidos",
                      (filters.excludeEventIds || []).length
                    )}
                  </span>
                  <div className="w-full sm:w-64">
                    <SearchBar
                      value={excludeEventSearch}
                      onChange={setExcludeEventSearch}
                      placeholder="Buscar evento"
                    />
                  </div>
                </div>
                <div className="max-h-32 overflow-y-auto space-y-1 pr-1">
                  {filteredExcludeEvents.map((ev) => {
                    const checked = (filters.excludeEventIds || []).includes(ev.id);
                    return (
                      <label
                        key={ev.id}
                        className="flex items-center justify-between px-2.5 py-1.5 rounded-xl hover:bg-white cursor-pointer text-label"
                      >
                        <span className="flex items-center gap-2 text-slate-700">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setFilters({
                                ...filters,
                                excludeEventIds: toggleArrayValue(filters.excludeEventIds, ev.id),
                              })
                            }
                          />
                          <span className="font-medium">{ev.title}</span>
                        </span>
                        <span className="text-meta text-slate-400 tabular-nums">
                          {ev.inscriptionCount}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {catalog && (
            <div className="border border-slate-200/90 rounded-2xl p-4 space-y-4">
              <h4 className="text-title-section text-slate-900">Ubicación y profesión</h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <div className="text-label text-slate-600 mb-1.5">
                    {formatSelectionHeading("Países", (filters.countries || []).length)}
                  </div>
                  <div className="max-h-32 overflow-y-auto border border-slate-200 rounded-xl p-2 space-y-1 bg-slate-50/50">
                    {catalog.countries.map((country) => (
                      <label
                        key={country}
                        className="flex items-center gap-2 text-label text-slate-700 cursor-pointer px-2 py-1 rounded-lg hover:bg-white"
                      >
                        <input
                          type="checkbox"
                          checked={(filters.countries || []).includes(country)}
                          onChange={() =>
                            setFilters({
                              ...filters,
                              countries: toggleArrayValue(filters.countries, country),
                            })
                          }
                        />
                        <span className="truncate font-normal">{country}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-label text-slate-600 mb-1.5">
                    {formatSelectionHeading("Ciudades", (filters.cities || []).length)}
                  </div>
                  <div className="max-h-32 overflow-y-auto border border-slate-200 rounded-xl p-2 space-y-1 bg-slate-50/50">
                    {catalog.cities.map((city) => (
                      <label
                        key={city}
                        className="flex items-center gap-2 text-label text-slate-700 cursor-pointer px-2 py-1 rounded-lg hover:bg-white"
                      >
                        <input
                          type="checkbox"
                          checked={(filters.cities || []).includes(city)}
                          onChange={() =>
                            setFilters({
                              ...filters,
                              cities: toggleArrayValue(filters.cities, city),
                            })
                          }
                        />
                        <span className="truncate font-normal">{city}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-label text-slate-600 mb-1.5">
                    {formatSelectionHeading("Profesiones", (filters.professions || []).length)}
                  </div>
                  <div className="max-h-32 overflow-y-auto border border-slate-200 rounded-xl p-2 space-y-1 bg-slate-50/50">
                    {catalog.professions.map((prof) => (
                      <label
                        key={prof}
                        className="flex items-center gap-2 text-label text-slate-700 cursor-pointer px-2 py-1 rounded-lg hover:bg-white"
                      >
                        <input
                          type="checkbox"
                          checked={(filters.professions || []).includes(prof)}
                          onChange={() =>
                            setFilters({
                              ...filters,
                              professions: toggleArrayValue(filters.professions, prof),
                            })
                          }
                        />
                        <span className="truncate font-normal">{prof}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {catalog && (
            <div className="border border-slate-200/90 rounded-2xl p-4 space-y-4">
              <h4 className="text-title-section text-slate-900">Origen y etiquetas</h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <div className="text-label text-slate-600 mb-1.5">
                    {formatSelectionHeading("Origen", (filters.sources || []).length)}
                  </div>
                  <div className="max-h-28 overflow-y-auto border border-slate-200 rounded-xl p-2 space-y-1 bg-slate-50/50">
                    {catalog.sources.map((src) => (
                      <label
                        key={src}
                        className="flex items-center gap-2 text-label text-slate-700 cursor-pointer px-2 py-1 rounded-lg hover:bg-white"
                      >
                        <input
                          type="checkbox"
                          checked={(filters.sources || []).includes(src)}
                          onChange={() =>
                            setFilters({
                              ...filters,
                              sources: toggleArrayValue(filters.sources, src),
                            })
                          }
                        />
                        <span className="truncate font-normal">{src}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-label text-slate-600 mb-1.5">
                    {formatSelectionHeading("Etiquetas incluidas", (filters.tags || []).length)}
                  </div>
                  <div className="max-h-28 overflow-y-auto border border-slate-200 rounded-xl p-2 space-y-1 bg-slate-50/50">
                    {catalog.tags.map((tag) => (
                      <label
                        key={tag}
                        className="flex items-center gap-2 text-label text-slate-700 cursor-pointer px-2 py-1 rounded-lg hover:bg-white"
                      >
                        <input
                          type="checkbox"
                          checked={(filters.tags || []).includes(tag)}
                          onChange={() =>
                            setFilters({
                              ...filters,
                              tags: toggleArrayValue(filters.tags, tag),
                            })
                          }
                        />
                        <span className="truncate font-normal">{tag}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-label text-slate-600 mb-1.5">
                    {formatSelectionHeading(
                      "Etiquetas excluidas",
                      (filters.excludeTags || []).length
                    )}
                  </div>
                  <div className="max-h-28 overflow-y-auto border border-slate-200 rounded-xl p-2 space-y-1 bg-slate-50/50">
                    {catalog.tags.map((tag) => (
                      <label
                        key={tag}
                        className="flex items-center gap-2 text-label text-slate-700 cursor-pointer px-2 py-1 rounded-lg hover:bg-white"
                      >
                        <input
                          type="checkbox"
                          checked={(filters.excludeTags || []).includes(tag)}
                          onChange={() =>
                            setFilters({
                              ...filters,
                              excludeTags: toggleArrayValue(filters.excludeTags, tag),
                            })
                          }
                        />
                        <span className="truncate font-normal">{tag}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="border border-slate-200/90 rounded-2xl p-4 space-y-4">
            <h4 className="text-title-section text-slate-900">Actividad y fecha de alta</h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
              <div>
                <div className="text-label text-slate-600 mb-1.5">Lectura de correos</div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { val: "ALL", label: "Todos" },
                      { val: "OPENED_ANY", label: "Abrió correos" },
                      { val: "CLICKED_ANY", label: "Hizo clic" },
                      { val: "NEVER_OPENED", label: "Sin aperturas" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setFilters({ ...filters, engagement: opt.val })}
                      className={pillClass((filters.engagement || "ALL") === opt.val)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <InputField
                label="Alta desde"
                type="date"
                value={filters.createdAfter ? filters.createdAfter.slice(0, 10) : ""}
                onChange={(e) =>
                  setFilters({
                    ...filters,
                    createdAfter: e.target.value || undefined,
                  })
                }
              />

              <InputField
                label="Alta hasta"
                type="date"
                value={filters.createdBefore ? filters.createdBefore.slice(0, 10) : ""}
                onChange={(e) =>
                  setFilters({
                    ...filters,
                    createdBefore: e.target.value || undefined,
                  })
                }
              />
            </div>
          </div>
        </div>
      </Modal>

      <AudiencePreviewModal
        isOpen={previewState.open}
        title={name.trim() || "Vista previa de audiencia"}
        total={previewState.total}
        contacts={previewState.contacts}
        loading={previewState.loading}
        onClose={() => setPreviewState((prev) => ({ ...prev, open: false }))}
      />
    </>
  );
}
