import {
  CategoryTag,
  DeliveryNote,
  DimensionUnit,
  FormatAnomaly,
  MediaFormatItem,
  MediaPlanDocument,
  ParseReport,
  PlanPatchPayload,
  ProductionStatus,
  SanitizedSheet,
  SanitizedWorkbookPayload,
  normalizeSectionCategory,
} from "@/types/mediaPlan";

const CATEGORY_TAGS = new Set<CategoryTag>([
  "SoMe",
  "OOH",
  "DOOH",
  "Print",
  "Display",
  "High-Impact",
  "Audio",
  "Video",
  "Other",
]);

const PRODUCTION_STATUSES = new Set<ProductionStatus>([
  "todo",
  "in_progress",
  "needs_info",
  "ready",
  "delivered",
]);

const MAX_FORMATS = 500;
const MAX_DELIVERY_NOTES = 100;
const MAX_SHEETS = 40;
const MAX_ROWS_PER_SHEET = 500;
const MAX_COLS_PER_SHEET = 64;
const MAX_CELL_CHARS = 5_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function boundedString(value: unknown, max: number): string | undefined {
  if (typeof value !== "string") return undefined;
  return value.trim().slice(0, max);
}

function finiteNumber(
  value: unknown,
  min: number,
  max: number
): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  if (value < min || value > max) return undefined;
  return value;
}

function optionalString(
  target: Record<string, unknown>,
  key: string,
  max: number
): string | undefined {
  return boundedString(target[key], max);
}

function sanitizeAnomaly(raw: unknown): FormatAnomaly | undefined {
  if (!isRecord(raw)) return undefined;
  const message = boundedString(raw.message, 500);
  const standardDimensions = boundedString(raw.standardDimensions, 120);
  const standardWidth = finiteNumber(raw.standardWidth, 0, 100_000);
  const standardHeight = finiteNumber(raw.standardHeight, 0, 100_000);
  const standardUnit =
    raw.standardUnit === "mm" || raw.standardUnit === "px"
      ? raw.standardUnit
      : undefined;
  if (
    !message ||
    !standardDimensions ||
    standardWidth === undefined ||
    standardHeight === undefined ||
    !standardUnit
  ) {
    return undefined;
  }
  return {
    message,
    standardDimensions,
    standardWidth,
    standardHeight,
    standardUnit,
    standardBleedMm: finiteNumber(raw.standardBleedMm, 0, 1_000),
    resolved: typeof raw.resolved === "boolean" ? raw.resolved : undefined,
  };
}

/**
 * Runtime-safe conversion of an untrusted format object. Returns null when
 * the value is not a usable format (for example `null` or an array).
 */
