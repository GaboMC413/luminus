"use client";

import React, { useState, useRef } from "react";
import { PhotoEditor } from "@/components/ui/PhotoEditor";
import { InputField } from "@/components/ui/InputField";
import { LocationInput } from "@/components/ui/LocationInput";
import { SelectInput } from "@/components/ui/SelectInput";
import { Button } from "@/components/ui/Button";
import { PhoneInput } from "@/components/ui/PhoneInput";
import { COUNTRIES as ALL_COUNTRIES } from "@/utils/countries";
import { StepHeader } from "@/features/especialistas/onboarding/components/molecules/StepHeader";
import { uploadAvatar } from "@/lib/uploadAvatar";
import { trackRegistrationError } from "@/lib/registrationAuditTracker";

const capitalizeName = (value: string) =>
  value
    .split(" ")
    .map((word) => (word ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase() : ""))
    .join(" ");

const COUNTRY_SYNONYMS: Record<string, string> = {
  spain: "españa",
  "united states": "estados unidos",
  usa: "estados unidos",
  us: "estados unidos",
  brazil: "brasil",
  mexico: "méxico",
  peru: "perú",
  panama: "panamá",
};

const MONTHS = [
  { label: "Enero", value: "01" },
  { label: "Febrero", value: "02" },
  { label: "Marzo", value: "03" },
  { label: "Abril", value: "04" },
  { label: "Mayo", value: "05" },
  { label: "Junio", value: "06" },
  { label: "Julio", value: "07" },
  { label: "Agosto", value: "08" },
  { label: "Septiembre", value: "09" },
  { label: "Octubre", value: "10" },
  { label: "Noviembre", value: "11" },
  { label: "Diciembre", value: "12" },
];

const DAYS = Array.from({ length: 31 }, (_, i) => {
  const d = (i + 1).toString().padStart(2, "0");
  return { label: d, value: d };
});

const currentYearNum = new Date().getFullYear();
const YEARS = Array.from({ length: currentYearNum - 1920 + 1 }, (_, i) => {
  const y = (currentYearNum - i).toString();
  return { label: y, value: y };
});

function validateBirthdate(val: string): "valid" | "invalid" | "underage" {
  const clean = val.replace(/\s+/g, "");
  const parts = clean
    .split("/")
    .map((p) => parseInt(p.trim(), 10))
    .filter((p) => !isNaN(p));
  if (parts.length !== 3) return "invalid";

  const [day, month, year] = parts;
  if (month < 1 || month > 12 || day < 1 || day > 31) return "invalid";

  const daysInMonth = new Date(year, month, 0).getDate();
  if (day > daysInMonth) return "invalid";

  const currentYear = new Date().getFullYear();
  if (year < 1920 || year > currentYear) return "invalid";

  const today = new Date();
  let age = today.getFullYear() - year;
  const monthDiff = today.getMonth() + 1 - month;
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < day)) {
    age--;
  }
  if (age < 18) return "underage";

  return "valid";
}

