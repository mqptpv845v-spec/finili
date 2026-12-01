import {
  CategoryTag,
  DimensionUnit,
  MediaFormatItem,
  SectionCategory,
  computeAspectRatio,
  formatDimensionsLabel,
} from "@/types/mediaPlan";
import { EnrichedDeliverable } from "@/lib/plan/agents/specMatcherAgent";
import { isMultiSurfacePackageSpec } from "@/lib/plan/specHub/repository";
import {
  inferDefaultBleedMm,
  inferDefaultSafeMarginMm,
} from "@/lib/plan/specDatabase";
import { parseDeadlineValue } from "@/lib/plan/excelParser";

const GHOST_HEADER_FORMAT_REGEX =
  /^(?:format|formatnamn|dimensions|dimensioner|size|storlek|mått|matt|file\s*type|filformat|filtyp|placering|placement|yta|publicist|publisher|channel|kanal|deadline|materialdag|notes?|kommentar)$/i;

const CATEGORY_TO_SECTION: Record<CategoryTag, SectionCategory> = {
  SoMe: "Social Media (SoMe)",
  Display: "Digital Display & High-Impact",
  "High-Impact": "Digital Display & High-Impact",
  OOH: "Out of Home (OOH)",
  DOOH: "Digital Out of Home (DOOH)",
  Print: "Newsprint & Magazines (Print)",
  Audio: "Audio",
  Video: "Video",
  Other: "Other Formats",
};

const PIXEL_ONLY_CATEGORIES = new Set<CategoryTag>([
  "Audio",
  "Video",
  "DOOH",
  "SoMe",
  "Display",
  "High-Impact",
]);

type SocialPlatform =
  | "meta"
  | "tiktok"
  | "snapchat"
  | "linkedin"
  | "youtube"
  | "pinterest"
  | "reddit";

function detectPublisherSocialPlatform(publisher: string): SocialPlatform | null {
  const s = publisher.toLowerCase();
  if (/\b(meta|facebook|fb|instagram|ig)\b/.test(s)) return "meta";
  if (/\b(tiktok|tik tok)\b/.test(s)) return "tiktok";
  if (/\b(snapchat|snap)\b/.test(s)) return "snapchat";
  if (/\blinkedin\b/.test(s)) return "linkedin";
  if (/\b(youtube|yt)\b/.test(s)) return "youtube";
  if (/\bpinterest\b/.test(s)) return "pinterest";
  if (/\breddit\b/.test(s)) return "reddit";
  return null;
}

function detectUrlSocialPlatform(url: string): SocialPlatform | null {
  const s = url.toLowerCase();
  if (/(?:facebook\.com|instagram\.com|fb\.com|meta\.com)/.test(s)) return "meta";
  if (/tiktok\.com/.test(s)) return "tiktok";
  if (/snapchat\.com/.test(s)) return "snapchat";
  if (/linkedin\.com/.test(s)) return "linkedin";
  if (/(?:youtube\.com|youtu\.be)/.test(s)) return "youtube";
  if (/pinterest\.com/.test(s)) return "pinterest";
  if (/(?:reddit\.com|reddithelp\.com)/.test(s)) return "reddit";
  return null;
}

