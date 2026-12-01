export type RoadmapModuleSlug = "plan" | "check" | "approve" | "route" | "automate";

export interface RoadmapModule {
  slug: RoadmapModuleSlug;
  number: string;
  name: string;
  quarter: string;
  badge: string;
  status: "active" | "upcoming";
  href: string | null;
  accent: "cyan" | "magenta" | "muted";
  tagline: string;
}

export const FINALI_MODULES: RoadmapModule[] = [
  {
    slug: "plan",
    number: "01",
    name: "Finali Plan",
    quarter: "Live",
    badge: "Open beta",
    status: "active",
    href: "/plan",
    accent: "cyan",
    tagline:
      "Drop an Excel media plan or paste from Google Sheets to get visual format cards, verified Nordic publisher specs, blank InDesign & digital templates, and one clean link for your team — with prices stripped locally.",
  },
  {
    slug: "check",
    number: "02",
    name: "Finali Check",
    quarter: "Up next",
    badge: "Up next",
    status: "upcoming",
    href: "/products/check",
    accent: "magenta",
    tagline:
      "Calm, plain-language PDF preflight connected to your media plan — catching bleed, print colors, resolution, and sizes against publisher rules before files go to press.",
  },
  {
    slug: "approve",
    number: "03",
    name: "Finali Approve",
    quarter: "Later",
    badge: "Later",
    status: "upcoming",
    href: null,
    accent: "muted",
    tagline:
      "A clean place for clients to review artwork and give clear, timestamped approval, so everyone knows which file was signed off.",
  },
  {
    slug: "route",
    number: "04",
    name: "Finali Route",
    quarter: "Later",
    badge: "Later",
    status: "upcoming",
    href: null,
    accent: "muted",
    tagline:
      "Package, rename, and send approved files directly to printers and publishers in one click, formatted exactly the way they want them.",
  },
  {
    slug: "automate",
    number: "05",
    name: "Finali Automate",
    quarter: "Future",
    badge: "Future",
    status: "upcoming",
    href: null,
    accent: "muted",
    tagline:
      "Turn one approved master layout into dozens of print-ready sizes automatically, saving hours of repetitive resizing.",
  },
];
