"use client";

import { useMemo, useState } from "react";
import {
  ArrowLeft,
  Building2,
  Globe,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Power,
  Trash2,
} from "lucide-react";
import { AdminSpace, AdminSpecialist, AdminTab } from "../../types";
import { InputField } from "@/components/ui/InputField";
import { Button } from "@/components/ui/Button";
import { SelectInput } from "@/components/ui/SelectInput";
import { Modal } from "@/components/ui/Modal";
import { UnderlineTabs } from "@/components/ui/UnderlineTabs";
import {
  AdminBadge,
  AdminCard,
  AdminPageHeader,
  AdminPageShell,
} from "../AdminDesignSystem";
import { useAdminFeedback } from "../AdminFeedbackProvider";
import { COUNTRIES, Country } from "@/utils/countries";
import { SpaceServiceItem } from "@/features/especialistas/onboarding/types";
import {
  SpecialistSpaceForm,
  validateSpecialistSpaceData,
} from "@/features/especialistas/onboarding/components/SpecialistSpaceForm";
import { resolveSocialHref } from "@/utils/socialLinks";

interface SpacesTabProps {
  spaces: AdminSpace[];
  setSpaces: React.Dispatch<React.SetStateAction<AdminSpace[]>>;
  specialists: AdminSpecialist[];
  selectedSpaceId: string | null;
  setSelectedSpaceId: (id: string | null) => void;
  setSelectedSpecialistUserId: (id: string | null) => void;
  setSpecialistSubTab: (tab: "lista" | "postulaciones") => void;
  setActiveTab: (tab: AdminTab) => void;
}

const LEGACY_SPACE_TYPE_MAP: Record<string, string> = {
  CONSULTORIO: "Consultorio",
  CENTRO: "Centro",
  ESTUDIO: "Estudio",
  OTRO: "Otro",
};

function normalizeSpaceType(raw?: string | null): string {
  if (!raw) return "";
  return LEGACY_SPACE_TYPE_MAP[raw] || raw;
}

function resolvePhoneState(rawPhone?: string | null, rawCountry?: string | null) {
  let matchedCountry =
    (rawCountry
      ? COUNTRIES.find((c) => c.name.toLowerCase() === rawCountry.trim().toLowerCase())
      : undefined) || COUNTRIES[0];

  let localPhone = rawPhone?.trim() || "";
  if (localPhone) {
    const byDial = [...COUNTRIES]
      .sort((a, b) => b.dial.length - a.dial.length)
      .find((c) => localPhone.startsWith(c.dial));
    if (byDial) {
      matchedCountry = byDial;
      localPhone = localPhone.slice(byDial.dial.length).trim();
    }
  }

  return { matchedCountry, localPhone };
}

function getOwnerLabel(space: AdminSpace): string {
  if (!space.specialist) return "LUMINUS · Independiente";
  const p = space.specialist.user.profile;
  return p.fullName || `${p.firstName} ${p.lastName}`.trim() || space.specialist.user.email;
}