export function sanitizeMediaFormatItem(
  raw: unknown,
  index = 0
): MediaFormatItem | null {
  if (!isRecord(raw)) return null;

  const publisher = boundedString(raw.publisher, 200);
  const formatName = boundedString(raw.formatName, 300);
  if (publisher === undefined || formatName === undefined) return null;
  if (!publisher && !formatName) return null;

  const categoryTag = CATEGORY_TAGS.has(raw.categoryTag as CategoryTag)
    ? (raw.categoryTag as CategoryTag)
    : "Other";
  const unit: DimensionUnit =
    raw.unit === "mm" || raw.unit === "px" ? raw.unit : "mm";
  const width = finiteNumber(raw.width, 0, 100_000) ?? 0;
  const height = finiteNumber(raw.height, 0, 100_000) ?? 0;
  const bleedMm = finiteNumber(raw.bleedMm, 0, 1_000) ?? 0;

  const sectionCategory = normalizeSectionCategory(
    typeof raw.sectionCategory === "string" ? raw.sectionCategory : undefined,
    categoryTag,
    `${publisher} ${formatName}`
  );

  const dimensions =
    boundedString(raw.dimensions, 120) ||
    (width > 0 && height > 0
      ? `${width} × ${height} ${unit}`
      : "Dimensions missing");

  const item: MediaFormatItem = {
    id: boundedString(raw.id, 120) || `fmt-${index + 1}`,
    publisher,
    formatName,
    categoryTag,
    sectionCategory,
    width,
    height,
    unit,
    bleedMm,
    dimensions,
    widthRatio: finiteNumber(raw.widthRatio, 0, 1_000) ?? 1,
    heightRatio: finiteNumber(raw.heightRatio, 0, 1_000) ?? 1,
    ratioLabel: boundedString(raw.ratioLabel, 40) || "TBD",
    deadline: boundedString(raw.deadline, 120) || "TBD",
    safeZone: boundedString(raw.safeZone, 500) || "",
    fileType: boundedString(raw.fileType, 80) || "",
    specsLabel: boundedString(raw.specsLabel, 200) || "",
    specsUrl: boundedString(raw.specsUrl, 1_000) || "",
  };

  const safeMarginMm = finiteNumber(raw.safeMarginMm, 0, 1_000);
  if (safeMarginMm !== undefined) item.safeMarginMm = safeMarginMm;

  const deadlineIso = boundedString(raw.deadlineIso, 10);
  if (deadlineIso && /^\d{4}-\d{2}-\d{2}$/.test(deadlineIso)) {
    item.deadlineIso = deadlineIso;
  }
  if (
    raw.deadlinePrecision === "day" ||
    raw.deadlinePrecision === "week" ||
    raw.deadlinePrecision === "tbd"
  ) {
    item.deadlinePrecision = raw.deadlinePrecision;
  }

  const optionalStringFields = [
    ["colorProfile", 120],
    ["notes", 2_000],
    ["sourceSheet", 200],
    ["matchedSpecId", 160],
    ["bookingNumber", 160],
    ["deliveryCode", 200],
    ["campaignPeriod", 200],
    ["deadlineTime", 40],
    ["proofDeadline", 120],
    ["deliveryDestination", 300],
    ["parseWarning", 300],
  ] as const;
  for (const [key, max] of optionalStringFields) {
    const value = optionalString(raw, key, max);
    if (value) {
      (item as unknown as Record<string, unknown>)[key] = value;
    }
  }

  const sourceRow = finiteNumber(raw.sourceRow, 0, 1_000_000);
  if (sourceRow !== undefined) item.sourceRow = Math.round(sourceRow);

  const confidence = finiteNumber(raw.confidence, 0, 1);
  if (confidence !== undefined) item.confidence = confidence;
  const specMatchConfidence = finiteNumber(raw.specMatchConfidence, 0, 1);
  if (specMatchConfidence !== undefined) {
    item.specMatchConfidence = specMatchConfidence;
  }
  const durationSec = finiteNumber(raw.durationSec, 0, 3_600);
  if (durationSec !== undefined) item.durationSec = durationSec;
  const maxFileSizeMb = finiteNumber(raw.maxFileSizeMb, 0, 10_000);
  if (maxFileSizeMb !== undefined) item.maxFileSizeMb = maxFileSizeMb;

  if (PRODUCTION_STATUSES.has(raw.status as ProductionStatus)) {
    item.status = raw.status as ProductionStatus;
  }
  if (raw.changeFlag === "added" || raw.changeFlag === "updated") {
    item.changeFlag = raw.changeFlag;
  }

  const anomaly = sanitizeAnomaly(raw.anomaly);
  if (anomaly) item.anomaly = anomaly;

  return item;
}

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string };

export function sanitizeMediaFormatArray(
  raw: unknown,
  options?: { min?: number; max?: number }
): ValidationResult<MediaFormatItem[]> {
  const min = options?.min ?? 0;
  const max = options?.max ?? MAX_FORMATS;
  if (!Array.isArray(raw)) {
    return { ok: false, error: "formats must be an array" };
  }
  if (raw.length < min) {
    return { ok: false, error: `At least ${min} format is required.` };
  }
  if (raw.length > max) {
    return { ok: false, error: `Plans are limited to ${max} formats.` };
  }

  const formats: MediaFormatItem[] = [];
  for (let i = 0; i < raw.length; i++) {
    const format = sanitizeMediaFormatItem(raw[i], i);
    if (!format) {
      return { ok: false, error: `Invalid format at index ${i}.` };
    }
    formats.push(format);
  }
  return { ok: true, value: formats };
}

