import Image from "next/image";
import Link from "next/link";

export function SiteFooter() {
  return (
    <footer
      id="footer"
      className="-mx-5 w-[calc(100%+2.5rem)] bg-[#7C705A] text-[#FFFFA8] px-6 sm:px-10 md:px-14 py-12 sm:py-16 md:py-20 flex flex-col justify-between gap-10 sm:gap-12"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 lg:gap-6 pb-10 border-b border-[#FFFE7D]/20 text-[0.82rem] sm:text-[0.88rem]">
        <div className="lg:col-span-2 flex flex-col items-start gap-3 max-w-sm">
          <Link href="/" className="hover:opacity-85 transition-opacity">
            <Image
              src="/logotype.svg"
              alt="Finali"
              width={84}
              height={30}
              className="h-6 sm:h-7 w-auto"
              style={{
                filter:
                  "invert(96%) sepia(87%) saturate(468%) hue-rotate(338deg) brightness(105%) contrast(105%)",
              }}
            />
          </Link>
          <p className="text-[#FFFE7D]/85 leading-relaxed mt-1">
            Simple, thoughtful tools that take the stress out of campaign production. Built by
            agency people in Stockholm.
          </p>
          <div className="flex items-center gap-2 text-[0.75rem] text-[#FFFE7D]/80 mt-1 font-mono">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#FFFE7D]" />
            <span>Finali · Launching Q1 2027</span>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <span className="font-bold text-[#FFFE7D]">Suite</span>
          <div className="flex flex-col gap-1.5 text-[#FFFE7D]/85">
            <Link
              href="/products/plan"
              className="hover:text-[#FFFE7D] hover:underline transition-all"
            >
              Finali Plan (Q1 2027)
            </Link>
            <Link
              href="/products/check"
              className="hover:text-[#FFFE7D] hover:underline transition-all"
            >
              Finali Check (Q2 2027)
            </Link>
            <Link
              href="/#roadmap"
              className="hover:text-[#FFFE7D] hover:underline transition-all"
            >
              Full 5-Step Roadmap
            </Link>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <span className="font-bold text-[#FFFE7D]">Company</span>
          <div className="flex flex-col gap-1.5 text-[#FFFE7D]/85">
            <Link href="/" className="hover:text-[#FFFE7D] hover:underline transition-all">
              Overview
            </Link>
            <Link
              href="/#about"
              className="hover:text-[#FFFE7D] hover:underline transition-all"
            >
              About Finali
            </Link>
            <a
              href="mailto:hello@finali.ai?subject=Finali%20Early%20Access"
              className="hover:text-[#FFFE7D] hover:underline transition-all"
            >
              Early Access &amp; Inquiries
            </a>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <span className="font-bold text-[#FFFE7D]">Highlights</span>
          <div className="flex flex-col gap-1.5 text-[#FFFE7D]/85">
            <Link
              href="/products/plan"
              className="hover:text-[#FFFE7D] hover:underline transition-all"
            >
              Private budget removal
            </Link>
            <Link
              href="/products/check"
              className="hover:text-[#FFFE7D] hover:underline transition-all"
            >
              Instant PDF checks
            </Link>
            <Link
              href="/#roadmap"
              className="hover:text-[#FFFE7D] hover:underline transition-all"
            >
              Built for European publishers
            </Link>
          </div>
        </div>
      </div>

      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-[0.75rem] font-medium text-[#FFFE7D]/75">
        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <span>Stockholm, Sweden</span>
          <span>·</span>
          <span>Aronsson Group AB</span>
          <span>·</span>
          <span>finali.ai</span>
        </div>
        <span>© 2026 Finali. All rights reserved.</span>
      </div>
    </footer>
  );
}
