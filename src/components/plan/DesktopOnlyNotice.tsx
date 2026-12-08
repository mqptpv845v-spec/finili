import Link from "next/link";
import { CropFrame } from "@/components/CropFrame";

/**
 * Shown below `md` on the /plan editor route only. Finali Plan is a
 * desktop-first tool (see AGENTS.md §2.6); shared /p/[id] links stay readable
 * on a phone so a production partner can open what they were sent.
 */
export function DesktopOnlyNotice() {
  return (
    <main className="md:hidden w-full min-h-screen bg-white text-[#191A1C] px-5 pt-5 pb-10 flex flex-col gap-8 font-sans">
      <div className="w-full flex items-center justify-between gap-4">
        <Link href="/" className="text-[16px] font-bold tracking-tight">
          Finali
        </Link>
        <Link
          href="/"
          className="text-[12px] font-semibold underline underline-offset-4 text-[#191A1C]/70"
        >
          Back to site
        </Link>
      </div>

      <CropFrame className="w-full">
        <div className="w-full bg-[#F7F7F7] border border-black/10 px-6 py-10 flex flex-col gap-5">
          <span className="self-start text-[12px] font-semibold bg-[#84CCEF]/30 text-[#173537] px-2.5 py-1">
            Finali Plan
          </span>

          <h1 className="text-[30px] font-bold tracking-tight leading-[1.05]">
            This workspace is built for desktop.
          </h1>

          <p className="text-[16px] leading-relaxed text-[#191A1C]/75 max-w-[46ch]">
            A media plan needs wide format tables, side-by-side specs and drag-and-drop import.
            Open finali.ai/plan on a laptop or desktop to work with your plan.
          </p>

          <div className="w-full h-px bg-black/10" aria-hidden="true" />

          <p className="text-[13px] leading-relaxed text-[#191A1C]/60 max-w-[46ch]">
            Received a shared plan link? Those open on a phone so you can read the formats and
            deadlines you were sent.
          </p>

          <Link
            href="/products/plan"
            className="self-start text-[13px] font-semibold underline underline-offset-4 text-[#191A1C]"
          >
            See what Finali Plan does
          </Link>
        </div>
      </CropFrame>
    </main>
  );
}
