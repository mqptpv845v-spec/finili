import {
  CategoryTag,
  DimensionUnit,
  FormatAnomaly,
  SectionCategory,
  formatDimensionsLabel,
} from "@/types/mediaPlan";
import { jsonSpecRepository } from "@/lib/plan/specHub/repository";
import { MediaSpecRecord } from "@/lib/plan/specHub/types";

export type PublisherSpec = MediaSpecRecord;

export const SPEC_DB_VERIFIED_AT = "2026-11";

export const SPEC_DATABASE: PublisherSpec[] = jsonSpecRepository.listAll();

function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/(\d)\s*[x×*]\s*(\d)/g, "$1x$2")
    .replace(/[×*]/g, "x")
    .replace(/\s+/g, " ")
    .trim();
}

export function matchPublisherSpec(input: {
  publisher: string;
  formatName: string;
  channelHint?: string;
  width?: number;
  height?: number;
  unit?: DimensionUnit;
}): { spec?: PublisherSpec; anomaly?: FormatAnomaly } {
  const candidates = jsonSpecRepository.findCandidates({
    publisher: input.publisher,
    formatName: input.formatName,
    channelHint: input.channelHint,
    width: input.width,
    height: input.height,
    unit: input.unit,
    limit: 3,
  });

  const top = candidates[0];
  // Dimensions alone are not evidence of a publisher's spec: an unknown
  // publisher with a 320x320 or 1080x1920 format must stay unmatched rather
  // than inherit another publisher's production requirements.
  if (!top || top.score < 6 || (!top.pubHit && !top.distinctiveFormatHit)) {
    return {};
  }

  let anomaly: FormatAnomaly | undefined;
  if (
    top.pubHit &&
    top.formatHit &&
    input.width &&
    input.height &&
    input.width > 0 &&
    input.height > 0 &&
    input.unit === top.spec.unit &&
    top.spec.width > 0 &&
    top.spec.height > 0
  ) {
    const wDiff = Math.abs(input.width - top.spec.width) / top.spec.width;
    const hDiff = Math.abs(input.height - top.spec.height) / top.spec.height;
    if (wDiff > 0.02 || hDiff > 0.02) {
      const standardDimensions = formatDimensionsLabel(
        top.spec.width,
        top.spec.height,
        top.spec.unit
      );
      anomaly = {
        message: `Dimensions deviate from ${top.spec.publisher} standard (${standardDimensions})`,
        standardDimensions,
        standardWidth: top.spec.width,
        standardHeight: top.spec.height,
        standardUnit: top.spec.unit,
        standardBleedMm: top.spec.bleedMm,
      };
    }
  }

  return { spec: top.spec, anomaly };
}

