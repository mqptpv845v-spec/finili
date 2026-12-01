import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2, XCircle } from "lucide-react";
import { CropFrame, CropSeam } from "@/components/CropFrame";
import { SiteHeader } from "@/components/marketing/SiteHeader";
import { SiteFooter } from "@/components/marketing/SiteFooter";
import { RoadmapSuiteList } from "@/components/marketing/RoadmapSuiteList";

export const metadata: Metadata = {
  title: "Finali Check · Up next",
  description:
    "Up next in the Finali suite: calm PDF preflight built to verify finished artwork against your Finali Plan specifications.",
};

const VALIDATIONS = [
  {
    number: "01",
    title: "Right size & bleed",
    detail:
      "Will verify that trim size, bleed, and safe margins match every format in your media plan down to the millimeter.",
  },
  {
    number: "02",
    title: "Right print colors",
    detail:
      "Will spot RGB images and ink-coverage problems early before a file goes to press.",
  },
  {
    number: "03",
    title: "Sharp images & embedded fonts",
    detail:
      "Will catch low-resolution images or missing fonts before printers reject a delivery.",
  },
  {
    number: "04",
    title: "Connected to Finali Plan",
    detail:
      "Will inherit the verified Nordic & European publisher specifications already organized in Finali Plan.",
  },
];

