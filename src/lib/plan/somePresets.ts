import {
  CategoryTag,
  ExtractedRawDeliverable,
  MediaFormatItem,
  computeAspectRatio,
  formatDimensionsLabel,
} from "@/types/mediaPlan";
import { matchPublisherSpec } from "@/lib/plan/specHub/repository";

export interface SoMePreset {
  ratioLabel: "1:1" | "4:5" | "9:16";
  slug: string;
  width: number;
  height: number;
  defaultSafeZone: string;
  fileType: string;
  colorProfile: string;
}

export const STANDARD_SOME_PRESETS: readonly SoMePreset[] = [
  {
    ratioLabel: "1:1",
    slug: "1-1",
    width: 1080,
    height: 1080,
    defaultSafeZone: "Full canvas / 40 px margin",
    fileType: "JPG, PNG, MP4",
    colorProfile: "sRGB",
  },
  {
    ratioLabel: "4:5",
    slug: "4-5",
    width: 1080,
    height: 1350,
    defaultSafeZone: "Keep key text centered inside 4:5 frame",
    fileType: "JPG, PNG, MP4",
    colorProfile: "sRGB",
  },
  {
    ratioLabel: "9:16",
    slug: "9-16",
    width: 1080,
    height: 1920,
    defaultSafeZone: "250 px top / 400 px bottom / 50 px sides",
    fileType: "JPG, PNG, MP4",
    colorProfile: "sRGB",
  },
] as const;

const NON_EXPANDING_SOME_PUBLISHERS = /\b(youtube|yt|pinterest)\b/i;
const EXPLICIT_SOME_RATIO_OR_FORMAT =
  /\b(1:1|4:5|9:16|16:9|1\.91:1|2:3|4:3|3:4|1x1|4x5|9x16|16x9|story|stories|reel|reels|shorts|thumbnail|square|kvadrat|landscape|liggande|pin|bumper|in-stream|pre-roll)\b/i;
const GENERIC_SOME_FORMAT_NAME =
  /^(social(\s+ad|\s+media)?|some(\s+ad)?|paid\s+social|ad|annons|placement|placering|format|feed|kampanj)$/i;

export function shouldExpandGenericSoMe(input: {
  categoryTag: CategoryTag;
  publisher: string;
  formatName: string;
  width: number;
  height: number;
}): boolean {
  if (input.categoryTag !== "SoMe") return false;
  if (input.width > 0 && input.height > 0) return false;
  if (NON_EXPANDING_SOME_PUBLISHERS.test(input.publisher || "")) return false;
  if (EXPLICIT_SOME_RATIO_OR_FORMAT.test(input.formatName || "")) return false;
  return true;
}

export function formatSoMeVariantName(
  publisher: string,
  baseFormatName: string,
  ratioLabel: string
): string {
  const trimmed = (baseFormatName || "").trim();
  const pubTrimmed = (publisher || "").trim();
  if (
    !trimmed ||
    GENERIC_SOME_FORMAT_NAME.test(trimmed) ||
    trimmed.toLowerCase() === pubTrimmed.toLowerCase()
  ) {
    return pubTrimmed ? `${pubTrimmed} ${ratioLabel}` : `Social ${ratioLabel}`;
  }
  return `${trimmed} (${ratioLabel})`;
}

export function expandGenericSoMeDeliverables(
  deliverables: ExtractedRawDeliverable[]
): ExtractedRawDeliverable[] {
  const expanded: ExtractedRawDeliverable[] = [];
  const ratioNote = "Standard SoMe format (1:1 / 4:5 / 9:16)";

  for (const item of deliverables) {
    if (!shouldExpandGenericSoMe(item)) {
      expanded.push(item);
      continue;
    }

    const baseNotes = item.notes?.trim() || "";
    const notes = baseNotes
      ? baseNotes.includes(ratioNote)
        ? baseNotes
        : `${baseNotes} · ${ratioNote}`
      : ratioNote;

    for (const preset of STANDARD_SOME_PRESETS) {
      expanded.push({
        ...item,
        formatName: formatSoMeVariantName(item.publisher, item.formatName, preset.ratioLabel),
        width: preset.width,
        height: preset.height,
        unit: "px",
        bleedMm: 0,
        safeMarginMm: 0,
        notes,
      });
    }
  }

  return expanded;
}

function enrichSoMeVariantFormat(
  base: MediaFormatItem,
  preset: SoMePreset,
  id: string
): MediaFormatItem {
  const formatName = formatSoMeVariantName(base.publisher, base.formatName, preset.ratioLabel);
  const { spec } = matchPublisherSpec({
    publisher: base.publisher,
    formatName,
    channelHint: "Social Media (SoMe)",
    width: preset.width,
    height: preset.height,
    unit: "px",
  });

  const { widthRatio, heightRatio, ratioLabel } = computeAspectRatio(
    preset.width,
    preset.height
  );

  const safeZone =
    base.safeZone && base.safeZone !== "Full canvas"
      ? base.safeZone
      : spec?.safeZone || preset.defaultSafeZone;

  const fileType =
    base.fileType && base.fileType !== "HTML5, JPG, PNG, MP4"
      ? base.fileType
      : spec?.fileType || preset.fileType;

  const specsUrl = base.specsUrl || spec?.specsUrl || "";
  const specsLabel = specsUrl
    ? specsUrl.replace(/^https?:\/\/(www\.)?/i, "").split("/")[0] ||
      spec?.specsLabel ||
      "Publisher specs"
    : spec?.specsLabel || "";

  const ratioNote = "Standard SoMe format (1:1 / 4:5 / 9:16)";
  const baseNotes = base.notes?.trim() || "";
  const notes = baseNotes
    ? baseNotes.includes(ratioNote)
      ? baseNotes
      : `${baseNotes} · ${ratioNote}`
    : undefined;

  return {
    ...base,
    id,
    formatName,
    categoryTag: "SoMe",
    sectionCategory: "Social Media (SoMe)",
    width: preset.width,
    height: preset.height,
    unit: "px",
    bleedMm: 0,
    safeMarginMm: 0,
    dimensions: formatDimensionsLabel(preset.width, preset.height, "px"),
    widthRatio,
    heightRatio,
    ratioLabel,
    safeZone,
    fileType,
    colorProfile: spec?.colorProfile || base.colorProfile || preset.colorProfile,
    specsLabel,
    specsUrl,
    notes,
    matchedSpecId: spec?.id || base.matchedSpecId,
    parseWarning: undefined,
    anomaly: undefined,
  };
}

export function expandGenericSoMeFormats(formats: MediaFormatItem[]): MediaFormatItem[] {
  const expanded: MediaFormatItem[] = [];

  for (const fmt of formats) {
    if (!shouldExpandGenericSoMe(fmt)) {
      expanded.push(fmt);
      continue;
    }

    for (const preset of STANDARD_SOME_PRESETS) {
      expanded.push(enrichSoMeVariantFormat(fmt, preset, `${fmt.id}-${preset.slug}`));
    }
  }

  return expanded;
}

export function buildSoMeFormatVariantsFromTemplate(base: MediaFormatItem): MediaFormatItem[] {
  const stamp = Date.now().toString(36);
  return STANDARD_SOME_PRESETS.map((preset, idx) =>
    enrichSoMeVariantFormat(base, preset, `${base.id}-${preset.slug}-${stamp}-${idx}`)
  );
}
