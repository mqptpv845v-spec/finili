import Image from "next/image";
import Link from "next/link";
import { CropFrame, CropSeam } from "@/components/CropFrame";
import { SiteHeader } from "@/components/marketing/SiteHeader";
import { SiteFooter } from "@/components/marketing/SiteFooter";
import { RoadmapSuiteList } from "@/components/marketing/RoadmapSuiteList";

export default function Home() {
  return (
    <main className="w-full min-h-screen bg-white text-[#191A1C] px-5 pt-5 pb-0 flex flex-col gap-0 overflow-x-hidden font-sans">
      {/* 1. Global Header */}
      <SiteHeader activePath="/" />

      <CropSeam />

      {/* 2. Hero Section */}
      <section className="w-full px-0 py-10 sm:py-14 bg-white flex flex-col items-start justify-start">
        <h1 className="w-full text-[#191A1C] max-w-full">
          From media plan
          <br />
          to ready artwork,
          <br />
          without the chaos.
        </h1>

        <div className="h-5 sm:h-7" />

        <p className="text-lead text-[#191A1C]/85 max-w-4xl">
          Finali is a set of simple tools that help project managers and designers go from a messy
          Excel sheet to print-ready files — calmly and without mistakes. We are launching step by
          step, starting with{" "}
          <strong className="font-semibold text-[#191A1C]">Finali Plan</strong> in Q1 2027 and{" "}
          <strong className="font-semibold text-[#191A1C]">Finali Check</strong> in Q2 2027.
        </p>

        <div className="mt-6 sm:mt-8 flex flex-wrap items-center gap-4">
          <a
            href="#roadmap"
            className="btn-morph bg-[#191A1C] text-white px-8 sm:px-9 py-3.5 text-body font-semibold hover:bg-black cursor-pointer"
          >
            See what we&apos;re building
          </a>
          <Link
            href="/products/plan"
            className="btn-morph border border-[#191A1C] text-[#191A1C] px-8 sm:px-9 py-3.5 text-body font-semibold hover:bg-[#191A1C]/5 cursor-pointer"
          >
            Read about Finali Plan
          </Link>
        </div>
      </section>

      <CropSeam />

      {/* 3. Hero Bento Grid (4x2 Single Unified Halftone Backdrop with Solid Color Blocks) */}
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
          <div className="aspect-square w-full" />

          {/* Tile 2: Solid Plum */}
          <div className="aspect-square w-full bg-[#520037]" />

          {/* Tile 3: Bright Magenta / Pink */}
          <div className="aspect-square w-full bg-[#FFADEB] text-[#520037] p-5 flex flex-col justify-between overflow-hidden">
            <span className="text-[clamp(0.85rem,1.05vw,1.25rem)] font-bold text-[#520037]">
              What we do
            </span>
            <p className="text-[clamp(1.45rem,2.4vw,3.1rem)] font-bold leading-[1.05] tracking-tight">
              We turn messy spreadsheets into clear visual briefs and press-ready files.
            </p>
          </div>

          {/* Tile 4: Sky Cyan */}
          <div className="aspect-square w-full bg-[#84CCEF] text-[#173537] p-5 flex flex-col justify-between overflow-hidden">
            <span className="text-[clamp(0.85rem,1.05vw,1.25rem)] font-bold text-[#173537]">
              Why Finali?
            </span>
            <div className="flex flex-col gap-2.5">
              <h4 className="text-[clamp(1rem,1.3vw,1.6rem)] font-bold leading-snug tracking-tight">
                Everyone on the same page, from day one.
              </h4>
              <p className="text-[clamp(0.75rem,0.92vw,1.1rem)] font-normal leading-[1.38]">
                Media plans are made in spreadsheets, but campaigns are built in design tools.
                Important sizes and deadlines often get lost in between.
              </p>
              <p className="text-[clamp(0.75rem,0.92vw,1.1rem)] font-normal leading-[1.38]">
                Finali keeps every format clear and organized in one place, so planning, checking,
                and delivering feels easy.
              </p>
            </div>
          </div>

          {/* Tile 5: Taupe / Brown */}
          <div className="aspect-square w-full bg-[#7C705A] text-[#FFFFA8] p-5 flex flex-col justify-between overflow-hidden">
            <span className="text-[clamp(0.85rem,1.05vw,1.25rem)] font-bold text-[#FFFFA8]">
              Who we are
            </span>
            <p className="text-[clamp(0.85rem,1.05vw,1.25rem)] font-normal leading-relaxed text-[#FFFFA8]">
              We are designers and builders who have spent years inside agencies. We know how
              stressful a 47-row Excel sheet on a Friday afternoon feels — so we&apos;re building
              the calm tools we always wished we had.
            </p>
          </div>

          {/* Tile 6: Transparent Window */}
          <div className="aspect-square w-full" />

          {/* Tile 7: Solid Bright Yellow */}
          <div className="aspect-square w-full bg-[#FFFE7D]" />

          {/* Tile 8: Transparent Window */}
          <div className="aspect-square w-full" />
        </div>
      </section>

      <CropSeam />

      {/* 4. Left-Aligned 5-Step Product Suite List */}
      <RoadmapSuiteList id="roadmap" />

      <CropSeam />

      {/* 5. Section: Early Access Callout (Bottom registration corners before footer) */}
      <CropFrame className="w-full mb-8" hideTop={true}>
        <section className="w-full bg-[#173537] text-[#84CCEF] px-6 sm:px-12 md:px-20 py-20 sm:py-28 flex flex-col items-center justify-center text-center gap-6 md:gap-8">
          <h2 className="h2 text-white max-w-5xl">
            Made in Stockholm.
            <br />
            Open to agencies everywhere.
          </h2>
          <p className="text-lead text-[#84CCEF]/90 max-w-3xl">
            We are opening Finali Plan in Q1 2027 and Finali Check in Q2 2027. Have questions,
            feedback, or want to test early with a real campaign? We would love to hear from you.
          </p>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-4">
            <a
              href="mailto:hello@finali.ai?subject=Finali%20Early%20Access"
              className="btn-morph bg-[#84CCEF] text-[#173537] px-8 sm:px-10 py-3.5 text-body font-bold hover:bg-white cursor-pointer"
            >
              Say hello &amp; join early access
            </a>
            <Link
              href="/products/plan"
              className="btn-morph border border-[#84CCEF]/50 text-[#84CCEF] px-7 py-3.5 text-body font-semibold hover:bg-[#84CCEF]/10 cursor-pointer"
            >
              Explore Finali Plan
            </Link>
            <Link
              href="/products/check"
              className="btn-morph border border-[#84CCEF]/50 text-[#84CCEF] px-7 py-3.5 text-body font-semibold hover:bg-[#84CCEF]/10 cursor-pointer"
            >
              Explore Finali Check
            </Link>
          </div>
        </section>
      </CropFrame>

      {/* 6. Full-Bleed Corporate Footer */}
      <SiteFooter />
    </main>
  );
}
