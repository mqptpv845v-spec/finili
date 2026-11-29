import * as XLSX from "xlsx";
import {
  DimensionUnit,
  MediaFormatItem,
  MediaPlanDocument,
  ParseReport,
  SanitizedSheet,
  SanitizedWorkbookPayload,
  computeAspectRatio,
  formatDimensionsLabel,
} from "@/types/mediaPlan";
import {
  sanitizeDelimitedText,
  sanitizeWorkbookBuffer,
  serializeSanitizedForAI,
} from "@/lib/plan/privacySanitizer";
import {
  classifyFormat,
  inferDefaultBleedMm,
  inferDefaultSafeMarginMm,
  matchPublisherSpec,
} from "@/lib/plan/specDatabase";

type ColumnRole =
  | "dimensions"
  | "width"
  | "height"
  | "unit"
  | "publisher"
  | "channel"
  | "formatName"
  | "deadline"
  | "bleed"
  | "safeZone"
  | "fileType"
  | "specsUrl"
  | "notes";

const COLUMN_ALIASES: Record<ColumnRole, string[]> = {
  dimensions: [
    "mått (bxh)",
    "matt (bxh)",
    "mått",
    "matt",
    "bxh",
    "b x h",
    "wxh",
    "w x h",
    "storlek",
    "size",
    "dimensions",
    "dimensioner",
    "ad size",
    "format/mått",
    "trim size",
    "abmessungen",
    "größe",
    "groesse",
    "maße",
    "masse",
    "pixel",
    "pixels",
    "specs / size",
  ],
  width: [
    "bredd",
    "width",
    "breite",
    "bredd (mm)",
    "bredd (px)",
    "width (mm)",
    "width (px)",
    "bredd mm",
    "bredd px",
    "width mm",
    "width px",
    "w",
    "b",
  ],
  height: [
    "höjd",
    "hojd",
    "height",
    "höhe",
    "hoehe",
    "höjd (mm)",
    "höjd (px)",
    "height (mm)",
    "height (px)",
    "höjd mm",
    "höjd px",
    "height mm",
    "height px",
    "h",
  ],
  unit: ["enhet", "unit", "units", "einheit", "måttenhet", "mattenhet"],
  publisher: [
    "publicist",
    "publisher",
    "mediehus",
    "media",
    "media owner",
    "leverantör",
    "leverantor",
    "supplier",
    "tidning",
    "sajt",
    "site",
    "plattform",
    "platform",
    "verlag",
    "partner",
    "medium",
    "medieägare",
    "medieagare",
    "network",
  ],
  channel: [
    "kanal",
    "channel",
    "medietyp",
    "media type",
    "kategori",
    "category",
    "grupp",
    "group",
    "typ",
    "type",
    "gattung",
  ],
  formatName: [
    "format",
    "yta / format",
    "annonsformat",
    "placering",
    "placement",
    "yta",
    "ad unit",
    "produkt",
    "product",
    "formatnamn",
    "namn",
    "name",
    "beskrivning",
    "description",
    "bezeichnung",
    "deliverable",
  ],
  deadline: [
    "deadline",
    "materialdag",
    "materialdeadline",
    "material deadline",
    "leverans",
    "leveransdag",
    "leveransdatum",
    "stoppdatum",
    "inlämning",
    "inlamning",
    "due",
    "due date",
    "delivery",
    "delivery date",
    "datum",
    "date",
    "druckunterlagenschluss",
    "du-schluss",
  ],
  bleed: ["bleed", "utfall", "beschnitt", "bleed (mm)", "utfall (mm)", "bleed mm", "utfall mm"],
  safeZone: [
    "safe zone",
    "safezone",
    "marginal",
    "säkerhetsmarginal",
    "sakerhetsmarginal",
    "satsyta",
    "visible",
    "visible area",
    "text margin",
  ],
  fileType: [
    "file type",
    "filformat",
    "filetype",
    "filtyp",
    "formatkrav",
    "materialkrav",
    "icc",
    "color",
    "färgprofil",
    "fargprofil",
    "file format",
  ],
  specsUrl: [
    "url",
    "spec url",
    "specs url",
    "länk",
    "lank",
    "link",
    "guidelines",
    "spec link",
    "materialspec",
  ],
  notes: [
    "notes",
    "notering",
    "noteringar",
    "kommentar",
    "kommentarer",
    "comment",
    "comments",
    "anmärkning",
    "anmarkning",
    "info",
    "övrigt",
    "spec notes",
  ],
};

const PAPER_SIZES_MM: Record<string, { width: number; height: number }> = {
  a3: { width: 297, height: 420 },
  a4: { width: 210, height: 297 },
  a5: { width: 148, height: 210 },
  b1: { width: 700, height: 1000 },
  "70x100": { width: 700, height: 1000 },
  eurosize: { width: 1185, height: 1750 },
};

const COMMON_PIXEL_NUMBERS = new Set([
  50, 90, 120, 160, 240, 250, 300, 320, 360, 480, 600, 627, 728, 970, 980, 1080, 1200,
  1350, 1920,
]);

