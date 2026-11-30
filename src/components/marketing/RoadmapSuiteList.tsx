import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CropFrame } from "@/components/CropFrame";
import { FINALI_MODULES, RoadmapModuleSlug } from "@/lib/marketing/roadmap";
import { FadeIn } from "@/components/marketing/FadeIn";

interface RoadmapSuiteListProps {
  activeSlug?: Extract<RoadmapModuleSlug, "plan" | "check">;
  id?: string;
  heading?: string;
  intro?: string;
  surface?: "white" | "light";
  framed?: boolean;
}

export function RoadmapSuiteList({
  activeSlug,
  id = "roadmap",
  heading = "Five helpful tools. Launching step by step.",
  intro = "We are building Finali one piece at a time so each tool feels simple and genuinely useful. Take a look at our first two releases below, and feel free to say hi if you want to try them early.",
  surface = "white",
  framed = false,
}: RoadmapSuiteListProps) {
  const containerBg = surface === "light" ? "bg-[#F5F5F5]" : "bg-white";

  const content = (
    <section
      className={`w-full ${containerBg} py-8 sm:py-12 md:py-14 px-0 sm:px-6 md:px-10 flex flex-col gap-8 sm:gap-10`}
    >
      <FadeIn duration={0.9} y={14}>
        <div className="flex flex-col items-start gap-3 max-w-4xl">
          <h2 className="h2 text-[#191A1C] text-left">{heading}</h2>
          <p className="text-lead text-[#191A1C]/80 text-left max-w-3xl">{intro}</p>
        </div>
      </FadeIn>

      <ol className="w-full flex flex-col border-t border-b border-[#191A1C]/15 divide-y divide-[#191A1C]/15">
        {FINALI_MODULES.map((mod, index) => {
          const isInteractive = mod.status === "active" && mod.href !== null;
          const isCurrent = activeSlug === mod.slug;

          if (isInteractive && mod.href) {
            const isPlan = mod.accent === "cyan";
            const hoverClass = isPlan ? "hover:bg-[#84CCEF]/18" : "hover:bg-[#FFADEB]/22";
            const activeBg = isCurrent
              ? isPlan
                ? "bg-[#84CCEF]/14"
                : "bg-[#FFADEB]/18"
              : "";
            const swatchClass = isPlan
              ? "bg-[#84CCEF] border border-[#173537]"
              : "bg-[#FFADEB] border border-[#520037]";
            const quarterPillClass = isPlan
              ? "bg-[#173537] text-[#84CCEF]"
              : "bg-[#520037] text-[#FFADEB]";

            return (
              <li key={mod.slug}>
                <FadeIn delay={index * 0.08} duration={0.85} y={12}>
                  <Link
                    href={mod.href}
                    aria-current={isCurrent ? "page" : undefined}
                    className={`group w-full grid grid-cols-1 md:grid-cols-[88px_1fr_auto] items-start md:items-center gap-4 md:gap-8 py-6 sm:py-7 px-3 sm:px-5 transition-colors text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#191A1C] ${hoverClass} ${activeBg}`}
                  >
                    {/* Number + Color Swatch */}
                    <div className="flex items-center gap-3 shrink-0">
                      <span className={`w-3.5 h-3.5 shrink-0 ${swatchClass}`} />
                      <span className="text-[13px] font-semibold text-[#191A1C]">
                        {mod.number}
                      </span>
                    </div>

                    {/* Left-aligned Title, Quarter Badge & Explanation */}
                    <div className="flex flex-col items-start gap-2.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                        <h3 className="h3 text-[#191A1C] group-hover:underline underline-offset-4">
                          {mod.name}
                        </h3>
                        <span
                          className={`px-2.5 py-1 text-[11px] font-semibold ${quarterPillClass}`}
                        >
                          {mod.badge}
                        </span>
                        <span className="px-2.5 py-1 text-[11px] font-medium border border-[#191A1C]/20 text-[#191A1C]/80 bg-white">
                          {mod.tierTag}
                        </span>
                      </div>
                      <p className="text-body text-[#191A1C]/80 max-w-3xl text-left">
                        {mod.tagline}
                      </p>
                    </div>

                    {/* Right Action Indicator */}
                    <div className="flex items-center gap-2 shrink-0 md:justify-end">
                      {isCurrent ? (
                        <span className="text-[11px] font-semibold px-3 py-1.5 bg-[#191A1C] text-white">
                          Currently viewing
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-2 text-ui font-semibold text-[#191A1C]">
                          <span>Read more</span>
                          <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
                        </span>
                      )}
                    </div>
                  </Link>
                </FadeIn>
              </li>
            );
          }

          // Grayed-out future modules (Approve, Route, Automate)
          return (
            <li key={mod.slug}>
              <FadeIn delay={index * 0.08} duration={0.85} y={12}>
                <div
                  aria-disabled="true"
                  className="w-full grid grid-cols-1 md:grid-cols-[88px_1fr_auto] items-start md:items-center gap-4 md:gap-8 py-6 sm:py-7 px-3 sm:px-5 text-left select-none cursor-default bg-black/[0.015]"
                >
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="w-3.5 h-3.5 shrink-0 border border-[#191A1C]/20 bg-transparent" />
                    <span className="text-[13px] font-semibold text-[#191A1C]/35">
                      {mod.number}
                    </span>
                  </div>

                  <div className="flex flex-col items-start gap-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                      <h3 className="h3 text-[#191A1C]/35">{mod.name}</h3>
                      <span className="px-2.5 py-1 text-[11px] font-semibold bg-black/[0.04] text-[#191A1C]/45 border border-black/[0.06]">
                        {mod.badge}
                      </span>
                      <span className="px-2.5 py-1 text-[11px] font-medium text-[#191A1C]/40 border border-black/[0.06]">
                        {mod.tierTag}
                      </span>
                    </div>
                    <p className="text-body text-[#191A1C]/45 max-w-3xl text-left">
                      {mod.tagline}
                    </p>
                  </div>

                  <div className="flex items-center shrink-0 md:justify-end">
                    <span className="text-[11px] text-[#191A1C]/35">Planned</span>
                  </div>
                </div>
              </FadeIn>
            </li>
          );
        })}
      </ol>
    </section>
  );

  return (
    <div id={id} className="w-full scroll-mt-6">
      {framed ? <CropFrame className="w-full">{content}</CropFrame> : content}
    </div>
  );
}
