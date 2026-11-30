export type DimensionUnit = "mm" | "px";

export type CategoryTag =
  | "SoMe"
  | "OOH"
  | "DOOH"
  | "Print"
  | "Display"
  | "High-Impact"
  | "Audio"
  | "Video"
  | "Other";

export type SectionCategory =
  | "Social Media (SoMe)"
  | "Digital Display & High-Impact"
  | "Out of Home (OOH)"
  | "Digital Out of Home (DOOH)"
  | "Newsprint & Magazines (Print)"
  | "Video"
  | "Audio"
  | "Other Formats";

const VALID_SECTION_CATEGORIES = new Set<SectionCategory>([
  "Social Media (SoMe)",
  "Digital Display & High-Impact",
  "Out of Home (OOH)",
  "Digital Out of Home (DOOH)",
  "Newsprint & Magazines (Print)",
  "Video",
  "Audio",
  "Other Formats",
]);

const CATEGORY_TAG_TO_SECTION: Record<CategoryTag, SectionCategory> = {
  SoMe: "Social Media (SoMe)",
  Display: "Digital Display & High-Impact",
  "High-Impact": "Digital Display & High-Impact",
  OOH: "Out of Home (OOH)",
  DOOH: "Digital Out of Home (DOOH)",
  Print: "Newsprint & Magazines (Print)",
  Video: "Video",
  Audio: "Audio",
  Other: "Other Formats",
};

export function normalizeSectionCategory(
  section: string | undefined,
  categoryTag?: CategoryTag,
  hintText?: string
): SectionCategory {
  // Plans imported before OOH and DOOH were split keep the combined name.
  if (section === "Out of Home (OOH & DOOH)") {
    return categoryTag === "DOOH" ? "Digital Out of Home (DOOH)" : "Out of Home (OOH)";
  }
  if (section === "Audio & Video") {
    if (
      categoryTag === "Audio" ||
      /\b(radio|podcast|podd|acast|audio|ljud)\b/i.test(hintText || "")
    ) {
      return "Audio";
    }
    return "Video";
  }
  if (section && VALID_SECTION_CATEGORIES.has(section as SectionCategory)) {
    return section as SectionCategory;
  }
  if (categoryTag && CATEGORY_TAG_TO_SECTION[categoryTag]) {
    return CATEGORY_TAG_TO_SECTION[categoryTag];
  }
  return "Other Formats";
}

export function normalizePlanDocument(doc: MediaPlanDocument): MediaPlanDocument {
  return {
    ...doc,
    formats: Array.isArray(doc.formats)
      ? doc.formats.map((f) => ({
          ...f,
          sectionCategory: normalizeSectionCategory(
            f.sectionCategory as string | undefined,
            f.categoryTag,
            `${f.publisher} ${f.formatName}`
          ),
        }))
      : [],
  };
}

export interface FormatAnomaly {
  message: string;
  standardDimensions: string;
  standardWidth: number;
  standardHeight: number;
  standardUnit: DimensionUnit;
  standardBleedMm?: number;
  resolved?: boolean;
}

export interface DeliveryNote {
  id: string;
  title: string;
  body: string;
  appliesTo?: string;
  sourceSheet?: string;
  sourceRow?: number;
}

export interface MediaFormatItem {
  id: string;
  publisher: string;
  formatName: string;
  categoryTag: CategoryTag;
  sectionCategory: SectionCategory;
  width: number;
  height: number;
  unit: DimensionUnit;
  bleedMm: number;
  safeMarginMm?: number;
  dimensions: string;
  widthRatio: number;
  heightRatio: number;
  ratioLabel: string;
  deadline: string;
  deadlineIso?: string;
  deadlinePrecision?: "day" | "week" | "tbd";
  safeZone: string;
  fileType: string;
  colorProfile?: string;
  specsLabel: string;
  specsUrl: string;
  notes?: string;
  sourceSheet?: string;
  sourceRow?: number;
  matchedSpecId?: string;
  confidence?: number;
  specMatchConfidence?: number;
  durationSec?: number;
  maxFileSizeMb?: number;
  parseWarning?: string;
  anomaly?: FormatAnomaly;
}

export interface PrivacySanitizationReport {
  strippedColumns: string[];
  redactedCellsCount: number;
  droppedFinancialRows: number;
  sheetsIncluded: string[];
}

export interface SanitizedSheet {
  name: string;
  rows: string[][];
  rowNumbers?: number[];
}

export interface SanitizedWorkbookPayload {
  fileName: string;
  sheets: SanitizedSheet[];
  privacyReport: PrivacySanitizationReport;
}

