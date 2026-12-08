import Image from "next/image";
import Link from "next/link";

export function SiteFooter() {
  return (
    <footer
      id="footer"
      className="-mx-5 w-[calc(100%+2.5rem)] bg-[#7C705A] text-[#FFFFA8] px-6 sm:px-10 md:px-14 py-12 sm:py-16 md:py-20 flex flex-col justify-between gap-10 sm:gap-12"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 lg:gap-6 pb-10 border-b border-[#FFFFA8]/20 text-[0.82rem] sm:text-[0.88rem]">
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
          <p className="text-[#FFFFA8]/85 leading-relaxed mt-1">
            Calm, accurate tools that bridge media planning and creative production. Built by agency
            people in Stockholm.
          </p>
        </div>

        <div className="flex flex-col gap-2.5">
          <span className="font-bold text-[#FFFFA8]">Product</span>
          <div className="flex flex-col gap-1.5 text-[#FFFFA8]/85">
            <Link
              href="/plan"
              className="hover:text-[#FFFFA8] hover:underline transition-colors"
            >
              Open Finali Plan
            </Link>
            <Link
              href="/products/plan"
              className="hover:text-[#FFFFA8] hover:underline transition-colors"
            >
              How Finali Plan works
            </Link>
            <Link
              href="/#roadmap"
              className="hover:text-[#FFFFA8] hover:underline transition-colors"
            >
              Product roadmap
            </Link>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <span className="font-bold text-[#FFFFA8]">Company</span>
          <div className="flex flex-col gap-1.5 text-[#FFFFA8]/85">
            <Link href="/" className="hover:text-[#FFFFA8] hover:underline transition-colors">
              Home
            </Link>
            <Link
              href="/#about"
              className="hover:text-[#FFFFA8] hover:underline transition-colors"
            >
              About Finali
            </Link>
            <a
              href="mailto:hello@finali.ai?subject=Hello%20Finali"
              className="hover:text-[#FFFFA8] hover:underline transition-colors"
            >
              Say hello
            </a>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <span className="font-bold text-[#FFFFA8]">Built for agencies</span>
          <div className="flex flex-col gap-1.5 text-[#FFFFA8]/85">
            <Link
              href="/products/plan"
              className="hover:text-[#FFFFA8] hover:underline transition-colors"
            >
              Prices stay on your device
            </Link>
            <Link
              href="/plan?demo=1"
              className="hover:text-[#FFFFA8] hover:underline transition-colors"
            >
              InDesign &amp; SVG templates
            </Link>
            <Link
              href="/products/check"
              className="hover:text-[#FFFFA8] hover:underline transition-colors"
            >
              Finali Check (Up next)
            </Link>
          </div>
        </div>
      </div>

      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-[0.75rem] font-medium text-[#FFFFA8]/75">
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
