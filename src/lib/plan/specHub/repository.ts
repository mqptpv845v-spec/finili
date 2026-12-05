import socialSpecsRaw from "@/data/spec-hub/social.json";
import displaySpecsRaw from "@/data/spec-hub/display.json";
import oohSpecsRaw from "@/data/spec-hub/ooh.json";
import doohSpecsRaw from "@/data/spec-hub/dooh.json";
import printSpecsRaw from "@/data/spec-hub/print.json";
import audioVideoSpecsRaw from "@/data/spec-hub/audio-video.json";
import {
  CategoryTag,
  DimensionUnit,
  FormatAnomaly,
  SectionCategory,
  formatDimensionsLabel,
  normalizeSectionCategory,
} from "@/types/mediaPlan";
import {
  MediaSpecRecord,
  SpecCandidate,
  SpecQueryInput,
  SpecRepository,
} from "@/lib/plan/specHub/types";

const RAW_SPEC_CATALOG: MediaSpecRecord[] = [
  ...(socialSpecsRaw as unknown as MediaSpecRecord[]),
  ...(displaySpecsRaw as unknown as MediaSpecRecord[]),
  ...(oohSpecsRaw as unknown as MediaSpecRecord[]),
  ...(doohSpecsRaw as unknown as MediaSpecRecord[]),
  ...(printSpecsRaw as unknown as MediaSpecRecord[]),
  ...(audioVideoSpecsRaw as unknown as MediaSpecRecord[]),
];

function normalizeSpecRecord(raw: MediaSpecRecord): MediaSpecRecord {
  const categoryTag =
    (raw.sectionCategory === "Out of Home (OOH)" ||
      raw.sectionCategory === "Digital Out of Home (DOOH)") &&
    raw.categoryTag === "High-Impact"
      ? raw.unit === "px"
        ? "DOOH"
        : "OOH"
      : raw.categoryTag;

  const maxFileSizeMb =
    typeof raw.maxFileSizeMb === "number" && Number.isFinite(raw.maxFileSizeMb) && raw.maxFileSizeMb > 0
      ? raw.maxFileSizeMb
      : undefined;

  const minDpi =
    typeof raw.minDpi === "number" && Number.isFinite(raw.minDpi) && raw.minDpi > 0
      ? raw.minDpi
      : undefined;

  return {
    ...raw,
    categoryTag,
    sectionCategory: normalizeSectionCategory(
      raw.sectionCategory as string | undefined,
      categoryTag,
      `${raw.publisher} ${raw.formatName}`
    ),
    maxFileSizeMb,
    minDpi,
  };
}

export function isPlaceholderSpec(spec: MediaSpecRecord): boolean {
  return /\bplaceholder\b/i.test(`${spec.formatName} ${spec.safeZone} ${spec.notes || ""}`);
}

export function isMultiSurfacePackageSpec(spec?: { width: number; height: number; categoryTag: string; formatName: string; notes?: string }): boolean {
  if (!spec) return false;
  return (
    spec.width === 0 &&
    spec.height === 0 &&
    spec.categoryTag !== "Audio" &&
    /\b(multi-yta|domination|multi-surface)\b/i.test(`${spec.formatName} ${spec.notes || ""}`)
  );
}

const DEDUPED_SPECS: MediaSpecRecord[] = [];
const SPEC_BY_ID = new Map<string, MediaSpecRecord>();

for (const rawSpec of RAW_SPEC_CATALOG) {
  if (!rawSpec?.id || SPEC_BY_ID.has(rawSpec.id)) continue;
  const spec = normalizeSpecRecord(rawSpec);
  SPEC_BY_ID.set(spec.id, spec);
  DEDUPED_SPECS.push(spec);
}

const GENERIC_FORMAT_ALIASES = new Set([
  "full page",
  "helsida",
  "half page",
  "halvsida",
  "1/1",
  "1/2",
  "square",
  "1:1",
  "video",
  "story",
  "box",
  "modul",
  "affisch",
  "poster",
  "banner",
  "tabloid",
  "magazine",
  "magasin",
  "landscape",
  "portrait",
  "vertical",
]);

