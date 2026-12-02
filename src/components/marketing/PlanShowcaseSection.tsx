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
      to clear production plan.
    </>
  ),
  showTryCtas = false,
}: PlanShowcaseSectionProps) {
  return (
    <section className="w-full bg-[#F5F5F5] px-6 py-12 sm:px-10 sm:py-16 md:px-14 md:py-24 flex flex-col gap-8 sm:gap-12">
      <div className="flex flex-col items-start gap-4 max-w-3xl">
        <h2 className="h2 text-[#191A1C]">{heading}</h2>
        <p className="text-[16px] sm:text-[18px] text-[#191A1C]/75 leading-relaxed">
          Drop any messy agency Excel sheet. Finali strips out commercial rates in your browser,
          fills in missing publisher specs, and gives your whole team one clean list, visual cards,
          and a shared deadline calendar.
        </p>
      </div>

      <div className="w-full grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Before */}
        <div className="bg-white border border-black/10 p-6 sm:p-8 flex flex-col justify-between gap-6 min-h-[420px] sm:min-h-[480px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[12px] font-bold text-black/65">
              Before · The usual agency spreadsheet
            </span>
            <span className="text-[11px] font-semibold px-2.5 py-1 bg-[#84CCEF]/25 text-[#173537]">
              Netto SEK stripped locally
            </span>
          </div>

          <div className="overflow-x-auto border border-black/10 text-[12px]">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-black/[0.04] border-b border-black/10 text-black/70">
                  <th className="py-3 px-3">Publicist</th>
                  <th className="py-3 px-3">Format</th>
                  <th className="py-3 px-3">Mått (BxH)</th>
                  <th className="py-3 px-3 line-through opacity-50">Netto SEK</th>
                  <th className="py-3 px-3">Materialdag</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/10 text-black/80">
                <tr>
                  <td className="py-3 px-3">JCDecaux</td>
                  <td className="py-3 px-3">Eurosize</td>
                  <td className="py-3 px-3 text-black/40 italic">(omitted)</td>
                  <td className="py-3 px-3 line-through opacity-40">87 000 kr</td>
                  <td className="py-3 px-3">2027-02-18</td>
                </tr>
                <tr>
                  <td className="py-3 px-3">Dagens Nyheter</td>
                  <td className="py-3 px-3">Helsida</td>
                  <td className="py-3 px-3">248x372</td>
                  <td className="py-3 px-3 line-through opacity-40">59 800 kr</td>
                  <td className="py-3 px-3">11/2</td>
                </tr>
                <tr>
                  <td className="py-3 px-3">Bauer Media Outdoor</td>
                  <td className="py-3 px-3">Stortavla</td>
                  <td className="py-3 px-3">4000×2000</td>
                  <td className="py-3 px-3 line-through opacity-40">114 000 kr</td>
                  <td className="py-3 px-3">15 feb</td>
                </tr>
                <tr>
                  <td className="py-3 px-3">Meta</td>
                  <td className="py-3 px-3">Kreativ 1 - 9x16</td>
                  <td className="py-3 px-3">1080×1920</td>
                  <td className="py-3 px-3 line-through opacity-40">40 000 kr</td>
                  <td className="py-3 px-3">v.8</td>
                </tr>
                <tr>
                  <td className="py-3 px-3">Adnami</td>
                  <td className="py-3 px-3">Kreativ 1 - Topscroll</td>
                  <td className="py-3 px-3">2560×1440</td>
                  <td className="py-3 px-3 line-through opacity-40">64 500 kr</td>
                  <td className="py-3 px-3">6 mar</td>
                </tr>
              </tbody>
            </table>
          </div>

          <p className="text-[13px] text-black/65 leading-relaxed">
            Missing dimensions, inconsistent dates, and confidential media rates mixed in one
            workbook. Pricing and personal contacts stay in your browser and never leave your
            device.
          </p>
        </div>

        {/* After */}
        <div className="bg-[#173537] text-[#84CCEF] p-6 sm:p-8 flex flex-col justify-between gap-6 min-h-[420px] sm:min-h-[480px]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-[12px] font-bold text-[#84CCEF]">
              After · One clear Finali Plan workspace
            </span>
            <div className="inline-flex items-center gap-1 bg-white/10 p-0.5 text-[11px] font-semibold">
              <span className="px-2 py-0.5 text-[#84CCEF]/75">List</span>
              <span className="px-2 py-0.5 bg-white text-[#191A1C]">Cards</span>
              <span className="px-2 py-0.5 text-[#84CCEF]/75">Calendar</span>
              <span className="px-2 py-0.5 text-[#84CCEF]/75">Notes</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-stretch flex-1">
            <div className="bg-white text-[#191A1C] p-4 flex flex-col justify-between gap-4">
              <div className="h-1 bg-[#84CCEF] -mx-4 -mt-4" />
              <div className="h-32 bg-[#F7F7F7] border border-black/[0.06] flex items-center justify-center p-3">
                <div className="w-16 h-24 bg-[#84CCEF]/25 border border-[#173537]/75 p-1 flex items-center justify-center">
                  <div className="w-full h-full border border-dashed border-[#173537]/50" />
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-black/55">
                  <span>JCDecaux</span>
                  <span className="px-1.5 py-0.5 text-[10px] font-bold bg-[#84CCEF]/35 text-[#173537]">
                    Ready
                  </span>
                </div>
                <div className="text-[14px] font-bold leading-snug">Eurosize Classic</div>
                <div className="text-[12px] text-[#191A1C]/75">1185 × 1750 mm · +5 mm</div>
                <div className="text-[11px] text-[#191A1C]/50 pt-2 mt-1 border-t border-black/[0.06]">
                  18 Feb
                </div>
              </div>
            </div>

            <div className="bg-white text-[#191A1C] p-4 flex flex-col justify-between gap-4">
              <div className="h-1 bg-[#191A1C] -mx-4 -mt-4" />
              <div className="h-32 bg-[#F7F7F7] border border-black/[0.06] flex items-center justify-center p-3">
                <div className="w-16 h-24 bg-black/[0.04] border border-black/75 p-1 flex items-center justify-center">
                  <div className="w-full h-full border border-dashed border-black/45" />
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-black/55">
                  <span>Dagens Nyheter</span>
                  <span className="px-1.5 py-0.5 text-[10px] font-bold bg-[#FFADEB]/60 text-[#520037]">
                    Needs info
                  </span>
                </div>
                <div className="text-[14px] font-bold leading-snug">Helsida 6-spalt</div>
                <div className="text-[12px] text-[#191A1C]/75">248 × 372 mm · 0 mm</div>
                <div className="text-[11px] text-[#191A1C]/50 pt-2 mt-1 border-t border-black/[0.06]">
                  11 Feb
                </div>
              </div>
            </div>

            <div className="bg-white text-[#191A1C] p-4 flex flex-col justify-between gap-4">
              <div className="h-1 bg-[#FFFFA8] -mx-4 -mt-4" />
              <div className="h-32 bg-[#F7F7F7] border border-black/[0.06] flex items-center justify-center p-3">
                <div className="w-14 h-24 border border-black/75 bg-[#FFFFA8]/45 flex flex-col justify-between overflow-hidden">
                  <div className="h-3 bg-[#7C705A]/25" />
                  <span className="text-[11px] leading-none font-bold text-center text-[#191A1C]">
                    9:16
                  </span>
                  <div className="h-4 bg-[#7C705A]/25" />
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-black/55">
                  <span>Meta</span>
                  <span className="px-1.5 py-0.5 text-[10px] font-bold bg-[#FFFFA8]/80 text-[#4A4232]">
                    In progress
                  </span>
                </div>
                <div className="text-[14px] font-bold leading-snug">IG Story 9:16</div>
                <div className="text-[12px] text-[#191A1C]/75">1080 × 1920 px · 9:16</div>
                <div className="text-[11px] text-[#191A1C]/50 pt-2 mt-1 border-t border-black/[0.06]">
                  19 Feb
                </div>
              </div>
            </div>
          </div>

          <p className="text-[13px] text-[#84CCEF]/85 leading-relaxed">
            Every format gets verified dimensions, bleed and safe zones, production statuses, and
            one shareable link for designers, producers, and clients.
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