export function sanitizeDeliveryNotes(raw: unknown): DeliveryNote[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const notes: DeliveryNote[] = [];
  for (const entry of raw.slice(0, MAX_DELIVERY_NOTES)) {
    if (!isRecord(entry)) continue;
    const title = boundedString(entry.title, 300);
    const body = boundedString(entry.body, 4_000);
    if (title === undefined || body === undefined) continue;
    const note: DeliveryNote = {
      id: boundedString(entry.id, 160) || `note-${notes.length + 1}`,
      title,
      body,
    };
    const appliesTo = boundedString(entry.appliesTo, 200);
    const sourceSheet = boundedString(entry.sourceSheet, 200);
    const sourceRow = finiteNumber(entry.sourceRow, 0, 1_000_000);
    if (appliesTo) note.appliesTo = appliesTo;
    if (sourceSheet) note.sourceSheet = sourceSheet;
    if (sourceRow !== undefined) note.sourceRow = Math.round(sourceRow);
    notes.push(note);
  }
  return notes;
}

export function sanitizePlanForStorage(
  raw: unknown,
  options?: { requireFormats?: boolean }
): ValidationResult<MediaPlanDocument> {
  if (!isRecord(raw)) {
    return { ok: false, error: "A plan object is required." };
  }

  const formatsResult = sanitizeMediaFormatArray(raw.formats, {
    min: options?.requireFormats === false ? 0 : 1,
  });
  if (!formatsResult.ok) return formatsResult;

  const now = new Date().toISOString();
  const plan: MediaPlanDocument = {
    id: boundedString(raw.id, 80) || "pending",
    version:
      typeof raw.version === "number" && Number.isFinite(raw.version)
        ? Math.max(1, Math.round(raw.version))
        : 1,
    schemaVersion: 2,
    clientName: boundedString(raw.clientName, 120) || "Client",
    campaignName: boundedString(raw.campaignName, 160) || "Media Campaign",
    createdAt: boundedString(raw.createdAt, 40) || now,
    updatedAt: boundedString(raw.updatedAt, 40) || now,
    formats: formatsResult.value,
  };

  const sourceFileName = boundedString(raw.sourceFileName, 260);
  if (sourceFileName) plan.sourceFileName = sourceFileName;

  const deliveryNotes = sanitizeDeliveryNotes(raw.deliveryNotes);
  if (deliveryNotes && deliveryNotes.length > 0) {
    plan.deliveryNotes = deliveryNotes;
  }

  if (isRecord(raw.parseReport)) {
    plan.parseReport = raw.parseReport as unknown as ParseReport;
  }

  return { ok: true, value: plan };
}

/**
 * Validates the client-provided sanitized workbook before it is allowed to
 * reach the paid AI pipeline. The server does not trust the browser's claim
 * that sanitization happened.
 */
export function validateSanitizedWorkbookPayload(
  raw: unknown
): ValidationResult<SanitizedWorkbookPayload> {
  if (!isRecord(raw)) {
    return { ok: false, error: "Invalid payload." };
  }
  if (!Array.isArray(raw.sheets) || raw.sheets.length === 0) {
    return { ok: false, error: "At least one sheet is required." };
  }
  if (raw.sheets.length > MAX_SHEETS) {
    return { ok: false, error: `Too many sheets (max ${MAX_SHEETS}).` };
  }

  const sheets: SanitizedSheet[] = [];
  for (let s = 0; s < raw.sheets.length; s++) {
    const sheetRaw = raw.sheets[s];
    if (!isRecord(sheetRaw)) {
      return { ok: false, error: `Invalid sheet at index ${s}.` };
    }
    const name = boundedString(sheetRaw.name, 200);
    if (!name) {
      return { ok: false, error: `Sheet ${s} is missing a name.` };
    }
    if (!Array.isArray(sheetRaw.rows)) {
      return { ok: false, error: `Sheet ${name} has invalid rows.` };
    }
    if (sheetRaw.rows.length > MAX_ROWS_PER_SHEET) {
      return { ok: false, error: `Sheet ${name} has too many rows.` };
    }

    const rows: string[][] = [];
    for (let r = 0; r < sheetRaw.rows.length; r++) {
      const rowRaw = sheetRaw.rows[r];
      if (!Array.isArray(rowRaw) || rowRaw.length > MAX_COLS_PER_SHEET) {
        return { ok: false, error: `Sheet ${name} has an invalid row at ${r}.` };
      }
      const row: string[] = [];
      for (let c = 0; c < rowRaw.length; c++) {
        const cell = rowRaw[c];
        if (typeof cell !== "string") {
          return {
            ok: false,
            error: `Sheet ${name} contains a non-string cell at row ${r}.`,
          };
        }
        if (cell.length > MAX_CELL_CHARS) {
          return {
            ok: false,
            error: `Sheet ${name} contains an oversized cell at row ${r}.`,
          };
        }
        row.push(cell);
      }
      rows.push(row);
    }

    let rowNumbers: number[] | undefined;
    if (sheetRaw.rowNumbers !== undefined) {
      if (
        !Array.isArray(sheetRaw.rowNumbers) ||
        sheetRaw.rowNumbers.length !== rows.length ||
        !sheetRaw.rowNumbers.every(
          (n) => typeof n === "number" && Number.isFinite(n) && n >= 0
        )
      ) {
        return { ok: false, error: `Sheet ${name} has invalid row numbers.` };
      }
      rowNumbers = sheetRaw.rowNumbers.map((n) => Math.round(n as number));
    }

    sheets.push({ name, rows, rowNumbers });
  }

  let privacyReport: SanitizedWorkbookPayload["privacyReport"] = {
    strippedColumns: [],
    redactedCellsCount: 0,
    droppedFinancialRows: 0,
    sheetsIncluded: sheets.map((s) => s.name),
  };
  if (isRecord(raw.privacyReport)) {
    if (raw.privacyReport.aiTransmissionAllowed === false) {
      return {
        ok: false,
        error: "The workbook was not cleared for AI transfer.",
      };
    }
    privacyReport = {
      ...privacyReport,
      ...(raw.privacyReport as unknown as SanitizedWorkbookPayload["privacyReport"]),
      sheetsIncluded: sheets.map((s) => s.name),
    };
  }

  return {
    ok: true,
    value: {
      fileName: boundedString(raw.fileName, 260) || "media-plan.xlsx",
      sheets,
      privacyReport,
    },
  };
}
/**
 * Validates and bounds a PATCH body. Unknown fields are ignored; malformed
 * known fields reject the whole patch rather than being stored.
 */
