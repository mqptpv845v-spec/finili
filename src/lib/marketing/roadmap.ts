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
      "Turn an Excel media plan or pasted rows into visual format cards, deadlines and one shared production overview. Commercial rates are removed in your browser.",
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
      "A planned PDF preflight against the formats in your plan, with plain-language pointers for bleed, color, resolution and size.",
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
      "A later concept for reviewing artwork and recording which file version was approved.",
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
      "A later concept for preparing approved files for printers and publishers, using their naming and packaging requirements.",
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
      "An early idea for assisted resizing from an approved master layout, with designer review.",
  },
];
