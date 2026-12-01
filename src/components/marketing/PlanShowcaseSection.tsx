import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

interface PlanShowcaseSectionProps {
  heading?: React.ReactNode;
  showTryCtas?: boolean;
}

export function PlanShowcaseSection({
  heading = (
    <>
      From confusing spreadsheet
      <br />
      to clear visual cards.
    </>
  ),
  showTryCtas = false,
}: PlanShowcaseSectionProps) {
  return (
    <section className="w-full bg-[#F5F5F5] p-6 sm:p-10 md:p-14 flex flex-col gap-6 sm:gap-8">
      <div className="flex flex-col items-start gap-2 max-w-4xl">
        <h2 className="h2 text-[#191A1C]">{heading}</h2>
      </div>

      <div className="w-full grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        {/* Before */}
        <div className="bg-white border border-black/10 p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-black/60">
              Before · The usual agency spreadsheet
            </span>
            <span className="text-[11px] font-semibold px-2 py-0.5 bg-[#84CCEF]/25 text-[#173537]">
              Netto SEK stripped in browser
            </span>
          </div>

          <div className="overflow-x-auto border border-black/10 text-[11px]">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-black/[0.04] border-b border-black/10 text-black/70">
                  <th className="py-2 px-2.5">Publicist</th>
                  <th className="py-2 px-2.5">Format</th>
                  <th className="py-2 px-2.5">Mått (BxH)</th>
                  <th className="py-2 px-2.5 line-through opacity-50">Netto SEK</th>
                  <th className="py-2 px-2.5">Materialdag</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/10 text-black/80">
                <tr>
                  <td className="py-2 px-2.5">JCDecaux</td>
                  <td className="py-2 px-2.5">Eurosize</td>
                  <td className="py-2 px-2.5 text-black/40 italic">(omitted)</td>
                  <td className="py-2 px-2.5 line-through opacity-40">87 000 kr</td>
                  <td className="py-2 px-2.5">2027-02-18</td>
                </tr>
                <tr>
                  <td className="py-2 px-2.5">Dagens Nyheter</td>
                  <td className="py-2 px-2.5">Helsida</td>
                  <td className="py-2 px-2.5">248x372</td>
                  <td className="py-2 px-2.5 line-through opacity-40">59 800 kr</td>
                  <td className="py-2 px-2.5">11/2</td>
                </tr>
                <tr>
                  <td className="py-2 px-2.5">JCDecaux</td>
                  <td className="py-2 px-2.5">Stortavla</td>
                  <td className="py-2 px-2.5">4000×2000</td>
                  <td className="py-2 px-2.5 line-through opacity-40">114 000 kr</td>
                  <td className="py-2 px-2.5">15 feb</td>
                </tr>
                <tr>
                  <td className="py-2 px-2.5">Meta</td>
                  <td className="py-2 px-2.5">IG Story 9:16</td>
                  <td className="py-2 px-2.5">1080×1920</td>
                  <td className="py-2 px-2.5 line-through opacity-40">40 000 kr</td>
                  <td className="py-2 px-2.5">v.8</td>
                </tr>
              </tbody>
            </table>
          </div>

          <p className="text-[12px] text-black/65">
            Missing sizes, mixed dates, and commercial rates in one workbook. Pricing is removed
            locally on your device before anything is analyzed or shared.
          </p>
        </div>

        {/* After */}
        <div className="bg-[#173537] text-[#84CCEF] p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[#84CCEF]">
              After · Clean Finali Plan cards
            </span>
            <span className="text-[11px] font-semibold text-[#84CCEF]/80">
              Verified specs + .idml / .svg
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-stretch">
            <div className="bg-white text-[#191A1C] p-3 flex flex-col justify-between gap-2.5">
              <div className="h-1 bg-[#84CCEF] -mx-3 -mt-3" />
              <div className="h-20 bg-[#FAFAFA] border border-black/10 flex items-center justify-center p-2">
                <div className="w-8 h-12 bg-[#84CCEF]/20 border border-black/75 p-0.5 flex items-center justify-center">
                  <div className="w-full h-full border border-dashed border-[#173537]/50" />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between gap-1 text-[10px] font-bold text-black/60">
                  <span>JCDecaux · OOH</span>
                  <span className="px-1 bg-[#F7F7F7] border border-black/10 text-[#191A1C]">
                    .idml
                  </span>
                </div>
                <div className="text-[11px] font-bold leading-tight mt-0.5">Eurosize Classic</div>
                <div className="text-[10px] mt-0.5 text-[#191A1C]/75">
                  1185 × 1750 mm · +5 mm bleed
                </div>
              </div>
            </div>

            <div className="bg-white text-[#191A1C] p-3 flex flex-col justify-between gap-2.5">
              <div className="h-1 bg-[#191A1C] -mx-3 -mt-3" />
              <div className="h-20 bg-[#FAFAFA] border border-black/10 flex items-center justify-center p-2">
                <div className="w-8 h-12 bg-black/[0.04] border border-black/75 p-0.5 flex items-center justify-center">
                  <div className="w-full h-full border border-dashed border-black/45" />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between gap-1 text-[10px] font-bold text-black/60">
                  <span>Dagens Nyheter · Print</span>
                  <span className="px-1 bg-[#F7F7F7] border border-black/10 text-[#191A1C]">
                    .idml
                  </span>
                </div>
                <div className="text-[11px] font-bold leading-tight mt-0.5">Helsida 6-spalt</div>
                <div className="text-[10px] mt-0.5 text-[#191A1C]/75">
                  248 × 372 mm · 0 mm bleed
                </div>
              </div>
            </div>

            <div className="bg-white text-[#191A1C] p-3 flex flex-col justify-between gap-2.5">
              <div className="h-1 bg-[#FFFFA8] -mx-3 -mt-3" />
              <div className="h-20 bg-[#FAFAFA] border border-black/10 flex items-center justify-center p-2">
                <div className="w-7 h-12 border border-black/75 bg-[#FFFFA8]/45 flex flex-col justify-between overflow-hidden">
                  <div className="h-1.5 bg-[#7C705A]/25" />
                  <span className="text-[10px] leading-none font-bold text-center text-[#191A1C]">9:16</span>
                  <div className="h-2 bg-[#7C705A]/25" />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between gap-1 text-[10px] font-bold text-black/60">
                  <span>Meta · SoMe</span>
                  <span className="px-1 bg-[#F7F7F7] border border-black/10 text-[#191A1C]">
                    .svg
                  </span>
                </div>
                <div className="text-[11px] font-bold leading-tight mt-0.5">IG Story 9:16</div>
                <div className="text-[10px] mt-0.5 text-[#191A1C]/75">
                  1080 × 1920 px · UI safe zone
                </div>
              </div>
            </div>
          </div>

          <p className="text-[12px] text-[#84CCEF]/85">
            Missing dimensions like &ldquo;Eurosize&rdquo; are filled from our Nordic Spec Hub,
            and large billboards automatically export at 1:10 scale for InDesign.
          </p>
        </div>
      </div>

      {showTryCtas && (
        <div className="flex flex-wrap items-center gap-4 pt-1">
          <Link
            href="/plan"
            className="btn-morph bg-[#191A1C] text-white px-7 py-3 text-body font-semibold hover:bg-black cursor-pointer"
          >
            Open Finali Plan
          </Link>
          <Link
            href="/plan?demo=1"
            className="inline-flex items-center gap-1.5 text-body font-semibold text-[#191A1C] hover:underline underline-offset-4 cursor-pointer"
          >
            <span>Explore sample campaign</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      )}
    </section>
  );
}
