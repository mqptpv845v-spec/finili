import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ShieldCheck } from "lucide-react";
import { CropFrame, CropSeam } from "@/components/CropFrame";
import { SiteHeader } from "@/components/marketing/SiteHeader";
import { SiteFooter } from "@/components/marketing/SiteFooter";
import { RoadmapSuiteList } from "@/components/marketing/RoadmapSuiteList";

export const metadata: Metadata = {
  title: "Finali Plan — Coming Q1 2027",
  description:
    "Turn messy Excel media plans into clear visual format cards, a shareable link for your team, and ready-to-use InDesign templates — with budgets removed privately on your device.",
};

const CAPABILITIES = [
  {
    number: "01",
    title: "Your prices stay private",
    detail:
      "Budgets, discounts, net rates, and contact emails are removed right in your browser. Your commercial numbers never leave your computer.",
  },
  {
    number: "02",
    title: "See every format in true size",
    detail:
      "Compare a bus shelter poster next to a newspaper page and a 175 cm person, so you immediately get a feel for the scale before you start designing.",
  },
  {
    number: "03",
    title: "Ready-to-use InDesign templates",
    detail:
      "Download blank InDesign (.idml) files with the right width, height, bleed, and margins already set up. Open them and start designing straight away.",
  },
  {
    number: "04",
    title: "One link for the whole team",
    detail:
      "Send one clean link to designers, art directors, and freelancers — no login needed, and no more wondering which Excel version is the latest.",
  },
];