const MONTH_SHORT = [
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

const MONTH_INDEX: Record<string, number> = {
  jan: 0,
  january: 0,
  januari: 0,
  feb: 1,
  february: 1,
  februari: 1,
  mar: 2,
  march: 2,
  mars: 2,
  apr: 3,
  april: 3,
  may: 4,
  maj: 4,
  jun: 5,
  june: 5,
  juni: 5,
  jul: 6,
  july: 6,
  juli: 6,
  aug: 7,
  august: 7,
  augusti: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  okt: 9,
  oktober: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

function cleanCell(val: unknown): string {
  if (val === null || val === undefined) return "";
  if (val instanceof Date && !isNaN(val.getTime())) {
    const noonSafe = new Date(val.getTime() + 12 * 60 * 60 * 1000);
    return noonSafe.toISOString().slice(0, 10);
  }
  return String(val)
    .replace(/\r?\n/g, " ")
    .replace(/\u00A0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeHeader(s: string): string {
  return s
    .toLowerCase()
    .replace(/\u00A0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

type RawUnitHint = "mm" | "cm" | "m" | "in" | "px";

function extractRawUnitHintFromText(text: string): RawUnitHint | undefined {
  const lower = text.toLowerCase().trim();
  if (!lower) return undefined;
  if (/\b(px|pixel|pixels)\b/.test(lower)) return "px";
  if (/\b(cm|centimeter|centimeters|centimetre|centimetres)\b/.test(lower)) return "cm";
  if (/\b(mm|millimeter|millimeters|millimetre|millimetres)\b/.test(lower)) return "mm";
  if (/\b(in|inch|inches)\b/.test(lower) || lower === '"') return "in";
  if (/(?:^|[\s(])m(?=$|[\s)])/.test(lower) || /\b(meter|meters|metre|metres)\b/.test(lower)) {
    return "m";
  }
  return undefined;
}

function inferUnit(
  explicitUnit: string | undefined,
  width: number,
  height: number,
  contextHint: string
): DimensionUnit {
  if (explicitUnit) {
    const u = explicitUnit.toLowerCase();
    if (u.includes("px") || u.includes("pixel")) return "px";
    if (u.includes("mm") || u.includes("cm") || u === "m" || u.includes("in")) return "mm";
  }

  const ctx = contextHint.toLowerCase();
  const isDigitalCtx =
    /\b(some|social|meta|instagram|facebook|tiktok|snapchat|linkedin|youtube|display|banner|programmatic|iab|dooh|digital|html5|mp4|mov|topscroll|midscroll|adnami|srgb|kb|mb|web)\b/.test(
      ctx
    );
  const isPrintCtx =
    /\b(print|tryck|ooh|utomhus|outdoor|tidning|newsprint|tabloid|magasin|magazine|poster|affisch|eurosize|adshel|kulturtavla|rulltrapp|stortavla|pdf|cmyk|fogra|bleed|utfall|dn|stampen|gp)\b/.test(
      ctx
    );

  if (isDigitalCtx && !isPrintCtx) return "px";
  if (isPrintCtx && !isDigitalCtx) return "mm";

  if (
    COMMON_PIXEL_NUMBERS.has(Math.round(width)) ||
    COMMON_PIXEL_NUMBERS.has(Math.round(height))
  ) {
    if (isDigitalCtx || !isPrintCtx) {
      return "px";
    }
  }

  return isDigitalCtx ? "px" : "mm";
}

function parseNumberToken(raw: string): number | null {
  const cleaned = raw.replace(/\s+/g, "").replace(",", ".");
  const n = Number(cleaned);
  return Number.isFinite(n) && n > 0 ? n : null;
}

const STANDALONE_DIM_REGEX =
  /^\s*((?:\d{1,2}\s\d{3}|\d{1,5})(?:[.,]\d{1,2})?)\s*(?:x|×|\*)\s*((?:\d{1,2}\s\d{3}|\d{1,5})(?:[.,]\d{1,2})?)\s*(mm|cm|m|px|in|inch|inches|")?\s*$/i;

const INLINE_DIM_REGEX =
  /(?:^|[^\d])(\d{1,5}(?:[.,]\d{1,2})?)\s*(?:x|×|\*)\s*(\d{1,5}(?:[.,]\d{1,2})?)\s*(mm|cm|m|px|in|inch|inches|")?(?=$|[^a-zåäö0-9])/i;

function isImplicitCmPosterPair(w: number, h: number): boolean {
  return (
    (w === 70 && h === 100) ||
    (w === 100 && h === 70) ||
    (w === 50 && h === 70) ||
    (w === 70 && h === 50)
  );
}

export function parseDimensionValue(
  raw: string,
  unitHint?: string,
  contextHint = ""
): { width: number; height: number; unit: DimensionUnit } | null {
  const str = cleanCell(raw);
  if (!str) return null;

  const match = str.match(STANDALONE_DIM_REGEX) || str.match(INLINE_DIM_REGEX);
  if (match) {
    let w = parseNumberToken(match[1]);
    let h = parseNumberToken(match[2]);
    if (w && h) {
      const unitToken = (match[3] || "").toLowerCase();
      if (unitToken === "cm") {
        w = Math.round(w * 10);
        h = Math.round(h * 10);
        return { width: w, height: h, unit: "mm" };
      }
      if (unitToken === "m") {
        w = Math.round(w * 1000);
        h = Math.round(h * 1000);
        return { width: w, height: h, unit: "mm" };
      }
      if (
        unitToken === "in" ||
        unitToken === "inch" ||
        unitToken === "inches" ||
        unitToken === '"'
      ) {
        w = Math.round(w * 25.4);
        h = Math.round(h * 25.4);
        return { width: w, height: h, unit: "mm" };
      }

      if (!unitToken && !unitHint && isImplicitCmPosterPair(w, h)) {
        const inferred = inferUnit(undefined, w, h, `${str} ${contextHint}`);
        if (inferred === "mm") {
          return { width: Math.round(w * 10), height: Math.round(h * 10), unit: "mm" };
        }
      }

      const effectiveRawUnit = extractRawUnitHintFromText(unitToken || unitHint || "");
      if (!unitToken && effectiveRawUnit === "cm") {
        return { width: Math.round(w * 10), height: Math.round(h * 10), unit: "mm" };
      }
      if (!unitToken && effectiveRawUnit === "m") {
        return { width: Math.round(w * 1000), height: Math.round(h * 1000), unit: "mm" };
      }
      if (!unitToken && effectiveRawUnit === "in") {
        return { width: Math.round(w * 25.4), height: Math.round(h * 25.4), unit: "mm" };
      }

      const unit = inferUnit(unitToken || unitHint, w, h, `${str} ${contextHint}`);
      return {
        width: Math.round(w * 10) / 10,
        height: Math.round(h * 10) / 10,
        unit,
      };
    }
  }

  const lower = str.toLowerCase();
  for (const [key, dims] of Object.entries(PAPER_SIZES_MM)) {
    const re = new RegExp(`\\b${key}\\b`, "i");
    if (re.test(lower)) {
      return { width: dims.width, height: dims.height, unit: "mm" };
    }
  }

  const ratioMatch = lower.match(/\b(9:16|16:9|4:5|1:1|2:3)\b/);
  if (ratioMatch) {
    const r = ratioMatch[1];
    if (r === "9:16") return { width: 1080, height: 1920, unit: "px" };
    if (r === "16:9") return { width: 1920, height: 1080, unit: "px" };
    if (r === "4:5") return { width: 1080, height: 1350, unit: "px" };
    if (r === "1:1") return { width: 1080, height: 1080, unit: "px" };
    if (r === "2:3") return { width: 1000, height: 1500, unit: "px" };
  }

  return null;
}

export function parseDeadlineValue(raw: unknown): { label: string; iso?: string } {
  if (raw instanceof Date && !isNaN(raw.getTime())) {
    const noonSafe = new Date(raw.getTime() + 12 * 60 * 60 * 1000);
    const y = noonSafe.getUTCFullYear();
    const m = noonSafe.getUTCMonth();
    const d = noonSafe.getUTCDate();
    return {
      label: `${d} ${MONTH_SHORT[m]}`,
      iso: `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
    };
  }

  if (typeof raw === "number" && raw > 30000 && raw < 75000) {
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return {
        label: `${parsed.d} ${MONTH_SHORT[parsed.m - 1] || "Jan"}`,
        iso: `${parsed.y}-${String(parsed.m).padStart(2, "0")}-${String(parsed.d).padStart(2, "0")}`,
      };
    }
  }

  const str = cleanCell(raw);
  if (!str) return { label: "TBD" };

  if (/^\d{5}(?:\.\d+)?$/.test(str)) {
    const serial = Number(str);
    if (serial > 30000 && serial < 75000) {
      const parsed = XLSX.SSF.parse_date_code(serial);
      if (parsed && parsed.y && parsed.m && parsed.d) {
        return {
          label: `${parsed.d} ${MONTH_SHORT[parsed.m - 1] || "Jan"}`,
          iso: `${parsed.y}-${String(parsed.m).padStart(2, "0")}-${String(parsed.d).padStart(2, "0")}`,
        };
      }
    }
  }

  const isoMatch = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]) - 1;
    const d = Number(isoMatch[3]);
    if (m >= 0 && m <= 11 && d >= 1 && d <= 31) {
      return {
        label: `${d} ${MONTH_SHORT[m]}`,
        iso: `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
      };
    }
  }

  const euMatch = str.match(/^(\d{1,2})[./-](\d{1,2})(?:[./-](\d{2,4}))?$/);
  if (euMatch) {
    const d = Number(euMatch[1]);
    const m = Number(euMatch[2]) - 1;
    let y = euMatch[3] ? Number(euMatch[3]) : new Date().getFullYear();
    if (y < 100) y += 2000;
    if (m >= 0 && m <= 11 && d >= 1 && d <= 31) {
      return {
        label: `${d} ${MONTH_SHORT[m]}`,
        iso: `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
      };
    }
  }

  const namedMatch = str.toLowerCase().match(/(\d{1,2})\s+([a-zåäö]+)(?:\s+(\d{4}))?/);
  if (namedMatch && MONTH_INDEX[namedMatch[2]] !== undefined) {
    const d = Number(namedMatch[1]);
    const m = MONTH_INDEX[namedMatch[2]];
    const y = namedMatch[3] ? Number(namedMatch[3]) : new Date().getFullYear();
    return {
      label: `${d} ${MONTH_SHORT[m]}`,
      iso: `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
    };
  }

  const revNamedMatch = str.toLowerCase().match(/([a-zåäö]+)\s+(\d{1,2})(?:,?\s+(\d{4}))?/);
  if (revNamedMatch && MONTH_INDEX[revNamedMatch[1]] !== undefined) {
    const m = MONTH_INDEX[revNamedMatch[1]];
    const d = Number(revNamedMatch[2]);
    const y = revNamedMatch[3] ? Number(revNamedMatch[3]) : new Date().getFullYear();
    return {
      label: `${d} ${MONTH_SHORT[m]}`,
      iso: `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
    };
  }

  const weekMatch = str.match(/^(?:v\.?|w|week|vecka)\s*(\d{1,2})$/i);
  if (weekMatch) {
    return { label: `W${weekMatch[1]}` };
  }

  return { label: str.slice(0, 24) };
}

function matchHeaderRole(headerText: string): ColumnRole | null {
  const normHeader = normalizeHeader(headerText);
  if (!normHeader) return null;

  for (const [role, aliases] of Object.entries(COLUMN_ALIASES) as Array<[ColumnRole, string[]]>) {
    if (aliases.some((a) => normHeader === a)) {
      return role;
    }
  }

  for (const [role, aliases] of Object.entries(COLUMN_ALIASES) as Array<[ColumnRole, string[]]>) {
    if (aliases.some((a) => a.length >= 3 && normHeader.includes(a))) {
      return role;
    }
  }

  return null;
}

interface DetectedHeader {
  headerRowIndex: number;
  columnMap: Partial<Record<ColumnRole, number>>;
  detectedLabels: Record<string, string>;
  widthUnitHint?: RawUnitHint;
  heightUnitHint?: RawUnitHint;
}

function detectHeader(matrix: string[][]): DetectedHeader | null {
  let best: DetectedHeader | null = null;
  let bestScore = 0;

  const maxRow = Math.min(matrix.length, 25);
  for (let r = 0; r < maxRow; r++) {
    const row = matrix[r];
    if (!Array.isArray(row)) continue;

    const columnMap: Partial<Record<ColumnRole, number>> = {};
    const detectedLabels: Record<string, string> = {};
    let widthUnitHint: RawUnitHint | undefined;
    let heightUnitHint: RawUnitHint | undefined;
    let score = 0;

    for (let c = 0; c < row.length; c++) {
      const cellStr = cleanCell(row[c]);
      if (!cellStr) continue;
      const role = matchHeaderRole(cellStr);
      if (role && columnMap[role] === undefined) {
        columnMap[role] = c;
        detectedLabels[role] = cellStr;
        score += role === "dimensions" || role === "formatName" || role === "publisher" ? 2 : 1.5;

        if (role === "width") widthUnitHint = extractRawUnitHintFromText(cellStr);
        if (role === "height") heightUnitHint = extractRawUnitHintFromText(cellStr);
      }
    }

    const mappedCount = Object.keys(columnMap).length;
    if (mappedCount >= 2 && score > bestScore) {
      bestScore = score;
      best = {
        headerRowIndex: r,
        columnMap,
        detectedLabels,
        widthUnitHint,
        heightUnitHint,
      };
    } else if (
      mappedCount === 1 &&
      (columnMap.dimensions !== undefined || columnMap.formatName !== undefined) &&
      score > bestScore
    ) {
      bestScore = score;
      best = {
        headerRowIndex: r,
        columnMap,
        detectedLabels,
        widthUnitHint,
        heightUnitHint,
      };
    }
  }

  if (best) return best;

  const dimCounts: Record<number, number> = {};
  const textCounts: Record<number, number> = {};
  for (let r = 0; r < Math.min(matrix.length, 30); r++) {
    const row = matrix[r];
    if (!Array.isArray(row)) continue;
    for (let c = 0; c < row.length; c++) {
      const s = cleanCell(row[c]);
      if (!s) continue;
      if (parseDimensionValue(s)) {
        dimCounts[c] = (dimCounts[c] || 0) + 1;
      } else if (s.length >= 2) {
        textCounts[c] = (textCounts[c] || 0) + 1;
      }
    }
  }

  const bestDimCol = Object.entries(dimCounts).sort((a, b) => b[1] - a[1])[0]?.[0];
  if (bestDimCol !== undefined) {
    const dimIdx = Number(bestDimCol);
    const otherTextCols = Object.keys(textCounts)
      .map(Number)
      .filter((c) => c !== dimIdx)
      .sort((a, b) => a - b);

    const fallbackMap: Partial<Record<ColumnRole, number>> = {
      dimensions: dimIdx,
    };
    if (otherTextCols.length >= 2) {
      fallbackMap.publisher = otherTextCols[0];
      fallbackMap.formatName = otherTextCols[1];
    } else if (otherTextCols.length === 1) {
      fallbackMap.formatName = otherTextCols[0];
    }

    return {
      headerRowIndex: -1,
      columnMap: fallbackMap,
      detectedLabels: { mode: "Auto-detected columns" },
    };
  }

  return null;
}

function extractMetadataFromMatrix(
  matrix: string[][],
  headerRowIndex: number
): { clientName?: string; campaignName?: string } {
  if (headerRowIndex <= 0) {
    return {};
  }

  let clientName: string | undefined;
  let campaignName: string | undefined;

  const limit = headerRowIndex;
  for (let r = 0; r < limit; r++) {
    const row = matrix[r];
    if (!Array.isArray(row)) continue;

    for (let c = 0; c < row.length; c++) {
      const cell = cleanCell(row[c]);
      if (!cell) continue;
      const lower = cell.toLowerCase();

      const inlineClient = cell.match(
        /^(?:client|kund|annonsör|annonsor|brand|varumärke)\s*:\s*(.+)$/i
      );
      if (inlineClient && inlineClient[1].trim()) {
        clientName = inlineClient[1].trim();
        continue;
      }

      const inlineCampaign = cell.match(/^(?:campaign|kampanj|projekt|project)\s*:\s*(.+)$/i);
      if (inlineCampaign && inlineCampaign[1].trim()) {
        campaignName = inlineCampaign[1].trim();
        continue;
      }

      if (/^(client|kund|annonsör|annonsor|brand):?$/i.test(lower)) {
        const next = cleanCell(row[c + 1]);
        if (next) clientName = next;
      }
      if (/^(campaign|kampanj|projekt|project):?$/i.test(lower)) {
        const next = cleanCell(row[c + 1]);
        if (next) campaignName = next;
      }
    }
  }

  return { clientName, campaignName };
}

function isSummaryOrTotalRow(cells: string[]): boolean {
  const joined = cells.join(" ").toLowerCase().trim();
  if (!joined) return true;
  const firstNonEmpty = cells.find((c) => c.length > 0)?.toLowerCase() || "";
  return /^(total|totalt|summa|sum|subtotal|delsumma|brutto|netto|moms|vat|grand total)\b/.test(
    firstNonEmpty
  );
}

function looksLikeSectionSubheader(cells: string[]): string | null {
  const nonEmpty = cells.filter((c) => c.length > 0);
  if (nonEmpty.length !== 1) return null;
  const text = nonEmpty[0];
  if (parseDimensionValue(text)) return null;
  if (
    /\b(print|tryck|tidning|ooh|utomhus|outdoor|dooh|social|some|digital|display|banner|banners|high-impact|magazine|magasin|newspaper)\b/i.test(
      text
    ) &&
    text.length <= 48
  ) {
    return text;
  }
  return null;
}

function prettifySourceName(fileName: string): { clientName: string; campaignName: string } {
  const base = fileName
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!base || base.toLowerCase() === "pasted media plan") {
    return { clientName: "Uploaded Plan", campaignName: "Media Campaign" };
  }

  const parts = base.split(" ");
  if (parts.length >= 2) {
    return {
      clientName: parts[0],
      campaignName: parts.slice(1).join(" "),
    };
  }
  return { clientName: base, campaignName: "Media Plan" };
}

function isIgnorableSheetName(name: string): boolean {
  return /^(summary|budget|totals?|overview|översikt|oversikt|instructions|instruktioner|notes|info)$/i.test(
    name.trim()
  );
}

function parseSanitizedSheet(
  sheet: SanitizedSheet,
  idStartIndex: number
): {
  formats: MediaFormatItem[];
  rowsInspected: number;
  enrichedCount: number;
  warningCount: number;
  detectedColumns: Record<string, string>;
  clientName?: string;
  campaignName?: string;
  headerFound: boolean;
} {
  const matrix = sheet.rows;
  const headerInfo = detectHeader(matrix);
  if (!headerInfo) {
    return {
      formats: [],
      rowsInspected: matrix.length,
      enrichedCount: 0,
      warningCount: 0,
      detectedColumns: {},
      headerFound: false,
    };
  }

  const meta = extractMetadataFromMatrix(matrix, headerInfo.headerRowIndex);
  const { columnMap, headerRowIndex, widthUnitHint, heightUnitHint } = headerInfo;

  const formats: MediaFormatItem[] = [];
  let enrichedCount = 0;
  let warningCount = 0;
  let rowsInspected = 0;
  let lastPublisher = "";
  let activeSectionHint = "";

  for (let r = headerRowIndex + 1; r < matrix.length; r++) {
    const cells = matrix[r];
    if (!Array.isArray(cells)) continue;
    rowsInspected++;

    if (!cells.some((c) => c.length > 0)) {
      lastPublisher = "";
      continue;
    }

    if (isSummaryOrTotalRow(cells)) {
      continue;
    }

    const subheader = looksLikeSectionSubheader(cells);
    if (subheader) {
      activeSectionHint = subheader;
      lastPublisher = "";
      continue;
    }

    const getCol = (role: ColumnRole): string => {
      const idx = columnMap[role];
      return idx !== undefined ? cells[idx] || "" : "";
    };

    const rawPublisher = getCol("publisher");
    const rawFormatName = getCol("formatName");
    const rawChannel = getCol("channel") || activeSectionHint || sheet.name;
    const rawDimensions = getCol("dimensions");
    const rawWidth = getCol("width");
    const rawHeight = getCol("height");
    const rawUnit = getCol("unit");
    const rawBleed = getCol("bleed");
    const rawSafeZone = getCol("safeZone");
    const rawFileType = getCol("fileType");
    const rawSpecsUrl = getCol("specsUrl");
    const rawNotes = getCol("notes");
    const rawDeadline = getCol("deadline");

    const publisher = rawPublisher || lastPublisher || "Media Partner";
    if (rawPublisher) {
      lastPublisher = rawPublisher;
    }

    const contextHint = `${sheet.name} ${rawChannel} ${publisher} ${rawFormatName} ${rawFileType} ${rawNotes}`;

    let parsedDims = rawDimensions
      ? parseDimensionValue(rawDimensions, rawUnit || widthUnitHint, contextHint)
      : null;

    if (!parsedDims && rawWidth && rawHeight) {
      let w = parseNumberToken(rawWidth);
      let h = parseNumberToken(rawHeight);
      if (w && h) {
        const uHint = rawUnit || widthUnitHint || heightUnitHint;
        const rawUnitHint = extractRawUnitHintFromText(uHint || "");
        if (rawUnitHint === "cm") {
          w = Math.round(w * 10);
          h = Math.round(h * 10);
          parsedDims = { width: w, height: h, unit: "mm" };
        } else if (rawUnitHint === "m") {
          w = Math.round(w * 1000);
          h = Math.round(h * 1000);
          parsedDims = { width: w, height: h, unit: "mm" };
        } else if (rawUnitHint === "in") {
          w = Math.round(w * 25.4);
          h = Math.round(h * 25.4);
          parsedDims = { width: w, height: h, unit: "mm" };
        } else {
          const unit = inferUnit(uHint, w, h, contextHint);
          parsedDims = { width: w, height: h, unit };
        }
      }
    }

    if (!parsedDims && rawFormatName) {
      parsedDims = parseDimensionValue(rawFormatName, rawUnit || widthUnitHint, contextHint);
    }

    if (!parsedDims) {
      for (let colIdx = 0; colIdx < cells.length; colIdx++) {
        if (
          colIdx === columnMap.deadline ||
          colIdx === columnMap.specsUrl ||
          colIdx === columnMap.notes
        ) {
          continue;
        }
        const cell = cells[colIdx];
        if (!cell) continue;
        const candidate = parseDimensionValue(cell, rawUnit, contextHint);
        if (candidate) {
          parsedDims = candidate;
          break;
        }
      }
    }

    const formatName =
      rawFormatName || (parsedDims ? `${publisher} Placement` : cells.find(Boolean) || "");
    if (!formatName) continue;

    const { spec, anomaly } = matchPublisherSpec({
      publisher,
      formatName,
      channelHint: rawChannel,
      width: parsedDims?.width,
      height: parsedDims?.height,
      unit: parsedDims?.unit,
    });

    if (!parsedDims && !spec && !rawFormatName) {
      continue;
    }

    const width = parsedDims?.width ?? spec?.width ?? 0;
    const height = parsedDims?.height ?? spec?.height ?? 0;
    const unit: DimensionUnit =
      parsedDims?.unit ?? spec?.unit ?? inferUnit(rawUnit, 0, 0, contextHint);

    if (spec) {
      enrichedCount++;
    }

    const classification = spec
      ? { categoryTag: spec.categoryTag, sectionCategory: spec.sectionCategory }
      : classifyFormat({
          publisher,
          formatName,
          channelHint: rawChannel,
          fileType: rawFileType,
          unit,
          width,
          height,
        });

    const bleedMm =
      rawBleed !== ""
        ? inferDefaultBleedMm(unit, classification.sectionCategory, rawBleed)
        : spec
        ? spec.bleedMm
        : inferDefaultBleedMm(unit, classification.sectionCategory, `${rawSafeZone} ${rawNotes}`);

    const safeMarginMm =
      spec?.safeMarginMm ??
      inferDefaultSafeMarginMm(unit, classification.sectionCategory, `${rawSafeZone} ${rawNotes}`);

    const safeZone =
      rawSafeZone ||
      spec?.safeZone ||
      (unit === "mm"
        ? bleedMm > 0
          ? `+${bleedMm} mm bleed / ${safeMarginMm} mm text margin`
          : `Type area ${safeMarginMm} mm from trim · No bleed`
        : "Full canvas");

    const fileType =
      rawFileType ||
      spec?.fileType ||
      (unit === "mm" ? "PDF/X-4 (CMYK 300 dpi)" : "HTML5, JPG, PNG, MP4");

    const specsUrl =
      rawSpecsUrl && /^https?:\/\//i.test(rawSpecsUrl)
        ? rawSpecsUrl
        : spec?.specsUrl || "";

    const specsLabel =
      rawSpecsUrl && /^https?:\/\//i.test(rawSpecsUrl)
        ? rawSpecsUrl.replace(/^https?:\/\/(www\.)?/i, "").split("/")[0] || "Publisher specs"
        : spec?.specsLabel || "";

    const { label: deadline, iso: deadlineIso } = parseDeadlineValue(rawDeadline);
    const { widthRatio, heightRatio, ratioLabel } = computeAspectRatio(width, height);
    const dimensions = formatDimensionsLabel(width, height, unit);

    const parseWarning =
      width <= 0 || height <= 0 ? "Dimensions not detected — click to enter" : undefined;
    if (parseWarning) warningCount++;

    formats.push({
      id: `fmt-${idStartIndex + formats.length + 1}`,
      publisher,
      formatName,
      categoryTag: classification.categoryTag,
      sectionCategory: classification.sectionCategory,
      width,
      height,
      unit,
      bleedMm,
      safeMarginMm,
      dimensions,
      widthRatio,
      heightRatio,
      ratioLabel,
      deadline,
      deadlineIso,
      safeZone,
      fileType,
      colorProfile: spec?.colorProfile || (unit === "mm" ? "CoatedFOGRA39.icc" : "sRGB"),
      specsLabel,
      specsUrl,
      notes: rawNotes || undefined,
      sourceSheet: sheet.name,
      sourceRow: r + 1,
      matchedSpecId: spec?.id,
      parseWarning,
      anomaly,
    });
  }

  return {
    formats,
    rowsInspected,
    enrichedCount,
    warningCount,
    detectedColumns: headerInfo.detectedLabels,
    clientName: meta.clientName,
    campaignName: meta.campaignName,
    headerFound: headerInfo.headerRowIndex >= 0,
  };
}

function buildPlanFromSanitized(
  sanitized: SanitizedWorkbookPayload
): {
  plan: MediaPlanDocument;
  confidence: "high" | "medium" | "low";
} {
  const sheetsScanned = sanitized.sheets.map((s) => s.name);
  const primarySheets = sanitized.sheets.filter((s) => !isIgnorableSheetName(s.name));
  const sheetsToTry = primarySheets.length > 0 ? primarySheets : sanitized.sheets;

  let allFormats: MediaFormatItem[] = [];
  const sheetsUsed: string[] = [];
  let totalRowsInspected = 0;
  let enrichedCount = 0;
  let warningCount = 0;
  const detectedColumns: Record<string, string> = {};
  let detectedClient: string | undefined;
  let detectedCampaign: string | undefined;
  let allHeadersClear = true;

  const runSheets = (list: SanitizedSheet[]) => {
    for (const sheet of list) {
      const res = parseSanitizedSheet(sheet, allFormats.length);
      totalRowsInspected += res.rowsInspected;
      if (!res.headerFound) allHeadersClear = false;
      if (res.formats.length > 0) {
        sheetsUsed.push(sheet.name);
        allFormats = allFormats.concat(res.formats);
        enrichedCount += res.enrichedCount;
        warningCount += res.warningCount;
        Object.assign(detectedColumns, res.detectedColumns);
        if (!detectedClient && res.clientName) detectedClient = res.clientName;
        if (!detectedCampaign && res.campaignName) detectedCampaign = res.campaignName;
      }
    }
  };

  runSheets(sheetsToTry);

  if (allFormats.length === 0 && primarySheets.length < sanitized.sheets.length) {
    const fallbackSheets = sanitized.sheets.filter((s) => isIgnorableSheetName(s.name));
    runSheets(fallbackSheets);
  }

  const fallbackMeta = prettifySourceName(sanitized.fileName);
  const now = new Date().toISOString();

  const confidence: "high" | "medium" | "low" =
    allFormats.length === 0
      ? "low"
      : warningCount === 0 && allHeadersClear
      ? "high"
      : warningCount <= Math.ceil(allFormats.length * 0.25)
      ? "medium"
      : "low";

  const parseReport: ParseReport = {
    fileName: sanitized.fileName,
    sheetsScanned,
    sheetsUsed,
    totalRowsInspected,
    parsedCount: allFormats.length,
    enrichedCount,
    warningCount,
    detectedColumns,
    parseMethod: "local",
    privacyReport: sanitized.privacyReport,
  };

  return {
    plan: {
      id: `plan-${Date.now().toString(36)}`,
      version: 1,
      clientName: detectedClient || fallbackMeta.clientName,
      campaignName: detectedCampaign || fallbackMeta.campaignName,
      createdAt: now,
      updatedAt: now,
      sourceFileName: sanitized.fileName,
      parseReport,
      formats: allFormats,
    },
    confidence,
  };
}

export function parseMediaPlanBufferLocal(
  data: ArrayBuffer | Uint8Array,
  fileName: string
): {
  plan: MediaPlanDocument;
  sanitized: SanitizedWorkbookPayload;
  confidence: "high" | "medium" | "low";
} {
  const sanitized = sanitizeWorkbookBuffer(data, fileName);
  const { plan, confidence } = buildPlanFromSanitized(sanitized);
  return { plan, sanitized, confidence };
}

export function parseMediaPlanTextLocal(
  rawText: string,
  sourceName = "Pasted Media Plan"
): {
  plan: MediaPlanDocument;
  sanitized: SanitizedWorkbookPayload;
  confidence: "high" | "medium" | "low";
} {
  const sanitized = sanitizeDelimitedText(rawText, sourceName);
  const { plan, confidence } = buildPlanFromSanitized(sanitized);
  return { plan, sanitized, confidence };
}

interface AIParseResponse {
  available: boolean;
  reason?: string;
  model?: string;
  clientName?: string;
  campaignName?: string;
  formats?: MediaFormatItem[];
}

export async function runAISmartParseOnSanitized(
  sanitized: SanitizedWorkbookPayload,
  localPlan: MediaPlanDocument
): Promise<MediaPlanDocument> {
  try {
    const res = await fetch("/api/plan/parse-ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fileName: sanitized.fileName,
        sanitizedText: serializeSanitizedForAI(sanitized),
      }),
    });

    if (!res.ok) {
      return {
        ...localPlan,
        parseReport: localPlan.parseReport
          ? { ...localPlan.parseReport, aiFallbackReason: `HTTP ${res.status}` }
          : undefined,
      };
    }

    const data = (await res.json()) as AIParseResponse;
    if (!data.available || !Array.isArray(data.formats) || data.formats.length === 0) {
      return {
        ...localPlan,
        parseReport: localPlan.parseReport
          ? {
              ...localPlan.parseReport,
              aiFallbackReason: data.reason || "ai_unavailable",
            }
          : undefined,
      };
    }

    const warningCount = data.formats.filter((f) => Boolean(f.parseWarning)).length;
    const enrichedCount = data.formats.filter((f) => Boolean(f.matchedSpecId)).length;

    return {
      ...localPlan,
      clientName: data.clientName || localPlan.clientName,
      campaignName: data.campaignName || localPlan.campaignName,
      formats: data.formats,
      parseReport: {
        fileName: sanitized.fileName,
        sheetsScanned: sanitized.sheets.map((s) => s.name),
        sheetsUsed: sanitized.sheets.map((s) => s.name),
        totalRowsInspected:
          localPlan.parseReport?.totalRowsInspected ||
          sanitized.sheets.reduce((sum, s) => sum + s.rows.length, 0),
        parsedCount: data.formats.length,
        enrichedCount,
        warningCount,
        detectedColumns: { engine: `Hybrid AI (${data.model || "gemini"})` },
        parseMethod: "ai-hybrid",
        aiModel: data.model,
        privacyReport: sanitized.privacyReport,
      },
    };
  } catch (err) {
    return {
      ...localPlan,
      parseReport: localPlan.parseReport
        ? {
            ...localPlan.parseReport,
            aiFallbackReason: err instanceof Error ? err.message : "network_error",
          }
        : undefined,
    };
  }
}

export async function parseMediaPlanHybrid(input: {
  file?: File;
  text?: string;
  sourceName?: string;
  mode: "hybrid" | "local";
  forceAI?: boolean;
}): Promise<{
  plan: MediaPlanDocument;
  sanitized: SanitizedWorkbookPayload;
}> {
  let localResult: {
    plan: MediaPlanDocument;
    sanitized: SanitizedWorkbookPayload;
    confidence: "high" | "medium" | "low";
  };

  if (input.file) {
    const buffer = await input.file.arrayBuffer();
    localResult = parseMediaPlanBufferLocal(buffer, input.file.name);
  } else if (input.text !== undefined) {
    localResult = parseMediaPlanTextLocal(input.text, input.sourceName || "Pasted Media Plan");
  } else {
    throw new Error("No spreadsheet file or pasted text provided.");
  }

  const shouldTryAI =
    input.mode === "hybrid" &&
    localResult.sanitized.sheets.length > 0 &&
    (input.forceAI ||
      localResult.confidence !== "high" ||
      localResult.plan.formats.length === 0);

  if (!shouldTryAI) {
    return { plan: localResult.plan, sanitized: localResult.sanitized };
  }

  const aiEnhancedPlan = await runAISmartParseOnSanitized(
    localResult.sanitized,
    localResult.plan
  );

  return { plan: aiEnhancedPlan, sanitized: localResult.sanitized };
}
