"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { InputField } from "@/components/ui/InputField";
import { TurnstileWidget } from "@/components/TurnstileWidget";
import type { TurnstileInstance } from "@marsidev/react-turnstile";
import { Step1Intro } from "@/features/especialistas/onboarding/components/Step1Intro";
import { OnboardingSidebar } from "@/features/especialistas/onboarding/components/OnboardingSidebar";

const PersonalData = dynamic(() =>
  import("@/features/auth/registration/PersonalData").then((m) => m.PersonalData)
);
const Step2Profile = dynamic(() =>
  import("@/features/especialistas/onboarding/components/Step2Profile").then((m) => m.Step2Profile)
);
const Step3Sessions = dynamic(() =>
  import("@/features/especialistas/onboarding/components/Step3Sessions").then((m) => m.Step3Sessions)
);
const Step4Spaces = dynamic(() =>
  import("@/features/especialistas/onboarding/components/Step4Spaces").then((m) => m.Step4Spaces)
);
const Step5Courses = dynamic(() =>
  import("@/features/especialistas/onboarding/components/Step5Courses").then((m) => m.Step5Courses)
);
const OnboardingSuccessModal = dynamic(() =>
  import("@/features/especialistas/onboarding/components/OnboardingSuccessModal").then(
    (m) => m.OnboardingSuccessModal
  )
);
import { COUNTRIES, Country } from "@/utils/countries";
import { SocialLink, CourseItem } from "@/features/especialistas/onboarding/types";
import { uploadResume } from "@/lib/uploadResume";
import { trackPlatformRegistration } from "@/lib/meta-pixel";
import { trackRegistrationError } from "@/lib/registrationAuditTracker";
import { loginWithFacebook } from "@/lib/auth/facebookSdk";
import { clearClientUserSessionState } from "@/lib/auth/clientSessionCleanup";
import { Check } from "lucide-react";

const specialtyOptions = [
  "Crecimiento personal",
  "Bienestar emocional",
  "Salud integral",
  "Movimiento físico",
  "Nutrición",
  "Espiritualidad",
  "Vínculos",
  "Terapias complementarias",
];

const STEPS_NAV = [
  { num: 1, label: "Programa de especialistas" },
  { num: 2, label: "Crear cuenta" },
  { num: 3, label: "Datos personales" },
  { num: 4, label: "Perfil profesional" },
  { num: 5, label: "Sesiones introductorias" },
  { num: 6, label: "Espacios de atención" },
  { num: 7, label: "Cursos y talleres" },
];

function GoogleIcon() {
  return (
    <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
      />
    </svg>
  );
}

