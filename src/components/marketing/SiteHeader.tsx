import Image from "next/image";
import Link from "next/link";
import { CropFrame } from "@/components/CropFrame";

interface SiteHeaderProps {
  activePath?: "/" | "/products/plan" | "/products/check";
}

export function SiteHeader({ activePath = "/" }: SiteHeaderProps) {
  return (
    <CropFrame className="w-full" hideBottom={true}>
      <header className="w-full flex items-center justify-between px-0 py-3 sm:py-4 bg-white">
        <Link href="/" className="flex items-center gap-3 hover:opacity-80 transition-opacity">
          <Image
            src="/logotype.svg"
            alt="Finali"
            width={84}
            height={30}
            priority
            className="h-6 sm:h-7 w-auto"
          />
        </Link>

        <nav className="flex items-center gap-4 sm:gap-7 text-body font-medium text-[#191A1C]">
          <Link href="/#roadmap" className="hover:opacity-60 transition-opacity hidden sm:inline">
            Roadmap
          </Link>
          <Link
            href="/products/plan"
            className={`transition-opacity ${
              activePath === "/products/plan"
                ? "font-bold underline underline-offset-4"
                : "hover:opacity-60"
            }`}
          >
            Plan
          </Link>
          <Link
            href="/products/check"
            className={`transition-opacity ${
              activePath === "/products/check"
                ? "font-bold underline underline-offset-4"
                : "hover:opacity-60"
            }`}
          >
            Check
          </Link>
          <Link href="/#about" className="hover:opacity-60 transition-opacity hidden md:inline">
            About
          </Link>
          <a
            href="mailto:hello@finali.ai?subject=Finali%20Early%20Access"
            className="btn-morph bg-[#191A1C] text-white px-4 sm:px-5 py-2 text-ui font-semibold hover:bg-black cursor-pointer shrink-0"
          >
            Early Access
          </a>
        </nav>
      </header>
    </CropFrame>
  );
}
