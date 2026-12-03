"use client";

import React, { useRef, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import usePlacesAutocomplete, { getGeocode, getLatLng } from "use-places-autocomplete";
import { loadGoogleMapsPlaces } from "@/lib/loadGoogleMaps";
import { COUNTRIES, Country } from "@/utils/countries";
import { Button } from "@/components/ui/Button";
import { InputField } from "@/components/ui/InputField";
import { PhoneInput } from "@/components/ui/PhoneInput";
import { SelectInput } from "@/components/ui/SelectInput";
import { TextAreaField } from "@/components/ui/TextAreaField";
import { MapPin, Loader2, Check, Upload, Trash2, Search } from "lucide-react";
import {
  INTEREST_CATEGORIES,
  SPACE_TYPE_OPTIONS_CONFIG,
  LUMINUS_CATEGORY_SUBTITLES,
  SPACE_SERVICES_BY_CATEGORY,
} from "@/utils/constants";
import { SpaceServiceItem } from "../types";

export interface PlacesSearchAutocompleteProps {
  value?: string;
  onChange?: (val: string) => void;
  onPlaceSelect: (placeId: string, description: string, mainText: string) => void;
  placeholder?: string;
  className?: string;
  error?: boolean;
  clearOnSelect?: boolean;
}

export function PlacesSearchAutocomplete({
  value: externalValue,
  onChange,
  onPlaceSelect,
  placeholder = "Nombre del espacio o dirección",
  className = "",
  error = false,
  clearOnSelect = false,
}: PlacesSearchAutocompleteProps) {
  const [mounted, setMounted] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    width: number;
    maxHeight: number;
  } | null>(null);

  const {
    ready,
    value,
    suggestions: { status, data: suggestions },
    setValue,
    clearSuggestions,
    init,
  } = usePlacesAutocomplete({
    defaultValue: externalValue || "",
    debounce: 300,
  });

  useEffect(() => {
    if (ready) return;
    let cancelled = false;
    loadGoogleMapsPlaces().then(() => {
      if (!cancelled && (window as any).google?.maps?.places) {
        init();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [ready, init]);

  const lastResolvedValueRef = useRef(externalValue || "");

  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  useEffect(() => {
    if (externalValue !== undefined && externalValue !== lastResolvedValueRef.current) {
      setValue(externalValue, false);
      lastResolvedValueRef.current = externalValue;
    }
  }, [externalValue, setValue]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node) &&
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        clearSuggestions();
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [clearSuggestions]);

  const updateCoords = () => {
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      if (rect) {
        const preferredMaxHeight = 240;
        const spaceBelow = window.innerHeight - rect.bottom - 16;
        const spaceAbove = rect.top - 16;

        let top: number | undefined = rect.bottom + 4;
        let bottom: number | undefined = undefined;
        let maxHeight = preferredMaxHeight;

        if (spaceBelow < 120 && spaceAbove > spaceBelow) {
          top = undefined;
          bottom = window.innerHeight - rect.top + 4;
          maxHeight = Math.min(preferredMaxHeight, spaceAbove);
        } else {
          maxHeight = Math.min(preferredMaxHeight, spaceBelow);
        }

        maxHeight = Math.max(maxHeight, 100);

        setCoords({
          top,
          bottom,
          left: rect.left,
          width: rect.width,
          maxHeight,
        });
      }
    }
  };

  useEffect(() => {
    if (status === "OK" && suggestions.length > 0) {
      updateCoords();
      const handleScroll = (event: Event) => {
        if (dropdownRef.current && dropdownRef.current.contains(event.target as Node)) {
          return;
        }
        clearSuggestions();
      };
      window.addEventListener("scroll", handleScroll, true);
      window.addEventListener("resize", updateCoords);
      return () => {
        window.removeEventListener("scroll", handleScroll, true);
        window.removeEventListener("resize", updateCoords);
      };
    } else {
      setCoords(null);
    }
  }, [status, suggestions, clearSuggestions]);

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      <InputField
        type="text"
        value={value}
        onChange={(e) => {
          const nextVal = e.target.value;
          setValue(nextVal);
          lastResolvedValueRef.current = nextVal;
          if (onChange) onChange(nextVal);
        }}
        disabled={!ready}
        placeholder={placeholder}
        className={`w-full ${error ? "border-rose-500 focus:border-rose-500 ring-1 ring-rose-500" : ""}`}
      />

      {status === "OK" &&
        suggestions.length > 0 &&
        mounted &&
        coords &&
        createPortal(
          <div
            ref={dropdownRef}
            style={{
              position: "fixed",
              top: coords.top !== undefined ? `${coords.top}px` : "auto",
              bottom: coords.bottom !== undefined ? `${coords.bottom}px` : "auto",
              left: `${coords.left}px`,
              width: `${coords.width}px`,
              maxHeight: `${coords.maxHeight}px`,
              zIndex: 10000,
            }}
            className="bg-white rounded-xl border border-slate-200 overflow-y-auto animate-in fade-in duration-200"
          >
            {suggestions.map(({ place_id, description, structured_formatting }) => (
              <div
                key={place_id}
                onClick={() => {
                  const main = structured_formatting?.main_text || description;
                  if (clearOnSelect) {
                    setValue("", false);
                    lastResolvedValueRef.current = "";
                    if (onChange) onChange("");
                  } else {
                    setValue(description, false);
                    lastResolvedValueRef.current = description;
                  }
                  clearSuggestions();
                  onPlaceSelect(place_id, description, main);
                }}
                className="px-4 py-3 hover:bg-slate-50 cursor-pointer border-b border-slate-100 last:border-none flex flex-col min-w-0"
              >
                <span className="text-xs font-bold text-slate-900 font-jakarta truncate">
                  {structured_formatting?.main_text || description}
                </span>
                <span className="text-xs text-slate-400 font-sans truncate">
                  {structured_formatting?.secondary_text || description}
                </span>
              </div>
            ))}
          </div>,
          document.body
        )}
    </div>
  );
}

function AreaServicesPills({
  categoryTitle,
  selectedServices,
  onToggleService,
  onAddCustomService,
}: {
  categoryTitle: string;
  selectedServices: SpaceServiceItem[];
  onToggleService: (serviceName: string, categoryName: string) => void;
  onAddCustomService: (customServiceName: string, categoryName: string) => void;
}) {
  const [isOtroSelected, setIsOtroSelected] = useState(false);
  const [customInput, setCustomInput] = useState("");

  const baseCatalog = SPACE_SERVICES_BY_CATEGORY[categoryTitle] || [];
  const tagList = [...baseCatalog, "Otro"];

  const selectedForCategory = selectedServices.filter(
    (s) => s.categoryName.toLowerCase() === categoryTitle.toLowerCase()
  );

  const customServicesForCategory = selectedForCategory.filter((s) => s.isCustom);

  const handleAddCustom = () => {
    if (!customInput.trim()) return;
    onAddCustomService(customInput.trim(), categoryTitle);
    setCustomInput("");
  };

  const handleRemoveCustom = (serviceName: string) => {
    onToggleService(serviceName, categoryTitle);
  };

  return (
    <div className="flex flex-col gap-3 mt-1 animate-in fade-in duration-200">
      <label className="text-xs font-semibold text-slate-700 font-jakarta leading-none select-none">
        Servicios *
      </label>

      <div className="flex flex-wrap gap-2 pt-1">
        {tagList.map((tag) => {
          if (tag === "Otro") {
            return (
              <button
                key="Otro"
                type="button"
                onClick={() => setIsOtroSelected(!isOtroSelected)}
                className={`h-8 md:h-9 px-3.5 md:px-4 rounded-full text-xs md:text-sm font-medium transition-all duration-200 border cursor-pointer flex items-center gap-1.5 ${
                  isOtroSelected
                    ? "bg-emerald-600 border-emerald-600 text-white font-semibold"
                    : "bg-white border-slate-200 text-slate-900 hover:border-slate-300"
                }`}
              >
                Otro
                {isOtroSelected && <Check className="w-3.5 h-3.5 shrink-0 text-white" />}
              </button>
            );
          }

          const isSelected = selectedForCategory.some(
            (s) => s.name.toLowerCase() === tag.toLowerCase()
          );

          return (
            <button
              key={tag}
              type="button"
              onClick={() => onToggleService(tag, categoryTitle)}
              className={`h-8 md:h-9 px-3.5 md:px-4 rounded-full text-xs md:text-sm font-medium transition-all duration-200 border cursor-pointer flex items-center gap-1.5 ${
                isSelected
                  ? "bg-emerald-600 border-emerald-600 text-white font-semibold"
                  : "bg-white border-slate-200 text-slate-900 hover:border-slate-300"
              }`}
            >
              {tag}
              {isSelected && <Check className="w-3.5 h-3.5 shrink-0 text-white" />}
            </button>
          );
        })}
      </div>

      {isOtroSelected && (
        <div className="flex flex-col gap-2.5 mt-2 animate-in fade-in duration-200">
          <div className="flex gap-2 items-center">
            <InputField
              type="text"
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddCustom();
                }
              }}
              placeholder={`Agregar otro servicio a ${categoryTitle}`}
            />
            <Button
              type="button"
              onClick={handleAddCustom}
              variant="secondary"
              className="!w-auto px-5 shrink-0"
            >
              Agregar
            </Button>
          </div>

          {customServicesForCategory.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-1">
              {customServicesForCategory.map((cService) => (
                <span
                  key={cService.name}
                  className="flex items-center gap-1.5 h-8 px-3.5 rounded-full text-xs font-medium bg-emerald-600 text-white shrink-0"
                >
                  {cService.name}
                  <Check className="w-3.5 h-3.5 shrink-0 text-white" />
                  <button
                    type="button"
                    onClick={() => handleRemoveCustom(cService.name)}
                    className="hover:text-slate-200 transition-colors cursor-pointer bg-transparent border-none text-white text-xs font-bold ml-0.5"
                  >
                    ✕
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface AreaBlock {
  id: string;
  category: string;
}

export interface SpecialistSpaceFormData {
  clinicName: string;
  clinicDescription: string;
  clinicAddress: string;
  city: string;
  country: string;
  lat: number | null;
  lng: number | null;
  googlePlaceId: string | null;
  googleMapsUrl: string | null;
  clinicPhone: string;
  clinicWebsite: string;
  spaceType: string;
  customSpaceType: string;
  spaceCategories: string[];
  spaceServices: SpaceServiceItem[];
  selectedPhotoUrl: string;
}

export type SpaceFormErrorField =
  | "clinicName"
  | "clinicDescription"
  | "clinicAddress"
  | "city"
  | "country"
  | "spaceType"
  | "customSpaceType"
  | "spaceCategories"
  | "spaceServices";

export function validateSpecialistSpaceData(
  data: Pick<
    SpecialistSpaceFormData,
    | "clinicName"
    | "clinicDescription"
    | "clinicAddress"
    | "city"
    | "country"
    | "spaceType"
    | "customSpaceType"
    | "spaceCategories"
    | "spaceServices"
  >
): SpaceFormErrorField | null {
  if (!data.clinicName.trim()) return "clinicName";
  if (!data.clinicDescription.trim()) return "clinicDescription";
  if (!data.clinicAddress.trim()) return "clinicAddress";
  if (!data.city.trim()) return "city";
  if (!data.country.trim()) return "country";
  if (!data.spaceType) return "spaceType";
  if (data.spaceType === "Otro" && !data.customSpaceType.trim()) return "customSpaceType";
  if (!data.spaceCategories || data.spaceCategories.length === 0) return "spaceCategories";

  for (const cat of data.spaceCategories) {
    const catServices = (data.spaceServices || []).filter(
      (s) => s.categoryName.toLowerCase() === cat.toLowerCase()
    );
    if (catServices.length === 0) return "spaceServices";
  }

  return null;
}

export interface SpecialistSpaceFormProps {
  spaceType: string;
  setSpaceType: (val: string) => void;
  customSpaceType: string;
  setCustomSpaceType: (val: string) => void;
  spaceCategories: string[];
  setSpaceCategories: React.Dispatch<React.SetStateAction<string[]>>;
  spaceServices: SpaceServiceItem[];
  setSpaceServices: React.Dispatch<React.SetStateAction<SpaceServiceItem[]>>;
  clinicName: string;
  setClinicName: (val: string) => void;
  clinicDescription: string;
  setClinicDescription: (val: string) => void;
  clinicAddress: string;
  setClinicAddress: (val: string) => void;
  city: string;
  setCity: (val: string) => void;
  country: string;
  setCountry: (val: string) => void;
  lat: number | null;
  setLat: (val: number | null) => void;
  lng: number | null;
  setLng: (val: number | null) => void;
  setGooglePlaceId: (val: string | null) => void;
  setGoogleMapsUrl: (val: string | null) => void;
  clinicPhone: string;
  setClinicPhone: (val: string) => void;
  clinicWebsite: string;
  setClinicWebsite: (val: string) => void;
  phoneCountry: Country;
  setPhoneCountry: (val: Country) => void;
  selectedPhotoUrl: string;
  setSelectedPhotoUrl: (val: string) => void;
  suggestedPhotos: string[];
  setSuggestedPhotos: (val: string[]) => void;
  activePhotoIndex: number;
  setActivePhotoIndex: (val: number) => void;
  setPhotoAttribution?: (val: string) => void;
  errorField: string | null;
  setErrorField: (val: string | null) => void;
  focusTrigger?: number;
}

export function SpecialistSpaceForm({
  spaceType,
  setSpaceType,
  customSpaceType,
  setCustomSpaceType,
  spaceCategories = [],
  setSpaceCategories,
  spaceServices = [],
  setSpaceServices,
  clinicName,
  setClinicName,
  clinicDescription,
  setClinicDescription,
  clinicAddress,
  setClinicAddress,
  city,
  setCity,
  country,
  setCountry,
  lat,
  setLat,
  lng,
  setLng,
  setGooglePlaceId,
  setGoogleMapsUrl,
  clinicPhone,
  setClinicPhone,
  clinicWebsite,
  setClinicWebsite,
  phoneCountry,
  setPhoneCountry,
  selectedPhotoUrl,
  setSelectedPhotoUrl,
  suggestedPhotos,
  setSuggestedPhotos,
  activePhotoIndex,
  setActivePhotoIndex,
  setPhotoAttribution,
  errorField,
  setErrorField,
  focusTrigger,
}: SpecialistSpaceFormProps) {
  const step1Ref = useRef<HTMLDivElement>(null);
  const step2Ref = useRef<HTMLDivElement>(null);
  const step3Ref = useRef<HTMLDivElement>(null);

  const customSpaceTypeInputRef = useRef<HTMLInputElement>(null);
  const clinicNameInputRef = useRef<HTMLInputElement>(null);
  const clinicDescriptionInputRef = useRef<HTMLTextAreaElement>(null);
  const clinicAddressInputRef = useRef<HTMLDivElement>(null);
  const cityInputRef = useRef<HTMLInputElement>(null);
  const countryInputRef = useRef<HTMLInputElement>(null);
  const photoFileInputRef = useRef<HTMLInputElement>(null);

  const [isOptimizingImage, setIsOptimizingImage] = useState(false);

  const [areaBlocks, setAreaBlocks] = useState<AreaBlock[]>(() => {
    if (spaceCategories && spaceCategories.length > 0) {
      return spaceCategories.map((cat, idx) => ({
        id: `block-${idx}-${Date.now()}`,
        category: cat,
      }));
    }
    return [{ id: `block-0-${Date.now()}`, category: "" }];
  });

  useEffect(() => {
    if (!errorField) return;
    const scrollOpts: ScrollIntoViewOptions = { behavior: "smooth", block: "center" };
    switch (errorField) {
      case "clinicName":
        clinicNameInputRef.current?.scrollIntoView(scrollOpts);
        clinicNameInputRef.current?.focus();
        break;
      case "clinicDescription":
        clinicDescriptionInputRef.current?.scrollIntoView(scrollOpts);
        clinicDescriptionInputRef.current?.focus();
        break;
      case "clinicAddress":
        clinicAddressInputRef.current?.scrollIntoView(scrollOpts);
        break;
      case "city":
        cityInputRef.current?.scrollIntoView(scrollOpts);
        cityInputRef.current?.focus();
        break;
      case "country":
        countryInputRef.current?.scrollIntoView(scrollOpts);
        countryInputRef.current?.focus();
        break;
      case "spaceType":
        step2Ref.current?.scrollIntoView(scrollOpts);
        break;
      case "customSpaceType":
        customSpaceTypeInputRef.current?.scrollIntoView(scrollOpts);
        customSpaceTypeInputRef.current?.focus();
        break;
      case "spaceCategories":
      case "spaceServices":
        step3Ref.current?.scrollIntoView(scrollOpts);
        break;
    }
  }, [errorField, focusTrigger]);

  const syncCategoriesFromBlocks = (newBlocks: AreaBlock[]) => {
    const activeCats = newBlocks.map((b) => b.category).filter((c) => c.trim() !== "");
    const uniqueCats = Array.from(new Set(activeCats));
    setSpaceCategories(uniqueCats);
  };

  const handleAreaChange = (blockId: string, newCategory: string) => {
    const targetBlock = areaBlocks.find((b) => b.id === blockId);
    const oldCategory = targetBlock?.category || "";
    const updated = areaBlocks.map((b) => (b.id === blockId ? { ...b, category: newCategory } : b));

    setAreaBlocks(updated);
    if (oldCategory && oldCategory !== newCategory) {
      setSpaceServices((prevServices) =>
        prevServices.filter(
          (s) => s.categoryName.toLowerCase() !== oldCategory.toLowerCase()
        )
      );
    }
    syncCategoriesFromBlocks(updated);
    if (errorField === "spaceCategories" || errorField === "spaceServices") {
      setErrorField(null);
    }
  };

  const handleAddAreaBlock = () => {
    setAreaBlocks((prev) => [...prev, { id: `block-${Date.now()}`, category: "" }]);
  };

  const handleRemoveAreaBlock = (blockId: string) => {
    const targetBlock = areaBlocks.find((b) => b.id === blockId);
    const categoryToRemove = targetBlock?.category || "";
    const updated = areaBlocks.filter((b) => b.id !== blockId);

    setAreaBlocks(updated);
    if (categoryToRemove) {
      setSpaceServices((prevServices) =>
        prevServices.filter(
          (s) => s.categoryName.toLowerCase() !== categoryToRemove.toLowerCase()
        )
      );
    }
    syncCategoriesFromBlocks(updated);
  };

  const handleSelectPlace = async (
    placeId: string,
    description: string,
    mainText: string,
    isAddressOnly = false
  ) => {
    try {
      const results = await getGeocode({ placeId });
      if (results && results[0]) {
        const first = results[0];
        const addressComponents = first.address_components;

        const localityComp = addressComponents.find((c: any) => c.types.includes("locality"));
        const admin2Comp = addressComponents.find((c: any) => c.types.includes("administrative_area_level_2"));
        const admin1Comp = addressComponents.find((c: any) => c.types.includes("administrative_area_level_1"));
        const sublocalityComp = addressComponents.find(
          (c: any) => c.types.includes("sublocality_level_1") || c.types.includes("sublocality")
        );
        const countryComp = addressComponents.find((c: any) => c.types.includes("country"));

        const detectedCity =
          localityComp?.long_name ||
          admin2Comp?.long_name ||
          admin1Comp?.long_name ||
          sublocalityComp?.long_name ||
          "";
        const detectedCountry = countryComp?.long_name || "";

        if (isAddressOnly) {
          setClinicAddress(first.formatted_address || description);
        } else {
          setClinicName(mainText || description);
          setClinicAddress(first.formatted_address || description);
        }

        if (detectedCity) setCity(detectedCity);
        if (detectedCountry) {
          setCountry(detectedCountry);
          const matched = COUNTRIES.find(
            (c) => c.name.toLowerCase() === detectedCountry.toLowerCase()
          );
          if (matched) setPhoneCountry(matched);
        }

        const { lat: placeLat, lng: placeLng } = await getLatLng(first);
        setLat(placeLat);
        setLng(placeLng);
        setGooglePlaceId(placeId);
        setGoogleMapsUrl(`https://www.google.com/maps/place/?q=place_id:${placeId}`);

        if (typeof window !== "undefined" && (window as any).google?.maps?.places) {
          const service = new (window as any).google.maps.places.PlacesService(
            document.createElement("div")
          );
          service.getDetails(
            {
              placeId,
              fields: ["photos", "website", "formatted_phone_number", "international_phone_number", "editorial_summary"],
            },
            (placeDetails: any, statusDetails: any) => {
              if (
                statusDetails === (window as any).google.maps.places.PlacesServiceStatus.OK &&
                placeDetails
              ) {
                if (placeDetails.editorial_summary?.overview) {
                  setClinicDescription(placeDetails.editorial_summary.overview);
                }
                if (placeDetails.photos?.length > 0) {
                  const photosUrls = placeDetails.photos.map((p: any) =>
                    p.getUrl({ maxWidth: 800, maxHeight: 600 })
                  );
                  setSuggestedPhotos(photosUrls);
                  setActivePhotoIndex(0);

                  const attr = placeDetails.photos[0]?.html_attributions?.[0] || "";
                  setPhotoAttribution?.(attr);
                } else {
                  setSuggestedPhotos([]);
                  setActivePhotoIndex(0);
                  setPhotoAttribution?.("");
                }

                if (placeDetails.website) {
                  setClinicWebsite(placeDetails.website);
                }

                const rawPhone =
                  placeDetails.international_phone_number || placeDetails.formatted_phone_number;
                if (rawPhone) {
                  let cleanPhone = rawPhone;
                  const matchedCountry = detectedCountry
                    ? COUNTRIES.find((c) => c.name.toLowerCase() === detectedCountry.toLowerCase())
                    : null;
                  const currentDial = matchedCountry?.dial || phoneCountry?.dial;
                  if (currentDial && cleanPhone.startsWith(currentDial)) {
                    cleanPhone = cleanPhone.slice(currentDial.length).trim();
                  } else {
                    cleanPhone = cleanPhone.replace(/^\+\d+\s*/, "").trim();
                  }
                  setClinicPhone(cleanPhone);
                }
              }
            }
          );
        }
      }
    } catch (err) {
      console.error("Error geocoding selected place:", err);
    }
  };

  const handleCustomPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsOptimizingImage(true);
      const reader = new FileReader();
      reader.onload = async (event) => {
        const dataUrl = event.target?.result as string;
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          let width = img.width;
          let height = img.height;
          const maxDim = 1200;

          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx?.drawImage(img, 0, 0, width, height);

          const optimizedDataUrl = canvas.toDataURL("image/webp", 0.82);
          setSelectedPhotoUrl(optimizedDataUrl);
          setIsOptimizingImage(false);
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    } catch (err) {
      console.error("Error optimizing uploaded photo:", err);
      setIsOptimizingImage(false);
    }
  };

  const handleToggleService = (serviceName: string, categoryName: string) => {
    setSpaceServices((prev) => {
      const exists = prev.some(
        (s) =>
          s.name.toLowerCase() === serviceName.toLowerCase() &&
          s.categoryName.toLowerCase() === categoryName.toLowerCase()
      );
      let updated: SpaceServiceItem[];
      if (exists) {
        updated = prev.filter(
          (s) =>
            !(
              s.name.toLowerCase() === serviceName.toLowerCase() &&
              s.categoryName.toLowerCase() === categoryName.toLowerCase()
            )
        );
      } else {
        updated = [...prev, { name: serviceName, categoryName, isCustom: false }];
      }
      if (errorField === "spaceServices") setErrorField(null);
      return updated;
    });
  };

  const handleAddCustomService = (serviceName: string, categoryName: string) => {
    const newService: SpaceServiceItem = {
      name: serviceName,
      categoryName,
      isCustom: true,
    };
    setSpaceServices((prev) => {
      const exists = prev.some(
        (s) =>
          s.name.toLowerCase() === serviceName.toLowerCase() &&
          s.categoryName.toLowerCase() === categoryName.toLowerCase()
      );
      if (exists) return prev;
      return [...prev, newService];
    });
    if (errorField === "spaceServices") setErrorField(null);
  };

  const coreCategoriesList = INTEREST_CATEGORIES.filter((c) => c.title !== "Otro");

  return (
    <div className="flex flex-col gap-8">
      <input
        type="file"
        ref={photoFileInputRef}
        accept="image/png, image/jpeg, image/webp"
        className="hidden"
        onChange={handleCustomPhotoUpload}
      />

      {/* SECTION: INFORMACIÓN DEL ESPACIO */}
      <div ref={step1Ref} className="flex flex-col gap-4">
        <h3 className="text-base font-bold text-slate-900 font-jakarta">
          Información del espacio
        </h3>

        <div className="rounded-xl bg-slate-50/80 border border-slate-200/80 p-3.5 flex flex-col gap-2">
          <div className="flex items-center gap-1.5 text-label text-slate-700">
            <Search className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span>Buscar en Google Places</span>
          </div>
          <PlacesSearchAutocomplete
            onPlaceSelect={handleSelectPlace}
            placeholder="Buscar por nombre o dirección"
            clearOnSelect={false}
          />
          <p className="text-meta text-slate-500 m-0">
            Selecciona un resultado para completar los datos.
          </p>
        </div>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <InputField
              ref={clinicNameInputRef}
              type="text"
              value={clinicName}
              onChange={(e) => {
                setClinicName(e.target.value);
                if (errorField === "clinicName") setErrorField(null);
              }}
              placeholder="Escribe el nombre del espacio"
              label="Nombre del espacio *"
              error={errorField === "clinicName" ? "Ingresa el nombre del espacio" : undefined}
            />
            {errorField === "clinicName" && (
              <p className="text-xs font-medium text-rose-600 ml-1">Ingresa el nombre del espacio</p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <TextAreaField
              ref={clinicDescriptionInputRef}
              label="Descripción del espacio *"
              value={clinicDescription}
              onChange={(e) => {
                setClinicDescription(e.target.value);
                if (errorField === "clinicDescription") setErrorField(null);
              }}
              placeholder="Describe brevemente el espacio"
              rows={3}
              className={
                errorField === "clinicDescription"
                  ? "border-rose-500 focus:border-rose-500 ring-1 ring-rose-500"
                  : ""
              }
            />
            {errorField === "clinicDescription" && (
              <p className="text-xs font-medium text-rose-600 ml-1">
                Ingresa la descripción del espacio
              </p>
            )}
          </div>

          <div ref={clinicAddressInputRef} className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-slate-700 font-jakarta leading-none select-none">
              Dirección completa *
            </label>
            <PlacesSearchAutocomplete
              value={clinicAddress}
              onChange={(val) => {
                setClinicAddress(val);
                if (errorField === "clinicAddress") setErrorField(null);
              }}
              onPlaceSelect={(placeId, description, mainText) =>
                handleSelectPlace(placeId, description, mainText, true)
              }
              placeholder="Calle, número, ciudad, país"
              error={errorField === "clinicAddress"}
            />
            {errorField === "clinicAddress" && (
              <p className="text-xs font-medium text-rose-600 ml-1">
                Ingresa la dirección completa
              </p>
            )}

            {lat !== null && lng !== null && (
              <div className="relative w-full h-44 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 flex items-center justify-center mt-1">
                <iframe
                  title="Mapa de ubicación"
                  width="100%"
                  height="100%"
                  className="border-0"
                  loading="lazy"
                  allowFullScreen
                  src={`https://www.google.com/maps/embed/v1/place?key=${
                    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || ""
                  }&q=${lat},${lng}&zoom=15`}
                />
                <div className="absolute bottom-2 left-2 bg-white/90 backdrop-blur-xs px-3 py-1 rounded-lg text-xs font-medium text-slate-800 border border-slate-200 flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-slate-900" />
                  <span className="truncate max-w-[240px]">{clinicName || clinicAddress}</span>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-slate-700 font-jakarta leading-none select-none">
                Ciudad *
              </label>
              <InputField
                ref={cityInputRef}
                type="text"
                value={city}
                onChange={(e) => {
                  setCity(e.target.value);
                  if (errorField === "city") setErrorField(null);
                }}
                placeholder="Ciudad"
                className={
                  errorField === "city"
                    ? "border-rose-500 focus:border-rose-500 ring-1 ring-rose-500"
                    : ""
                }
              />
              {errorField === "city" && (
                <p className="text-xs font-medium text-rose-600 ml-1">Ingresa la ciudad</p>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-slate-700 font-jakarta leading-none select-none">
                País *
              </label>
              <InputField
                ref={countryInputRef}
                type="text"
                value={country}
                onChange={(e) => {
                  const newCountry = e.target.value;
                  setCountry(newCountry);
                  if (errorField === "country") setErrorField(null);
                  const matched = COUNTRIES.find(
                    (c) => c.name.toLowerCase() === newCountry.toLowerCase()
                  );
                  if (matched) setPhoneCountry(matched);
                }}
                placeholder="País"
                className={
                  errorField === "country"
                    ? "border-rose-500 focus:border-rose-500 ring-1 ring-rose-500"
                    : ""
                }
              />
              {errorField === "country" && (
                <p className="text-xs font-medium text-rose-600 ml-1">Ingresa el país</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-slate-700 font-jakarta leading-none select-none">
                Teléfono
              </label>
              <PhoneInput
                value={clinicPhone}
                phoneCountry={phoneCountry}
                onCountryChange={(matched) => setPhoneCountry(matched)}
                onChange={(newNumber) => setClinicPhone(newNumber)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-slate-700 font-jakarta leading-none select-none">
                Sitio web o red social
              </label>
              <InputField
                type="text"
                value={clinicWebsite}
                onChange={(e) => setClinicWebsite(e.target.value)}
                placeholder="Ingresa URL o usuario"
              />
            </div>
          </div>

          <div className="flex flex-col gap-2 mt-1">
            <label className="text-xs font-semibold text-slate-700 font-jakarta leading-none select-none">
              Imagen del espacio
            </label>

            {isOptimizingImage ? (
              <div className="flex flex-col items-center justify-center p-8 bg-slate-50 border border-slate-200 rounded-lg gap-2 text-center animate-in fade-in duration-200">
                <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
                <span className="text-xs font-semibold text-slate-800">
                  Optimizando imagen automáticamente...
                </span>
                <span className="text-xs text-slate-400">
                  Reduciendo tamaño y convirtiendo a formato WebP ligero
                </span>
              </div>
            ) : selectedPhotoUrl ? (
              <div className="flex flex-col sm:flex-row items-start sm:items-end gap-4">
                <div className="relative h-44 aspect-[4/3] shrink-0 rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                  <img
                    src={selectedPhotoUrl}
                    alt="Imagen del espacio"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-2 right-2 bg-emerald-600 text-white text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center">
                    <Check className="w-3.5 h-3.5" />
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => photoFileInputRef.current?.click()}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold bg-white text-slate-800 border border-slate-200 hover:bg-slate-50 transition cursor-pointer flex items-center gap-2 shrink-0"
                  >
                    <Upload className="w-4 h-4" />
                    Cambiar imagen
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedPhotoUrl("")}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold bg-white text-rose-600 border border-slate-200 hover:bg-rose-50 transition cursor-pointer flex items-center gap-2 shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                    Eliminar
                  </button>
                </div>
              </div>
            ) : suggestedPhotos.length > 0 ? (
              <div className="flex flex-col sm:flex-row items-start sm:items-end gap-4">
                <div className="relative h-44 aspect-[4/3] shrink-0 rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                  <img
                    src={suggestedPhotos[activePhotoIndex]}
                    alt="Foto del espacio"
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedPhotoUrl(suggestedPhotos[activePhotoIndex])}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-900 text-white hover:bg-slate-800 transition cursor-pointer shrink-0"
                  >
                    Usar esta imagen
                  </button>

                  <button
                    type="button"
                    onClick={() => photoFileInputRef.current?.click()}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-white text-slate-700 border border-slate-200 hover:bg-slate-100 transition cursor-pointer shrink-0"
                  >
                    Subir otra
                  </button>
                </div>
              </div>
            ) : (
              <Button
                type="button"
                variant="secondary"
                onClick={() => photoFileInputRef.current?.click()}
                className="!w-auto self-start mt-1"
              >
                <Upload className="w-4 h-4 mr-2" />
                Subir imagen del espacio
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* SECTION: TIPO DE LUGAR */}
      <div ref={step2Ref} className="flex flex-col gap-3 pt-4 border-t border-slate-200/80">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-base font-bold text-slate-900 font-jakarta">
            Tipo de espacio
          </h3>
          <p className="text-xs text-slate-500 font-sans">
            Selecciona la opción que mejor lo describa.
          </p>
        </div>

        <SelectInput
          value={spaceType}
          options={SPACE_TYPE_OPTIONS_CONFIG.map((opt) => ({
            label: opt.label,
            value: opt.value,
            description: opt.subtitle,
          }))}
          onSelect={(val) => {
            setSpaceType(val);
            if (errorField === "spaceType") setErrorField(null);
          }}
          placeholder="Selecciona el tipo de lugar"
          error={errorField === "spaceType"}
        />
        {errorField === "spaceType" && (
          <p className="text-xs font-medium text-rose-600 ml-1">
            Selecciona un tipo de espacio para continuar
          </p>
        )}

        {spaceType === "Otro" && (
          <div className="flex flex-col gap-1.5 mt-1 animate-in fade-in duration-200">
            <label className="text-xs font-semibold text-slate-700 font-jakarta leading-none select-none">
              Especifica el tipo de espacio *
            </label>
            <InputField
              ref={customSpaceTypeInputRef}
              type="text"
              value={customSpaceType}
              onChange={(e) => {
                setCustomSpaceType(e.target.value);
                if (errorField === "customSpaceType") setErrorField(null);
              }}
              placeholder="Escribe la denominación de tu espacio"
              className={
                errorField === "customSpaceType"
                  ? "border-rose-500 focus:border-rose-500 ring-1 ring-rose-500"
                  : ""
              }
            />
            {errorField === "customSpaceType" && (
              <p className="text-xs font-medium text-rose-600 ml-1">
                Escribe el tipo de espacio
              </p>
            )}
          </div>
        )}
      </div>

      {/* SECTION: ÁREAS Y SERVICIOS DEL ESPACIO */}
      <div ref={step3Ref} className="flex flex-col gap-5 pt-4 border-t border-slate-200/80">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-base font-bold text-slate-900 font-jakarta">
            Áreas y servicios del espacio
          </h3>
          <p className="text-xs text-slate-500 font-sans">
            Indica qué áreas trabaja el espacio y qué ofrece en cada una.
          </p>
        </div>

        {errorField === "spaceCategories" && (
          <p className="text-xs font-medium text-rose-600 ml-1">
            Selecciona al menos un área de bienestar
          </p>
        )}

        {errorField === "spaceServices" && (
          <p className="text-xs font-medium text-rose-600 ml-1">
            Selecciona al menos un servicio o actividad para cada área de bienestar ingresada
          </p>
        )}

        <div className="flex flex-col gap-6">
          {areaBlocks.map((block, idx) => {
            const otherSelectedCategories = areaBlocks
              .filter((b) => b.id !== block.id && b.category.trim() !== "")
              .map((b) => b.category);

            const availableCategoryOptions = coreCategoriesList
              .filter((cat) => !otherSelectedCategories.includes(cat.title))
              .map((cat) => ({
                label: cat.title,
                value: cat.title,
                description: LUMINUS_CATEGORY_SUBTITLES[cat.title],
              }));

            return (
              <div
                key={block.id}
                className={`flex flex-col gap-4 ${idx > 0 ? "pt-5 border-t border-slate-100" : ""}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-700 font-jakarta uppercase tracking-wider">
                    Área {idx + 1}
                  </span>
                  {idx > 0 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveAreaBlock(block.id)}
                      className="text-xs font-semibold text-slate-400 hover:text-rose-600 transition cursor-pointer flex items-center gap-1"
                    >
                      ✕ Eliminar área
                    </button>
                  )}
                </div>

                <div className="flex flex-col gap-1">
                  <SelectInput
                    label="Área *"
                    value={block.category}
                    options={availableCategoryOptions}
                    onSelect={(val) => handleAreaChange(block.id, val)}
                    placeholder="Seleccioná un área de bienestar"
                  />
                </div>

                {block.category ? (
                  <AreaServicesPills
                    categoryTitle={block.category}
                    selectedServices={spaceServices}
                    onToggleService={handleToggleService}
                    onAddCustomService={handleAddCustomService}
                  />
                ) : (
                  <div className="flex flex-col gap-1">
                    <label className="text-xs font-semibold text-slate-700 font-jakarta leading-none select-none">
                      Servicios
                    </label>
                    <div className="w-full h-11 px-3.5 bg-slate-50 border border-slate-200/80 rounded-xl flex items-center text-sm text-slate-400 font-sans select-none">
                      Selecciona un área de bienestar primero...
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
            <Button
              type="button"
              variant="secondary"
              onClick={handleAddAreaBlock}
              className="!w-auto self-start"
            >
              Agregar otra área
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