export interface ParseReport {
  fileName: string;
  sheetsScanned: string[];
  sheetsUsed: string[];
  totalRowsInspected: number;
  parsedCount: number;
  enrichedCount: number;
  warningCount: number;
  detectedColumns: Record<string, string>;
  parseMethod?: "local" | "ai-hybrid" | "ai-multi-agent";
  /** How confident the parser is that the sheet was understood. */
  confidence?: "high" | "medium" | "low";
  /** Plain-language notes shown right after import (fallbacks, skipped sheets, etc.). */
  notices?: string[];
  aiProvider?: string;
  aiModel?: string;
  aiFallbackReason?: string;
  agentTimingsMs?: Record<string, number>;
  missingSpecsLogged?: number;
  privacyReport?: PrivacySanitizationReport;
}

export interface MediaPlanDocument {
  id: string;
  version: number;
  schemaVersion?: number;
  clientName: string;
  campaignName: string;
  createdAt: string;
  updatedAt: string;
  sourceFileName?: string;
  parseReport?: ParseReport;
  formats: MediaFormatItem[];
  deliveryNotes?: DeliveryNote[];
}

/** Where a save came from, shown as "Last edited …" in the UI. */
export type PlanEditSource = "desktop" | "mobile" | "tablet" | "unknown";

export interface PlanEditInfo {
  /** ISO timestamp of the last save. */
  at: string;
  /** Document version produced by that save. */
  version: number;
  /** Optional human label the editor chose for itself (e.g. "Anna"). */
  editor?: string;
  source?: PlanEditSource;
}

export interface ExtractedRawDeliverable {
  publisher: string;
  formatName: string;
  channelHint?: string;
  categoryTag: CategoryTag;
  width: number;
  height: number;
  unit: DimensionUnit;
  bleedMm?: number;
  safeMarginMm?: number;
  durationSec?: number;
  maxFileSizeMb?: number;
  deadlineIso?: string;
  deadlineLabel?: string;
  safeZone?: string;
  fileType?: string;
  specsUrl?: string;
  notes?: string;
  sourceSheet: string;
  sourceRow?: number;
  confidence: number;
}

export interface StoredPlanRecord {
  id: string;
  editTokenHash: string;
  document: MediaPlanDocument;
  /** Audit trail of recent saves, newest last. Capped at 20 entries. */
  edits?: PlanEditInfo[];
}

export const MAX_STORED_EDITS = 20;

export interface PlanPatchPayload {
  clientName?: string;
  campaignName?: string;
  sourceFileName?: string;
  parseReport?: ParseReport;
  formats?: MediaFormatItem[];
  deliveryNotes?: DeliveryNote[];
  /**
   * The version the editor loaded. When present, the save is rejected with 409
   * if someone else saved in the meantime.
   */
  expectedVersion?: number;
  /** Optional label for this editor, stored with the save. */
  editor?: string;
  /** Coarse client type, stored with the save. */
  source?: PlanEditSource;
}

export interface GroupedFormatEntry {
  master: MediaFormatItem;
  items: MediaFormatItem[];
  earliestDeadlineIso?: string;
  earliestDeadline: string;
}

export function formatDimensionsLabel(
  width: number,
  height: number,
  unit: DimensionUnit
): string {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return "Dimensions missing";
  }
  const w = Number.isInteger(width) ? String(width) : width.toFixed(1).replace(/\.0$/, "");
  const h = Number.isInteger(height) ? String(height) : height.toFixed(1).replace(/\.0$/, "");
  return `${w} × ${h} ${unit}`;
}

const KNOWN_RATIOS: Array<{ w: number; h: number; label: string }> = [
  { w: 1, h: 1, label: "1:1" },
  { w: 4, h: 5, label: "4:5" },
  { w: 9, h: 16, label: "9:16" },
  { w: 16, h: 9, label: "16:9" },
  { w: 2, h: 3, label: "2:3" },
  { w: 3, h: 2, label: "3:2" },
  { w: 4, h: 3, label: "4:3" },
  { w: 3, h: 4, label: "3:4" },
  { w: 6, h: 5, label: "6:5" },
  { w: 2, h: 1, label: "2:1" },
  { w: 1, h: 2, label: "1:2" },
  { w: 7, h: 10, label: "7:10" },
];

export function computeAspectRatio(
  width: number,
  height: number
): { widthRatio: number; heightRatio: number; ratioLabel: string } {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { widthRatio: 1, heightRatio: 1, ratioLabel: "TBD" };
  }

  const ratio = width / height;
  for (const candidate of KNOWN_RATIOS) {
    const candidateRatio = candidate.w / candidate.h;
    const diff = Math.abs(ratio - candidateRatio) / candidateRatio;
    if (diff <= 0.015) {
      return {
        widthRatio: candidate.w,
        heightRatio: candidate.h,
        ratioLabel: candidate.label,
      };
    }
  }

  if (ratio >= 1) {
    const rounded = Number(ratio.toFixed(2));
    return {
      widthRatio: rounded,
      heightRatio: 1,
      ratioLabel: `${rounded}:1`,
    };
  }

  const inv = Number((height / width).toFixed(2));
  return {
    widthRatio: 1,
    heightRatio: inv,
    ratioLabel: `1:${inv}`,
  };
}

