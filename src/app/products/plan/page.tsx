import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { CropFrame, CropSeam } from "@/components/CropFrame";
import { SiteHeader } from "@/components/marketing/SiteHeader";
import { SiteFooter } from "@/components/marketing/SiteFooter";
import { RoadmapSuiteList } from "@/components/marketing/RoadmapSuiteList";
import { PlanShowcaseSection } from "@/components/marketing/PlanShowcaseSection";

export const metadata: Metadata = {
  title: "Finali Plan",
  description:
    "Turn messy Excel media plans into clear visual format cards, verified Nordic publisher specs, blank InDesign templates, and one shareable link for your team — with budgets removed privately on your device.",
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
    title: "Verified specs & fewer master files",
    detail:
      "Cross-checks dimensions, bleed, and color profiles against Nordic publisher rules, flags typos early, and groups identical sizes so designers only build what is needed.",
  },
  {
    number: "03",
    title: "Ready-to-use InDesign & digital templates",
    detail:
      "Download blank InDesign (.idml) files with trim, bleed, safe margins, and automatic 1:10 scaling for large outdoor formats — plus SVG artboards for digital placements.",
  },
  {
    number: "04",
    title: "One link for the whole team",
    detail:
      "Send one clean link to designers, art directors, and freelancers. No login needed, and no more wondering which Excel version is the latest.",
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

        <span className="text-[11.5px] font-semibold px-2.5 py-1 bg-[#84CCEF]/30 text-[#173537]">
          Open beta · No login required
        </span>

        <h1 className="h1 text-[#191A1C]">Finali Plan</h1>

        <p className="text-lead text-[#191A1C]/85 max-w-4xl">
          Turn any messy Excel media plan or pasted sheet into clean, visual format cards your whole
          team can understand in seconds. Share one simple link instead of endless spreadsheet
          versions, and export ready-to-design InDesign templates.
        </p>

        <div className="mt-2 flex flex-wrap items-center gap-4">
          <Link
            href="/plan"
            className="btn-morph bg-[#191A1C] text-white px-8 py-3.5 text-body font-semibold hover:bg-black cursor-pointer"
          >
            Open Finali Plan
          </Link>
          <Link
            href="/plan?demo=1"
            className="btn-morph border border-[#191A1C] text-[#191A1C] px-7 py-3.5 text-body font-semibold hover:bg-[#191A1C]/5 cursor-pointer"
          >
            Try sample campaign
          </Link>
        </div>
      </section>

      <CropSeam />

      {/* 3. Before -> After Translation Showcase */}
      <PlanShowcaseSection />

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
              <span className="text-[12px] font-semibold text-[#173537] bg-[#84CCEF] px-2 py-0.5 self-start">
                {cap.number}
              </span>
              <h3 className="h4 text-[#191A1C]">{cap.title}</h3>
              <p className="text-body text-[#191A1C]/80">{cap.detail}</p>
            </div>
          ))}
        </div>
      </section>

      <CropSeam />

      {/* 5. Direct Launch CTA */}
      <section className="w-full bg-[#173537] text-[#84CCEF] p-8 sm:p-12 md:p-16 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
        <div className="flex flex-col gap-3 max-w-3xl">
          <h2 className="h2 text-white">Try it on your next media plan.</h2>
          <p className="text-body text-[#84CCEF]/90">
            Drop an .xlsx, .numbers, or .csv file — or paste rows directly from Google Sheets.
            Pricing never leaves your browser, and no account is required.
          </p>
        </div>

        <Link
          href="/plan"
          className="btn-morph bg-[#84CCEF] text-[#173537] px-7 py-3.5 text-body font-bold inline-flex items-center gap-2 hover:bg-white shrink-0 cursor-pointer"
        >
          <span>Open Finali Plan</span>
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
          intro="Finali Plan is live in open beta today — the first step in a calm production workflow for agencies."
          surface="light"
        />
      </CropFrame>

      {/* 7. Footer */}
      <SiteFooter />
    </main>
  );
}