type SocialFamily =
  | "meta"
  | "tiktok"
  | "snapchat"
  | "linkedin"
  | "youtube"
  | "pinterest"
  | "reddit"
  | "google-demand-gen";

function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/(\d)\s*[x×*]\s*(\d)/g, "$1x$2")
    .replace(/[×*]/g, "x")
    .replace(/\s+/g, " ")
    .trim();
}

function hasAlias(haystack: string, alias: string): boolean {
  if (!haystack || !alias) return false;
  const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[^a-zåäö0-9])${escaped}(?=$|[^a-zåäö0-9])`, "i").test(haystack);
}

function isDimensionOnlyLabel(value: string): boolean {
  return /^\d+(?:[.,]\d+)?\s*x\s*\d+(?:[.,]\d+)?(?:\s*(?:px|mm))?$/i.test(
    value.trim()
  );
}

function detectSocialFamily(text: string): SocialFamily | null {
  if (!text) return null;
  if (/\b(google demand gen|demand gen|discovery ad|google ads)\b/i.test(text)) {
    return "google-demand-gen";
  }
  if (/\b(youtube|yt|youtube shorts)\b/i.test(text)) return "youtube";
  if (/\b(tiktok|tik tok)\b/i.test(text)) return "tiktok";
  if (/\b(snapchat|snap)\b/i.test(text)) return "snapchat";
  if (/\b(linkedin|linked in)\b/i.test(text)) return "linkedin";
  if (/\b(pinterest|pin)\b/i.test(text)) return "pinterest";
  if (/\b(reddit|reddit ads)\b/i.test(text)) return "reddit";
  if (/\b(meta|facebook|fb|instagram|ig)\b/i.test(text)) return "meta";
  return null;
}

function getSpecSocialFamily(spec: MediaSpecRecord): SocialFamily | null {
  if (spec.categoryTag !== "SoMe") return null;
  return detectSocialFamily(`${spec.publisher} ${spec.publisherAliases.join(" ")}`);
}

export function findCandidateSpecs(query: SpecQueryInput): SpecCandidate[] {
  const pubNorm = norm(query.publisher || "");
  const fmtNorm = norm(query.formatName || "");
  const chNorm = norm(query.channelHint || "");
  const combined = `${pubNorm} ${fmtNorm} ${chNorm}`.trim();

  const isAudioQuery =
    query.categoryTag === "Audio" ||
    /\b(radio|podcast|podd|acast|audio spot|ljudspott)\b/i.test(combined);
  const isDigitalOutdoorQuery =
    query.categoryTag === "DOOH" ||
    /\b(dooh|digital|play|skärm|skarm|megaskärm|megaskarm|led|screen|digisize|metrovision)\b/i.test(
      combined
    );
  const querySocialFamily = detectSocialFamily(`${pubNorm} ${chNorm} ${fmtNorm}`);
  const limit = Math.max(1, Math.min(12, query.limit ?? 6));

  const scored: SpecCandidate[] = [];

  for (const spec of DEDUPED_SPECS) {
    if (isPlaceholderSpec(spec)) {
      continue;
    }

    // 1. Strict Audio isolation
    if (isAudioQuery && spec.categoryTag !== "Audio") {
      continue;
    }
    if (!isAudioQuery && spec.categoryTag === "Audio") {
      continue;
    }

    // 2. Social platform exclusivity guard
    const specSocialFamily = getSpecSocialFamily(spec);
    if (querySocialFamily && specSocialFamily && querySocialFamily !== specSocialFamily) {
      continue;
    }

    let score = 0;
    const reasons: string[] = [];

    const pubHit = spec.publisherAliases.some((a) => hasAlias(pubNorm, a));
    if (pubHit) {
      score += 5;
      reasons.push("publisher_match");
    } else if (chNorm && spec.publisherAliases.some((a) => hasAlias(chNorm, a))) {
      score += 4;
      reasons.push("channel_publisher_match");
    }

    let bestAliasLen = 0;
    let distinctiveFormatHit = false;
    for (const alias of spec.formatAliases) {
      if (hasAlias(fmtNorm, alias) || hasAlias(combined, alias)) {
        bestAliasLen = Math.max(bestAliasLen, alias.length);
        if (
          !GENERIC_FORMAT_ALIASES.has(alias.toLowerCase()) &&
          !isDimensionOnlyLabel(alias)
        ) {
          distinctiveFormatHit = true;
        }
      }
    }
    if (bestAliasLen > 0) {
      score += 5 + Math.min(4, Math.floor(bestAliasLen / 4));
      reasons.push("format_alias_match");
    }

    const exactFormatHit = fmtNorm.length > 0 && fmtNorm === norm(spec.formatName);
    if (exactFormatHit) {
      score += 6;
      if (!isDimensionOnlyLabel(fmtNorm)) {
        distinctiveFormatHit = true;
      }
      reasons.push("exact_format_name");
    }

    let exactDimHit = false;
    if (
      query.width &&
      query.height &&
      query.width > 0 &&
      query.height > 0 &&
      spec.width > 0 &&
      spec.height > 0 &&
      (!query.unit || query.unit === spec.unit)
    ) {
      const wDiff = Math.abs(query.width - spec.width) / spec.width;
      const hDiff = Math.abs(query.height - spec.height) / spec.height;
      if (wDiff < 0.01 && hDiff < 0.01) {
        score += 6;
        exactDimHit = true;
        reasons.push("exact_dimensions");
      } else {
        // Orientation guard: landscape vs portrait mismatch
        const qRatio = query.width / query.height;
        const sRatio = spec.width / spec.height;
        const oppositeOrientation =
          (qRatio > 1.15 && sRatio < 0.87) || (qRatio < 0.87 && sRatio > 1.15);
        if (oppositeOrientation) {
          score -= 12;
          reasons.push("orientation_mismatch_penalty");
        }
      }
    }

    if (query.categoryTag && query.categoryTag === spec.categoryTag) {
      score += 2;
      reasons.push("category_match");
    }

    if (querySocialFamily && spec.categoryTag === "SoMe" && !specSocialFamily) {
      score -= 6;
      reasons.push("generic_some_penalty");
    }

    if (isDigitalOutdoorQuery) {
      if (spec.categoryTag === "DOOH") {
        score += 4;
        reasons.push("dooh_preference");
      } else if (spec.categoryTag === "OOH" && spec.unit === "mm") {
        score -= 8;
        reasons.push("printed_ooh_penalty");
      }
    }

    // Prevent generic display queries (e.g. "Programmatic 320x320") from matching Content Display / Native unless asked
    const isContentDisplaySpec = /\b(?:content[- ]display|native)\b/i.test(
      `${spec.id} ${spec.formatName}`
    );
    if (isContentDisplaySpec) {
      const asksForContent =
        /\b(?:content|native)\b/i.test(combined) ||
        spec.publisherAliases.some((a) => hasAlias(pubNorm, a));
      if (!asksForContent) {
        score -= 8;
        reasons.push("content_display_specificity_penalty");
      }
    }

    if (query.unit && query.width && query.width > 0 && query.unit !== spec.unit) {
      score -= 10;
      reasons.push("unit_mismatch_penalty");
    }

    if (score > 0) {
      scored.push({
        spec,
        score,
        pubHit: pubHit || Boolean(chNorm && spec.publisherAliases.some((a) => hasAlias(chNorm, a))),
        formatHit: bestAliasLen > 0 || exactFormatHit,
        distinctiveFormatHit,
        exactDimHit,
        reasons,
      });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}

export const jsonSpecRepository: SpecRepository = {
  listAll: () => DEDUPED_SPECS,
  getById: (id: string) => SPEC_BY_ID.get(id),
  findCandidates: findCandidateSpecs,
};

export type PublisherSpec = MediaSpecRecord;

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
