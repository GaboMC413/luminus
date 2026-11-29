"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Calendar,
  Eye,
  Filter,
  Globe,
  Mail,
  RotateCcw,
  Search,
  Sparkles,
  Tag,
  UserCheck,
  X,
} from "lucide-react";
import {
  AudienceBuilderCatalog,
  AudienceFilters,
  MarketingAudienceDTO,
  MarketingContactDTO,
} from "@/lib/marketing/types";
import { AudiencePreviewModal } from "./AudiencePreviewModal";
import { useAdminFeedback } from "../../components/AdminFeedbackProvider";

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
    label: "Sin onboarding",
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
      fetchPreview(filters, false);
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
      notify({ type: "warning", title: "Nombre requerido", message: "Ingresa un nombre para la audiencia." });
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
        notify({ type: "error", title: "Error al guardar", message: data.error || "No se pudo guardar la audiencia." });
        return;
      }
      onSaved(data.audience);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  const pillClass = (active: boolean) =>
    `px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
      active
        ? "bg-[#2970b7] text-white border-[#2970b7]"
        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
    }`;

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
        <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
          {/* Header */}
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 text-[#2970b7] flex items-center justify-center">
                <Filter className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-base">
                  {editingAudience ? "Editar Audiencia Dinámica" : "Nueva Audiencia Dinámica"}
                </h3>
                <p className="text-xs text-slate-500">
                  Segmentación en tiempo real sincronizada con usuarios, perfiles y eventos.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="overflow-y-auto p-6 space-y-6 flex-1">
            {/* Quick Presets */}
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                <Sparkles className="w-3.5 h-3.5 text-[#2970b7]" />
                Plantillas rápidas de segmentación
              </div>
              <div className="flex flex-wrap gap-2">
                {QUICK_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setFilters(preset.filters);
                      if (!name.trim()) setName(preset.label);
                    }}
                    className="px-3 py-1.5 rounded-full text-xs font-medium bg-blue-50/80 text-[#2970b7] border border-blue-200 hover:bg-blue-100 transition-colors"
                  >
                    + {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Name & Description */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nombre de la Audiencia *
                </label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. Inscritos Webinar IA sin registro"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#2970b7]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Descripción (opcional)
                </label>
                <input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Propósito de esta audiencia..."
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#2970b7]"
                />
              </div>
            </div>

            {/* Section 1 & 2: Platform Registration, Profile, Plan, Role & Interests */}
            <div className="border border-slate-200 rounded-xl p-4 space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                <UserCheck className="w-4 h-4 text-[#2970b7]" />
                1. Estado en Plataforma y Perfil
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">
                    Registro en Plataforma
                  </label>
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
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">
                    Onboarding
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { val: "ALL", label: "Todos" },
                        { val: "ONBOARDED", label: "Completado" },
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
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">
                    Plan / Tier
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { val: "ALL", label: "Todos" },
                        { val: "FREE", label: "FREE" },
                        { val: "MECENAS", label: "MECENAS" },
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
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">
                    Rol de Especialista
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { val: "ALL", label: "Todos" },
                        { val: "SPECIALIST", label: "Especialistas" },
                        { val: "NON_SPECIALIST", label: "No especialistas" },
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
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">
                    Categorías de Interés (plataforma)
                  </label>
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

            {/* Section 3: Events */}
            <div className="border border-slate-200 rounded-xl p-4 space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                <Calendar className="w-4 h-4 text-[#2970b7]" />
                2. Participación en Eventos
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">
                    Inscripción a Eventos
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { val: "ALL", label: "Cualquiera" },
                        { val: "ANY_EVENT", label: "Algún evento" },
                        { val: "UPCOMING_EVENTS", label: "Próximos" },
                        { val: "PAST_EVENTS", label: "Pasados" },
                        { val: "SPECIFIC_EVENTS", label: "Eventos específicos" },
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
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">
                    Asistencia
                  </label>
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
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-700">
                      Incluir inscritos en estos eventos ({(filters.includeEventIds || []).length})
                    </span>
                    <div className="relative w-56">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                      <input
                        value={eventSearch}
                        onChange={(e) => setEventSearch(e.target.value)}
                        placeholder="Buscar evento..."
                        className="w-full pl-8 pr-2.5 py-1 text-xs bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                  </div>
                  <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                    {filteredIncludeEvents.map((ev) => {
                      const checked = (filters.includeEventIds || []).includes(ev.id);
                      return (
                        <label
                          key={ev.id}
                          className="flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-white cursor-pointer text-xs"
                        >
                          <span className="flex items-center gap-2 text-slate-700">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setFilters({
                                  ...filters,
                                  includeEventIds: toggleArrayValue(
                                    filters.includeEventIds,
                                    ev.id
                                  ),
                                })
                              }
                            />
                            <span className="font-medium">{ev.title}</span>
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {ev.inscriptionCount} inscritos
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {catalog && catalog.events.length > 0 && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-700">
                      Excluir inscritos en eventos ({(filters.excludeEventIds || []).length})
                    </span>
                    <div className="relative w-56">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                      <input
                        value={excludeEventSearch}
                        onChange={(e) => setExcludeEventSearch(e.target.value)}
                        placeholder="Buscar evento a excluir..."
                        className="w-full pl-8 pr-2.5 py-1 text-xs bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                  </div>
                  <div className="max-h-28 overflow-y-auto space-y-1 pr-1">
                    {filteredExcludeEvents.map((ev) => {
                      const checked = (filters.excludeEventIds || []).includes(ev.id);
                      return (
                        <label
                          key={ev.id}
                          className="flex items-center justify-between px-2.5 py-1 rounded-lg hover:bg-white cursor-pointer text-xs"
                        >
                          <span className="flex items-center gap-2 text-slate-700">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setFilters({
                                  ...filters,
                                  excludeEventIds: toggleArrayValue(
                                    filters.excludeEventIds,
                                    ev.id
                                  ),
                                })
                              }
                            />
                            <span>{ev.title}</span>
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {ev.inscriptionCount}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Section 4: Location & Profession */}
            {catalog && (
              <div className="border border-slate-200 rounded-xl p-4 space-y-4">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                  <Globe className="w-4 h-4 text-[#2970b7]" />
                  3. Ubicación y Profesión
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1.5">
                      Países ({(filters.countries || []).length})
                    </label>
                    <div className="max-h-32 overflow-y-auto border border-slate-200 rounded-xl p-2 space-y-1 bg-slate-50/50">
                      {catalog.countries.map((country) => (
                        <label
                          key={country}
                          className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer px-1.5 py-0.5 rounded hover:bg-white"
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
                          <span className="truncate">{country}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1.5">
                      Ciudades ({(filters.cities || []).length})
                    </label>
                    <div className="max-h-32 overflow-y-auto border border-slate-200 rounded-xl p-2 space-y-1 bg-slate-50/50">
                      {catalog.cities.map((city) => (
                        <label
                          key={city}
                          className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer px-1.5 py-0.5 rounded hover:bg-white"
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
                          <span className="truncate">{city}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1.5">
                      Profesiones ({(filters.professions || []).length})
                    </label>
                    <div className="max-h-32 overflow-y-auto border border-slate-200 rounded-xl p-2 space-y-1 bg-slate-50/50">
                      {catalog.professions.map((prof) => (
                        <label
                          key={prof}
                          className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer px-1.5 py-0.5 rounded hover:bg-white"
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
                          <span className="truncate">{prof}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Section 5: Source & Tags */}
            {catalog && (
              <div className="border border-slate-200 rounded-xl p-4 space-y-4">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                  <Tag className="w-4 h-4 text-[#2970b7]" />
                  4. Origen y Etiquetas
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1.5">
                      Origen ({(filters.sources || []).length})
                    </label>
                    <div className="max-h-28 overflow-y-auto border border-slate-200 rounded-xl p-2 space-y-1 bg-slate-50/50">
                      {catalog.sources.map((src) => (
                        <label
                          key={src}
                          className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer px-1.5 py-0.5 rounded hover:bg-white"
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
                          <span className="truncate">{src}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1.5">
                      Incluir etiquetas ({(filters.tags || []).length})
                    </label>
                    <div className="max-h-28 overflow-y-auto border border-slate-200 rounded-xl p-2 space-y-1 bg-slate-50/50">
                      {catalog.tags.map((tag) => (
                        <label
                          key={tag}
                          className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer px-1.5 py-0.5 rounded hover:bg-white"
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
                          <span className="truncate">{tag}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1.5">
                      Excluir etiquetas ({(filters.excludeTags || []).length})
                    </label>
                    <div className="max-h-28 overflow-y-auto border border-slate-200 rounded-xl p-2 space-y-1 bg-slate-50/50">
                      {catalog.tags.map((tag) => (
                        <label
                          key={tag}
                          className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer px-1.5 py-0.5 rounded hover:bg-white"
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
                          <span className="truncate">{tag}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Section 6: Email Engagement & Recency */}
            <div className="border border-slate-200 rounded-xl p-4 space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                <Mail className="w-4 h-4 text-[#2970b7]" />
                5. Engagement de Email y Recencia
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                <div className="md:col-span-1">
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">
                    Interacción histórica
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { val: "ALL", label: "Todos" },
                        { val: "OPENED_ANY", label: "Abrió correo" },
                        { val: "CLICKED_ANY", label: "Hizo clic" },
                        { val: "NEVER_OPENED", label: "Nunca abrió" },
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
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">
                    Alta desde
                  </label>
                  <input
                    type="date"
                    value={filters.createdAfter ? filters.createdAfter.slice(0, 10) : ""}
                    onChange={(e) =>
                      setFilters({
                        ...filters,
                        createdAfter: e.target.value || undefined,
                      })
                    }
                    className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">
                    Alta hasta
                  </label>
                  <input
                    type="date"
                    value={filters.createdBefore ? filters.createdBefore.slice(0, 10) : ""}
                    onChange={(e) =>
                      setFilters({
                        ...filters,
                        createdBefore: e.target.value || undefined,
                      })
                    }
                    className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-200 text-xs font-semibold text-[#2970b7]">
                {counting || liveCount === null
                  ? "Calculando..."
                  : `${liveCount.toLocaleString()} contactos activos coinciden`}
              </div>
              <button
                type="button"
                onClick={() => setFilters(DEFAULT_FILTERS)}
                className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Limpiar filtros
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fetchPreview(filters, true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-200 bg-white hover:bg-slate-50 rounded-xl text-xs font-medium text-slate-700"
              >
                <Eye className="w-3.5 h-3.5" />
                Revisar destinatarios
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="px-5 py-2 bg-[#2970b7] hover:bg-[#1f5c99] disabled:opacity-60 text-white rounded-xl text-xs font-semibold"
              >
                {saving ? "Guardando..." : "Guardar Audiencia"}
              </button>
            </div>
          </div>
        </div>
      </div>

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
