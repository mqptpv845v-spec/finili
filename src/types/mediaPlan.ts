export type DimensionUnit = "mm" | "px";

export type ProductionStatus = "todo" | "in_progress" | "needs_info" | "ready" | "delivered";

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
  const safeDoc =
    doc && typeof doc === "object" ? doc : ({} as Partial<MediaPlanDocument>);
  const rawFormats = Array.isArray(safeDoc.formats) ? safeDoc.formats : [];

  const formats = rawFormats
    .filter((f): f is MediaFormatItem => Boolean(f) && typeof f === "object")
    .map((f) => {
      const publisher = typeof f.publisher === "string" ? f.publisher : "";
      const formatName = typeof f.formatName === "string" ? f.formatName : "";
      return {
        ...f,
        publisher,
        formatName,
        sectionCategory: normalizeSectionCategory(
          typeof f.sectionCategory === "string" ? f.sectionCategory : undefined,
          f.categoryTag,
          `${publisher} ${formatName}`
        ),
      };
    });

  return {
    ...(safeDoc as MediaPlanDocument),
    id: typeof safeDoc.id === "string" ? safeDoc.id : "unknown",
    version:
      typeof safeDoc.version === "number" && Number.isFinite(safeDoc.version)
        ? safeDoc.version
        : 1,
    clientName:
      typeof safeDoc.clientName === "string" ? safeDoc.clientName : "Client",
    campaignName:
      typeof safeDoc.campaignName === "string"
        ? safeDoc.campaignName
        : "Media Campaign",
    createdAt:
      typeof safeDoc.createdAt === "string"
        ? safeDoc.createdAt
        : new Date(0).toISOString(),
    updatedAt:
      typeof safeDoc.updatedAt === "string"
        ? safeDoc.updatedAt
        : new Date(0).toISOString(),
    formats,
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
  bookingNumber?: string;
  deliveryCode?: string;
  campaignPeriod?: string;
  deadlineTime?: string;
  proofDeadline?: string;
  deliveryDestination?: string;
  status?: ProductionStatus;
  changeFlag?: "added" | "updated";
  parseWarning?: string;
  anomaly?: FormatAnomaly;
}

export interface TruncatedSheetReport {
  sheetName: string;
  includedRows: number;
  originalRows: number;
  omittedRows: number;
}

