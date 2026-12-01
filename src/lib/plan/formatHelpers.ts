import {
  MediaFormatItem,
  ProductionStatus,
  computeAspectRatio,
  formatDimensionsLabel,
} from "@/types/mediaPlan";

export const PRODUCTION_STATUS_ORDER: readonly ProductionStatus[] = [
  "todo",
  "in_progress",
  "ready",
  "delivered",
] as const;

export const PRODUCTION_STATUS_META: Record<
  ProductionStatus,
  { label: string; pillClass: string }
> = {
  todo: {
    label: "To do",
    pillClass: "bg-black/[0.04] text-[#191A1C]/65 border border-black/10",
  },
  in_progress: {
    label: "In progress",
    pillClass: "bg-[#FFFFA8]/70 text-[#4A4232] border border-[#7C705A]/35",
  },
  ready: {
    label: "Ready",
    pillClass: "bg-[#84CCEF]/35 text-[#173537] border border-[#173537]/25",
  },
  delivered: {
    label: "Delivered",
    pillClass: "bg-[#A7F3CF]/50 text-[#0E3B2A] border border-[#149B63]/35",
  },
};

export function nextProductionStatus(current?: ProductionStatus): ProductionStatus {
  const idx = PRODUCTION_STATUS_ORDER.indexOf(current || "todo");
  return PRODUCTION_STATUS_ORDER[(idx + 1) % PRODUCTION_STATUS_ORDER.length];
}

const MM_TO_PT = 72 / 25.4;

/**
 * Digital formats are specified as a ratio (9:16, 1:1, 16:9) because the pixel
 * size is a convention. Print and physical OOH are ordered in millimetres, so
 * a derived ratio like 1:1.48 is noise next to the real size.
 */
export function showsAspectRatio(
  format: Pick<MediaFormatItem, "unit" | "width" | "height" | "ratioLabel">
): boolean {
  if (format.unit !== "px") return false;
  if (!(format.width > 0) || !(format.height > 0)) return false;
  return Boolean(format.ratioLabel) && format.ratioLabel !== "TBD";
}

/** True when a format needs a human follow-up (parse warning or unresolved anomaly). */
export function formatNeedsAttention(format: MediaFormatItem): boolean {
  return Boolean(format.parseWarning) || Boolean(format.anomaly && !format.anomaly.resolved);
}

/** Number of formats that need a human follow-up. */
export function countFormatsNeedingAttention(formats: MediaFormatItem[]): number {
  return formats.filter(formatNeedsAttention).length;
}

/** Short, user-facing reason a format is flagged. Shared by the cards and the review panel. */
export function formatAttentionReason(format: MediaFormatItem): string {
  if (format.anomaly && !format.anomaly.resolved) return format.anomaly.message;
  if (format.parseWarning) return format.parseWarning;
  if (!(format.width > 0) || !(format.height > 0)) {
    return "Size is missing — add width and height before sending this to production.";
  }
  return "";
}

/** Snap a flagged format to the standard size tracked in its anomaly. */
export function resolveFormatToStandard(format: MediaFormatItem): MediaFormatItem {
  if (!format.anomaly) return format;
  const { standardWidth: w, standardHeight: h, standardUnit: u } = format.anomaly;
  const bleed =
    format.anomaly.standardBleedMm !== undefined
      ? format.anomaly.standardBleedMm
      : format.bleedMm;
  const { widthRatio, heightRatio, ratioLabel } = computeAspectRatio(w, h);
  return {
    ...format,
    width: w,
    height: h,
    unit: u,
    bleedMm: bleed,
    dimensions: formatDimensionsLabel(w, h, u),
    widthRatio,
    heightRatio,
    ratioLabel,
    parseWarning: undefined,
    anomaly: { ...format.anomaly, resolved: true },
  };
}

/** Mark a flagged format as reviewed while keeping its custom size. */
export function keepFormatAsCustom(format: MediaFormatItem): MediaFormatItem {
  if (!format.anomaly) {
    return format.parseWarning ? { ...format, parseWarning: undefined } : format;
  }
  return {
    ...format,
    parseWarning: undefined,
    anomaly: { ...format.anomaly, resolved: true },
  };
}

/**
 * Physical production size including bleed, converted to millimetres.
 * Used in the plan summary so designers see exactly what the .idml template will be.
 */
export function formatProductionMm(format: MediaFormatItem): {
  trimWidth: number;
  trimHeight: number;
  bleed: number;
  fullWidth: number;
  fullHeight: number;
} | null {
  if (format.unit !== "mm" || !(format.width > 0) || !(format.height > 0)) return null;
  const trimWidth = format.width;
  const trimHeight = format.height;
  const bleed = Math.max(0, format.bleedMm || 0);
  const trimWidthMm = Math.round(trimWidth * 10) / 10;
  const trimHeightMm = Math.round(trimHeight * 10) / 10;
  return {
    trimWidth: trimWidthMm,
    trimHeight: trimHeightMm,
    bleed,
    fullWidth: Math.round((trimWidth + bleed * 2) * 10) / 10,
    fullHeight: Math.round((trimHeight + bleed * 2) * 10) / 10,
  };
}