export function groupIdenticalFormats(formats: MediaFormatItem[]): GroupedFormatEntry[] {
  return groupFormats(formats, (fmt) =>
    `${fmt.publisher.toLowerCase().trim()}|${fmt.width}|${fmt.height}|${fmt.unit}|${fmt.bleedMm}|${fmt.sectionCategory}`
  );
}

/**
 * One entry per artwork size, across publishers and channels: a Meta story
 * and a Snapchat ad at 1080 × 1920 px share one master. Bleed only splits
 * print sizes, since it changes the InDesign template. Sorted by earliest deadline.
 */
export function groupFormatsBySize(formats: MediaFormatItem[]): GroupedFormatEntry[] {
  return groupFormats(
    formats,
    (fmt) => `${fmt.width}|${fmt.height}|${fmt.unit}|${fmt.unit === "mm" ? fmt.bleedMm : 0}`
  ).sort((a, b) =>
    (a.earliestDeadlineIso || "9999-12-31").localeCompare(b.earliestDeadlineIso || "9999-12-31")
  );
}

/**
 * One creative set per publisher: "Kreativ 1 - 1x1", "- 4x5" and "- 9x16"
 * are the same artwork at three ratios, so they belong on one row. Only names
 * that repeat across different sizes collapse, so "Ramp (X)" keeps its own
 * row rather than merging with "Rollup (Y)".
 */
const CREATIVE_TAG = /\s+[-\u2013\u2014]\s+[^|]{1,60}$/;

function creativeKey(fmt: MediaFormatItem): string {
  const name = fmt.formatName.trim();
  const base = name.replace(CREATIVE_TAG, "").trim() || name;
  return `${fmt.publisher.toLowerCase().trim()}|${base.toLowerCase()}`;
}

export function groupFormatsByCreative(formats: MediaFormatItem[]): GroupedFormatEntry[] {
  const byKey = new Map<string, MediaFormatItem[]>();
  for (const fmt of formats) {
    const key = creativeKey(fmt);
    const bucket = byKey.get(key);
    if (bucket) bucket.push(fmt);
    else byKey.set(key, [fmt]);
  }

  // A set only collapses when its members differ, otherwise a single row
  // would fold an identical repeat into a group that teaches nothing.
  const collapsible = new Set<string>();
  for (const [key, items] of byKey) {
    const sizes = new Set(items.map((i) => `${i.width}|${i.height}|${i.unit}`));
    if (items.length > 1 && sizes.size > 1) collapsible.add(key);
  }

  return groupFormats(formats, (fmt) => {
    const key = creativeKey(fmt);
    return collapsible.has(key) ? key : `__single__:${fmt.id}`;
  }).sort((a, b) =>
    (a.earliestDeadlineIso || "9999-12-31").localeCompare(b.earliestDeadlineIso || "9999-12-31")
  );
}

function groupFormats(
  formats: MediaFormatItem[],
  keyFor: (fmt: MediaFormatItem) => string
): GroupedFormatEntry[] {
  const groups = new Map<string, MediaFormatItem[]>();
  const orderedKeys: string[] = [];

  for (const fmt of formats) {
    const hasDims = fmt.width > 0 && fmt.height > 0;
    const key = hasDims ? keyFor(fmt) : `__unique__:${fmt.id}`;

    let bucket = groups.get(key);
    if (!bucket) {
      bucket = [];
      groups.set(key, bucket);
      orderedKeys.push(key);
    }
    bucket.push(fmt);
  }

  return orderedKeys.map((key) => {
    const items = groups.get(key)!;
    const dated = items
      .filter((item) => Boolean(item.deadlineIso && /^\d{4}-\d{2}-\d{2}$/.test(item.deadlineIso)))
      .sort((a, b) => (a.deadlineIso || "").localeCompare(b.deadlineIso || ""));

    const earliest = dated[0] || items[0];
    const masterBase = items.find((i) => !i.anomaly) || items[0];

    const master: MediaFormatItem =
      items.length > 1 && earliest
        ? {
            ...masterBase,
            deadline: earliest.deadline,
            deadlineIso: earliest.deadlineIso,
            deadlinePrecision: earliest.deadlinePrecision,
          }
        : masterBase;

    return {
      master,
      items,
      earliestDeadlineIso: earliest?.deadlineIso,
      earliestDeadline: earliest?.deadline || "TBD",
    };
  });
}
