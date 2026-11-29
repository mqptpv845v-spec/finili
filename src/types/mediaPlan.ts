export type DimensionUnit = "mm" | "px";

export type CategoryTag =
  | "SoMe"
  | "OOH"
  | "DOOH"
  | "Print"
  | "Display"
  | "High-Impact"
  | "Other";

export type SectionCategory =
  | "Social Media (SoMe)"
  | "Digital Display & High-Impact"
  | "Out of Home (OOH & DOOH)"
  | "Newsprint & Magazines (Print)"
  | "Other Formats";

export interface FormatAnomaly {
  message: string;
  standardDimensions: string;
  standardWidth: number;
  standardHeight: number;
  standardUnit: DimensionUnit;
  standardBleedMm?: number;
  resolved?: boolean;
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
  safeZone: string;
  fileType: string;
  colorProfile?: string;
  specsLabel: string;
  specsUrl: string;
  notes?: string;
  sourceSheet?: string;
  sourceRow?: number;
  matchedSpecId?: string;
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
  parseMethod?: "local" | "ai-hybrid";
  aiModel?: string;
  aiFallbackReason?: string;
  privacyReport?: PrivacySanitizationReport;
}

export interface MediaPlanDocument {
  id: string;
  version: number;
  clientName: string;
  campaignName: string;
  createdAt: string;
  updatedAt: string;
  sourceFileName?: string;
  parseReport?: ParseReport;
  formats: MediaFormatItem[];
}

export interface PlanPatchPayload {
  clientName?: string;
  campaignName?: string;
  sourceFileName?: string;
  parseReport?: ParseReport;
  formats?: MediaFormatItem[];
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