/** mm value expressed in PostScript points, the unit InDesign uses internally. */
export function mmToPt(mm: number): string {
  return (mm * MM_TO_PT).toFixed(1);
}

/** Human-friendly English calendar date from an ISO day, e.g. "24 Feb 2027". */
export function formatDeadlineLabel(iso?: string | null): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
  const [y, m, d] = iso.split("-").map(Number);
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  return `${d} ${months[m - 1]} ${y}`;
}

/** Filesystem-safe slug for download names. */
export function planFileSlug(clientName: string, campaignName: string): string {
  return `${clientName}_${campaignName}`
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 80);
}

/** Document title used for the browser print-to-PDF file name. */
export function planDocumentTitle(clientName: string, campaignName: string): string {
  const parts = [clientName, campaignName].map((s) => s.trim()).filter(Boolean);
  return `${parts.join(" — ") || "Finali Plan"} — Plan Summary`;
}

/** Four decimals, the precision InDesign itself stores page geometry in. */
function ptPrecise(mm: number): string {
  return (mm * MM_TO_PT).toFixed(4);
}

export interface IdmlTemplateSpec {
  /** Full-scale trim (print) width/height in mm. */
  widthMm: number;
  heightMm: number;
  /** Full-scale bleed added on every edge. Zero means no bleed box. */
  bleedMm: number;
  /** Full-scale safe-area guide inset from each trim edge. */
  safeMm: number;
  /** Scale denominator written into the InDesign file (1 = 1:1, 10 = 1:10, 100 = 1:100). */
  scaleDenominator: 1 | 10 | 100;
  /** Scaled document page dimensions actually written into the .idml (always <= InDesign 5486.4 mm max). */
  docWidthMm: number;
  docHeightMm: number;
  docBleedMm: number;
  docSafeMm: number;
  /** True when margins fall back to the Finali default rather than the plan. */
  safeIsDefault: boolean;
  /** mm → pt strings (scaled for InDesign document) as written into the .idml. */
  widthPt: string;
  heightPt: string;
  bleedPt: string;
  safePt: string;
  /** Guide colour seen in InDesign's layers panel. */
  guideColor: "FinaliGuide";
}

function roundMm2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * The geometry {@link buildIdmlBytes} will actually write for this format.
 * Computed with the same clamps and 1:10 large-format scaling so the shown
 * values can never drift from the file or exceed InDesign's 5486.4 mm limit.
 */
export function idmlTemplateSpec(format: MediaFormatItem): IdmlTemplateSpec | null {
  if (format.unit !== "mm" || !(format.width > 0) || !(format.height > 0)) return null;

  const widthMm = Math.max(10, format.width);
  const heightMm = Math.max(10, format.height);
  const bleedMm = Math.max(0, format.bleedMm || 0);
  const isOoh = format.sectionCategory === "Out of Home (OOH)";
  const rawSafe = format.safeMarginMm ?? (isOoh ? 15 : 5);
  const safeMm =
    Math.round(Math.max(0, Math.min(rawSafe, Math.min(widthMm, heightMm) * 0.25)) * 10) / 10;

  const maxSide = Math.max(widthMm, heightMm);
  const scaleDenominator: 1 | 10 | 100 =
    maxSide > 54000 ? 100 : maxSide > 2000 ? 10 : 1;

  const docWidthMm = roundMm2(widthMm / scaleDenominator);
  const docHeightMm = roundMm2(heightMm / scaleDenominator);
  const docBleedMm = roundMm2(bleedMm / scaleDenominator);
  const docSafeMm = roundMm2(safeMm / scaleDenominator);

  return {
    widthMm: Math.round(widthMm * 10) / 10,
    heightMm: Math.round(heightMm * 10) / 10,
    bleedMm: Math.round(bleedMm * 10) / 10,
    safeMm,
    scaleDenominator,
    docWidthMm,
    docHeightMm,
    docBleedMm,
    docSafeMm,
    safeIsDefault: format.safeMarginMm === undefined || format.safeMarginMm === null,
    widthPt: ptPrecise(docWidthMm),
    heightPt: ptPrecise(docHeightMm),
    bleedPt: ptPrecise(docBleedMm),
    safePt: ptPrecise(docSafeMm),
    guideColor: "FinaliGuide",
  };
}

/** "210 × 297 + 3 mm bleed" — one line for cards and tables. */
export function idmlTemplateSummary(format: MediaFormatItem): string | null {
  const spec = idmlTemplateSpec(format);
  if (!spec) return null;
  const bleed = spec.bleedMm > 0 ? `+ ${spec.bleedMm} mm bleed` : "no bleed";
  const scale = spec.scaleDenominator > 1 ? ` · 1:${spec.scaleDenominator}` : "";
  return `${spec.widthMm} × ${spec.heightMm} mm · ${bleed}${scale}`;
}