export default function FinaliPlanProductPage() {
  return (
    <main className="w-full min-h-screen bg-white text-[#191A1C] px-5 pt-5 pb-0 flex flex-col gap-0 overflow-x-hidden font-sans">
      {/* 1. Header */}
      <SiteHeader activePath="/products/plan" />

      <CropSeam />

      {/* 2. Product Hero */}
      <section className="w-full px-0 py-8 sm:py-12 bg-white flex flex-col items-start gap-5">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-ui font-semibold text-[#191A1C]/70 hover:text-[#191A1C] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Finali</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-mono text-[11px] font-semibold px-2.5 py-1 border border-[#191A1C]/20 text-[#191A1C]">
            Step 1 of 5
          </span>
          <span className="font-mono text-[11px] font-semibold px-2.5 py-1 bg-[#173537] text-[#84CCEF]">
            Coming Q1 2027
          </span>
          <span className="font-mono text-[11px] font-semibold px-2.5 py-1 bg-[#FFFFA8] text-[#7C705A]">
            100% free
          </span>
        </div>

        <h1 className="h1 text-[#191A1C]">Finali Plan</h1>

        <p className="text-lead text-[#191A1C]/85 max-w-4xl">
          Turn any messy Excel media plan into clean, visual format cards your whole team can
          understand in seconds. Share one simple link instead of endless spreadsheet versions, and
          export ready-to-design InDesign templates.
        </p>

        <div className="mt-2 flex flex-wrap items-center gap-4">
          <a
            href="mailto:hello@finali.ai?subject=Finali%20Plan%20Q1%20Early%20Access"
            className="btn-morph bg-[#191A1C] text-white px-8 py-3.5 text-body font-semibold hover:bg-black cursor-pointer"
          >
            Join Q1 early access
          </a>
          <Link
            href="/products/check"
            className="btn-morph border border-[#191A1C] text-[#191A1C] px-7 py-3.5 text-body font-semibold inline-flex items-center gap-2 hover:bg-[#191A1C]/5 cursor-pointer"
          >
            <span>Next: Finali Check (Q2 2027)</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      <CropSeam />

      {/* 3. Before -> After Translation Showcase */}
      <section className="w-full bg-[#F5F5F5] p-6 sm:p-10 md:p-14 flex flex-col gap-6 sm:gap-8">
        <div className="flex flex-col items-start gap-2 max-w-4xl">
          <h2 className="h2 text-[#191A1C]">
            From confusing spreadsheet
            <br />
            to clear visual cards.
          </h2>
        </div>

        <div className="w-full grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
          {/* Before */}
          <div className="bg-white border border-black/10 p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-mono font-bold text-black/60">
                Before · The usual agency spreadsheet
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] font-mono bg-[#FFFFA8] text-[#7C705A] px-2 py-0.5 font-bold">
                <ShieldCheck className="w-3 h-3" />
                <span>Prices removed on your device</span>
              </span>
            </div>

            <div className="overflow-x-auto border border-black/10 text-[11px] font-mono">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-black/[0.04] border-b border-black/10 text-black/70">
                    <th className="py-2 px-2.5">Mediehus</th>
                    <th className="py-2 px-2.5">Yta / Format</th>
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
                    <td className="py-2 px-2.5">252x365</td>
                    <td className="py-2 px-2.5 line-through opacity-40">59 800 kr</td>
                    <td className="py-2 px-2.5">11/2</td>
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
              Missing sizes, mixed languages, and confidential prices — all cleaned up
              automatically in your browser before anything is processed.
            </p>
          </div>

          {/* After */}
          <div className="bg-[#173537] text-[#84CCEF] p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-mono font-bold text-[#84CCEF]">
                After · Clean Finali Plan cards
              </span>
              <span className="text-[10px] font-mono font-bold bg-[#84CCEF] text-[#173537] px-2 py-0.5">
                True scale &amp; specs
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div className="bg-white text-black p-3 flex flex-col justify-between gap-2">
                <div className="h-1 bg-[#84CCEF] -mx-3 -mt-3" />
                <div className="h-16 bg-[#FAFAFA] border border-black/10 flex items-center justify-center p-2">
                  <div className="w-8 h-12 border border-black bg-[#84CCEF]/25 flex items-center justify-center text-[8px] font-mono font-bold">
                    1:1.48
                  </div>
                </div>
                <div>
                  <div className="text-[9px] font-bold text-black/60">JCDecaux · OOH</div>
                  <div className="text-[11px] font-bold leading-tight">Eurosize Classic</div>
                  <div className="text-[10px] font-mono mt-0.5">1185 × 1750 mm · +5 mm</div>
                </div>
              </div>

              <div className="bg-white text-black p-3 flex flex-col justify-between gap-2">
                <div className="h-1 bg-[#191A1C] -mx-3 -mt-3" />
                <div className="h-16 bg-[#FAFAFA] border border-black/10 flex items-center justify-center p-2">
                  <div className="w-7 h-10 border border-black bg-black/5 flex items-center justify-center text-[8px] font-mono font-bold">
                    1:1.45
                  </div>
                </div>
                <div>
                  <div className="text-[9px] font-bold text-black/60">DN · Print</div>
                  <div className="text-[11px] font-bold leading-tight">Full Page Tabloid</div>
                  <div className="text-[10px] font-mono mt-0.5">252 × 365 mm · 0 mm</div>
                </div>
              </div>

              <div className="bg-white text-black p-3 flex flex-col justify-between gap-2">
                <div className="h-1 bg-[#FFFFA8] -mx-3 -mt-3" />
                <div className="h-16 bg-[#FAFAFA] border border-black/10 flex items-center justify-center p-2">
                  <div className="w-6 h-11 border border-black bg-[#FFFFA8]/50 flex items-center justify-center text-[8px] font-mono font-bold">
                    9:16
                  </div>
                </div>
                <div>
                  <div className="text-[9px] font-bold text-black/60">Meta · SoMe</div>
                  <div className="text-[11px] font-bold leading-tight">IG Story 9:16</div>
                  <div className="text-[10px] font-mono mt-0.5">1080 × 1920 px</div>
                </div>
              </div>
            </div>

            <p className="text-[12px] text-[#84CCEF]/85">
              If a size is missing (like &ldquo;Eurosize&rdquo;), Finali fills in the standard
              publisher measurements and gives you a gentle heads-up if something looks off.
            </p>
          </div>
        </div>
      </section>

      <CropSeam />

      {/* 4. Capabilities Grid */}
      <section className="w-full bg-white py-8 sm:py-12 px-0 sm:px-6 md:px-10 flex flex-col gap-8">
        <div className="flex flex-col items-start gap-2 max-w-4xl">
          <h2 className="h2 text-[#191A1C]">
            Made to make life easier for PMs and designers.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {CAPABILITIES.map((cap) => (
            <div
              key={cap.number}
              className="border border-[#191A1C]/15 bg-white p-6 sm:p-8 flex flex-col gap-3"
            >
              <span className="font-mono text-[12px] font-semibold text-[#173537] bg-[#84CCEF] px-2 py-0.5 self-start">
                {cap.number}
              </span>
              <h3 className="h4 text-[#191A1C]">{cap.title}</h3>
              <p className="text-body text-[#191A1C]/80">{cap.detail}</p>
            </div>
          ))}
        </div>
      </section>

      <CropSeam />

      {/* 5. Connection to Q2 Finali Check */}
      <section className="w-full bg-[#173537] text-[#84CCEF] p-8 sm:p-12 md:p-16 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
        <div className="flex flex-col gap-3 max-w-3xl">
          <h2 className="h2 text-white">
            Ready for the next step when your artwork is done.
          </h2>
          <p className="text-body text-[#84CCEF]/90">
            Everything you organize in Finali Plan carries straight over to Finali Check in Q2
            2027 — so checking your finished PDFs takes just a few seconds.
          </p>
        </div>

        <Link
          href="/products/check"
          className="btn-morph bg-[#84CCEF] text-[#173537] px-7 py-3.5 text-body font-bold inline-flex items-center gap-2 hover:bg-white shrink-0 cursor-pointer"
        >
          <span>Read about Finali Check</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </section>

      <CropSeam />

      {/* 6. Full Suite Navigation */}
      <CropFrame className="w-full mb-8" hideTop={true}>
        <RoadmapSuiteList
          activeSlug="plan"
          id="suite"
          heading="Where Finali Plan fits in."
          intro="Finali Plan is the first of five connected tools we are launching step by step."
          surface="light"
        />
      </CropFrame>

      {/* 7. Footer */}
      <SiteFooter />
    </main>
  );
}
