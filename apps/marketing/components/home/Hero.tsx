import { PlatformLink } from "@/components/ui/PlatformLink";

export function Hero() {
  return (
    <section className="relative w-full py-20 lg:py-28 overflow-hidden bg-[linear-gradient(180deg,rgba(255,255,255,0.75)_0%,#ffffff_100%),linear-gradient(90deg,#FF7700_0%,#E855C8_33%,#0450FB_66%,#A8C800_100%)]">
      <div className="max-w-[960px] mx-auto px-6 text-center flex flex-col items-center gap-8 lg:gap-10 relative z-10">

        {/* Main Title */}
        <h1 className="text-4xl sm:text-5xl lg:text-heading-1 font-normal tracking-tight text-black leading-[1.18] max-w-[860px]">
          Una red para conectar, aprender y cuidar tu bienestar
        </h1>

        {/* CTA Container */}
        <div className="flex flex-col items-center gap-4 w-full pt-2">
          <PlatformLink
            href="https://app.luminuslatam.com/unirme"
            className="flex items-center justify-center w-full sm:w-auto py-3.5 px-8 text-base font-normal text-white bg-black hover:bg-slate-800 rounded-2xl text-center sm:min-w-[240px] transition-colors"
          >
            Unirme a la red
          </PlatformLink>
          <div className="text-base sm:text-lg text-black leading-relaxed flex flex-col gap-0.5 font-normal">
            <p>Crea tu cuenta gratis sin datos de pago, o impulsa la red como Mecenas.</p>
          </div>
        </div>

      </div>
    </section>
  );
}