/** Text for the clipboard: exactly what the designer finds inside the .idml. */
export function idmlTemplateClipboardText(
  format: MediaFormatItem,
  meta?: { clientName?: string; campaignName?: string }
): string | null {
  const spec = idmlTemplateSpec(format);
  if (!spec) return null;
  const name = [meta?.clientName, format.publisher, format.formatName].filter(Boolean).join(" · ");
  const lines = [
    `${name} — InDesign template`,
    `Page (trim): ${spec.widthMm} × ${spec.heightMm} mm (${spec.widthPt} × ${spec.heightPt} pt)`,
  ];
  if (spec.scaleDenominator > 1) {
    lines.push(
      `Scale: 1:${spec.scaleDenominator} (InDesign document ${spec.docWidthMm} × ${spec.docHeightMm} mm · keep images ≥ 1000–1500 ppi at 1:${spec.scaleDenominator})`
    );
  }
  lines.push(
    spec.bleedMm > 0
      ? `Bleed: ${spec.bleedMm} mm on all edges (document ${Math.round((spec.widthMm + spec.bleedMm * 2) * 10) / 10} × ${Math.round((spec.heightMm + spec.bleedMm * 2) * 10) / 10} mm with bleed)`
      : "Bleed: none",
    `Safe area: ${spec.safeMm} mm margin, locked guide on layer "Finali Spec Guide"`,
    `Specs: ${format.fileType}${format.colorProfile ? ` · ${format.colorProfile}` : ""} · deadline ${format.deadline}`
  );
  return lines.join("\n");
}

function asciiFilenameSlug(raw: string): string {
  return raw
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[åÅäÄ]/g, "a")
    .replace(/[öÖ]/g, "o")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .replace(/_+/g, "_");
}

function inferDeliverableExtension(format: MediaFormatItem): string {
  if (format.categoryTag === "Audio") return ".wav";
  const ft = (format.fileType || "").toLowerCase();
  if (format.categoryTag === "Video") return ".mp4";
  if ((ft.includes("mp4") || ft.includes("mov")) && !ft.includes("jpg") && !ft.includes("png")) {
    return ".mp4";
  }
  if (format.unit === "mm" || ft.includes("pdf")) return ".pdf";
  return ".jpg";
}

/**
 * Clean ASCII production filename following agency handoff convention:
 * Client_Publisher_Format_WxHmm[_1to10][_Booking].ext
 */
export function buildDeliverableFilename(
  format: MediaFormatItem,
  meta?: { clientName?: string; campaignName?: string }
): string {
  const clientSlug = asciiFilenameSlug(meta?.clientName || "").slice(0, 20);
  const pubSlug = asciiFilenameSlug(format.publisher || "").slice(0, 22);
  let formatSlug = asciiFilenameSlug(format.formatName || "").slice(0, 28);

  if (pubSlug && formatSlug.toLowerCase().startsWith(`${pubSlug.toLowerCase()}_`)) {
    formatSlug = formatSlug.slice(pubSlug.length + 1);
  } else if (pubSlug && formatSlug.toLowerCase() === pubSlug.toLowerCase()) {
    formatSlug = "";
  }

  const dimTag =
    format.categoryTag === "Audio"
      ? "audio"
      : format.width > 0 && format.height > 0
      ? `${Math.round(format.width)}x${Math.round(format.height)}${format.unit}`
      : "";

  const scaleDenominator = idmlTemplateSpec(format)?.scaleDenominator;
  const scaleTag = scaleDenominator && scaleDenominator > 1 ? `1to${scaleDenominator}` : "";
  const bookingSlug = asciiFilenameSlug(format.bookingNumber || "").slice(0, 18);

  const stem = [clientSlug, pubSlug, formatSlug, dimTag, scaleTag, bookingSlug]
    .filter(Boolean)
    .join("_")
    .slice(0, 96)
    .replace(/_+$/, "");

  return `${stem || "Finali_Deliverable"}${inferDeliverableExtension(format)}`;
}

/** Link carrying this format's target spec into Finali Check. */
export function buildFinaliCheckHref(
  format: MediaFormatItem,
  meta?: { clientName?: string; campaignName?: string }
): string {
  const params = new URLSearchParams();
  if (format.publisher) params.set("publisher", format.publisher);
  if (format.formatName) params.set("format", format.formatName);
  if (format.width > 0) params.set("w", String(format.width));
  if (format.height > 0) params.set("h", String(format.height));
  if (format.unit) params.set("unit", format.unit);
  if (format.unit === "mm") {
    params.set("bleed", String(format.bleedMm ?? 0));
    if (format.safeMarginMm !== undefined) {
      params.set("safe", String(format.safeMarginMm));
    }
  }
  if (format.colorProfile) params.set("icc", format.colorProfile);
  if (format.fileType) params.set("fileType", format.fileType);
  if (format.deadline && format.deadline !== "TBD") {
    params.set("deadline", format.deadline);
  }
  params.set("filename", buildDeliverableFilename(format, meta));
  return `/products/check?${params.toString()}`;
}
