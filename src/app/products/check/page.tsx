import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, XCircle } from "lucide-react";
import { CropFrame, CropSeam } from "@/components/CropFrame";
import { SiteHeader } from "@/components/marketing/SiteHeader";
import { SiteFooter } from "@/components/marketing/SiteFooter";
import { RoadmapSuiteList } from "@/components/marketing/RoadmapSuiteList";
import { QuickPreflightCard } from "@/components/check/QuickPreflightCard";
import type { PreflightTargetSpec } from "@/lib/check/localPreflight";

export const metadata: Metadata = {
  title: "Finali Check",
  description:
    "Drag in your finished PDFs and get a clear green or red answer right away, checking bleed, print colors, image quality, and publisher sizes before you send.",
};

const VALIDATIONS = [
  {
    number: "01",
    title: "Right size & bleed",
    detail:
      "Checks that your trim size, bleed, and safe margins match every format in your media plan down to the millimeter.",
  },
  {
    number: "02",
    title: "Right print colors",
    detail:
      "Spots RGB images and colors that will not print, before the file goes to press.",
  },
  {
    number: "03",
    title: "Sharp images & embedded fonts",
    detail:
      "Catches blurry low-resolution images or missing fonts early so everything prints crisp and clean.",
  },
  {
    number: "04",
    title: "Up-to-date publisher rules",
    detail:
      "Checks directly against real requirements from Nordic and European publishers like JCDecaux, Clear Channel, DN, Stampen, and Schibsted.",
  },
];

function paramStr(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return (value[0] || "").trim();
  return (value || "").trim();
}