export default function FinaliCheckProductPage() {
  return (
    <main className="w-full min-h-screen bg-white text-[#191A1C] px-5 pt-5 pb-0 flex flex-col gap-0 overflow-x-hidden font-sans">
      <SiteHeader activePath="/products/check" />

      <CropSeam />

      {/* Hero */}
      <section className="w-full px-0 py-8 sm:py-12 bg-white flex flex-col items-start gap-5">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-ui font-semibold text-[#191A1C]/70 hover:text-[#191A1C] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Finali</span>
        </Link>

        <span className="text-[11.5px] font-semibold px-2.5 py-1 bg-[#FFADEB]/35 text-[#520037]">
          Up next in the Finali suite
        </span>

        <h1 className="h1 text-[#191A1C]">Finali Check</h1>

        <p className="text-lead text-[#191A1C]/85 max-w-4xl">
          Up next after Finali Plan: calm, plain-language PDF preflight connected directly to your
          media plan — catching bleed, color profile, resolution, and size issues before files go
          to print.
        </p>

        <div className="mt-2 flex flex-wrap items-center gap-4">
          <Link
            href="/plan"
            className="btn-morph bg-[#191A1C] text-white px-8 py-3.5 text-body font-semibold hover:bg-black inline-flex items-center gap-2 cursor-pointer"
          >
            <span>Open Finali Plan</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <a
            href="mailto:hello@finali.ai?subject=Finali%20Check%20Updates"
            className="btn-morph border border-[#191A1C] text-[#191A1C] px-7 py-3.5 text-body font-semibold hover:bg-[#191A1C]/5 cursor-pointer"
          >
            Say hello
          </a>
        </div>
      </section>

      <CropSeam />

      {/* Preview Showcase */}
      <section className="w-full bg-[#F5F5F5] p-6 sm:p-10 md:p-14 flex flex-col gap-6 sm:gap-8">
        <div className="flex flex-col items-start gap-2 max-w-4xl">
          <h2 className="h2 text-[#191A1C]">
            Planned concept.
            <br />
            Know it&apos;s ready before you send.
          </h2>
        </div>

        <div className="w-full grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
          <div className="bg-white border border-[#191A1C]/15 p-5 sm:p-7 flex flex-col justify-between gap-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-black/10">
              <div>
                <span className="text-[10px] text-black/55 block">
                  Dagens Nyheter · Print tabloid
                </span>
                <span className="text-[13px] font-bold text-[#191A1C]">
                  DN_Helsida_Campaign_v3.pdf
                </span>
              </div>
              <span className="px-3 py-1 bg-emerald-700 text-white text-[11px] font-bold">
                Green · Ready to send
              </span>
            </div>

            <ul className="flex flex-col gap-2.5 text-[12px]">
              <li className="flex items-center justify-between gap-2 text-emerald-900">
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
                  <span>Size matches 248 × 372 mm</span>
                </span>
                <span className="font-bold">Good</span>
              </li>
              <li className="flex items-center justify-between gap-2 text-emerald-900">
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
                  <span>Bleed is 0 mm (as required for newsprint)</span>
                </span>
                <span className="font-bold">Good</span>
              </li>
              <li className="flex items-center justify-between gap-2 text-emerald-900">
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
                  <span>Colors match the newspaper</span>
                </span>
                <span className="font-bold">Good</span>
              </li>
              <li className="flex items-center justify-between gap-2 text-emerald-900">
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
                  <span>Images are sharp enough to print, and fonts are included</span>
                </span>
                <span className="font-bold">Good</span>
              </li>
            </ul>

            <div className="pt-3 border-t border-black/10 text-[12px] text-black/65">
              Checked against Dagens Nyheter print guidelines.
            </div>
          </div>

          <div className="bg-[#520037] text-[#FFADEB] p-5 sm:p-7 flex flex-col justify-between gap-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#FFADEB]/20">
              <div>
                <span className="text-[10px] text-[#FFADEB]/75 block">
                  JCDecaux · Eurosize Classic (1185 × 1750 mm)
                </span>
                <span className="text-[13px] font-bold text-white">
                  OOH_Eurosize_Final.pdf
                </span>
              </div>
              <span className="px-3 py-1 bg-[#FFADEB] text-[#520037] text-[11px] font-bold">
                Red · 2 small things to fix
              </span>
            </div>

            <ul className="flex flex-col gap-2.5 text-[12px]">
              <li className="flex items-center justify-between gap-2 text-[#FFADEB]/85">
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-[#84CCEF]" />
                  <span>Size matches 1185 × 1750 mm</span>
                </span>
                <span className="font-bold text-[#84CCEF]">Good</span>
              </li>
              <li className="flex items-center justify-between gap-2 text-white">
                <span className="inline-flex items-center gap-2">
                  <XCircle className="w-4 h-4 shrink-0 text-[#FFFFA8]" />
                  <span>Missing 5 mm bleed along the bottom edge</span>
                </span>
                <span className="font-bold text-[#FFFFA8]">Fix</span>
              </li>
              <li className="flex items-center justify-between gap-2 text-white">
                <span className="inline-flex items-center gap-2">
                  <XCircle className="w-4 h-4 shrink-0 text-[#FFFFA8]" />
                  <span>One image is still in RGB (needs CMYK)</span>
                </span>
                <span className="font-bold text-[#FFFFA8]">Fix</span>
              </li>
              <li className="flex items-center justify-between gap-2 text-[#FFADEB]/85">
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-[#84CCEF]" />
                  <span>Image resolution (300 dpi) looks sharp</span>
                </span>
                <span className="font-bold text-[#84CCEF]">Good</span>
              </li>
            </ul>

            <div className="pt-3 border-t border-[#FFADEB]/20 text-[12px] text-[#FFADEB]/85">
              Plain-language pointers so fixes happen before press.
            </div>
          </div>
        </div>
      </section>

      <CropSeam />

      {/* Capabilities */}
      <section className="w-full bg-white py-8 sm:py-12 px-0 sm:px-6 md:px-10 flex flex-col gap-8">
        <div className="flex flex-col items-start gap-2 max-w-4xl">
          <h2 className="h2 text-[#191A1C]">What Finali Check will cover.</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {VALIDATIONS.map((item) => (
            <div
              key={item.number}
              className="border border-[#191A1C]/15 bg-white p-6 sm:p-8 flex flex-col gap-3"
            >
              <span className="text-[12px] font-semibold text-[#520037] bg-[#FFADEB] px-2 py-0.5 self-start">
                {item.number}
              </span>
              <h3 className="h4 text-[#191A1C]">{item.title}</h3>
              <p className="text-body text-[#191A1C]/80">{item.detail}</p>
            </div>
          ))}
        </div>
      </section>

      <CropSeam />

      {/* Suite Navigation */}
      <CropFrame className="w-full mb-8" hideTop={true}>
        <RoadmapSuiteList
          activeSlug="check"
          id="suite"
          heading="Where Finali Check fits in."
          intro="Finali Plan is live today. Finali Check will build directly on the specs you organize there."
          surface="light"
        />
      </CropFrame>

      <SiteFooter />
    </main>
  );
}