export interface PrivacySanitizationReport {
  strippedColumns: string[];
  redactedCellsCount: number;
  droppedFinancialRows: number;
  sheetsIncluded: string[];
  /** Sheets whose source rows were capped before parsing. */
  truncatedSheets?: TruncatedSheetReport[];
  /** Non-sensitive explanations of privacy decisions that need attention. */
  privacyWarnings?: string[];
  /** True when a column could not be classified safely enough for AI transfer. */
  requiresPrivacyReview?: boolean;
  /** False when the sanitized payload must stay local. */
  aiTransmissionAllowed?: boolean;
  /** Machine-readable reasons AI transfer was blocked. */
  aiBlockedReasons?: string[];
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

export interface PlanReconciliationReport {
  localFormatCount: number;
  aiFormatCount: number;
  finalFormatCount: number;
  /** Local formats kept because the AI result did not cover their sheet/row. */
  mergedLocalFormats: number;
  /** AI formats discarded because they referenced unknown sheets. */
  rejectedAiFormats: number;
  /** Sheets where the AI returned nothing and local formats were restored. */
  recoveredSheets: string[];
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
  /** Present when an AI result was reconciled against the local baseline. */
  reconciliation?: PlanReconciliationReport;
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
  bookingNumber?: string;
  deliveryCode?: string;
  campaignPeriod?: string;
  deadlineTime?: string;
  proofDeadline?: string;
  deliveryDestination?: string;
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

export interface CreativeFormatGroup {
  key: string;
  creativeName: string;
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

const CREATIVE_SEPARATOR_RE =
  /^(.+?)(?:\s+[-\u2013\u2014]\s+|\s*[-\u2013\u2014]\s+|\s+[-\u2013\u2014]\s*|\s*\|\s*)(.+)$/;
const CREATIVE_PREFIX_RE =
  /^((?:kreativ|creative|enhet|uttryck|budskap|tema|koncept|version|variant)\s*[A-Z0-9]+)\s+(.+)$/i;

/**
 * Splits a format label like "Kreativ 1 - 1x1" or "FriScanning - 320x320"
 * into its creative name ("Kreativ 1") and variant label ("1x1"), without
 * breaking hyphenated words such as "High-Impact" or "6-spalt".
 */
export function extractCreativeParts(
  formatName: string
): { creativeName: string; variantName: string } | null {
  const trimmed = formatName.trim();
  if (!trimmed) return null;

  const sepMatch = trimmed.match(CREATIVE_SEPARATOR_RE);
  if (sepMatch) {
    const creativeName = sepMatch[1].trim();
    const variantName = sepMatch[2].trim();
    if (creativeName.length >= 2 && creativeName.length <= 48 && variantName.length >= 1) {
      return { creativeName, variantName };
    }
  }

  const prefixMatch = trimmed.match(CREATIVE_PREFIX_RE);
  if (prefixMatch) {
    const creativeName = prefixMatch[1].trim();
    const variantName = prefixMatch[2].trim();
    if (creativeName.length >= 2 && creativeName.length <= 48 && variantName.length >= 1) {
      return { creativeName, variantName };
    }
  }

  return null;
}

/**
 * Groups formats that share a creative name across sizes/channels (2+ items)
 * while keeping singletons or non-matching formats in `standalone`.
 */
export function groupFormatsByCreative(formats: MediaFormatItem[]): {
  creativeGroups: CreativeFormatGroup[];
  standalone: MediaFormatItem[];
} {
  const buckets = new Map<string, { displayName: string; items: MediaFormatItem[] }>();
  const orderedKeys: string[] = [];
  const itemKeys = new Map<string, string>();

  for (const fmt of formats) {
    const parts = extractCreativeParts(fmt.formatName);
    if (!parts) continue;
    const key = parts.creativeName.toLowerCase().replace(/\s+/g, " ");
    itemKeys.set(fmt.id, key);
    const existing = buckets.get(key);
    if (existing) {
      existing.items.push(fmt);
    } else {
      buckets.set(key, { displayName: parts.creativeName, items: [fmt] });
      orderedKeys.push(key);
    }
  }

  const creativeGroups: CreativeFormatGroup[] = [];
  const groupedKeys = new Set<string>();

  for (const key of orderedKeys) {
    const bucket = buckets.get(key)!;
    if (bucket.items.length < 2) continue;
    groupedKeys.add(key);

    const dated = bucket.items
      .filter((item) => Boolean(item.deadlineIso && /^\d{4}-\d{2}-\d{2}$/.test(item.deadlineIso)))
      .sort((a, b) => (a.deadlineIso || "").localeCompare(b.deadlineIso || ""));
    const earliest = dated[0] || bucket.items[0];

    creativeGroups.push({
      key,
      creativeName: bucket.displayName,
      items: bucket.items,
      earliestDeadlineIso: earliest?.deadlineIso,
      earliestDeadline: earliest?.deadline || "TBD",
    });
  }

  const standalone = formats.filter((fmt) => {
    const key = itemKeys.get(fmt.id);
    return !key || !groupedKeys.has(key);
  });

  return { creativeGroups, standalone };
}

/** Returns the stripped variant label inside a creative group (e.g. "320x320"). */
export function getFormatVariantLabel(format: MediaFormatItem, creativeName: string): string {
  const parts = extractCreativeParts(format.formatName);
  if (!parts) return format.formatName;
  const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
  if (norm(parts.creativeName) === norm(creativeName)) {
    return parts.variantName;
  }
  return format.formatName;
}
