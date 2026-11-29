export type RoadmapModuleSlug = "plan" | "check" | "approve" | "route" | "automate";

export interface RoadmapModule {
  slug: RoadmapModuleSlug;
  number: string;
  name: string;
  quarter: string;
  badge: string;
  tierTag: string;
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
    quarter: "Q1 2027",
    badge: "Coming Q1 2027",
    tierTag: "Free to use",
    status: "active",
    href: "/products/plan",
    accent: "cyan",
    tagline:
      "Drop in a messy Excel media plan and get clean visual format cards, a shareable link for your team, and ready-to-use InDesign templates. Budgets and prices stay private on your device.",
  },
  {
    slug: "check",
    number: "02",
    name: "Finali Check",
    quarter: "Q2 2027",
    badge: "Coming Q2 2027",
    tierTag: "PDF check",
    status: "active",
    href: "/products/check",
    accent: "magenta",
    tagline:
      "Drag in your finished PDFs and get a clear green or red check right away. We check bleed, colors, resolution, and sizes against publisher rules before you send.",
  },
  {
    slug: "approve",
    number: "03",
    name: "Finali Approve",
    quarter: "Q3 2027",
    badge: "Q3 2027",
    tierTag: "Client sign-off",
    status: "upcoming",
    href: null,
    accent: "muted",
    tagline:
      "A clean place for clients to review artwork and give clear, timestamped approval — so everyone knows which file was signed off.",
  },
  {
    slug: "route",
    number: "04",
    name: "Finali Route",
    quarter: "Q4 2027",
    badge: "Q4 2027",
    tierTag: "Delivery",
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
    tierTag: "Layout help",
    status: "upcoming",
    href: null,
    accent: "muted",
    tagline:
      "Turn one approved master layout into dozens of print-ready sizes automatically, saving hours of repetitive resizing.",
  },
];