export function PersonalData({
  onNext,
  data,
  onUpdate,
}: {
  onNext?: () => void | Promise<void>;
  data: any;
  onUpdate: (data: any) => void;
}) {
  const {
    phoneCountry,
    firstName,
    lastName,
    city,
    country,
    phone,
    birthdateString,
    avatarUrl,
  } = data;

  const setPhoneCountry = (val: any) => onUpdate({ phoneCountry: val });
  const setFirstName = (val: string) => onUpdate({ firstName: val });
  const setLastName = (val: string) => onUpdate({ lastName: val });
  const setCity = (val: string) => onUpdate({ city: val });
  const setCountry = (val: string) => onUpdate({ country: val });
  const setPhone = (val: string) => onUpdate({ phone: val });
  const setBirthdateString = (val: string) => onUpdate({ birthdateString: val });
  const setAvatarUrl = (val: string | null) => onUpdate({ avatarUrl: val });

  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isCropping, setIsCropping] = useState(false);
  const [tempImage, setTempImage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [birthDay, setBirthDay] = useState("");
  const [birthMonth, setBirthMonth] = useState("");
  const [birthYear, setBirthYear] = useState("");

  React.useEffect(() => {
    if (birthdateString) {
      if (birthdateString.includes(" / ")) {
        const parts = birthdateString.split(" / ");
        if (parts.length === 3) {
          setBirthDay(parts[0].padStart(2, "0"));
          setBirthMonth(parts[1].padStart(2, "0"));
          setBirthYear(parts[2]);
        }
      } else if (birthdateString.includes("-")) {
        const parts = birthdateString.split("-");
        if (parts.length === 3) {
          setBirthYear(parts[0]);
          setBirthMonth(parts[1].padStart(2, "0"));
          setBirthDay(parts[2].padStart(2, "0"));
        }
      } else if (birthdateString.includes("/")) {
        const parts = birthdateString.split("/");
        if (parts.length === 3) {
          setBirthDay(parts[0].padStart(2, "0"));
          setBirthMonth(parts[1].padStart(2, "0"));
          setBirthYear(parts[2]);
        }
      }
    }
  }, [birthdateString]);

  const updateParentBirthdate = (day: string, month: string, year: string) => {
    setBirthdateString(day || month || year ? `${day} / ${month} / ${year}` : "");
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.addEventListener("load", () => {
        setTempImage(reader.result as string);
        setIsCropping(true);
      });
      reader.readAsDataURL(file);
    }
  };

  const handleCropCancel = () => {
    setIsCropping(false);
    setTempImage(null);
  };

  const handleCropSave = async (croppedImage: Blob) => {
    try {
      setUploading(true);
      setUploadProgress(10);
      setIsCropping(false);

      const { publicUrl } = await uploadAvatar(croppedImage, (percent) => {
        setUploadProgress(percent);
      });
      setAvatarUrl(publicUrl);
      setTempImage(null);
    } catch (error: any) {
      console.error("Error processing image:", error);
      trackRegistrationError({
        step: "Paso 3 - Datos Personales (Foto de Perfil)",
        action: "AVATAR_UPLOAD_FAIL",
        userName: `${firstName} ${lastName}`.trim(),
        errorMessage: error?.message || "No pudimos subir tu foto de perfil.",
      });
      setErrorMessage("No pudimos subir tu foto. Intenta nuevamente.");
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const handleRemovePhoto = () => {
    setAvatarUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleContinue = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!firstName?.trim()) {
      setErrorMessage("Por favor ingresa tu nombre.");
      return;
    }
    if (!lastName?.trim()) {
      setErrorMessage("Por favor ingresa tu apellido.");
      return;
    }
    const cleanCity = (city || "").split(",")[0].trim();
    if (!cleanCity) {
      setErrorMessage("Por favor ingresa tu ciudad.");
      return;
    }

    const paddedDay = birthDay.length === 1 ? "0" + birthDay : birthDay;
    const paddedMonth = birthMonth.length === 1 ? "0" + birthMonth : birthMonth;
    const finalBirthdate =
      birthDay && birthMonth && birthYear ? `${paddedDay} / ${paddedMonth} / ${birthYear}` : "";
    if (!finalBirthdate) {
      setErrorMessage("Por favor ingresa tu fecha de nacimiento.");
      return;
    }
    const birthStatus = validateBirthdate(finalBirthdate);
    if (birthStatus === "invalid") {
      setErrorMessage("Por favor ingresa una fecha de nacimiento válida.");
      return;
    }
    if (birthStatus === "underage") {
      setErrorMessage("Debes ser mayor de 18 años para registrarte en LUMINUS.");
      return;
    }

    setIsSaving(true);
    try {
      await onNext?.();
    } catch (err: any) {
      setErrorMessage(err?.message || "No pudimos guardar tus datos. Intenta nuevamente.");
    } finally {
      setIsSaving(false);
    }
  };

  const initialLocation =
    city && country ? `${city}, ${country}` : city || country || "";

  return (
    <div className="w-full max-w-[420px] mx-auto flex flex-col gap-6 animate-in fade-in duration-300">
      <StepHeader
        title="Completa tu perfil"
        subtitle="Necesitamos algunos datos básicos para crear tu cuenta."
      />

      <form onSubmit={handleContinue} className="flex flex-col gap-3.5">
        {/* 1. Profile Photo Section */}
        <div className="inline-flex items-end gap-4 pb-1">
          <div className="w-24 h-24 bg-white rounded-2xl flex justify-center items-center overflow-hidden shrink-0 relative border border-slate-200">
            {avatarUrl ? (
              <img src={avatarUrl} alt="Profile" className="w-full h-full object-cover" />
            ) : (
              <img
                src="/empty-profile-picture.png"
                alt="Avatar por defecto"
                className="w-full h-full object-cover select-none"
              />
            )}
            {uploading && (
              <div className="absolute inset-0 bg-white/90 backdrop-blur-[2px] flex flex-col items-center justify-center z-10">
                <div className="relative w-11 h-11 flex items-center justify-center">
                  <svg className="w-11 h-11 -rotate-90 transform" viewBox="0 0 44 44">
                    <circle
                      cx="22"
                      cy="22"
                      r="18"
                      stroke="currentColor"
                      strokeWidth="3.5"
                      className="text-slate-200"
                      fill="none"
                    />
                    <circle
                      cx="22"
                      cy="22"
                      r="18"
                      stroke="currentColor"
                      strokeWidth="3.5"
                      strokeDasharray={113.097}
                      strokeDashoffset={113.097 - (113.097 * uploadProgress) / 100}
                      strokeLinecap="round"
                      className="text-slate-900 transition-all duration-150 ease-out"
                      fill="none"
                    />
                  </svg>
                  <span className="absolute text-meta font-bold text-slate-900">
                    {uploadProgress}%
                  </span>
                </div>
              </div>
            )}
          </div>

          <input
            type="file"
            accept="image/png, image/jpeg, image/webp, .png, .jpg, .jpeg, .webp"
            className="hidden"
            ref={fileInputRef}
            onChange={handleFileChange}
            disabled={uploading}
          />

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="soft"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
            >
              {uploading
                ? `Subiendo ${uploadProgress}%`
                : avatarUrl
                  ? "Cambiar foto"
                  : "Subir foto"}
            </Button>

            {avatarUrl && !uploading && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleRemovePhoto}
                className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
              >
                Eliminar foto
              </Button>
            )}
          </div>
        </div>

        {/* 2. Names */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <InputField
            id="specialist-first-name"
            name="given-name"
            label="Nombre"
            type="text"
            value={firstName || ""}
            onChange={(e) => {
              setFirstName(capitalizeName(e.target.value));
              if (errorMessage) setErrorMessage(null);
            }}
            autoComplete="given-name"
          />

          <InputField
            id="specialist-last-name"
            name="family-name"
            label="Apellido"
            type="text"
            value={lastName || ""}
            onChange={(e) => {
              setLastName(capitalizeName(e.target.value));
              if (errorMessage) setErrorMessage(null);
            }}
            autoComplete="family-name"
          />
        </div>

        {/* 3. Location */}
        <LocationInput
          id="specialist-location"
          name="address-level2"
          label="Ciudad y país"
          autoComplete="address-level2"
          defaultValue={initialLocation}
          onSelect={({ city: selectedCity, country: selectedCountry, countryCode }) => {
            const cleanCity = (selectedCity || "").split(",")[0].trim();
            setCity(cleanCity);
            if (selectedCountry) setCountry(selectedCountry);
            if (errorMessage) setErrorMessage(null);

            if (selectedCountry || countryCode) {
              const normalizedCountry = (selectedCountry || "").toLowerCase().trim();
              const mappedName = COUNTRY_SYNONYMS[normalizedCountry] || normalizedCountry;
              const detected = ALL_COUNTRIES.find(
                (c) =>
                  (countryCode && c.code.toLowerCase() === countryCode.toLowerCase()) ||
                  c.name.toLowerCase() === mappedName ||
                  c.name.toLowerCase() === normalizedCountry
              );
              if (detected) {
                setPhoneCountry(detected);
              }
            }
          }}
        />

        {/* 4. Phone Number */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="specialist-phone" className="text-form-label">Teléfono</label>
          <PhoneInput
          id="specialist-phone"
          name="tel"
          value={phone || ""}
          onChange={(newNumber) => {
            setPhone(newNumber);
            if (errorMessage) setErrorMessage(null);
          }}
          phoneCountry={
            phoneCountry || {
              code: "XX",
              dial: "+00",
              name: "Seleccionar país",
              priority: false,
            }
          }
          onCountryChange={(matched) => setPhoneCountry(matched)}
          />
        </div>

        {/* 5. Birthdate */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="text-form-label">Fecha de nacimiento</span>
            <span className="text-meta text-slate-400">Mayor de 18 años</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <SelectInput
              placeholder="Día"
              value={birthDay}
              onSelect={(val) => {
                setBirthDay(val);
                updateParentBirthdate(val, birthMonth, birthYear);
                if (errorMessage) setErrorMessage(null);
              }}
              options={DAYS}
              searchable={true}
            />

            <SelectInput
              placeholder="Mes"
              value={birthMonth}
              onSelect={(val) => {
                setBirthMonth(val);
                updateParentBirthdate(birthDay, val, birthYear);
                if (errorMessage) setErrorMessage(null);
              }}
              options={MONTHS}
              searchable={true}
            />

            <SelectInput
              placeholder="Año"
              value={birthYear}
              onSelect={(val) => {
                setBirthYear(val);
                updateParentBirthdate(birthDay, birthMonth, val);
                if (errorMessage) setErrorMessage(null);
              }}
              options={YEARS}
              searchable={true}
            />
          </div>
        </div>

        {/* Error Message */}
        {errorMessage && (
          <div className="p-3 bg-rose-50 border border-rose-200/80 rounded-xl text-meta text-rose-600 text-center">
            {errorMessage}
          </div>
        )}

        {/* Primary Action */}
        <div className="pt-2">
          <Button type="submit" variant="primary" fullWidth disabled={isSaving || uploading}>
            {isSaving ? "Guardando..." : "Continuar"}
          </Button>
        </div>
      </form>

      {isCropping && tempImage && (
        <PhotoEditor
          image={tempImage}
          onSave={handleCropSave}
          onCancel={handleCropCancel}
        />
      )}
    </div>
  );
}
