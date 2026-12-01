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
  heading = "Start with Plan. Built to grow with your team.",
  intro = "Finali Plan is live in open beta today. Over time, we are expanding step by step across the campaign production chain — keeping every tool calm, sharp, and free of bloat.",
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
          const isCurrent = activeSlug === mod.slug;

          if (mod.status === "active" && mod.href) {
            return (
              <li key={mod.slug}>
                <FadeIn delay={index * 0.08} duration={0.85} y={12}>
                  <Link
                    href={mod.href}
                    aria-current={isCurrent ? "page" : undefined}
                    className={`group w-full grid grid-cols-1 md:grid-cols-[88px_1fr_auto] items-start md:items-center gap-4 md:gap-8 py-6 sm:py-7 px-3 sm:px-5 transition-colors text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#191A1C] hover:bg-[#84CCEF]/18 ${
                      isCurrent ? "bg-[#84CCEF]/14" : ""
                    }`}
                  >
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="w-3.5 h-3.5 shrink-0 bg-[#84CCEF] border border-[#173537]" />
                      <span className="text-[13px] font-semibold text-[#191A1C]">
                        {mod.number}
                      </span>
                    </div>

                    <div className="flex flex-col items-start gap-2.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                        <h3 className="h3 text-[#191A1C] group-hover:underline underline-offset-4">
                          {mod.name}
                        </h3>
                        <span className="px-2.5 py-1 text-[11px] font-semibold bg-[#173537] text-[#84CCEF]">
                          {mod.badge}
                        </span>
                      </div>
                      <p className="text-body text-[#191A1C]/80 max-w-3xl text-left">
                        {mod.tagline}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 md:justify-end">
                      {isCurrent ? (
                        <span className="text-[11px] font-semibold px-3 py-1.5 bg-[#191A1C] text-white">
                          Currently viewing
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-2 text-ui font-semibold text-[#191A1C]">
                          <span>Open Finali Plan</span>
                          <ArrowRight className="w-4 h-4" />
                        </span>
                      )}
                    </div>
                  </Link>
                </FadeIn>
              </li>
            );
          }

          // Calm upcoming item with a quiet preview link (e.g. Finali Check)
          if (mod.status === "upcoming" && mod.href) {
            return (
              <li key={mod.slug}>
                <FadeIn delay={index * 0.08} duration={0.85} y={12}>
                  <Link
                    href={mod.href}
                    aria-current={isCurrent ? "page" : undefined}
                    className={`group w-full grid grid-cols-1 md:grid-cols-[88px_1fr_auto] items-start md:items-center gap-4 md:gap-8 py-6 sm:py-7 px-3 sm:px-5 transition-colors text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#191A1C] hover:bg-[#FFADEB]/12 ${
                      isCurrent ? "bg-[#FFADEB]/14" : "bg-black/[0.015]"
                    }`}
                  >
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="w-3.5 h-3.5 shrink-0 border border-[#520037]/45 bg-[#FFADEB]/35" />
                      <span className="text-[13px] font-semibold text-[#191A1C]/60">
                        {mod.number}
                      </span>
                    </div>

                    <div className="flex flex-col items-start gap-2 min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                        <h3 className="h3 text-[#191A1C]/70 group-hover:text-[#191A1C] group-hover:underline underline-offset-4">
                          {mod.name}
                        </h3>
                        <span className="px-2.5 py-1 text-[11px] font-semibold bg-black/[0.05] text-[#191A1C]/65 border border-black/[0.08]">
                          {mod.badge}
                        </span>
                      </div>
                      <p className="text-body text-[#191A1C]/60 max-w-3xl text-left">
                        {mod.tagline}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 md:justify-end">
                      {isCurrent ? (
                        <span className="text-[11px] font-semibold px-3 py-1.5 bg-[#191A1C] text-white">
                          Currently viewing
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-ui font-medium text-[#191A1C]/60 group-hover:text-[#191A1C]">
                          <span>Preview</span>
                          <ArrowRight className="w-3.5 h-3.5" />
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