export function SpacesTab({
  spaces,
  setSpaces,
  specialists,
  selectedSpaceId,
  setSelectedSpaceId,
  setSelectedSpecialistUserId,
  setSpecialistSubTab,
  setActiveTab,
}: SpacesTabProps) {
  const { notify, confirm } = useAdminFeedback();
  const [subTab, setSubTab] = useState<"activos" | "inactivos">("activos");
  const [search, setSearch] = useState("");
  const [showMobileDetail, setShowMobileDetail] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  // Modal state for Create / Edit
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingSpaceId, setEditingSpaceId] = useState<string | null>(null);
  const [ownerUserId, setOwnerUserId] = useState<string>("");
  const [spaceType, setSpaceType] = useState("");
  const [customSpaceType, setCustomSpaceType] = useState("");
  const [spaceCategories, setSpaceCategories] = useState<string[]>([]);
  const [spaceServices, setSpaceServices] = useState<SpaceServiceItem[]>([]);
  const [clinicName, setClinicName] = useState("");
  const [clinicDescription, setClinicDescription] = useState("");
  const [clinicAddress, setClinicAddress] = useState("");
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("");
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [googlePlaceId, setGooglePlaceId] = useState<string | null>(null);
  const [googleMapsUrl, setGoogleMapsUrl] = useState<string | null>(null);
  const [clinicPhone, setClinicPhone] = useState("");
  const [clinicWebsite, setClinicWebsite] = useState("");
  const [phoneCountry, setPhoneCountry] = useState<Country>(COUNTRIES[0]);
  const [selectedPhotoUrl, setSelectedPhotoUrl] = useState("");
  const [suggestedPhotos, setSuggestedPhotos] = useState<string[]>([]);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [errorField, setErrorField] = useState<string | null>(null);
  const [focusTrigger, setFocusTrigger] = useState(0);

  const activeCount = useMemo(() => spaces.filter((s) => s.isActive).length, [spaces]);
  const inactiveCount = useMemo(() => spaces.filter((s) => !s.isActive).length, [spaces]);

  const filteredSpaces = useMemo(() => {
    const q = search.trim().toLowerCase();
    return spaces.filter((space) => {
      if (subTab === "activos" && !space.isActive) return false;
      if (subTab === "inactivos" && space.isActive) return false;
      if (!q) return true;
      const owner = getOwnerLabel(space).toLowerCase();
      return (
        space.name.toLowerCase().includes(q) ||
        (space.city || "").toLowerCase().includes(q) ||
        (space.country || "").toLowerCase().includes(q) ||
        (space.spaceType || "").toLowerCase().includes(q) ||
        owner.includes(q)
      );
    });
  }, [spaces, subTab, search]);

  const selectedSpace =
    filteredSpaces.find((s) => s.id === selectedSpaceId) ?? filteredSpaces[0] ?? null;

  const specialistOptions = useMemo(() => {
    return [
      { label: "LUMINUS (Espacio independiente)", value: "" },
      ...specialists.map((spec) => {
        const name =
          spec.user.profile.fullName ||
          `${spec.user.profile.firstName} ${spec.user.profile.lastName}`.trim() ||
          spec.user.email;
        return {
          label: `${name} (${spec.specialty})`,
          value: spec.userId,
        };
      }),
    ];
  }, [specialists]);

  function openCreateModal() {
    setEditingSpaceId(null);
    setOwnerUserId("");
    setSpaceType("");
    setCustomSpaceType("");
    setSpaceCategories([]);
    setSpaceServices([]);
    setClinicName("");
    setClinicDescription("");
    setClinicAddress("");
    setCity("");
    setCountry("");
    setLat(null);
    setLng(null);
    setGooglePlaceId(null);
    setGoogleMapsUrl(null);
    setClinicPhone("");
    setClinicWebsite("");
    setPhoneCountry(COUNTRIES[0]);
    setSelectedPhotoUrl("");
    setSuggestedPhotos([]);
    setActivePhotoIndex(0);
    setErrorField(null);
    setFormModalOpen(true);
  }

  function openEditModal(space: AdminSpace) {
    const { matchedCountry, localPhone } = resolvePhoneState(space.phone, space.country);
    const categories = Array.from(
      new Set(
        (space.spaceCategories || [])
          .map((sc) => sc.category?.name || "")
          .filter(Boolean)
      )
    );
    if (categories.length === 0 && space.categoryArea) {
      categories.push(space.categoryArea);
    }

    const services: SpaceServiceItem[] = (space.services || [])
      .map((svc) => ({
        name: svc.name,
        categoryName: svc.category?.name || space.categoryArea || "",
        isCustom: svc.isCustom,
      }))
      .filter((svc) => svc.name && svc.categoryName);

    setEditingSpaceId(space.id);
    setOwnerUserId(space.userId || "");
    setSpaceType(normalizeSpaceType(space.spaceType));
    setCustomSpaceType(space.customSpaceType || "");
    setSpaceCategories(categories);
    setSpaceServices(services);
    setClinicName(space.name || "");
    setClinicDescription(space.description || "");
    setClinicAddress(space.address || "");
    setCity(space.city || "");
    setCountry(space.country || "");
    setLat(space.lat);
    setLng(space.lng);
    setGooglePlaceId(space.googlePlaceId || null);
    setGoogleMapsUrl(space.googleMapsUrl || null);
    setClinicPhone(localPhone);
    setClinicWebsite(space.website || "");
    setPhoneCountry(matchedCountry);
    setSelectedPhotoUrl(space.coverUrl || "");
    setSuggestedPhotos(space.coverUrl ? [space.coverUrl] : []);
    setActivePhotoIndex(0);
    setErrorField(null);
    setFormModalOpen(true);
  }

  async function handleSaveSpace() {
    const invalidField = validateSpecialistSpaceData({
      clinicName,
      clinicDescription,
      clinicAddress,
      city,
      country,
      spaceType,
      customSpaceType,
      spaceCategories,
      spaceServices,
    });

    if (invalidField) {
      setErrorField(invalidField);
      setFocusTrigger((prev) => prev + 1);
      return;
    }

    const coverUrl = selectedPhotoUrl || suggestedPhotos[activePhotoIndex] || null;
    const payload = {
      id: editingSpaceId || undefined,
      userId: ownerUserId || null,
      name: clinicName.trim(),
      spaceType: spaceType || "Consultorio",
      customSpaceType: spaceType === "Otro" ? customSpaceType.trim() : null,
      spaceCategories,
      spaceServices,
      description: clinicDescription.trim() || null,
      address: clinicAddress.trim() || null,
      city: city.trim() || null,
      country: country.trim() || null,
      lat,
      lng,
      googlePlaceId,
      googleMapsUrl,
      phone: clinicPhone.trim() ? `${phoneCountry.dial} ${clinicPhone.trim()}` : null,
      website: clinicWebsite.trim() || null,
      coverUrl,
      isActive: editingSpaceId
        ? spaces.find((s) => s.id === editingSpaceId)?.isActive ?? true
        : true,
    };

    setIsProcessing(true);
    try {
      const response = await fetch("/api/admin/espacios", {
        method: editingSpaceId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.space) {
        notify({
          type: "error",
          title: "Error al guardar",
          message: data.message || "No se pudo guardar el espacio.",
        });
        return;
      }

      const savedSpace = data.space as AdminSpace;
      setSpaces((prev) => {
        if (editingSpaceId) {
          return prev.map((s) => (s.id === savedSpace.id ? savedSpace : s));
        }
        return [savedSpace, ...prev];
      });
      setSelectedSpaceId(savedSpace.id);
      setFormModalOpen(false);
      notify({
        type: "success",
        title: editingSpaceId ? "Espacio actualizado" : "Espacio creado",
        message: `"${savedSpace.name}" se guardó correctamente.`,
      });
    } catch {
      notify({
        type: "error",
        title: "Error de conexión",
        message: "No fue posible conectar con el servidor.",
      });
    } finally {
      setIsProcessing(false);
    }
  }

  async function handleToggleActive(space: AdminSpace) {
    const nextActive = !space.isActive;
    setIsProcessing(true);
    try {
      const response = await fetch("/api/admin/espacios", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: space.id,
          action: "toggle_active",
          isActive: nextActive,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.space) {
        notify({
          type: "error",
          title: "Error al actualizar",
          message: data.message || "No se pudo cambiar el estado.",
        });
        return;
      }
      const updated = data.space as AdminSpace;
      setSpaces((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      notify({
        type: "success",
        title: nextActive ? "Espacio activado" : "Espacio desactivado",
      });
    } catch {
      notify({ type: "error", title: "Error de conexión", message: "Intenta nuevamente." });
    } finally {
      setIsProcessing(false);
    }
  }

  async function handleDeleteSpace(space: AdminSpace) {
    const confirmed = await confirm({
      title: "Eliminar espacio",
      message: `¿Estás seguro de que deseas eliminar "${space.name}"? Esta acción no se puede deshacer.`,
      confirmLabel: "Eliminar",
      variant: "danger",
    });
    if (!confirmed) return;

    setIsProcessing(true);
    try {
      const response = await fetch("/api/admin/espacios", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: space.id }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        notify({
          type: "error",
          title: "Error al eliminar",
          message: data.message || "No se pudo eliminar el espacio.",
        });
        return;
      }

      setSpaces((prev) => prev.filter((s) => s.id !== space.id));
      if (selectedSpaceId === space.id) {
        setSelectedSpaceId(null);
      }
      setShowMobileDetail(false);
      notify({ type: "success", title: "Espacio eliminado" });
    } catch {
      notify({ type: "error", title: "Error de conexión", message: "Intenta nuevamente." });
    } finally {
      setIsProcessing(false);
    }
  }

  return (
    <AdminPageShell mode="split">
      <AdminPageHeader
        title="Espacios"
        actions={
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={openCreateModal}
            className="gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Agregar espacio</span>
          </Button>
        }
      />

      <UnderlineTabs
        tabs={[
          { id: "activos", label: `Activos (${activeCount})` },
          { id: "inactivos", label: `Inactivos (${inactiveCount})` },
        ]}
        activeTab={subTab}
        onChange={(next) => {
          setSubTab(next);
          setShowMobileDetail(false);
        }}
      />

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(340px,1fr)_1.55fr] gap-5 items-stretch flex-1 min-h-0">
        {/* Left List */}
        <div
          className={`${showMobileDetail ? "hidden lg:flex" : "flex"} flex-col min-w-0 h-full overflow-hidden`}
        >
          <AdminCard className="flex flex-col flex-1 min-h-0 overflow-hidden">
            <div className="p-3.5 border-b border-slate-200/80 bg-white shrink-0">
              <InputField
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar espacios"
                className="!h-10"
              />
            </div>

            <div className="grid grid-cols-[48%_27%_25%] border-b border-slate-200/80 bg-slate-50/80 px-4 py-3 text-meta font-bold uppercase tracking-wider text-slate-500 shrink-0">
              <span>Espacio</span>
              <span>Tipo</span>
              <span>Ciudad</span>
            </div>

            <div className="divide-y divide-slate-100 flex-1 overflow-y-auto min-h-0">
              {filteredSpaces.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-slate-400">
                  <Building2 className="w-10 h-10 mb-2 text-slate-300" />
                  <p className="text-body font-medium">No se encontraron espacios.</p>
                </div>
              ) : (
                filteredSpaces.map((space) => {
                  const active = space.id === selectedSpace?.id;
                  const typeLabel =
                    space.spaceType === "Otro" && space.customSpaceType
                      ? space.customSpaceType
                      : normalizeSpaceType(space.spaceType) || "Espacio";

                  return (
                    <button
                      key={space.id}
                      type="button"
                      onClick={() => {
                        setSelectedSpaceId(space.id);
                        setShowMobileDetail(true);
                      }}
                      className={`grid w-full grid-cols-[48%_27%_25%] items-center px-4 py-3.5 text-left transition outline-none cursor-pointer border-none ${
                        active ? "bg-slate-100 font-semibold" : "bg-white hover:bg-slate-50"
                      }`}
                    >
                      <span className="min-w-0 pr-2">
                        <span className="block truncate text-body font-semibold text-slate-900">
                          {space.name}
                        </span>
                        <span className="block truncate text-meta text-slate-500">
                          {getOwnerLabel(space)}
                        </span>
                      </span>

                      <span className="truncate text-label text-slate-700 pr-2">
                        {typeLabel}
                      </span>

                      <span className="truncate text-meta text-slate-600 pr-2">
                        {space.city || "—"}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </AdminCard>
        </div>

        {/* Right Detail */}
        {selectedSpace ? (
          <AdminCard
            className={`${showMobileDetail ? "flex" : "hidden lg:flex"} flex-col min-w-0 h-full overflow-hidden relative`}
          >
            <div className="lg:hidden p-3.5 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <button
                type="button"
                onClick={() => setShowMobileDetail(false)}
                className="flex items-center gap-2 text-label text-white hover:text-slate-200 cursor-pointer bg-transparent border-none"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Volver a la lista de espacios</span>
              </button>
            </div>

            {/* Header */}
            <div className="border-b border-slate-200/80 p-6 bg-white shrink-0">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-title-page text-slate-900 truncate">
                      {selectedSpace.name}
                    </h2>
                    <AdminBadge variant={selectedSpace.isActive ? "active" : "disabled"}>
                      {selectedSpace.isActive ? "Activo" : "Inactivo"}
                    </AdminBadge>
                  </div>
                  <p className="text-meta text-slate-500 mt-1">
                    {getOwnerLabel(selectedSpace)}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => openEditModal(selectedSpace)}
                    disabled={isProcessing}
                    className="gap-1.5"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Editar</span>
                  </Button>
                  <Button
                    type="button"
                    variant="soft"
                    size="sm"
                    onClick={() => handleToggleActive(selectedSpace)}
                    disabled={isProcessing}
                    className="gap-1.5"
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>{selectedSpace.isActive ? "Pausar" : "Activar"}</span>
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDeleteSpace(selectedSpace)}
                    disabled={isProcessing}
                    className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                    title="Eliminar espacio"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>

              {selectedSpace.specialist && (
                <Button
                  type="button"
                  variant="soft"
                  size="sm"
                  onClick={() => {
                    setSelectedSpecialistUserId(selectedSpace.specialist!.userId);
                    setSpecialistSubTab("lista");
                    setActiveTab("especialistas");
                  }}
                  className="mt-3"
                >
                  Ver especialista propietario
                </Button>
              )}
            </div>

            {/* Body */}
            <div className="p-6 flex flex-col gap-5 flex-1 overflow-y-auto min-h-0">
              {selectedSpace.coverUrl && (
                <div className="w-full max-w-lg aspect-video rounded-2xl overflow-hidden bg-slate-100 border border-slate-200/80">
                  <img
                    src={selectedSpace.coverUrl}
                    alt={selectedSpace.name}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              {/* Categories */}
              {selectedSpace.spaceCategories.length > 0 && (
                <div>
                  <h3 className="text-meta font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Categorías
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedSpace.spaceCategories.map((sc) => (
                      <span
                        key={sc.categoryId}
                        className="px-2.5 py-1 bg-slate-100 text-slate-700 text-meta font-semibold rounded-lg border border-slate-200/80"
                      >
                        {sc.category?.name || "Categoría"}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Services */}
              {selectedSpace.services.length > 0 && (
                <div>
                  <h3 className="text-meta font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Servicios y Actividades
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedSpace.services.map((svc) => (
                      <span
                        key={svc.id}
                        className="px-2.5 py-1 bg-slate-50 text-slate-700 text-meta font-medium rounded-lg border border-slate-200/80"
                      >
                        {svc.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Description */}
              {selectedSpace.description && (
                <div>
                  <h3 className="text-meta font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Descripción
                  </h3>
                  <div className="bg-slate-50/70 rounded-xl p-4 border border-slate-100">
                    <p className="text-body text-slate-700 whitespace-pre-wrap">
                      {selectedSpace.description}
                    </p>
                  </div>
                </div>
              )}

              {/* Location & Contact */}
              <div>
                <h3 className="text-meta font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Ubicación y Contacto
                </h3>
                <div className="bg-slate-50/70 rounded-xl p-4 border border-slate-100 flex flex-col gap-2.5 text-body text-slate-700">
                  <div className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                    <span>
                      {selectedSpace.address || "Sin dirección"}
                      {selectedSpace.city || selectedSpace.country
                        ? ` (${[selectedSpace.city, selectedSpace.country].filter(Boolean).join(", ")})`
                        : ""}
                    </span>
                  </div>
                  {selectedSpace.phone && (
                    <div className="flex items-center gap-2">
                      <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                      <span>{selectedSpace.phone}</span>
                    </div>
                  )}
                  {selectedSpace.website && (
                    <div className="flex items-center gap-2">
                      <Globe className="w-4 h-4 text-slate-400 shrink-0" />
                      <a
                        href={resolveSocialHref("website", selectedSpace.website)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline text-slate-800 hover:text-slate-950"
                      >
                        {selectedSpace.website}
                      </a>
                    </div>
                  )}
                  {selectedSpace.googleMapsUrl && (
                    <div className="pt-1">
                      <a
                        href={selectedSpace.googleMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-label text-slate-900 underline"
                      >
                        Abrir en Google Maps
                      </a>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </AdminCard>
        ) : (
          <AdminCard className="flex items-center justify-center p-8 text-center text-slate-400 h-full min-w-0 overflow-hidden">
            <p className="text-body font-medium">
              Selecciona un espacio de la lista o agrega uno nuevo.
            </p>
          </AdminCard>
        )}
      </div>

      {/* Create / Edit Space Modal */}
      <Modal
        isOpen={formModalOpen}
        onClose={() => !isProcessing && setFormModalOpen(false)}
        title={editingSpaceId ? "Editar espacio" : "Agregar espacio"}
        subtitle="Administra espacios independientes de LUMINUS o vinculados a un especialista."
        maxWidth="640px"
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => setFormModalOpen(false)}
              disabled={isProcessing}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={handleSaveSpace}
              disabled={isProcessing}
            >
              {isProcessing ? "Guardando..." : editingSpaceId ? "Guardar cambios" : "Crear espacio"}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-5">
          <SelectInput
            label="Propietario / Especialista (opcional)"
            value={ownerUserId}
            options={specialistOptions}
            placeholder="LUMINUS (Espacio independiente)"
            onSelect={setOwnerUserId}
            searchable
          />

          <SpecialistSpaceForm
            spaceType={spaceType}
            setSpaceType={setSpaceType}
            customSpaceType={customSpaceType}
            setCustomSpaceType={setCustomSpaceType}
            spaceCategories={spaceCategories}
            setSpaceCategories={setSpaceCategories}
            spaceServices={spaceServices}
            setSpaceServices={setSpaceServices}
            clinicName={clinicName}
            setClinicName={setClinicName}
            clinicDescription={clinicDescription}
            setClinicDescription={setClinicDescription}
            clinicAddress={clinicAddress}
            setClinicAddress={setClinicAddress}
            city={city}
            setCity={setCity}
            country={country}
            setCountry={setCountry}
            lat={lat}
            setLat={setLat}
            lng={lng}
            setLng={setLng}
            setGooglePlaceId={setGooglePlaceId}
            setGoogleMapsUrl={setGoogleMapsUrl}
            clinicPhone={clinicPhone}
            setClinicPhone={setClinicPhone}
            clinicWebsite={clinicWebsite}
            setClinicWebsite={setClinicWebsite}
            phoneCountry={phoneCountry}
            setPhoneCountry={setPhoneCountry}
            selectedPhotoUrl={selectedPhotoUrl}
            setSelectedPhotoUrl={setSelectedPhotoUrl}
            suggestedPhotos={suggestedPhotos}
            setSuggestedPhotos={setSuggestedPhotos}
            activePhotoIndex={activePhotoIndex}
            setActivePhotoIndex={setActivePhotoIndex}
            errorField={errorField}
            setErrorField={setErrorField}
            focusTrigger={focusTrigger}
          />
        </div>
      </Modal>
    </AdminPageShell>
  );
}
