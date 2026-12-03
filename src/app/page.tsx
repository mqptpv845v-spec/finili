import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CropFrame, CropSeam } from "@/components/CropFrame";
import { SiteHeader } from "@/components/marketing/SiteHeader";
import { SiteFooter } from "@/components/marketing/SiteFooter";
import { RoadmapSuiteList } from "@/components/marketing/RoadmapSuiteList";
import { PlanShowcaseSection } from "@/components/marketing/PlanShowcaseSection";
import { FadeIn } from "@/components/marketing/FadeIn";

export default function Home() {
  return (
    <main className="w-full min-h-screen bg-white text-[#191A1C] px-5 pt-5 pb-0 flex flex-col gap-0 overflow-x-hidden font-sans">
      {/* 1. Global Header */}
      <SiteHeader activePath="/" />

      <CropSeam />

      {/* 2. Hero Section */}
      <section className="w-full px-0 py-10 sm:py-14 bg-white flex flex-col items-start justify-start">
        <FadeIn immediate delay={0.02} duration={0.75} y={10}>
          <span className="inline-block text-[12px] font-semibold px-2.5 py-1 bg-[#84CCEF]/30 text-[#173537] mb-4 sm:mb-5">
            Finali Plan · Open beta
          </span>
        </FadeIn>

        <FadeIn immediate delay={0.08} duration={0.95} y={16} className="w-full">
          <h1 className="w-full text-[#191A1C] max-w-full">
            One messy media plan.
            <br />
            One clear production handoff.
          </h1>
        </FadeIn>

        <div className="h-5 sm:h-7" />

        <FadeIn immediate delay={0.22} duration={0.95} y={14}>
          <p className="text-lead text-[#191A1C]/85 max-w-4xl">
            Finali turns agency spreadsheets into one shared production plan, with visual format
            cards, deadlines and available publisher specs. Missing or uncertain details are
            flagged for review.
          </p>
        </FadeIn>

        <FadeIn immediate delay={0.36} duration={0.95} y={12}>
          <div className="mt-6 sm:mt-8 flex flex-wrap items-center gap-4">
            <Link
              href="/plan"
              className="btn-morph bg-[#191A1C] text-white px-8 sm:px-9 py-3.5 text-body font-semibold hover:bg-black cursor-pointer"
            >
              Open Finali Plan
            </Link>
            <Link
              href="/plan?demo=1"
              className="btn-morph border border-[#191A1C] text-[#191A1C] px-8 sm:px-9 py-3.5 text-body font-semibold hover:bg-[#191A1C]/5 cursor-pointer"
            >
              Try the sample campaign
            </Link>
            <Link
              href="/products/plan"
              className="inline-flex items-center gap-1.5 text-body font-semibold text-[#191A1C]/75 hover:text-[#191A1C] px-2 py-2 cursor-pointer"
            >
              <span>How it works</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </FadeIn>
      </section>

      <CropSeam />

      {/* 3. Immediate Visual Proof: Spreadsheet -> Finali Plan Cards */}
      <FadeIn duration={0.95} y={16} className="w-full">
        <PlanShowcaseSection showTryCtas />
      </FadeIn>

      <CropSeam />

      {/* 4. Plain-language data handling and AI disclosure */}
      <FadeIn duration={0.9} y={14} className="w-full">
        <section
          aria-labelledby="data-handling-heading"
          className="w-full bg-white px-0 py-10 sm:py-14 flex flex-col gap-4"
        >
          <h2 id="data-handling-heading" className="h4 text-[#191A1C]">
            How your workbook is handled
          </h2>
          <p className="text-body text-[#191A1C]/80 max-w-4xl">
            Finali parses your workbook in your browser and removes or redacts budgets, rates,
            personal emails and phone numbers. When AI analysis is used, only the sanitized
            content is sent to help interpret the layout, format names and delivery notes. AI
            suggestions are checked against the locally parsed rows, and uncertain spec matches
            are flagged for review. When you create a shared link, the production plan is stored
            so others can open it.
          </p>
        </section>
      </FadeIn>

      <CropSeam />

      {/* 5. Editorial Brand Grid (4x2 Unified Halftone Backdrop with Solid Color Blocks) */}
      <FadeIn duration={1.0} y={16} className="w-full">
        <section id="about" className="relative w-full overflow-hidden bg-white scroll-mt-6">
          <div className="absolute inset-0 z-0">
            <Image
              src="/halftone-2.jpg"
              alt="Continuous halftone alpine landscape backdrop"
              fill
              unoptimized
              className="object-cover object-[50%_58%]"
            />
          </div>

          <div className="relative z-10 w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-0">
            {/* Tile 1: Transparent Window */}
            <div className="h-40 sm:h-auto sm:aspect-square w-full" />

            {/* Tile 2: Solid Plum */}
            <FadeIn
              delay={0.08}
              duration={0.9}
              y={12}
              className="h-16 sm:h-auto sm:aspect-square w-full"
            >
              <div className="w-full h-full bg-[#520037]" />
            </FadeIn>

            {/* Tile 3: Bright Magenta / Pink */}
            <FadeIn delay={0.16} duration={0.9} y={12} className="aspect-square w-full">
              <div className="w-full h-full bg-[#FFADEB] text-[#520037] p-5 flex flex-col justify-between overflow-hidden">
                <span className="text-[clamp(0.85rem,1.05vw,1.25rem)] font-bold text-[#520037]">
                  What we do
                </span>
                <p className="text-[clamp(1.45rem,2.4vw,3.1rem)] font-bold leading-[1.05] tracking-tight">
                  We turn messy spreadsheets into clear visual production plans, with the sizes,
                  deadlines and production details your team needs.
                </p>
              </div>
            </FadeIn>

            {/* Tile 4: Sky Cyan */}
            <FadeIn delay={0.24} duration={0.9} y={12} className="aspect-square w-full">
              <div className="w-full h-full bg-[#84CCEF] text-[#173537] p-5 flex flex-col justify-between overflow-hidden">
                <span className="text-[clamp(0.85rem,1.05vw,1.25rem)] font-bold text-[#173537]">
                  Why Finali?
                </span>
                <div className="flex flex-col gap-2.5">
                  <h4 className="text-[clamp(1rem,1.3vw,1.6rem)] font-bold leading-snug tracking-tight">
                    A clearer handoff from media to design.
                  </h4>
                  <p className="text-[clamp(0.75rem,0.92vw,1.1rem)] font-normal leading-[1.38]">
                    Media plans are made in spreadsheets. Campaigns are built in design tools.
                    Finali keeps the production details together in between, so everyone can see
                    what is ready and what still needs checking.
                  </p>
                </div>
              </div>
            </FadeIn>

            {/* Tile 5: Taupe / Brown */}
            <FadeIn delay={0.32} duration={0.9} y={12} className="aspect-square w-full">
              <div className="w-full h-full bg-[#7C705A] text-[#FFFFA8] p-5 flex flex-col justify-between overflow-hidden">
                <span className="text-[clamp(0.85rem,1.05vw,1.25rem)] font-bold text-[#FFFFA8]">
                  Who we are
                </span>
                <p className="text-[clamp(0.85rem,1.05vw,1.25rem)] font-normal leading-relaxed text-[#FFFFA8]">
                  We are designers and builders who have spent years inside agencies. We know how
                  stressful a 47-row Excel sheet on a Friday afternoon feels, so we&apos;re building
                  the calm tools we always wished we had.
                </p>
              </div>
            </FadeIn>

            {/* Tile 6: Transparent Window (desktop only to prevent mobile voids) */}
            <div className="hidden lg:block aspect-square w-full" />

            {/* Tile 7: Solid Bright Yellow */}
            <FadeIn
              delay={0.4}
              duration={0.9}
              y={12}
              className="h-16 sm:h-auto sm:aspect-square w-full"
            >
              <div className="w-full h-full bg-[#FFFFA8]" />
            </FadeIn>

            {/* Tile 8: Transparent Window (desktop only to prevent mobile voids) */}
            <div className="hidden lg:block aspect-square w-full" />
          </div>
        </section>
      </FadeIn>

      <CropSeam />

      {/* 6. Left-Aligned 5-Step Product Suite List */}
      <RoadmapSuiteList id="roadmap" />

      <CropSeam />

      {/* 7. Calm Action Callout (Bottom registration corners before footer) */}
      <FadeIn duration={0.95} y={16} className="w-full">
        <CropFrame className="w-full mb-8" hideTop={true}>
          <section className="w-full bg-[#173537] text-[#84CCEF] px-6 sm:px-12 md:px-20 py-20 sm:py-28 flex flex-col items-center justify-center text-center gap-6 md:gap-8">
            <h2 className="h2 text-white max-w-5xl">
              Made in Stockholm.
              <br />
              Open to agencies everywhere.
            </h2>
            <p className="text-lead text-[#84CCEF]/90 max-w-3xl">
              Finali Plan is in open beta. Drop in an Excel file or paste rows from Google Sheets —
              no account required. Have a media plan that never fits the usual template? Say hello.
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-4">
              <Link
                href="/plan"
                className="btn-morph bg-[#84CCEF] text-[#173537] px-8 sm:px-10 py-3.5 text-body font-bold hover:bg-white cursor-pointer"
              >
                Open Finali Plan
              </Link>
              <a
                href="mailto:hello@finali.ai?subject=Finali%20Plan%20Feedback"
                className="btn-morph border border-[#84CCEF]/50 text-[#84CCEF] px-7 py-3.5 text-body font-semibold hover:bg-[#84CCEF]/10 cursor-pointer"
              >
                Say hello
              </a>
            </div>
          </section>
        </CropFrame>
      </FadeIn>

      {/* 8. Full-Bleed Corporate Footer */}
      <FadeIn duration={0.85} y={0} className="w-full">
        <SiteFooter />
      </FadeIn>
    </main>
  );
}
