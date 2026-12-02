import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

interface PlanShowcaseSectionProps {
  heading?: React.ReactNode;
  showTryCtas?: boolean;
}

const BEFORE_ROWS = [
  {
    pub: "JCDecaux",
    format: "Eurosize",
    size: "(omitted)",
    sizeMissing: true,
    rate: "87 000 kr",
    deadline: "2027-02-18",
  },
  {
    pub: "Dagens Nyheter",
    format: "Helsida",
    size: "248x372",
    sizeMissing: false,
    rate: "59 800 kr",
    deadline: "11/2",
  },
  {
    pub: "Bauer Media Outdoor",
    format: "Stortavla",
    size: "4000×2000",
    sizeMissing: false,
    rate: "114 000 kr",
    deadline: "15 feb",
  },
  {
    pub: "Adnami",
    format: "Kreativ 1 - Desktop Topscroll",
    size: "2560×1440",
    sizeMissing: false,
    rate: "64 500 kr",
    deadline: "6 mar",
  },
  {
    pub: "Meta",
    format: "Kreativ 1 - 9x16",
    size: "1080×1920",
    sizeMissing: false,
    rate: "40 000 kr",
    deadline: "v.8",
  },
  {
    pub: "Meta",
    format: "Kreativ 1 - 4x5",
    size: "1080×1350",
    sizeMissing: false,
    rate: "28 000 kr",
    deadline: "v.8",
  },
  {
    pub: "Dagens Industri",
    format: "Kreativ 1 - 320x320",
    size: "320×320",
    sizeMissing: false,
    rate: "19 500 kr",
    deadline: "ASAP",
  },
  {
    pub: "SvD",
    format: "Halvsida liggande",
    size: "(check spec)",
    sizeMissing: true,
    rate: "34 200 kr",
    deadline: "24/2",
  },
];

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

      <div className="w-full grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch">
        {/* Before: Tall, realistic agency spreadsheet */}
        <div className="bg-white border border-black/10 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="flex flex-col gap-5 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12px] font-bold text-[#191A1C]/65">
                Before · The usual agency spreadsheet
              </span>
              <span className="text-[11px] font-semibold px-2.5 py-1 bg-[#84CCEF]/30 text-[#173537]">
                Netto SEK stripped in browser
              </span>
            </div>

            <div className="border border-black/12 flex flex-col flex-1 justify-between bg-white">
              {/* Mock spreadsheet file header */}
              <div className="px-3.5 py-2.5 bg-[#F5F5F5] border-b border-black/10 flex items-center justify-between gap-3 text-[11px] text-[#191A1C]/60">
                <span className="font-semibold text-[#191A1C] truncate">
                  MediaPlan_Spring_2027_FINAL_v4_rev2.xlsx
                </span>
                <span className="shrink-0">4 sheets · 77 rows</span>
              </div>

              <div className="overflow-x-auto text-[12px] flex-1">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-black/[0.03] border-b border-black/10 text-[#191A1C]/65">
                      <th className="py-3 px-3 font-semibold">Publicist</th>
                      <th className="py-3 px-3 font-semibold">Format</th>
                      <th className="py-3 px-3 font-semibold">Mått (BxH)</th>
                      <th className="py-3 px-3 font-semibold line-through opacity-50">Netto SEK</th>
                      <th className="py-3 px-3 font-semibold">Materialdag</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.08] text-[#191A1C]/85">
                    {BEFORE_ROWS.map((row) => (
                      <tr key={`${row.pub}-${row.format}`}>
                        <td className="py-3.5 px-3 whitespace-nowrap">{row.pub}</td>
                        <td className="py-3.5 px-3">{row.format}</td>
                        <td
                          className={`py-3.5 px-3 whitespace-nowrap ${
                            row.sizeMissing ? "text-[#191A1C]/40 italic" : ""
                          }`}
                        >
                          {row.size}
                        </td>
                        <td className="py-3.5 px-3 line-through opacity-40 whitespace-nowrap tabular-nums">
                          {row.rate}
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">{row.deadline}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mock Excel sheet tabs */}
              <div className="px-3 py-2 bg-[#F5F5F5] border-t border-black/10 flex items-center gap-2 text-[11px] text-[#191A1C]/55 overflow-x-auto">
                <span className="px-2.5 py-1 bg-white border border-black/12 font-semibold text-[#191A1C]">
                  Print &amp; OOH
                </span>
                <span className="px-2 py-1">Display</span>
                <span className="px-2 py-1">Social Media</span>
                <span className="px-2 py-1 line-through opacity-50">Budget</span>
              </div>
            </div>
          </div>

          <p className="text-[13px] text-[#191A1C]/65 leading-relaxed">
            Missing dimensions, inconsistent dates, and confidential media rates mixed in one
            workbook. Budgets and personal contacts stay in your browser and never leave your
            device.
          </p>
        </div>

        {/* After: Tall, unmistakable Finali Plan workspace preview */}
        <div className="bg-[#173537] text-[#84CCEF] p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="flex flex-col gap-5 flex-1">
            {/* Top label + workspace nav bar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-[12px] font-bold text-[#84CCEF]">
                After · One clear Finali Plan workspace
              </span>
              <div className="inline-flex items-center gap-1 bg-white/10 p-1 text-[11px] font-semibold">
                <span className="px-2.5 py-1 text-[#84CCEF]/75">List</span>
                <span className="px-2.5 py-1 bg-white text-[#191A1C]">Cards</span>
                <span className="px-2.5 py-1 text-[#84CCEF]/75">Calendar</span>
                <span className="px-2.5 py-1 text-[#84CCEF]/75">Notes</span>
              </div>
            </div>

            {/* Channel filter strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-white/10 text-[11px]">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="px-2.5 py-1 bg-white text-[#191A1C] font-semibold">All 23</span>
                <span className="px-2.5 py-1 bg-white/10 text-white/85">Print 3</span>
                <span className="px-2.5 py-1 bg-white/10 text-white/85">OOH 5</span>
                <span className="px-2.5 py-1 bg-white/10 text-white/85">Display 10</span>
                <span className="px-2.5 py-1 bg-white/10 text-white/85">SoMe 5</span>
              </div>
              <span className="text-[#84CCEF]/75 font-medium">By creative · Unique sizes</span>
            </div>

            {/* 2x2 Large, readable format cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1">
              {/* Card 1: OOH Eurosize (mm + bleed) */}
              <div className="bg-white text-[#191A1C] p-4 flex flex-col justify-between gap-3">
                <div className="h-1 bg-[#84CCEF] -mx-4 -mt-4" />
                <div
                  className="w-full bg-[#F5F5F5] border border-black/[0.06] flex items-center justify-center p-3"
                  style={{ height: 148 }}
                >
                  <div
                    className="bg-[#FFADEB]/15 border border-dashed border-[#520037]/45 p-1 flex items-center justify-center"
                    style={{ width: 84, height: 118 }}
                  >
                    <div className="w-full h-full bg-[#84CCEF]/25 border border-[#173537]/65" />
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#191A1C]/55">
                      JCDecaux · OOH
                    </span>
                    <span className="px-1.5 py-0.5 text-[10px] font-bold bg-[#84CCEF]/35 text-[#173537] border border-[#173537]/20">
                      Ready
                    </span>
                  </div>
                  <div className="text-[14px] font-bold leading-snug">Eurosize Classic</div>
                  <div className="flex items-center justify-between text-[12px] text-[#191A1C]/75 pt-1 border-t border-black/[0.06] mt-1">
                    <span>1185 × 1750 mm · +5 mm</span>
                    <span className="text-[11px] text-[#191A1C]/55">18 Feb</span>
                  </div>
                </div>
              </div>

              {/* Card 2: Print Helsida (mm + Needs info status) */}
              <div className="bg-white text-[#191A1C] p-4 flex flex-col justify-between gap-3">
                <div className="h-1 bg-[#191A1C] -mx-4 -mt-4" />
                <div
                  className="w-full bg-[#F5F5F5] border border-black/[0.06] flex items-center justify-center p-3"
                  style={{ height: 148 }}
                >
                  <div
                    className="bg-black/[0.05] border border-black/75 p-1.5 flex items-center justify-center"
                    style={{ width: 78, height: 116 }}
                  >
                    <div className="w-full h-full border border-dashed border-black/40" />
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#191A1C]/55">
                      Dagens Nyheter · Print
                    </span>
                    <span className="px-1.5 py-0.5 text-[10px] font-bold bg-[#FFADEB]/60 text-[#520037] border border-[#520037]/30">
                      Needs info
                    </span>
                  </div>
                  <div className="text-[14px] font-bold leading-snug">Helsida 6-spalt</div>
                  <div className="flex items-center justify-between text-[12px] text-[#191A1C]/75 pt-1 border-t border-black/[0.06] mt-1">
                    <span>248 × 372 mm · 0 mm</span>
                    <span className="text-[11px] text-[#191A1C]/55">11 Feb</span>
                  </div>
                </div>
              </div>

              {/* Card 3: Display High-Impact (clean digital canvas, no bleed, no aspect ratio) */}
              <div className="bg-white text-[#191A1C] p-4 flex flex-col justify-between gap-3">
                <div className="h-1 bg-[#FFADEB] -mx-4 -mt-4" />
                <div
                  className="w-full bg-[#F5F5F5] border border-black/[0.06] flex items-center justify-center p-3"
                  style={{ height: 148 }}
                >
                  <div
                    className="bg-[#FFADEB]/25 border border-[#520037]/50"
                    style={{ width: 176, height: 99 }}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#191A1C]/55">
                      Adnami · High-Impact
                    </span>
                    <span className="px-1.5 py-0.5 text-[10px] font-bold bg-[#FFFFA8]/80 text-[#4A4232] border border-[#7C705A]/30">
                      In progress
                    </span>
                  </div>
                  <div className="text-[14px] font-bold leading-snug">Desktop Topscroll</div>
                  <div className="flex items-center justify-between text-[12px] text-[#191A1C]/75 pt-1 border-t border-black/[0.06] mt-1">
                    <span>2560 × 1440 px</span>
                    <span className="text-[11px] text-[#191A1C]/55">6 Mar</span>
                  </div>
                </div>
              </div>

              {/* Card 4: Meta SoMe (9:16 with safe zones) */}
              <div className="bg-white text-[#191A1C] p-4 flex flex-col justify-between gap-3">
                <div className="h-1 bg-[#FFFFA8] -mx-4 -mt-4" />
                <div
                  className="w-full bg-[#F5F5F5] border border-black/[0.06] flex items-center justify-center p-3"
                  style={{ height: 148 }}
                >
                  <div
                    className="border border-[#7C705A]/75 bg-[#FFFFA8]/45 flex flex-col justify-between overflow-hidden"
                    style={{ width: 66, height: 118 }}
                  >
                    <div className="h-3.5 bg-[#7C705A]/25" />
                    <span className="text-[11px] leading-none font-bold text-center text-[#191A1C]">
                      9:16
                    </span>
                    <div className="h-5 bg-[#7C705A]/25" />
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#191A1C]/55">Meta · SoMe</span>
                    <span className="px-1.5 py-0.5 text-[10px] font-bold bg-[#A7F3CF]/55 text-[#0E3B2A] border border-[#149B63]/30">
                      Delivered
                    </span>
                  </div>
                  <div className="text-[14px] font-bold leading-snug">IG Story 9:16</div>
                  <div className="flex items-center justify-between text-[12px] text-[#191A1C]/75 pt-1 border-t border-black/[0.06] mt-1">
                    <span>1080 × 1920 px · 9:16</span>
                    <span className="text-[11px] text-[#191A1C]/55">19 Feb</span>
                  </div>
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