export default function SpecialistSignUpWizard() {
  const router = useRouter();
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Wizard state:
  // 1: Step1Intro (Programa)
  // 2: Credentials (Email/Password/Google)
  // 3: PersonalData
  // 4: Step2Profile (Perfil Profesional)
  // 5: Step3Sessions (Sesiones)
  // 6: Step4Spaces (Espacios)
  // 7: Step5Courses (Cursos)
  // 8: Success (OnboardingSuccessModal)
  const [step, setStep] = useState(1);
  const [maxVisitedStep, setMaxVisitedStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [errorField, setErrorField] = useState<string | null>(null);

  // Credentials State (Step 2)
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authMessage, setAuthMessage] = useState({ text: "", type: "" });
  const [submissionError, setSubmissionError] = useState("");
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const turnstileRef = useRef<TurnstileInstance | undefined>(undefined);
  const [existingAccountEmail, setExistingAccountEmail] = useState<string | null>(null);
  const [inviteToken, setInviteToken] = useState<string | null>(null);
  const [inviteValid, setInviteValid] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const token = new URLSearchParams(window.location.search).get("invite");
    if (!token) return;
    setInviteToken(token);
    fetch(`/api/especialistas/invite?token=${encodeURIComponent(token)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.valid) {
          setInviteValid(true);
          if (data.email) {
            setEmail((prev) => prev || data.email);
          }
        }
      })
      .catch(() => {});
  }, []);

  const hasMinLength = password.length >= 8;
  const hasLetter = /[a-zA-Z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const isPasswordValid = hasMinLength && hasLetter && hasNumber;

  // Step 1: Terms
  const [termsAccepted, setTermsAccepted] = useState(false);

  // Step 3: Personal Data State
  const [profileData, setProfileData] = useState({
    firstName: "",
    lastName: "",
    gender: "",
    city: "",
    country: "",
    phone: "",
    phoneCountry: { code: "XX", dial: "+00", name: "Seleccionar país", priority: false },
    birthdateString: "",
    avatarUrl: null as string | null,
    interests: [] as string[],
    otherInterests: "",
  });

  // Step 4: Profile State
  const [specialty, setSpecialty] = useState("");
  const [selectedAreas, setSelectedAreas] = useState<string[]>([]);
  const [title, setTitle] = useState("");
  const [institution, setInstitution] = useState("");
  const [bio, setBio] = useState("");
  const [socialLinks, setSocialLinks] = useState<SocialLink[]>([{ platform: "", url: "" }]);
  const [resumeFile, setResumeFile] = useState<File | null>(null);

  // Step 5: Sessions State
  const [sessionsChoice, setSessionsChoice] = useState<"yes" | "no" | null>(null);
  const [sessionsEnabled, setSessionsEnabled] = useState(false);
  const [selectedDays, setSelectedDays] = useState<string[]>([]);
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [timeZone, setTimeZone] = useState("");

  // Step 6: Spaces State
  const [clinicChoice, setClinicChoice] = useState<"yes" | "no" | null>(null);
  const [clinicEnabled, setClinicEnabled] = useState(false);
  const [spaceType, setSpaceType] = useState("");
  const [customSpaceType, setCustomSpaceType] = useState("");
  const [spaceCategories, setSpaceCategories] = useState<string[]>([]);
  const [spaceServices, setSpaceServices] = useState<any[]>([]);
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
  const [selectedPhotoUrl, setSelectedPhotoUrl] = useState<string>("");
  const [suggestedPhotos, setSuggestedPhotos] = useState<string[]>([]);
  const [activePhotoIndex, setActivePhotoIndex] = useState<number>(0);
  const [photoAttribution, setPhotoAttribution] = useState<string>("");

  // Step 7: Courses State
  const [coursesChoice, setCoursesChoice] = useState<"yes" | "no" | null>(null);
  const [coursesEnabled, setCoursesEnabled] = useState(false);
  const [courses, setCourses] = useState<CourseItem[]>([]);

  // Check existing session or Google callback
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const isOnboarding = params.get("onboarding") === "1" || params.get("step") === "personal";

    if (params.get("error")) {
      setStep(2);
      setAuthMessage({
        text: "No pudimos completar el registro con Google. Intenta nuevamente.",
        type: "error",
      });
    }

    const checkSession = async () => {
      try {
        const res = await fetch("/api/profile", { cache: "no-store", credentials: "include" });
        if (res.ok) {
          const data = await res.json();
          if (data && data.email) {
            setEmail(data.email);
            if (data.profile) {
              const p = data.profile;
              setProfileData((prev) => ({
                ...prev,
                firstName: prev.firstName || p.first_name || p.firstName || "",
                lastName: prev.lastName || p.last_name || p.lastName || "",
                avatarUrl: prev.avatarUrl || p.profile_picture_url || p.avatarUrl || null,
                city: prev.city || p.city || "",
                country: prev.country || p.country || "",
                phone: prev.phone || p.phone_number || "",
                gender: prev.gender || p.gender || "",
                birthdateString: prev.birthdateString || p.birthdate || "",
              }));
            }
            if (isOnboarding) {
              setTermsAccepted(true);
              setStep(3); // Go to PersonalData if returned from Google OAuth
              setMaxVisitedStep((prev) => Math.max(prev, 3));
            }
          }
        }
      } catch (err) {
        console.error("Session check error:", err);
      }
    };
    checkSession();
  }, []);

  // Scroll to top on step change
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [step]);

  const goToStep = (targetStep: number) => {
    setStep(targetStep);
    setMaxVisitedStep((prev) => Math.max(prev, targetStep));
  };

  // Handle Credentials Signup (Step 2 - register-v2 without verification code)
  const handleCredentialsSignUp = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !normalizedEmail.includes("@")) {
      setAuthMessage({ text: "Por favor ingresa un correo electrónico válido.", type: "error" });
      return;
    }
    if (!isPasswordValid) {
      setAuthMessage({ text: "La contraseña debe cumplir con todos los requisitos de seguridad.", type: "error" });
      return;
    }
    setLoading(true);
    setAuthMessage({ text: "", type: "" });
    setExistingAccountEmail(null);

    try {
      let token = turnstileToken;
      if (!token) {
        try {
          token = (await turnstileRef.current?.getResponsePromise(10000)) ?? null;
        } catch {
          token = null;
        }
      }
      if (!token) {
        setAuthMessage({
          text: "No pudimos completar la verificación anti-bot. Recarga la página o desactiva bloqueadores de contenido e intenta nuevamente.",
          type: "error",
        });
        return;
      }

      const response = await fetch("/api/auth/register-v2", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action: "start_registration",
          email: normalizedEmail,
          password,
          plan: "free",
          billing: "monthly",
          turnstileToken: token,
        }),
      });
      const data = await response.json().catch(() => ({}));

      if (response.status === 409 || data.code === "EMAIL_EXISTS") {
        setExistingAccountEmail(normalizedEmail);
        setAuthMessage({ text: "", type: "" });
        return;
      }

      if (!response.ok) {
        setExistingAccountEmail(null);
        trackRegistrationError({
          step: "Registro Especialista - Credenciales",
          action: "POST /api/auth/register-v2",
          userEmail: normalizedEmail,
          statusCode: response.status,
          errorMessage: data.message ?? "Error en creación de cuenta",
        });
        setAuthMessage({ text: data.message ?? "No pudimos crear tu cuenta.", type: "error" });
        return;
      }

      clearClientUserSessionState();
      if (typeof window !== "undefined") {
        localStorage.setItem("luminus_user_email", normalizedEmail);
      }
      trackPlatformRegistration("specialist");
      goToStep(3);
    } catch {
      setAuthMessage({ text: "No pudimos conectar con el servidor.", type: "error" });
    } finally {
      setLoading(false);
      setTurnstileToken(null);
      turnstileRef.current?.reset();
    }
  };

  const handleGoogleSignUp = () => {
    clearClientUserSessionState();
    const redirectUrl = "/unirme/especialista?step=personal";
    window.location.href = `/api/auth/cognito/start?provider=google&intent=signup&redirect=${encodeURIComponent(redirectUrl)}`;
  };

  const handleFacebookSignUp = async () => {
    setAuthMessage({ text: "", type: "" });
    setLoading(true);
    try {
      const { accessToken } = await loginWithFacebook();
      const res = await fetch("/api/auth/facebook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accessToken }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || "Error al registrarse con Facebook.");
      }

      clearClientUserSessionState();
      router.refresh();
      if (data.isOnboarded) {
        router.push("/especialistas/unirme");
        return;
      }
      goToStep(3);
    } catch (err: any) {
      if (err?.message && !err.message.includes("cancelado")) {
        setAuthMessage({ text: err.message || "No se pudo conectar con Facebook.", type: "error" });
      }
    } finally {
      setLoading(false);
    }
  };

  // Handle Personal Data Submission (Step 3) -> Saves to /api/profile and advances to Step 4 (Step2Profile)
  const handlePersonalDataNext = async () => {
    const cleanCity = (profileData.city || "").split(",")[0].trim();
    const digitsOnly = (profileData.phone || "").replace(/\D/g, "");
    const hasValidDial =
      profileData.phoneCountry?.code !== "XX" && profileData.phoneCountry?.dial !== "+00";
    const fullPhone = digitsOnly
      ? hasValidDial
        ? `${profileData.phoneCountry.dial} ${digitsOnly}`
        : digitsOnly
      : undefined;

    let formattedBirthdate: string | undefined;
    if (profileData.birthdateString) {
      if (profileData.birthdateString.includes("/")) {
        const parts = profileData.birthdateString
          .split("/")
          .map((p: string) => p.trim());
        if (parts.length === 3) {
          formattedBirthdate = `${parts[2]}-${parts[1].padStart(2, "0")}-${parts[0].padStart(2, "0")}`;
        }
      } else {
        formattedBirthdate = profileData.birthdateString;
      }
    }

    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        first_name: profileData.firstName?.trim() || undefined,
        last_name: profileData.lastName?.trim() || undefined,
        city: cleanCity || undefined,
        country: profileData.country?.trim() || undefined,
        phone_number: fullPhone,
        avatarUrl: profileData.avatarUrl || undefined,
        birthdate: formattedBirthdate,
        isOnboarded: true,
      }),
    });

    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody.message || "Error al guardar tus datos.");
    }

    goToStep(4);
  };

  // Final Application Submission (Step 7)
  const handleSubmit = async () => {
    setSubmissionError("");
    setLoading(true);
    try {
      let uploadedResume: Awaited<ReturnType<typeof uploadResume>> | null = null;
      if (resumeFile) {
        try {
          uploadedResume = await uploadResume(resumeFile);
        } catch (uploadErr: any) {
          console.error("Resume upload failed:", uploadErr);
          setSubmissionError(uploadErr.message || "Error al subir el currículum. Por favor intenta de nuevo.");
          return;
        }
      }

      const linkedinObj = socialLinks.find((l) => l.platform?.toLowerCase() === "linkedin");
      const instagramObj = socialLinks.find((l) => l.platform?.toLowerCase() === "instagram");
      const websiteObj = socialLinks.find(
        (l) => l.platform?.toLowerCase() === "website" || l.platform?.toLowerCase() === "web"
      );

      const payload = {
        specialty,
        title,
        bio,
        institution: institution || null,
        selectedAreas: selectedAreas || [],
        clinicData: clinicChoice === "yes" ? {
          spaceType: spaceType === "Otro" ? (customSpaceType.trim() || "Otro") : (spaceType || null),
          customSpaceType: spaceType === "Otro" ? customSpaceType.trim() : null,
          spaceCategories: spaceCategories || [],
          spaceServices: spaceServices || [],
          clinicName: clinicName || null,
          clinicDescription: clinicDescription || null,
          clinicAddress: clinicAddress || null,
          clinicCity: city || null,
          clinicCountry: country || null,
          clinicLat: lat || null,
          clinicLng: lng || null,
          googlePlaceId: googlePlaceId || null,
          googleMapsUrl: googleMapsUrl || null,
          clinicPhone: clinicPhone.trim() ? `${phoneCountry.dial} ${clinicPhone.trim()}` : null,
          clinicWebsite: clinicWebsite || null,
          clinicCoverUrl: selectedPhotoUrl || null,
        } : null,
        sessionsData: sessionsChoice === "yes" ? {
          enabled: sessionsEnabled,
          selectedDays: selectedDays || [],
          startTime: startTime || null,
          endTime: endTime || null,
          timeZone: timeZone || null,
        } : null,
        resumeKey: uploadedResume?.key || null,
        resumeFileName: uploadedResume?.fileName || null,
        resumeContentType: uploadedResume?.contentType || null,
        resumeSize: uploadedResume?.contentLength || null,
        linkedinUrl: linkedinObj?.url || null,
        instagramUrl: instagramObj?.url || null,
        websiteUrl: websiteObj?.url || null,
        courses:
          coursesChoice === "yes"
            ? courses.map((c) => ({
              name: c.name,
              type: c.type || null,
              description: c.description,
              modality: c.modality || null,
              url: c.url,
              coverUrl: c.coverUrl || null,
              institution: c.institution || null,
            }))
            : [],
        inviteToken: inviteToken || undefined,
      };

      const response = await fetch("/api/especialistas/postulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setSubmissionError(data.message || "Error al enviar la aplicación. Intenta nuevamente.");
        return;
      }

      if (typeof window !== "undefined") {
        localStorage.setItem("luminus_onboarding_completed", "true");
      }
      goToStep(8); // Go to thank you / success screen
    } catch (err) {
      console.error("Failed to submit application:", err);
      setSubmissionError("Error de conexión al enviar la aplicación. Intenta nuevamente.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-grow w-full bg-slate-50 flex flex-col lg:flex-row font-sans text-slate-800 min-h-screen">
      {/* Mobile Header: Logo (only visible on mobile, no border, no line) */}
      <div className="fixed top-0 left-0 right-0 lg:hidden w-full h-14 bg-slate-50 flex items-center justify-center shrink-0 z-50 border-none shadow-none">
        <Link href="/" className="cursor-pointer hover:opacity-80 transition-opacity">
          <img src="/logo-luminus-black.svg" alt="Luminus" className="h-[20px]" />
        </Link>
      </div>

      {/* 1. Left Sidebar */}
      <OnboardingSidebar
        step={step === 8 ? 7 : step}
        maxVisitedStep={maxVisitedStep}
        onStepClick={(targetStep) => goToStep(targetStep)}
        stepsList={STEPS_NAV}
        title="Registro de Especialistas"
        hideStepper={step === 8}
        showLogo={true}
        hasNavbar={false}
      />

      {/* 2. Main Wizard Pane */}
      <div className={`flex-grow flex flex-col ${step === 8 ? "pt-14" : "pt-0"} lg:pt-0 min-h-0 overflow-y-auto`} ref={scrollContainerRef}>
        <div
          className="flex-grow flex flex-col items-center justify-center py-6 md:py-10 px-4 md:px-8"
        >
          <div className="w-full max-w-[580px] flex flex-col my-auto">
            {/* Paso 1: Información del programa & Términos */}
            {step === 1 && (
              <Step1Intro
                termsAccepted={termsAccepted}
                setTermsAccepted={setTermsAccepted}
                errorField={errorField}
                setErrorField={setErrorField}
                onNext={() => goToStep(2)}
                onCancel={() => router.push("/unirme")}
                cancelLabel="Volver"
              />
            )}

            {/* Paso 2: Credenciales (Email/Password, Google o Facebook) */}
            {step === 2 && (
              <div className="w-full max-w-[380px] mx-auto flex flex-col animate-in fade-in duration-300 py-2">
                <div className="flex flex-col text-center mb-6">
                  <h1 className="text-display text-slate-900 m-0">
                    Crea tu cuenta
                  </h1>
                </div>

                {/* Social Sign Up Options */}
                <div className="flex flex-col gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={handleGoogleSignUp}
                    disabled={loading}
                    className="gap-3"
                  >
                    <GoogleIcon />
                    <span>Continuar con Google</span>
                  </Button>

                  <Button
                    type="button"
                    variant="secondary"
                    onClick={handleFacebookSignUp}
                    disabled={loading}
                    className="gap-3"
                  >
                    <svg className="w-4 h-4 shrink-0 fill-[#1877F2]" viewBox="0 0 24 24">
                      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                    </svg>
                    <span>Continuar con Facebook</span>
                  </Button>
                </div>

                {/* Separator */}
                <div className="flex items-center gap-3 w-full my-3">
                  <div className="h-px bg-slate-200 flex-1" />
                  <span className="text-meta text-slate-400 select-none">o</span>
                  <div className="h-px bg-slate-200 flex-1" />
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleCredentialsSignUp();
                  }}
                  className="flex flex-col w-full gap-3"
                >
                  <InputField
                    id="specialist-signup-email"
                    name="email"
                    label="Correo electrónico"
                    type="email"
                    required
                    autoComplete="email"
                    inputMode="email"
                    spellCheck={false}
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setExistingAccountEmail(null);
                      if (authMessage.type === "error") setAuthMessage({ text: "", type: "" });
                    }}
                  />

                  <div className="flex flex-col gap-2">
                    <InputField
                      id="specialist-signup-password"
                      name="new-password"
                      label="Contraseña"
                      type="password"
                      required
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (authMessage.type === "error") setAuthMessage({ text: "", type: "" });
                      }}
                      showPassword={showPassword}
                      onTogglePassword={() => setShowPassword(!showPassword)}
                    />

                    <p className="text-meta text-slate-500">Usa 8 caracteres, una letra y un número.</p>
                    {password.length > 0 && (
                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-meta">
                        <span className={`flex items-center gap-1.5 ${hasMinLength ? "text-emerald-600 font-medium" : "text-slate-400"}`}>
                          {hasMinLength ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" strokeWidth={2.5} />
                          ) : (
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-300 shrink-0 ml-1" />
                          )}
                          8+ caracteres
                        </span>
                        <span className={`flex items-center gap-1.5 ${hasLetter ? "text-emerald-600 font-medium" : "text-slate-400"}`}>
                          {hasLetter ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" strokeWidth={2.5} />
                          ) : (
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-300 shrink-0 ml-1" />
                          )}
                          Una letra
                        </span>
                        <span className={`flex items-center gap-1.5 ${hasNumber ? "text-emerald-600 font-medium" : "text-slate-400"}`}>
                          {hasNumber ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" strokeWidth={2.5} />
                          ) : (
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-300 shrink-0 ml-1" />
                          )}
                          Un número
                        </span>
                      </div>
                    )}
                  </div>

                  {existingAccountEmail && (
                    <div className="p-3 bg-rose-50 border border-rose-200/80 rounded-xl text-meta text-rose-600 flex flex-col gap-1">
                      <span>Ya existe una cuenta con {existingAccountEmail}.</span>
                      <Link
                        href={`/iniciar-sesion?email=${encodeURIComponent(existingAccountEmail)}&redirect=/especialistas/unirme`}
                        className="font-semibold text-rose-700 underline underline-offset-2 hover:text-rose-900"
                      >
                        Iniciar sesión y continuar como especialista
                      </Link>
                    </div>
                  )}

                  {authMessage.text && (
                    <div role="alert" aria-live="polite" className="p-3 bg-rose-50 border border-rose-200/80 rounded-xl text-meta text-rose-600">
                      {authMessage.text}
                    </div>
                  )}

                  <Button
                    type="submit"
                    variant="primary"
                    disabled={loading}
                    className="w-full"
                  >
                    {loading ? "Creando cuenta..." : "Crear mi cuenta"}
                  </Button>

                  <TurnstileWidget
                    ref={turnstileRef}
                    onSuccess={(token) => setTurnstileToken(token)}
                    onError={() => {
                      setTurnstileToken(null);
                      setAuthMessage({
                        text: "No pudimos completar la verificación anti-bot. Recarga la página o desactiva bloqueadores de contenido.",
                        type: "error",
                      });
                    }}
                    onExpire={() => setTurnstileToken(null)}
                  />
                </form>

                {/* Existing user note */}
                <p className="text-meta text-slate-500 text-center leading-relaxed mt-4 px-1">
                  ¿Ya tienes una cuenta en LUMINUS?{" "}
                  <Link
                    href="/especialistas/unirme"
                    className="underline font-semibold text-slate-900 hover:text-black"
                  >
                    Ingresa aquí
                  </Link>
                </p>

                {/* Back button */}
                <div className="flex items-center justify-start w-full mt-3 pt-2">
                  <Button
                    type="button"
                    variant="back"
                    onClick={() => goToStep(1)}
                  >
                    Volver
                  </Button>
                </div>
              </div>
            )}

            {/* Paso 3: Datos Personales (PersonalData) */}
            {step === 3 && (
              <PersonalData
                data={profileData}
                onUpdate={(newData) => setProfileData((prev) => ({ ...prev, ...newData }))}
                onNext={handlePersonalDataNext}
              />
            )}

            {/* Paso 4: Perfil Profesional (Step2Profile) */}
            {step === 4 && (
              <Step2Profile
                specialty={specialty}
                setSpecialty={setSpecialty}
                specialtyOptions={specialtyOptions}
                selectedAreas={selectedAreas}
                setSelectedAreas={setSelectedAreas}
                title={title}
                setTitle={setTitle}
                institution={institution}
                setInstitution={setInstitution}
                bio={bio}
                setBio={setBio}
                socialLinks={socialLinks}
                setSocialLinks={setSocialLinks}
                resumeFile={resumeFile}
                setResumeFile={setResumeFile}
                errorField={errorField}
                setErrorField={setErrorField}
                onNext={() => goToStep(5)}
                onBack={() => goToStep(3)}
                onQuickSubmit={handleSubmit}
                quickSubmitLoading={loading}
              />
            )}

            {/* Paso 5: Sesiones (Step3Sessions) */}
            {step === 5 && (
              <Step3Sessions
                sessionsChoice={sessionsChoice}
                setSessionsChoice={setSessionsChoice}
                setSessionsEnabled={setSessionsEnabled}
                selectedDays={selectedDays}
                setSelectedDays={setSelectedDays}
                startTime={startTime}
                setStartTime={setStartTime}
                endTime={endTime}
                setEndTime={setEndTime}
                timeZone={timeZone}
                setTimeZone={setTimeZone}
                errorField={errorField}
                setErrorField={setErrorField}
                onNext={() => goToStep(6)}
                onBack={() => goToStep(4)}
              />
            )}

            {/* Paso 6: Espacios / Consultorios (Step4Spaces) */}
            {step === 6 && (
              <Step4Spaces
                clinicChoice={clinicChoice}
                setClinicChoice={setClinicChoice}
                setClinicEnabled={setClinicEnabled}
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
                googlePlaceId={googlePlaceId}
                setGooglePlaceId={setGooglePlaceId}
                googleMapsUrl={googleMapsUrl}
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
                photoAttribution={photoAttribution}
                setPhotoAttribution={setPhotoAttribution}
                errorField={errorField}
                setErrorField={setErrorField}
                onNext={() => goToStep(7)}
                onBack={() => goToStep(5)}
              />
            )}

            {/* Paso 7: Cursos y Talleres (Step5Courses) */}
            {step === 7 && (
              <>
              {submissionError && <p role="alert" aria-live="polite" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-body text-rose-700">{submissionError}</p>}
              <Step5Courses
                coursesChoice={coursesChoice}
                setCoursesChoice={setCoursesChoice}
                setCoursesEnabled={setCoursesEnabled}
                courses={courses}
                setCourses={setCourses}
                loading={loading}
                errorField={errorField}
                setErrorField={setErrorField}
                onSubmit={handleSubmit}
                onBack={() => goToStep(6)}
              />
              </>
            )}

            {/* Paso 8: Confirmación & Éxito (OnboardingSuccessModal) */}
            {step === 8 && (
              <OnboardingSuccessModal
                buttonText="Descubrir la plataforma"
                redirectUrl="/inicio"
              />
            )}
          </div>
        </div>
      </div>

      {/* 3. Modal de éxito */}
    </div>
  );
}