export function runQAGuard(params: {
  enriched: EnrichedDeliverable[];
  dominantYear?: number;
}): MediaFormatItem[] {
  const seenKeys = new Set<string>();
  const results: MediaFormatItem[] = [];

  for (const raw of params.enriched) {
    const publisher = (raw.publisher || "Media Partner").trim();
    const formatName = (raw.formatName || "Placement").trim();
    const width = Number.isFinite(raw.width) && raw.width > 0 ? Math.round(raw.width * 10) / 10 : 0;
    const height = Number.isFinite(raw.height) && raw.height > 0 ? Math.round(raw.height * 10) / 10 : 0;

    // 1. Drop ghost header rows that slipped past extraction
    if (width === 0 && height === 0 && GHOST_HEADER_FORMAT_REGEX.test(formatName)) {
      continue;
    }

    // 2. Enforce categoryTag -> sectionCategory consistency
    const categoryTag: CategoryTag = raw.matchedSpec?.categoryTag || raw.categoryTag || "Other";
    const sectionCategory: SectionCategory = CATEGORY_TO_SECTION[categoryTag];

    const isAudio = categoryTag === "Audio";
    const isVideo = categoryTag === "Video";
    const isDooh = categoryTag === "DOOH";
    const isPixelOnly = PIXEL_ONLY_CATEGORIES.has(categoryTag);

    // 3. Enforce units and bleed rules
    const unit: DimensionUnit = isPixelOnly
      ? "px"
      : raw.unit === "px"
      ? "px"
      : "mm";

    const finalWidth = isAudio ? 0 : width;
    const finalHeight = isAudio ? 0 : height;
    const isPackage =
      !isAudio &&
      finalWidth === 0 &&
      finalHeight === 0 &&
      isMultiSurfacePackageSpec(raw.matchedSpec);

    // 4. Deduplicate identical row/format emissions
    const dedupeKey = `${raw.sourceSheet}|${raw.sourceRow ?? ""}|${publisher.toLowerCase()}|${formatName.toLowerCase()}|${finalWidth}|${finalHeight}|${unit}`;
    if (seenKeys.has(dedupeKey)) {
      continue;
    }
    seenKeys.add(dedupeKey);

    const explicitNoBleed = /\b(no bleed|0\s*mm|utan utfall|inget utfall)\b/i.test(
      `${raw.safeZone || ""} ${raw.notes || ""}`
    );

    const bleedMm =
      isAudio || isVideo || isDooh || unit === "px"
        ? 0
        : typeof raw.bleedMm === "number" &&
          Number.isFinite(raw.bleedMm) &&
          (raw.bleedMm > 0 || explicitNoBleed)
        ? Math.max(0, raw.bleedMm)
        : raw.matchedSpec
        ? raw.matchedSpec.bleedMm
        : inferDefaultBleedMm(unit, sectionCategory, `${raw.safeZone || ""} ${raw.notes || ""}`);

    const safeMarginMm =
      isAudio || isVideo || isDooh || unit === "px"
        ? 0
        : typeof raw.safeMarginMm === "number" &&
          Number.isFinite(raw.safeMarginMm) &&
          (raw.safeMarginMm > 0 || explicitNoBleed)
        ? Math.max(0, raw.safeMarginMm)
        : raw.matchedSpec?.safeMarginMm ??
          inferDefaultSafeMarginMm(
            unit,
            sectionCategory,
            `${raw.safeZone || ""} ${raw.notes || ""}`
          );

    const parsedDeadline = parseDeadlineValue(
      raw.deadlineIso || raw.deadlineLabel || "",
      params.dominantYear
    );

    const { widthRatio, heightRatio, ratioLabel } = isAudio
      ? { widthRatio: 1, heightRatio: 1, ratioLabel: "Audio" }
      : isPackage
      ? { widthRatio: 1, heightRatio: 1, ratioLabel: "Package" }
      : computeAspectRatio(finalWidth, finalHeight);

    const dimensions = isAudio
      ? raw.durationSec
        ? `Audio spot (${raw.durationSec}s)`
        : "Audio deliverable"
      : isPackage
      ? "Multi-surface package"
      : formatDimensionsLabel(finalWidth, finalHeight, unit);

    const pubSocial = detectPublisherSocialPlatform(publisher);
    const rawHasValidUrl = Boolean(raw.specsUrl && /^https?:\/\//i.test(raw.specsUrl));
    const urlSocial = rawHasValidUrl ? detectUrlSocialPlatform(raw.specsUrl!) : null;
    const isCrossPlatformUrlLeak = Boolean(pubSocial && urlSocial && pubSocial !== urlSocial);

    const cleanSpecsUrl =
      rawHasValidUrl && !isCrossPlatformUrlLeak
        ? raw.specsUrl!
        : raw.matchedSpec?.specsUrl || "";

    const specsLabel = cleanSpecsUrl
      ? cleanSpecsUrl.replace(/^https?:\/\/(www\.)?/i, "").split("/")[0] ||
        raw.matchedSpec?.specsLabel ||
        "Publisher specs"
      : raw.matchedSpec?.specsLabel || "";

    const safeZone = isAudio
      ? raw.safeZone || raw.matchedSpec?.safeZone || "Audio spot — no visual dimensions"
      : raw.safeZone?.trim() ||
        raw.matchedSpec?.safeZone ||
        (isVideo
          ? "Video deliverable — 16:9 safe area"
          : unit === "mm"
          ? bleedMm > 0
            ? `+${bleedMm} mm bleed / ${safeMarginMm} mm text margin`
            : `Type area ${safeMarginMm} mm from trim · No bleed`
          : "Full canvas");

    const fileType = isAudio
      ? raw.fileType?.trim() || raw.matchedSpec?.fileType || "MP3 / WAV (48 kHz)"
      : raw.fileType?.trim() ||
        raw.matchedSpec?.fileType ||
        (isVideo
          ? "MP4 / MOV (H.264)"
          : unit === "mm"
          ? "PDF/X-4 (CMYK 300 dpi)"
          : "HTML5, JPG, PNG, MP4");

    const colorProfile = isAudio
      ? undefined
      : raw.matchedSpec?.colorProfile ||
        (isVideo ? "Rec.709 / sRGB" : unit === "mm" ? "CoatedFOGRA39.icc" : "sRGB");

    const parseWarning =
      !isAudio && !isPackage && (finalWidth <= 0 || finalHeight <= 0)
        ? "Dimensions not detected — click to enter"
        : undefined;

    const maxFileSizeMb =
      typeof raw.maxFileSizeMb === "number" &&
      Number.isFinite(raw.maxFileSizeMb) &&
      raw.maxFileSizeMb > 0
        ? raw.maxFileSizeMb
        : undefined;

    const cleanField = (v?: string): string | undefined => {
      const t = v?.trim();
      if (!t || /^(?:n\/?a|null|none|-+|–|—)$/i.test(t)) return undefined;
      return t;
    };

    const rawTimeMatch = `${raw.deadlineTime || ""} ${raw.deadlineLabel || ""}`.match(
      /(?:kl\.?\s*)?(\d{1,2}[:.]\d{2})\b/i
    );
    const deadlineTime =
      cleanField(raw.deadlineTime)?.replace(".", ":") ||
      (rawTimeMatch ? rawTimeMatch[1].replace(".", ":") : undefined);

    results.push({
      id: `ai-fmt-${results.length + 1}`,
      publisher,
      formatName,
      categoryTag,
      sectionCategory,
      width: finalWidth,
      height: finalHeight,
      unit,
      bleedMm,
      safeMarginMm,
      dimensions,
      widthRatio,
      heightRatio,
      ratioLabel,
      deadline:
        parsedDeadline.label !== "TBD"
          ? parsedDeadline.label
          : raw.deadlineLabel?.trim() || "TBD",
      deadlineIso: parsedDeadline.iso,
      deadlinePrecision: parsedDeadline.precision,
      safeZone,
      fileType,
      colorProfile,
      specsLabel,
      specsUrl: cleanSpecsUrl,
      notes: raw.notes?.trim() || undefined,
      sourceSheet: raw.sourceSheet,
      sourceRow: raw.sourceRow,
      matchedSpecId: raw.matchedSpec?.id,
      confidence: raw.confidence,
      specMatchConfidence: raw.specMatchConfidence,
      durationSec: raw.durationSec,
      maxFileSizeMb,
      bookingNumber: cleanField(raw.bookingNumber),
      deliveryCode: cleanField(raw.deliveryCode),
      campaignPeriod: cleanField(raw.campaignPeriod),
      deadlineTime,
      proofDeadline: cleanField(raw.proofDeadline),
      deliveryDestination: cleanField(raw.deliveryDestination),
      parseWarning,
      anomaly: raw.anomaly,
    });
  }

  return results;
}
