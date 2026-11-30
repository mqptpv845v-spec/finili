import { CategoryTag, SectionCategory } from "@/types/mediaPlan";

export interface CategorySectionStyle {
  id: "some" | "display" | "ooh" | "dooh" | "print" | "video" | "audio" | "other";
  category: SectionCategory;
  /** Section group this style belongs to on screen. OOH and DOOH share one. */
  group?: "ooh-dooh";
  title: string;
  shortLabel: string;
  calendarLabel: string;
  stripe: string;
  dot: string;
  leftBorder: string;
  activePill: string;
  hoverRow: string;
  cardTint: string;
  scaleBorder: string;
  scaleFill: string;
  calendarBar: string;
}

export const CATEGORY_SECTIONS: CategorySectionStyle[] = [
  {
    id: "some",
    category: "Social Media (SoMe)",
    title: "Social Media",
    shortLabel: "SoMe",
    calendarLabel: "Social Media",
    stripe: "bg-[#F5E86C]",
    dot: "bg-[#F5E86C] ring-1 ring-[#7C705A]/35",
    leftBorder: "border-l-[#F5E86C]",
    activePill: "bg-[#7C705A] text-[#FFFFA8]",
    hoverRow: "hover:bg-[#FFFFA8]/45",
    cardTint: "bg-[#FFFFA8]/45 border-[#7C705A]/45",
    scaleBorder: "border-[#7C705A]",
    scaleFill: "bg-[#FFFFA8]/35",
    calendarBar: "bg-[#DFBE00]",
  },
  {
    id: "display",
    category: "Digital Display & High-Impact",
    title: "Digital Display",
    shortLabel: "Display",
    calendarLabel: "Digital Display",
    stripe: "bg-[#FFADEB]",
    dot: "bg-[#FFADEB] ring-1 ring-[#520037]/20",
    leftBorder: "border-l-[#FFADEB]",
    activePill: "bg-[#520037] text-[#FFADEB]",
    hoverRow: "hover:bg-[#FFADEB]/25",
    cardTint: "bg-[#FFADEB]/25 border-[#520037]/40",
    scaleBorder: "border-[#520037]",
    scaleFill: "bg-[#FFADEB]/25",
    calendarBar: "bg-[#FFADEB]",
  },
  {
    id: "ooh",
    category: "Out of Home (OOH)",
    group: "ooh-dooh",
    title: "Printed Out of Home",
    shortLabel: "OOH",
    calendarLabel: "Printed OOH",
    stripe: "bg-[#84CCEF]",
    dot: "bg-[#84CCEF] ring-1 ring-[#173537]/20",
    leftBorder: "border-l-[#84CCEF]",
    activePill: "bg-[#173537] text-[#84CCEF]",
    hoverRow: "hover:bg-[#84CCEF]/25",
    cardTint: "bg-[#84CCEF]/30 border-[#173537]/45",
    scaleBorder: "border-[#173537]",
    scaleFill: "bg-[#84CCEF]/30",
    calendarBar: "bg-[#84CCEF]",
  },
  {
    // Screens are produced like digital: pixel sizes, no bleed, shorter
    // deadlines. Same family colour as printed OOH, distinct pattern.
    id: "dooh",
    category: "Digital Out of Home (DOOH)",
    group: "ooh-dooh",
    title: "Digital Out of Home",
    shortLabel: "DOOH",
    calendarLabel: "DOOH",
    stripe: "bg-[#84CCEF] bg-[repeating-linear-gradient(135deg,#84CCEF_0_3px,#173537_3px_5px)]",
    dot: "bg-[#173537] ring-2 ring-[#84CCEF]",
    leftBorder: "border-l-[#173537]",
    activePill: "bg-[#84CCEF] text-[#173537]",
    hoverRow: "hover:bg-[#84CCEF]/15",
    cardTint: "bg-[#84CCEF]/20 border-[#173537]/55",
    scaleBorder: "border-[#173537]",
    scaleFill: "bg-[#84CCEF]/20",
    calendarBar: "bg-[#173537]",
  },
  {
    id: "print",
    category: "Newsprint & Magazines (Print)",
    title: "Print",
    shortLabel: "Print",
    calendarLabel: "Print",
    stripe: "bg-[#C8CCD1]",
    dot: "bg-[#191A1C]",
    leftBorder: "border-l-[#C8CCD1]",
    activePill: "bg-[#191A1C] text-white",
    hoverRow: "hover:bg-black/[0.04]",
    cardTint: "bg-black/[0.04] border-black/45",
    scaleBorder: "border-[#191A1C]",
    scaleFill: "bg-black/[0.04]",
    calendarBar: "bg-[#191A1C]",
  },
  {
    id: "video",
    category: "Video",
    title: "Video",
    shortLabel: "Video",
    calendarLabel: "Video",
    stripe: "bg-[#FFC8B4]",
    dot: "bg-[#FFC8B4] ring-1 ring-[#C94420]/25",
    leftBorder: "border-l-[#FFC8B4]",
    activePill: "bg-[#5C1C0C] text-[#FFC8B4]",
    hoverRow: "hover:bg-[#FFC8B4]/30",
    cardTint: "bg-[#FFC8B4]/35 border-[#C94420]/45",
    scaleBorder: "border-[#C94420]",
    scaleFill: "bg-[#FFC8B4]/35",
    calendarBar: "bg-[#FFC8B4]",
  },
  {
    id: "audio",
    category: "Audio",
    title: "Audio",
    shortLabel: "Audio",
    calendarLabel: "Audio",
    stripe: "bg-[#A7F3CF]",
    dot: "bg-[#A7F3CF] ring-1 ring-[#149B63]/25",
    leftBorder: "border-l-[#A7F3CF]",
    activePill: "bg-[#0E3B2A] text-[#A7F3CF]",
    hoverRow: "hover:bg-[#A7F3CF]/30",
    cardTint: "bg-[#A7F3CF]/35 border-[#149B63]/45",
    scaleBorder: "border-[#0E3B2A]",
    scaleFill: "bg-[#A7F3CF]/35",
    calendarBar: "bg-[#A7F3CF]",
  },
  {
    id: "other",
    category: "Other Formats",
    title: "Other Formats",
    shortLabel: "Other",
    calendarLabel: "Other",
    stripe: "bg-black/15",
    dot: "bg-black/30",
    leftBorder: "border-l-black/15",
    activePill: "bg-[#191A1C] text-white",
    hoverRow: "hover:bg-black/[0.04]",
    cardTint: "bg-black/[0.04] border-black/30",
    scaleBorder: "border-black/50",
    scaleFill: "bg-black/[0.03]",
    calendarBar: "bg-black/30",
  },
];

