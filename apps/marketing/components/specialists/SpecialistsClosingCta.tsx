import Image from "next/image";
import { PlatformLink } from "@/components/ui/PlatformLink";
import { SpecialistLeadFormButton } from "./SpecialistLeadFormButton";

export function SpecialistsClosingCta() {
  return (
    <section className="w-full bg-black text-white overflow-hidden">
      <div className="w-full max-w-[1440px] mx-auto flex flex-col lg:flex-row items-stretch min-h-[640px]">

        {/* Left 50% Column */}
        <div className="w-full lg:w-1/2 p-8 md:p-14 lg:p-16 flex flex-col justify-center gap-6 text-left">
          <h2 className="text-3xl sm:text-4xl lg:text-heading-3 font-normal tracking-tight text-white">
            Forma parte de la Red de Especialistas de LUMINUS
          </h2>
          <div className="flex flex-col gap-3 text-xl font-normal text-slate-300 leading-relaxed">
            <p>
              Aplica hoy para sumarte a la plataforma que impulsa y conecta las distintas formas de cuidar el bienestar en Latinoamérica.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-4 sm:gap-5 pt-2 w-full">
            <SpecialistLeadFormButton label="Sumarme a LUMINUS" />
            <PlatformLink
              href="https://app.luminuslatam.com/unirme/especialista"
              className="flex sm:inline-flex items-center justify-center py-3.5 px-6 text-sm font-normal text-white/90 hover:text-white border border-white/30 hover:border-white/60 rounded-2xl text-center w-full sm:w-auto transition-colors"
            >
              Completar registro directo
            </PlatformLink>
          </div>
        </div>

        {/* Right 50% Column - Full Edge-to-Edge Image Fill */}
        <div className="w-full lg:w-1/2 aspect-[1440/1240] sm:aspect-[4/3] lg:aspect-auto lg:min-h-[640px] relative overflow-hidden">
          <Image
            src="/Photos/Luminus app - perfiles de Camila y Martín.png"
            alt="Forma parte de una red profesional de bienestar LUMINUS"
            fill
            className="object-cover object-center lg:object-left-top"
            sizes="(max-width: 1024px) 100vw, 50vw"
            priority
          />
        </div>

      </div>
    </section>
  );
}