export function sanitizePlanPatchPayload(
  raw: unknown
): ValidationResult<PlanPatchPayload> {
  if (!isRecord(raw)) {
    return { ok: false, error: "A patch object is required." };
  }

  const patch: PlanPatchPayload = {};

  if (raw.clientName !== undefined) {
    const value = boundedString(raw.clientName, 120);
    if (!value) return { ok: false, error: "Invalid clientName." };
    patch.clientName = value;
  }
  if (raw.campaignName !== undefined) {
    const value = boundedString(raw.campaignName, 160);
    if (!value) return { ok: false, error: "Invalid campaignName." };
    patch.campaignName = value;
  }
  if (raw.sourceFileName !== undefined) {
    const value = boundedString(raw.sourceFileName, 260);
    if (value === undefined) {
      return { ok: false, error: "Invalid sourceFileName." };
    }
    patch.sourceFileName = value;
  }
  if (raw.formats !== undefined) {
    const result = sanitizeMediaFormatArray(raw.formats, { min: 0 });
    if (!result.ok) return result;
    patch.formats = result.value;
  }
  if (raw.deliveryNotes !== undefined) {
    const notes = sanitizeDeliveryNotes(raw.deliveryNotes);
    if (!notes) return { ok: false, error: "Invalid deliveryNotes." };
    patch.deliveryNotes = notes;
  }
  if (raw.parseReport !== undefined) {
    if (!isRecord(raw.parseReport)) {
      return { ok: false, error: "Invalid parseReport." };
    }
    patch.parseReport = raw.parseReport as unknown as ParseReport;
  }
  if (raw.expectedVersion !== undefined) {
    if (
      typeof raw.expectedVersion !== "number" ||
      !Number.isFinite(raw.expectedVersion)
    ) {
      return { ok: false, error: "Invalid expectedVersion." };
    }
    patch.expectedVersion = Math.round(raw.expectedVersion);
  }
  if (raw.editor !== undefined) {
    const value = boundedString(raw.editor, 60);
    if (value === undefined) return { ok: false, error: "Invalid editor." };
    patch.editor = value;
  }
  if (raw.source !== undefined) {
    if (
      raw.source !== "desktop" &&
      raw.source !== "mobile" &&
      raw.source !== "tablet" &&
      raw.source !== "unknown"
    ) {
      return { ok: false, error: "Invalid source." };
    }
    patch.source = raw.source;
  }

  return { ok: true, value: patch };
}
