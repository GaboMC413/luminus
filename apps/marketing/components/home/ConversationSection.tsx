import Image from "next/image";
import { PlatformLink } from "@/components/ui/PlatformLink";

export function ConversationSection() {
  return (
    <section className="w-full py-16 md:py-24 bg-slate-50">
      <div className="max-w-[1440px] mx-auto px-4 md:px-10">
        <div className="flex flex-col lg:flex-row items-stretch gap-6 h-auto lg:h-[560px]">

          {/* Left Photo */}
          <div className="w-full lg:w-1/4 h-[300px] lg:h-full relative rounded-3xl overflow-hidden shrink-0 bg-slate-200">
            <Image
              src="/Photos/Mujer mirando celular en sofá.png"
              alt="Mujer mirando celular en sofá"
              fill
              className="object-cover"
              sizes="(max-width: 1024px) 100vw, 25vw"
            />
          </div>

          {/* Center Blue Card */}
          <div className="w-full lg:w-2/4 bg-luminus-cobalt text-white rounded-3xl p-8 md:p-14 lg:p-16 flex flex-col justify-center gap-6">
            <h2 className="text-3xl sm:text-4xl lg:text-heading-3 font-normal tracking-tight text-white">
              Comienza con una conversación
            </h2>
            <p className="text-body-large font-normal text-white/90 leading-relaxed">
              Cuando encuentres un Especialista que te interese, puedes solicitar una sesión introductoria de 15 minutos para contarle qué estás buscando, resolver dudas y conocer su forma de trabajar.
            </p>
            <div className="pt-2">
              <PlatformLink
                href="https://app.luminuslatam.com/unirme"
                className="flex sm:inline-flex items-center justify-center w-full sm:w-auto py-3.5 px-8 text-body-medium font-normal text-white bg-black hover:bg-slate-800 rounded-2xl text-center sm:min-w-[260px] transition-colors"
              >
                Solicitar una sesión
              </PlatformLink>
            </div>
          </div>

          {/* Right Photo */}
          <div className="w-full lg:w-1/4 h-[300px] lg:h-full relative rounded-3xl overflow-hidden shrink-0 bg-slate-200">
            <Image
              src="/Photos/Mujer sonriendo en videollamada.png"
              alt="Mujer sonriendo en videollamada"
              fill
              className="object-cover"
              sizes="(max-width: 1024px) 100vw, 25vw"
            />
          </div>

        </div>
      </div>
    </section>
  );
}