export default async function FinaliCheckProductPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const specPublisher = paramStr(sp.publisher);
  const specFormat = paramStr(sp.format);
  const specW = paramStr(sp.w);
  const specH = paramStr(sp.h);
  const specUnit = paramStr(sp.unit) || "mm";
  const specBleed = paramStr(sp.bleed);
  const specSafe = paramStr(sp.safe);
  const specIcc = paramStr(sp.icc);
  const specFileType = paramStr(sp.fileType);
  const specDeadline = paramStr(sp.deadline);
  const specFilename = paramStr(sp.filename);
  const hasLoadedSpec = Boolean(specFormat || (specW && specH));

  const targetSpec: PreflightTargetSpec = {
    publisher: specPublisher || undefined,
    formatName: specFormat || undefined,
    width: specW ? Number(specW) || undefined : undefined,
    height: specH ? Number(specH) || undefined : undefined,
    unit: specUnit === "px" ? "px" : "mm",
    bleedMm: specBleed !== "" && Number.isFinite(Number(specBleed)) ? Number(specBleed) : undefined,
    safeMarginMm:
      specSafe !== "" && Number.isFinite(Number(specSafe)) ? Number(specSafe) : undefined,
    colorProfile: specIcc || undefined,
    fileType: specFileType || undefined,
    deadline: specDeadline || undefined,
    filename: specFilename || undefined,
  };

  return (
    <main className="w-full min-h-screen bg-white text-[#191A1C] px-5 pt-5 pb-0 flex flex-col gap-0 overflow-x-hidden font-sans">
      {/* 1. Header */}
      <SiteHeader activePath="/products/check" />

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

        <h1 className="h1 text-[#191A1C]">Finali Check</h1>

        <p className="text-lead text-[#191A1C]/85 max-w-4xl">
          Take the last-minute worry out of sending files to print. Drag in your finished PDFs and
          get a clear green or red answer right away, checking bleed, color profiles, image
          quality, and publisher sizes for you.
        </p>

        <div className="mt-2 flex flex-wrap items-center gap-4">
          <a
            href={`mailto:hello@finali.ai?subject=${encodeURIComponent(
              specFormat ? `Finali Check Pilot — ${specFormat}` : "Finali Check Q2 Pilot"
            )}`}
            className="btn-morph bg-[#520037] text-[#FFADEB] px-8 py-3.5 text-body font-semibold hover:bg-black hover:text-white cursor-pointer"
          >
            Join Q2 pilot waitlist
          </a>
          <Link
            href="/plan"
            className="btn-morph border border-[#191A1C] text-[#191A1C] px-7 py-3.5 text-body font-semibold inline-flex items-center gap-2 hover:bg-[#191A1C]/5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{hasLoadedSpec ? "Back to Finali Plan" : "Try Finali Plan"}</span>
          </Link>
        </div>

        {hasLoadedSpec && (
          <div className="w-full mt-2 bg-[#FFADEB]/15 border border-[#520037]/25 p-5 sm:p-6 flex flex-col gap-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#520037] block">
                  Spec loaded from Finali Plan
                </span>
                <h2 className="text-[18px] sm:text-[20px] font-bold text-[#191A1C] mt-1">
                  {specPublisher ? `${specPublisher} · ` : ""}
                  {specFormat || "Preflight target"}
                </h2>
              </div>
              <span className="px-3 py-1 bg-[#520037] text-[#FFADEB] text-[11px] font-bold">
                Automated PDF preflight · Q2 pilot
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-[12px]">
              {specW && specH && (
                <div className="bg-white border border-black/10 p-3">
                  <span className="text-[10.5px] text-[#191A1C]/55 block">Target size</span>
                  <span className="font-bold text-[#191A1C] tabular-nums">
                    {specW} × {specH} {specUnit}
                  </span>
                </div>
              )}
              {specBleed !== "" && (
                <div className="bg-white border border-black/10 p-3">
                  <span className="text-[10.5px] text-[#191A1C]/55 block">Bleed</span>
                  <span className="font-bold text-[#191A1C]">
                    {Number(specBleed) > 0 ? `+${specBleed} mm` : "0 mm (no bleed)"}
                  </span>
                </div>
              )}
              {specSafe !== "" && (
                <div className="bg-white border border-black/10 p-3">
                  <span className="text-[10.5px] text-[#191A1C]/55 block">Safe margin</span>
                  <span className="font-bold text-[#191A1C]">{specSafe} mm</span>
                </div>
              )}
              {specIcc && (
                <div className="bg-white border border-black/10 p-3">
                  <span className="text-[10.5px] text-[#191A1C]/55 block">Color profile</span>
                  <span className="font-bold text-[#191A1C] break-words">{specIcc}</span>
                </div>
              )}
              {specFileType && (
                <div className="bg-white border border-black/10 p-3">
                  <span className="text-[10.5px] text-[#191A1C]/55 block">File spec</span>
                  <span className="font-bold text-[#191A1C] break-words">{specFileType}</span>
                </div>
              )}
              {specDeadline && (
                <div className="bg-white border border-black/10 p-3">
                  <span className="text-[10.5px] text-[#191A1C]/55 block">Deadline</span>
                  <span className="font-bold text-[#191A1C]">{specDeadline}</span>
                </div>
              )}
            </div>

            {specFilename && (
              <div className="text-[12px] text-[#191A1C]/75">
                Suggested deliverable filename:{" "}
                <code className="px-1.5 py-0.5 bg-white border border-black/10 font-mono text-[11.5px] text-[#191A1C]">
                  {specFilename}
                </code>
              </div>
            )}

            <QuickPreflightCard target={targetSpec} />

            <p className="text-[12px] text-[#191A1C]/70">
              Finali Check full preflight (ICC color profile, image DPI &amp; font check) is
              currently onboarding pilot agencies for Q2 — join the waitlist with this spec
              pre-selected or return to your campaign plan.
            </p>
          </div>
        )}

        {!hasLoadedSpec && (
          <div className="w-full mt-2">
            <QuickPreflightCard target={targetSpec} />
          </div>
        )}
      </section>

      <CropSeam />

      {/* 3. Traffic-Light Cloud Preflight Showcase */}
      <section className="w-full bg-[#F5F5F5] p-6 sm:p-10 md:p-14 flex flex-col gap-6 sm:gap-8">
        <div className="flex flex-col items-start gap-2 max-w-4xl">
          <h2 className="h2 text-[#191A1C]">
            Drop in your PDF.
            <br />
            Know it&apos;s ready before you send.
          </h2>
        </div>

        <div className="w-full grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
          {/* Green Pass Card */}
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
                  <span>Size matches 252 × 365 mm</span>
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

          {/* Red Action Required Card */}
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
              Clear, plain-language pointers show you exactly what to adjust, with no surprise calls
              from the printer.
            </div>
          </div>
        </div>
      </section>

      <CropSeam />

      {/* 4. Validation Capabilities Grid */}
      <section className="w-full bg-white py-8 sm:py-12 px-0 sm:px-6 md:px-10 flex flex-col gap-8">
        <div className="flex flex-col items-start gap-2 max-w-4xl">
          <h2 className="h2 text-[#191A1C]">
            What gets checked.
          </h2>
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

      {/* 5. Plum Editorial Callout */}
      <section className="w-full bg-[#520037] text-[#FFADEB] p-8 sm:p-12 md:p-16 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
        <div className="flex flex-col gap-3 max-w-3xl">
          <h2 className="h2 text-white">Calm Friday afternoons. Confident deliveries.</h2>
          <p className="text-body text-[#FFADEB]/90">
            Finali Check works straight in your browser with no heavy plugins to install, helping
            your team catch small file issues before they turn into expensive reprints.
          </p>
        </div>

        <a
          href="mailto:hello@finali.ai?subject=Finali%20Check%20Q2%20Pilot"
          className="btn-morph bg-[#FFADEB] text-[#520037] px-7 py-3.5 text-body font-bold hover:bg-white shrink-0 cursor-pointer"
        >
          Join Q2 pilot waitlist
        </a>
      </section>

      <CropSeam />

      {/* 6. Full Suite Navigation */}
      <CropFrame className="w-full mb-8" hideTop={true}>
        <RoadmapSuiteList
          activeSlug="check"
          id="suite"
          heading="Where Finali Check fits in."
          intro="Finali Check is step two, checking the finished files you planned in Finali Plan."
          surface="light"
        />
      </CropFrame>

      {/* 7. Footer */}
      <SiteFooter />
    </main>
  );
}