const SECTION_STYLE_MAP = new Map<SectionCategory, CategorySectionStyle>(
  CATEGORY_SECTIONS.map((s) => [s.category, s])
);

const FALLBACK_SECTION_STYLE = CATEGORY_SECTIONS[CATEGORY_SECTIONS.length - 1];

export function getSectionStyle(sectionCategory: SectionCategory | string): CategorySectionStyle {
  return (
    SECTION_STYLE_MAP.get(sectionCategory as SectionCategory) || FALLBACK_SECTION_STYLE
  );
}

export interface CategoryTagBadgeStyle {
  badgeClass: string;
  leftBorder: string;
  dotClass: string;
}

export const CATEGORY_TAG_BADGES: Record<CategoryTag, CategoryTagBadgeStyle> = {
  SoMe: {
    badgeClass: "bg-[#FFFFA8] text-[#4A4232] border border-[#7C705A]/45",
    leftBorder: "border-l-[#F5E86C]",
    dotClass: "bg-[#F5E86C]",
  },
  Display: {
    badgeClass: "bg-[#FFADEB]/50 text-[#520037] border border-[#520037]/25",
    leftBorder: "border-l-[#FFADEB]",
    dotClass: "bg-[#FFADEB]",
  },
  "High-Impact": {
    badgeClass: "bg-[#520037] text-[#FFADEB] border border-[#520037]",
    leftBorder: "border-l-[#FFADEB]",
    dotClass: "bg-[#FFADEB]",
  },
  OOH: {
    badgeClass: "bg-[#84CCEF]/45 text-[#173537] border border-[#173537]/25",
    leftBorder: "border-l-[#84CCEF]",
    dotClass: "bg-[#84CCEF]",
  },
  DOOH: {
    badgeClass: "bg-[#173537] text-[#84CCEF] border border-[#173537]",
    leftBorder: "border-l-[#173537]",
    dotClass: "bg-[#173537]",
  },
  Print: {
    badgeClass: "bg-[#191A1C]/10 text-[#191A1C] border border-[#191A1C]/30",
    leftBorder: "border-l-[#C8CCD1]",
    dotClass: "bg-[#191A1C]",
  },
  Video: {
    badgeClass: "bg-[#FFC8B4]/65 text-[#5C1C0C] border border-[#C94420]/30",
    leftBorder: "border-l-[#FFC8B4]",
    dotClass: "bg-[#FFC8B4]",
  },
  Audio: {
    badgeClass: "bg-[#A7F3CF]/65 text-[#0E3B2A] border border-[#149B63]/35",
    leftBorder: "border-l-[#A7F3CF]",
    dotClass: "bg-[#A7F3CF]",
  },
  Other: {
    badgeClass: "bg-black/[0.06] text-[#3F4247] border border-black/20",
    leftBorder: "border-l-black/15",
    dotClass: "bg-black/30",
  },
};

export function getTagBadgeStyle(categoryTag: CategoryTag | string): CategoryTagBadgeStyle {
  return (
    CATEGORY_TAG_BADGES[categoryTag as CategoryTag] || CATEGORY_TAG_BADGES.Other
  );
}

export interface CategorySectionGroup {
  id: string;
  title: string;
  /** The section styles that render inside this group, in display order. */
  sections: CategorySectionStyle[];
}

/**
 * How sections are presented. OOH and DOOH are different production jobs
 * (print vs pixels) but one medium on the plan, so they share a group and
 * stay visually distinct inside it.
 */
export const CATEGORY_GROUPS: CategorySectionGroup[] = [
  { id: "some", title: "Social Media", sections: CATEGORY_SECTIONS.filter((s) => s.id === "some") },
  {
    id: "display",
    title: "Digital Display",
    sections: CATEGORY_SECTIONS.filter((s) => s.id === "display"),
  },
  {
    id: "ooh-dooh",
    title: "Out of Home",
    sections: CATEGORY_SECTIONS.filter((s) => s.group === "ooh-dooh"),
  },
  { id: "print", title: "Print", sections: CATEGORY_SECTIONS.filter((s) => s.id === "print") },
  { id: "video", title: "Video", sections: CATEGORY_SECTIONS.filter((s) => s.id === "video") },
  { id: "audio", title: "Audio", sections: CATEGORY_SECTIONS.filter((s) => s.id === "audio") },
  { id: "other", title: "Other Formats", sections: CATEGORY_SECTIONS.filter((s) => s.id === "other") },
];