export function classifyFormat(input: {
  publisher: string;
  formatName: string;
  channelHint?: string;
  fileType?: string;
  unit: DimensionUnit;
  width: number;
  height: number;
}): { categoryTag: CategoryTag; sectionCategory: SectionCategory } {
  const hay = norm(
    `${input.channelHint || ""} ${input.publisher || ""} ${input.formatName || ""} ${input.fileType || ""}`
  );

  // 1. Audio FIRST (so e.g. "Radio + Bauer Media" never falls into OOH)
  const isAudio = /\b(radio|podcast|podd|acast|spotify audio|ljud|audio)\b/.test(hay);
  if (isAudio) {
    return { categoryTag: "Audio", sectionCategory: "Audio" };
  }

  // 2. Cinema / OLV / Video
  if (
    /\b(olv|webbtv|tv4\s*play|tv4play|twitch|bio|bioreklam|cinema|filmstaden|dcp|tv-?spot|commercial)\b/.test(
      hay
    )
  ) {
    return { categoryTag: "Video", sectionCategory: "Video" };
  }

  // 3. Social Media (SoMe)
  if (
    /\b(meta|instagram|facebook|fb|ig|tiktok|snapchat|snap|linkedin|youtube|pinterest|demand gen|social|some|story|stories|reel|reels|thumbnail|shorts)\b/.test(
      hay
    )
  ) {
    return { categoryTag: "SoMe", sectionCategory: "Social Media (SoMe)" };
  }

  // 4. Explicit large-format printed OOH (e.g. Storvepa / meshduk / frontlit) before DOOH
  const isExplicitPrintedOoh =
    /\b(tryckt\s+utomhus|storvepa|gigantvepa|meshduk|frontlit|keder|fasadvägg|fasadvagg|affisch|pvc-fri)\b/.test(
      hay
    ) && !/\b(dooh|digital\s+ooh|skärm|skarm|led-?skylt|mp4|mov)\b/.test(hay);
  if (isExplicitPrintedOoh) {
    return { categoryTag: "OOH", sectionCategory: "Out of Home (OOH)" };
  }

  // 5. DOOH / Digital Screens BEFORE printed OOH
  if (
    /\b(dooh|digital ooh|digital utomhus|ocean outdoor|play digital|clear channel play|digital eurosize|screen|skärm|skarm|megaskärm|megaskarm|led-?skylt|digital skylt|digitalskylt)\b/.test(
      hay
    )
  ) {
    return { categoryTag: "DOOH", sectionCategory: "Digital Out of Home (DOOH)" };
  }

  // 5. Printed OOH
  if (
    /\b(ooh|utomhus|outdoor|eurosize|adshel|buss|bus|kulturtavla|rulltrapp|stortavla|48-sheet|6-sheet|citylight|poster|affisch|jcdecaux|bauer|clear channel|ströer|stroer|wall street)\b/.test(
      hay
    ) ||
    (input.unit === "mm" && (input.width >= 450 || input.height >= 450))
  ) {
    return { categoryTag: "OOH", sectionCategory: "Out of Home (OOH)" };
  }

  // 6. High-Impact
  if (
    /\b(high-impact|high impact|topscroll|midscroll|adnami|takeover|skin|wallpaper|readpeak)\b/.test(
      hay
    )
  ) {
    return {
      categoryTag: "High-Impact",
      sectionCategory: "Digital Display & High-Impact",
    };
  }

  // 7. Print (never classify 0x0 rows as Print solely because unit defaulted to "mm")
  if (
    /\b(print|tryck|tidning|dagspress|newsprint|tabloid|magasin|magazine|helsida|halvsida|uppslag|kvartssida|svd|dagens industri|dagens nyheter|dn|stampen|gp|göteborgs-posten|weekend|aller|pdf\/x|cmyk|fogra)\b/.test(
      hay
    ) ||
    (input.unit === "mm" && input.width > 0)
  ) {
    return {
      categoryTag: "Print",
      sectionCategory: "Newsprint & Magazines (Print)",
    };
  }

  // 8. Display
  if (
    /\b(display|banner|programmatic|iab|mpu|panorama|widescreen|leaderboard|skyscraper|mobile|desktop|html5|schibsted|bonnier|aftonbladet|expressen|adform)\b/.test(
      hay
    ) ||
    (input.unit === "px" && input.width > 0)
  ) {
    return {
      categoryTag: "Display",
      sectionCategory: "Digital Display & High-Impact",
    };
  }

  return { categoryTag: "Other", sectionCategory: "Other Formats" };
}

export function inferDefaultBleedMm(
  unit: DimensionUnit,
  sectionCategory: SectionCategory,
  bleedOrSafeText?: string
): number {
  const txt = norm(bleedOrSafeText || "");
  if (/\b(no bleed|0\s*mm|utan utfall|inget utfall)\b/.test(txt)) {
    return 0;
  }
  const explicitMatch = txt.match(/(\d+(?:[.,]\d+)?)\s*mm\s*(?:bleed|utfall|beschnitt)/i);
  if (explicitMatch) {
    return parseFloat(explicitMatch[1].replace(",", "."));
  }
  const numOnly = txt.match(/^(\d+(?:[.,]\d+)?)\s*(?:mm)?$/);
  if (numOnly && unit === "mm") {
    return parseFloat(numOnly[1].replace(",", "."));
  }
  if (unit === "px") return 0;
  if (sectionCategory === "Out of Home (OOH)") return 5;
  if (sectionCategory === "Newsprint & Magazines (Print)") return 3;
  return 3;
}

export function inferDefaultSafeMarginMm(
  unit: DimensionUnit,
  sectionCategory: SectionCategory,
  safeZoneText?: string
): number {
  if (unit === "px") return 0;
  const txt = norm(safeZoneText || "");
  const match = txt.match(/(\d+(?:[.,]\d+)?)\s*mm\s*(?:margin|marginal|text|safe)/i);
  if (match) {
    return parseFloat(match[1].replace(",", "."));
  }
  if (sectionCategory === "Out of Home (OOH)") return 15;
  return 5;
}
