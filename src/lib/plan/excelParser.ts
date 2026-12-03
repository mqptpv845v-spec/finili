import * as XLSX from "xlsx";
import {
  DeliveryNote,
  DimensionUnit,
  MediaFormatItem,
  MediaPlanDocument,
  ParseReport,
  PlanReconciliationReport,
  SanitizedSheet,
  SanitizedWorkbookPayload,
  computeAspectRatio,
  formatDimensionsLabel,
} from "@/types/mediaPlan";
import {
  sanitizeDelimitedText,
  sanitizeWorkbookBuffer,
} from "@/lib/plan/privacySanitizer";
import {
  classifyFormat,
  inferDefaultBleedMm,
  inferDefaultSafeMarginMm,
  matchPublisherSpec,
} from "@/lib/plan/specDatabase";
import { isMultiSurfacePackageSpec } from "@/lib/plan/specHub/repository";
import { expandGenericSoMeFormats } from "@/lib/plan/somePresets";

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
  | "notes"
  | "bookingNumber"
  | "deliveryCode"
  | "campaignPeriod"
  | "proofDeadline"
  | "deliveryDestination";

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
    "typ av media",
    "kanal / media",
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
    "materialdatum",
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
    "materiallänk/materialinfo",
    "materialinfo",
    "materiallänk",
    "materiallank",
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
  bookingNumber: [
    "bokningsnummer",
    "bokningsnr",
    "booking number",
    "booking no",
    "booking id",
    "booking",
    "ordernummer",
    "ordernr",
    "order id",
    "ref",
    "referens",
  ],
  deliveryCode: [
    "delivery code",
    "leveranskod",
    "adtoox",
    "materialkod",
    "ad id",
    "delivery id",
  ],
  campaignPeriod: [
    "kampanjperiod",
    "period",
    "införingsdag",
    "inforingsdag",
    "införandedatum",
    "live",
    "run dates",
    "flight",
    "kampanjvecka",
  ],
  proofDeadline: [
    "korrektur",
    "korrektur / first proof",
    "first proof",
    "skissdeadline",
    "skiss",
    "proof",
  ],
  deliveryDestination: [
    "materialleverans",
    "leverans till",
    "leveranssätt",
    "leveranssatt",
    "leveransadress",
    "upload",
    "portal",
    "skickas till",
    "delivery",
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
  if (
    /\b(dooh|digital|skärm|skarm|megaskärm|megaskarm|led-?skylt|bio|cinema|olv|webbtv|twitch|tv4play|radio|podcast|podd|acast)\b/.test(
      ctx
    )
  ) {
    return "px";
  }

  const isDigitalCtx =
    /\b(some|social|meta|instagram|facebook|fb|ig|tiktok|snapchat|linkedin|youtube|display|banner|programmatic|iab|dooh|digital|html5|mp4|mov|topscroll|midscroll|adnami|srgb|kb|mb|web|skärm|skarm|megaskärm|megaskarm|bio|cinema|olv|webbtv|twitch|tv4play|radio|podcast|podd|acast|mobil|mobile|fullscreen|scroll|omni|gif|jpg|jpeg|png|adform|schibsted)\b/.test(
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
  /(?:^|[^\d])((?:\d{1,2}\s\d{3}|\d{1,5})(?:[.,]\d{1,2})?)\s*(?:x|×|\*)\s*((?:\d{1,2}\s\d{3}|\d{1,5})(?:[.,]\d{1,2})?)\s*(mm|cm|m|px|in|inch|inches|")?(?=$|[^a-zåäö0-9])/i;

function isImplicitCmPosterPair(w: number, h: number): boolean {
  return (
    (w === 70 && h === 100) ||
    (w === 100 && h === 70) ||
    (w === 50 && h === 70) ||
    (w === 70 && h === 50)
  );
}

function aspectRatioPairToPixels(w: number, h: number): { width: number; height: number } | null {
  if (w === 1 && h === 1) return { width: 1080, height: 1080 };
  if (w === 4 && h === 5) return { width: 1080, height: 1350 };
  if (w === 9 && h === 16) return { width: 1080, height: 1920 };
  if (w === 16 && h === 9) return { width: 1920, height: 1080 };
  if (w === 4 && h === 3) return { width: 1440, height: 1080 };
  if (w === 3 && h === 4) return { width: 1080, height: 1440 };
  if (w === 2 && h === 3) return { width: 1000, height: 1500 };
  if (Math.abs(w - 1.91) < 0.02 && h === 1) return { width: 1200, height: 628 };
  return null;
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

      if (!unitToken && (!effectiveRawUnit || effectiveRawUnit === "px")) {
        const ratioPx = aspectRatioPairToPixels(w, h);
        if (ratioPx) {
          return { width: ratioPx.width, height: ratioPx.height, unit: "px" };
        }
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

  const ratioMatch = lower.match(/\b(9:16|16:9|4:5|1:1|2:3|1\.91:1)\b/);
  if (ratioMatch) {
    const r = ratioMatch[1];
    if (r === "9:16") return { width: 1080, height: 1920, unit: "px" };
    if (r === "16:9") return { width: 1920, height: 1080, unit: "px" };
    if (r === "4:5") return { width: 1080, height: 1350, unit: "px" };
    if (r === "1:1") return { width: 1080, height: 1080, unit: "px" };
    if (r === "2:3") return { width: 1000, height: 1500, unit: "px" };
    if (r === "1.91:1") return { width: 1200, height: 628, unit: "px" };
  }

  return null;
}

function stripNonFormatDimensionClauses(text: string): string {
  return text
    .replace(
      /\([^)]*\b(?:visible|synlig|satsyta|safe|min|max|skala|scale|utfall|bleed|streckkod)\b[^)]*\)/gi,
      " "
    )
    .replace(/\b(?:visible\s+(?:surface|area)|synlig\s+yta|satsyta)\b.*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseMultipleDimensionValues(
  raw: string,
  unitHint?: string,
  contextHint = ""
): Array<{ width: number; height: number; unit: DimensionUnit }> {
  const cleaned = stripNonFormatDimensionClauses(cleanCell(raw));
  if (!cleaned) return [];

  if (!/(?:\s*[,+&]\s*|\s+och\s+)/i.test(cleaned)) {
    const single = parseDimensionValue(cleaned, unitHint, contextHint);
    return single ? [single] : [];
  }

  const cellUnitHint = extractRawUnitHintFromText(cleaned) || unitHint;
  const parts = cleaned
    .split(/(?:\s*[,+&]\s*|\s+och\s+)/i)
    .map((p) => p.trim())
    .filter(Boolean);

  const results: Array<{ width: number; height: number; unit: DimensionUnit }> = [];
  const seen = new Set<string>();
  for (const part of parts) {
    const parsed = parseDimensionValue(part, cellUnitHint, contextHint);
    if (!parsed) continue;
    const key = `${parsed.width}x${parsed.height}${parsed.unit}`;
    if (seen.has(key)) continue;
    seen.add(key);
    results.push(parsed);
  }

  if (results.length >= 2) {
    return results;
  }

  const fallback = parseDimensionValue(cleaned, unitHint, contextHint);
  return fallback ? [fallback] : [];
}

function inferSmartYear(monthIndex: number, day: number): number {
  const now = new Date();
  const baseYear = now.getFullYear();
  const candidate = new Date(baseYear, monthIndex, day, 12, 0, 0);
  const sixtyDaysMs = 60 * 24 * 60 * 60 * 1000;
  if (candidate.getTime() < now.getTime() - sixtyDaysMs) {
    return baseYear + 1;
  }
  return baseYear;
}

function isoWeekToMondayIso(weekNum: number, defaultYear?: number): string | undefined {
  if (!Number.isInteger(weekNum) || weekNum < 1 || weekNum > 53) return undefined;
  const now = new Date();
  const sixtyDaysMs = 60 * 24 * 60 * 60 * 1000;

  const mondayForYear = (year: number): Date => {
    const jan4 = new Date(Date.UTC(year, 0, 4, 12, 0, 0));
    const dayOfWeek = jan4.getUTCDay() || 7;
    const week1Monday = new Date(jan4.getTime() - (dayOfWeek - 1) * 86400000);
    return new Date(week1Monday.getTime() + (weekNum - 1) * 7 * 86400000);
  };

  let monday = mondayForYear(defaultYear ?? now.getUTCFullYear());
  if (!defaultYear && monday.getTime() < now.getTime() - sixtyDaysMs) {
    monday = mondayForYear(now.getUTCFullYear() + 1);
  }

  const y = monday.getUTCFullYear();
  const m = String(monday.getUTCMonth() + 1).padStart(2, "0");
  const d = String(monday.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function cleanOptionalProdField(raw: string): string | undefined {
  const t = raw.trim();
  if (!t || /^(?:n\/?a|null|none|-+|–|—)$/i.test(t)) return undefined;
  return t;
}

function extractDeadlineTime(raw: string): string | undefined {
  const match = raw.match(/(?:kl\.?\s*)?(\d{1,2}[:.]\d{2})\b/i);
  if (!match) return undefined;
  return match[1].replace(".", ":");
}

export function parseDeadlineValue(
  raw: unknown,
  defaultYear?: number
): {
  label: string;
  iso?: string;
  precision: "day" | "week" | "tbd";
} {
  if (raw instanceof Date && !isNaN(raw.getTime())) {
    const noonSafe = new Date(raw.getTime() + 12 * 60 * 60 * 1000);
    const y = noonSafe.getUTCFullYear();
    const m = noonSafe.getUTCMonth();
    const d = noonSafe.getUTCDate();
    return {
      label: `${d} ${MONTH_SHORT[m]}`,
      iso: `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
      precision: "day",
    };
  }

  if (typeof raw === "number" && raw > 30000 && raw < 75000) {
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return {
        label: `${parsed.d} ${MONTH_SHORT[parsed.m - 1] || "Jan"}`,
        iso: `${parsed.y}-${String(parsed.m).padStart(2, "0")}-${String(parsed.d).padStart(2, "0")}`,
        precision: "day",
      };
    }
  }

  const str = cleanCell(raw);
  if (!str) return { label: "TBD", precision: "tbd" };

  if (/^\d{5}(?:\.\d+)?$/.test(str)) {
    const serial = Number(str);
    if (serial > 30000 && serial < 75000) {
      const parsed = XLSX.SSF.parse_date_code(serial);
      if (parsed && parsed.y && parsed.m && parsed.d) {
        return {
          label: `${parsed.d} ${MONTH_SHORT[parsed.m - 1] || "Jan"}`,
          iso: `${parsed.y}-${String(parsed.m).padStart(2, "0")}-${String(parsed.d).padStart(2, "0")}`,
          precision: "day",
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
        precision: "day",
      };
    }
  }

  const euMatch = str.match(/^(\d{1,2})[./-](\d{1,2})(?:[./-](\d{2,4}))?$/);
  if (euMatch) {
    const d = Number(euMatch[1]);
    const m = Number(euMatch[2]) - 1;
    let y = euMatch[3] ? Number(euMatch[3]) : defaultYear ?? inferSmartYear(m, d);
    if (y < 100) y += 2000;
    if (m >= 0 && m <= 11 && d >= 1 && d <= 31) {
      return {
        label: `${d} ${MONTH_SHORT[m]}`,
        iso: `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
        precision: "day",
      };
    }
  }

  const namedMatch = str.toLowerCase().match(/(\d{1,2})\s+([a-zåäö]+)(?:\s+(\d{4}))?/);
  if (namedMatch && MONTH_INDEX[namedMatch[2]] !== undefined) {
    const d = Number(namedMatch[1]);
    const m = MONTH_INDEX[namedMatch[2]];
    const y = namedMatch[3] ? Number(namedMatch[3]) : defaultYear ?? inferSmartYear(m, d);
    return {
      label: `${d} ${MONTH_SHORT[m]}`,
      iso: `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
      precision: "day",
    };
  }

  const revNamedMatch = str.toLowerCase().match(/([a-zåäö]+)\s+(\d{1,2})(?:,?\s+(\d{4}))?/);
  if (revNamedMatch && MONTH_INDEX[revNamedMatch[1]] !== undefined) {
    const m = MONTH_INDEX[revNamedMatch[1]];
    const d = Number(revNamedMatch[2]);
    const y = revNamedMatch[3] ? Number(revNamedMatch[3]) : defaultYear ?? inferSmartYear(m, d);
    return {
      label: `${d} ${MONTH_SHORT[m]}`,
      iso: `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
      precision: "day",
    };
  }

  const weekMatch = str.match(/^(?:v\.?|w|week|vecka)\s*(\d{1,2})$/i);
  if (weekMatch) {
    const weekNum = Number(weekMatch[1]);
    return {
      label: `W${weekNum}`,
      iso: isoWeekToMondayIso(weekNum, defaultYear),
      precision: "week",
    };
  }

  return { label: str.slice(0, 24), precision: "tbd" };
}

function matchHeaderRole(headerText: string): ColumnRole | null {
  const normHeader = normalizeHeader(headerText);
  if (!normHeader) return null;

  for (const [role, aliases] of Object.entries(COLUMN_ALIASES) as Array<[ColumnRole, string[]]>) {
    if (aliases.some((a) => normHeader === a)) {
      return role;
    }
  }

  let bestRole: ColumnRole | null = null;
  let bestAliasLen = 0;

  for (const [role, aliases] of Object.entries(COLUMN_ALIASES) as Array<[ColumnRole, string[]]>) {
    for (const a of aliases) {
      if (a.length >= 3 && normHeader.includes(a) && a.length > bestAliasLen) {
        bestAliasLen = a.length;
        bestRole = role;
      }
    }
  }

  return bestRole;
}

interface DetectedHeader {
  headerRowIndex: number;
  columnMap: Partial<Record<ColumnRole, number>>;
  detectedLabels: Record<string, string>;
  widthUnitHint?: RawUnitHint;
  heightUnitHint?: RawUnitHint;
}

interface ScoredHeaderRow {
  columnMap: Partial<Record<ColumnRole, number>>;
  detectedLabels: Record<string, string>;
  widthUnitHint?: RawUnitHint;
  heightUnitHint?: RawUnitHint;
  score: number;
  exactMatches: number;
}

function isExactHeaderAlias(headerText: string, role: ColumnRole): boolean {
  const normHeader = normalizeHeader(headerText);
  return COLUMN_ALIASES[role].some((a) => normHeader === a);
}

function scoreHeaderRow(row: string[]): ScoredHeaderRow {
  const columnMap: Partial<Record<ColumnRole, number>> = {};
  const detectedLabels: Record<string, string> = {};
  let widthUnitHint: RawUnitHint | undefined;
  let heightUnitHint: RawUnitHint | undefined;
  let score = 0;
  let exactMatches = 0;

  for (let c = 0; c < row.length; c++) {
    const cellStr = cleanCell(row[c]);
    if (!cellStr) continue;
    const role = matchHeaderRole(cellStr);
    if (role && columnMap[role] === undefined) {
      columnMap[role] = c;
      detectedLabels[role] = cellStr;
      score += role === "dimensions" || role === "formatName" || role === "publisher" ? 2 : 1.5;
      if (isExactHeaderAlias(cellStr, role)) {
        exactMatches++;
      }

      if (role === "width") widthUnitHint = extractRawUnitHintFromText(cellStr);
      if (role === "height") heightUnitHint = extractRawUnitHintFromText(cellStr);
    }
  }

  return {
    columnMap,
    detectedLabels,
    widthUnitHint,
    heightUnitHint,
    score,
    exactMatches,
  };
}

function detectRepeatedHeaderRow(cells: string[]): ScoredHeaderRow | null {
  for (const raw of cells) {
    const c = cleanCell(raw);
    if (!c) continue;
    if (/https?:\/\//i.test(c)) return null;
    if (/\d{2,5}\s*[x×*]\s*\d{2,5}/i.test(c)) return null;
    if (/\d{4}-\d{2}-\d{2}/.test(c)) return null;
  }

  const scored = scoreHeaderRow(cells);
  if (Object.keys(scored.columnMap).length >= 2 && scored.exactMatches >= 2) {
    return scored;
  }
  return null;
}

function detectHeader(matrix: string[][]): DetectedHeader | null {
  let best: DetectedHeader | null = null;
  let bestScore = 0;

  const maxRow = Math.min(matrix.length, 25);
  for (let r = 0; r < maxRow; r++) {
    const row = matrix[r];
    if (!Array.isArray(row)) continue;

    const scored = scoreHeaderRow(row);
    const mappedCount = Object.keys(scored.columnMap).length;
    if (mappedCount >= 2 && scored.score > bestScore) {
      bestScore = scored.score;
      best = {
        headerRowIndex: r,
        columnMap: scored.columnMap,
        detectedLabels: scored.detectedLabels,
        widthUnitHint: scored.widthUnitHint,
        heightUnitHint: scored.heightUnitHint,
      };
    } else if (
      mappedCount === 1 &&
      (scored.columnMap.dimensions !== undefined || scored.columnMap.formatName !== undefined) &&
      scored.score > bestScore
    ) {
      bestScore = scored.score;
      best = {
        headerRowIndex: r,
        columnMap: scored.columnMap,
        detectedLabels: scored.detectedLabels,
        widthUnitHint: scored.widthUnitHint,
        heightUnitHint: scored.heightUnitHint,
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

const COPY_ONLY_SHEET_REGEX =
  /\b(?:social\s*copy|ad\s*copy|copywriting|copy|texter|rubriker|messaging)\b/i;

function isIgnorableSheetName(name: string): boolean {
  const trimmed = name.trim();
  return (
    /^(summary|budget|totals?|overview|översikt|oversikt|instructions|instruktioner|notes|info)$/i.test(
      trimmed
    ) || COPY_ONLY_SHEET_REGEX.test(trimmed)
  );
}

const FOOTNOTE_LINE_REGEX =
  /^(?:\d+\.\s*)?(?:för\s+tryck|för\s+leverans|för\s+fackpress|observera\b|viktig\s+information|tekniska\s+instruktioner|alkohollagstiftning|obs[:!\s]|kom\s+ihåg|kampanjperiod\b|materialdeadline\s*:|materialdag\s*:|användarnamn\b|anvandarnamn\b|lösenord\b|losenord\b|password\b|username\b|inloggning\b|notera\b|vänligen\b|please\s+note\b|note\s*:|kontaktperson\b|om\s+ni\s+har\s+fler|kund\/reklambyrå|\[contact\s+redacted\]|\[phone\s+redacted\])/i;

interface FootnoteClassification {
  isHeading: boolean;
  text: string;
  appliesTo?: string;
  includeInNotes: boolean;
}

function classifyFootnoteRow(
  cells: string[],
  activeColumnMap: Partial<Record<ColumnRole, number>>
): FootnoteClassification | null {
  const nonEmptyEntries = cells
    .map((c, idx) => ({ idx, text: c.trim() }))
    .filter((entry) => entry.text.length > 0);
  if (nonEmptyEntries.length === 0) return null;

  const uniqueTexts = Array.from(new Set(nonEmptyEntries.map((e) => e.text)));

  let text = "";
  let appliesTo: string | undefined;

  if (uniqueTexts.length === 1) {
    text = uniqueTexts[0];
  } else if (uniqueTexts.length === 2) {
    const getIdx = (role: ColumnRole) => activeColumnMap[role];
    const hasCoreSpecCells = [
      getIdx("publisher"),
      getIdx("dimensions"),
      getIdx("width"),
      getIdx("deadline"),
      getIdx("bookingNumber"),
      getIdx("specsUrl"),
    ].some((colIdx) => colIdx !== undefined && (cells[colIdx]?.trim().length || 0) > 0);

    if (hasCoreSpecCells) return null;

    const sorted = [...uniqueTexts].sort((a, b) => b.length - a.length);
    text = sorted[0];
    appliesTo = sorted[1];
  } else {
    return null;
  }

  const hasDims = Boolean(parseDimensionValue(text));
  const isAllCapsHeading =
    !hasDims &&
    text.length >= 10 &&
    /[A-ZÅÄÖ]{4,}/.test(text) &&
    /^[A-ZÅÄÖ0-9\s&/()\-–,:]+:?$/.test(text) &&
    text.endsWith(":");
  const isKeywordFootnote = FOOTNOTE_LINE_REGEX.test(text);
  const isBareUrl = /^https?:\/\/\S+$/i.test(text);
  const isLongProse =
    text.length > 72 && text.split(/\s+/).length >= 8 && !hasDims;

  if (!isAllCapsHeading && !isKeywordFootnote && !isBareUrl && !isLongProse) {
    return null;
  }

  const isCredentialOrRedactedOnly =
    isBareUrl ||
    /^(?:användarnamn\b|anvandarnamn\b|lösenord\b|losenord\b|password\b|username\b|inloggning\b|kontaktperson\b.*\[(?:contact|phone)\s+redacted\]|\[(?:contact|phone)\s+redacted\]$)/i.test(
      text
    );

  return {
    isHeading: isAllCapsHeading,
    text,
    appliesTo,
    includeInNotes: !isCredentialOrRedactedOnly,
  };
}

function detectDominantYear(matrix: string[][], fileName?: string): number | undefined {
  const yearCounts = new Map<number, number>();
  for (const row of matrix) {
    if (!Array.isArray(row)) continue;
    for (const cell of row) {
      if (!cell) continue;
      const isoMatches = cell.match(/\b(202[4-9]|203[0-5])-\d{2}-\d{2}\b/g);
      if (isoMatches) {
        for (const m of isoMatches) {
          const y = Number(m.slice(0, 4));
          yearCounts.set(y, (yearCounts.get(y) || 0) + 1);
        }
      }
      const euYearMatches = cell.match(/\b\d{1,2}[./-]\d{1,2}[./-](202[4-9]|203[0-5])\b/g);
      if (euYearMatches) {
        for (const m of euYearMatches) {
          const y = Number(m.slice(-4));
          yearCounts.set(y, (yearCounts.get(y) || 0) + 1);
        }
      }
    }
  }

  if (yearCounts.size > 0) {
    return Array.from(yearCounts.entries()).sort((a, b) => b[1] - a[1])[0][0];
  }

  if (fileName) {
    const fileMatch = fileName.match(/\b(202[4-9]|203[0-5])\b/);
    if (fileMatch) return Number(fileMatch[1]);
  }
  return undefined;
}

function parseSanitizedSheet(
  sheet: SanitizedSheet,
  idStartIndex: number,
  fileName?: string
): {
  formats: MediaFormatItem[];
  deliveryNotes: DeliveryNote[];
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
      deliveryNotes: [],
      rowsInspected: matrix.length,
      enrichedCount: 0,
      warningCount: 0,
      detectedColumns: {},
      headerFound: false,
    };
  }

  const dominantYear = detectDominantYear(matrix, fileName);
  const meta = extractMetadataFromMatrix(matrix, headerInfo.headerRowIndex);
  const { headerRowIndex } = headerInfo;
  let activeColumnMap = headerInfo.columnMap;
  let activeWidthUnitHint = headerInfo.widthUnitHint;
  let activeHeightUnitHint = headerInfo.heightUnitHint;

  const formats: MediaFormatItem[] = [];
  const deliveryNotes: DeliveryNote[] = [];
  const seenNoteTexts = new Set<string>();
  let pendingNote: DeliveryNote | null = null;
  let noteCounter = 0;

  const flushPendingNote = () => {
    if (pendingNote && (pendingNote.body.trim().length > 0 || pendingNote.title.length >= 16)) {
      deliveryNotes.push(pendingNote);
    }
    pendingNote = null;
  };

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
      flushPendingNote();
      continue;
    }

    if (isSummaryOrTotalRow(cells)) {
      flushPendingNote();
      continue;
    }

    const footnote = classifyFootnoteRow(cells, activeColumnMap);
    if (footnote) {
      lastPublisher = "";
      if (footnote.includeInNotes && !seenNoteTexts.has(footnote.text)) {
        seenNoteTexts.add(footnote.text);
        if (footnote.isHeading) {
          flushPendingNote();
          noteCounter++;
          pendingNote = {
            id: `local-note-${sheet.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${noteCounter}`,
            title: footnote.text.replace(/:$/, "").trim(),
            body: "",
            appliesTo: footnote.appliesTo || sheet.name,
            sourceSheet: sheet.name,
            sourceRow: sheet.rowNumbers?.[r] ?? r + 1,
          };
        } else if (pendingNote) {
          pendingNote.body = pendingNote.body
            ? `${pendingNote.body}\n${footnote.text}`
            : footnote.text;
        } else {
          noteCounter++;
          deliveryNotes.push({
            id: `local-note-${sheet.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${noteCounter}`,
            title: footnote.appliesTo
              ? `${footnote.appliesTo} instructions`
              : `${sheet.name} note`,
            body: footnote.text,
            appliesTo: footnote.appliesTo || sheet.name,
            sourceSheet: sheet.name,
            sourceRow: sheet.rowNumbers?.[r] ?? r + 1,
          });
        }
      }
      continue;
    }

    flushPendingNote();

    const subheader = looksLikeSectionSubheader(cells);
    if (subheader) {
      activeSectionHint = subheader;
      lastPublisher = "";
      continue;
    }

    const repeatedHeader = detectRepeatedHeaderRow(cells);
    if (repeatedHeader) {
      activeColumnMap = repeatedHeader.columnMap;
      activeWidthUnitHint = repeatedHeader.widthUnitHint;
      activeHeightUnitHint = repeatedHeader.heightUnitHint;

      const mappedCols = new Set(Object.values(repeatedHeader.columnMap));
      const leadingLabel = cells.find((c, idx) => {
        const cleaned = cleanCell(c);
        return cleaned.length > 0 && !mappedCols.has(idx) && !parseDimensionValue(cleaned);
      });
      if (leadingLabel) {
        const cleanedLabel = cleanCell(leadingLabel);
        lastPublisher = cleanedLabel;
        activeSectionHint = cleanedLabel;
      } else {
        lastPublisher = "";
      }
      continue;
    }

    const getCol = (role: ColumnRole): string => {
      const idx = activeColumnMap[role];
      return idx !== undefined ? cells[idx] || "" : "";
    };

    const rawPublisher = getCol("publisher");
    const rawFormatName = getCol("formatName");
    const rawChannelCol = getCol("channel");
    const rawChannel = rawChannelCol || activeSectionHint || sheet.name;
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
    const rawBookingNumber = getCol("bookingNumber");
    const rawDeliveryCode = getCol("deliveryCode");
    const rawCampaignPeriod = getCol("campaignPeriod");
    const rawProofDeadline = getCol("proofDeadline");
    const rawDeliveryDestination = getCol("deliveryDestination");

    if (!rawPublisher && !rawFormatName && !rawDimensions && !rawWidth && !rawDeadline) {
      lastPublisher = "";
      continue;
    }

    const publisherSeed = rawPublisher || lastPublisher || rawChannelCol || "";
    if (rawPublisher) {
      lastPublisher = rawPublisher;
    }

    const contextHint = `${sheet.name} ${rawChannel} ${publisherSeed} ${rawFormatName} ${rawFileType} ${rawSpecsUrl} ${rawNotes}`;

    let parsedDimsList = rawDimensions
      ? parseMultipleDimensionValues(rawDimensions, rawUnit || activeWidthUnitHint, contextHint)
      : [];

    if (parsedDimsList.length === 0 && rawWidth && rawHeight) {
      let w = parseNumberToken(rawWidth);
      let h = parseNumberToken(rawHeight);
      if (w && h) {
        const uHint = rawUnit || activeWidthUnitHint || activeHeightUnitHint;
        const rawUnitHint = extractRawUnitHintFromText(uHint || "");
        if (rawUnitHint === "cm") {
          w = Math.round(w * 10);
          h = Math.round(h * 10);
          parsedDimsList = [{ width: w, height: h, unit: "mm" }];
        } else if (rawUnitHint === "m") {
          w = Math.round(w * 1000);
          h = Math.round(h * 1000);
          parsedDimsList = [{ width: w, height: h, unit: "mm" }];
        } else if (rawUnitHint === "in") {
          w = Math.round(w * 25.4);
          h = Math.round(h * 25.4);
          parsedDimsList = [{ width: w, height: h, unit: "mm" }];
        } else {
          const unit = inferUnit(uHint, w, h, contextHint);
          parsedDimsList = [{ width: w, height: h, unit }];
        }
      }
    }

    if (parsedDimsList.length === 0 && rawFormatName) {
      parsedDimsList = parseMultipleDimensionValues(
        rawFormatName,
        rawUnit || activeWidthUnitHint,
        contextHint
      );
    }

    if (parsedDimsList.length === 0) {
      for (let colIdx = 0; colIdx < cells.length; colIdx++) {
        if (colIdx === activeColumnMap.deadline) {
          continue;
        }
        const cell = cells[colIdx];
        if (!cell) continue;
        const textWithoutUrls = cell.replace(/https?:\/\/\S+/gi, " ").trim();
        if (!textWithoutUrls) continue;
        const candidates = parseMultipleDimensionValues(textWithoutUrls, rawUnit, contextHint);
        if (candidates.length > 0) {
          parsedDimsList = candidates;
          break;
        }
      }
    }

    const baseFormatName =
      rawFormatName ||
      (parsedDimsList[0] ? `${publisherSeed || "Media"} Placement` : cells.find(Boolean) || "");
    if (!baseFormatName) continue;

    const dimsToEmit: Array<{ width: number; height: number; unit: DimensionUnit } | undefined> =
      parsedDimsList.length > 0 ? parsedDimsList : [undefined];

    for (const parsedDims of dimsToEmit) {
      const formatName =
        dimsToEmit.length > 1 &&
        parsedDims &&
        (!baseFormatName.includes(String(parsedDims.width)) ||
          !baseFormatName.includes(String(parsedDims.height)))
          ? `${baseFormatName} (${parsedDims.width}×${parsedDims.height})`
          : baseFormatName;

      const { spec, anomaly } = matchPublisherSpec({
        publisher: publisherSeed,
        formatName,
        channelHint: rawChannel,
        width: parsedDims?.width,
        height: parsedDims?.height,
        unit: parsedDims?.unit,
      });

      if (
        !parsedDims &&
        !spec &&
        !rawDeadline &&
        !rawSpecsUrl &&
        rawFormatName &&
        isExactHeaderAlias(rawFormatName, "formatName")
      ) {
        lastPublisher = rawPublisher || lastPublisher;
        continue;
      }

      if (!parsedDims && !spec && !rawFormatName) {
        continue;
      }

      const publisher =
        rawPublisher || lastPublisher || spec?.publisher || rawChannelCol || "Media Partner";

      const width = parsedDims?.width ?? spec?.width ?? 0;
      const height = parsedDims?.height ?? spec?.height ?? 0;
      const baseUnit: DimensionUnit =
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
            unit: baseUnit,
            width,
            height,
          });

      const isAudio = classification.categoryTag === "Audio";
      const isVideo = classification.categoryTag === "Video";
      const isDooh = classification.categoryTag === "DOOH";

      const unit: DimensionUnit = isAudio || isVideo || isDooh ? "px" : baseUnit;

      const bleedMm =
        isAudio || isVideo || isDooh || unit === "px"
          ? 0
          : rawBleed !== ""
          ? inferDefaultBleedMm(unit, classification.sectionCategory, rawBleed)
          : spec
          ? spec.bleedMm
          : inferDefaultBleedMm(unit, classification.sectionCategory, `${rawSafeZone} ${rawNotes}`);

      const safeMarginMm =
        isAudio || isVideo || isDooh || unit === "px"
          ? 0
          : spec?.safeMarginMm ??
            inferDefaultSafeMarginMm(unit, classification.sectionCategory, `${rawSafeZone} ${rawNotes}`);

      const safeZone = isAudio
        ? "Audio spot — no visual dimensions"
        : rawSafeZone ||
          spec?.safeZone ||
          (isVideo
            ? "Video deliverable — 16:9 safe area"
            : unit === "mm"
            ? bleedMm > 0
              ? `+${bleedMm} mm bleed / ${safeMarginMm} mm text margin`
              : `Type area ${safeMarginMm} mm from trim · No bleed`
            : "Full canvas");

      const fileType = isAudio
        ? rawFileType || "MP3 / WAV (48 kHz)"
        : rawFileType ||
          spec?.fileType ||
          (isVideo
            ? "MP4 / MOV (H.264)"
            : unit === "mm"
            ? "PDF/X-4 (CMYK 300 dpi)"
            : "HTML5, JPG, PNG, MP4");

      const colorProfile = isAudio
        ? undefined
        : spec?.colorProfile ||
          (isVideo ? "Rec.709 / sRGB" : unit === "mm" ? "CoatedFOGRA39.icc" : "sRGB");

      const urlMatch = rawSpecsUrl.match(/https?:\/\/[^\s<>")]+/i);
      const extractedUrl = urlMatch ? urlMatch[0] : "";
      const remainderSpecsInfo = rawSpecsUrl
        .replace(/https?:\/\/[^\s<>")]+/gi, " ")
        .replace(/\s+/g, " ")
        .trim();

      const specsUrl = extractedUrl || spec?.specsUrl || "";
      const specsLabel = extractedUrl
        ? extractedUrl.replace(/^https?:\/\/(www\.)?/i, "").split("/")[0] || "Publisher specs"
        : spec?.specsLabel || "";

      const effectiveNotes = rawNotes || remainderSpecsInfo || undefined;

      const { label: deadline, iso: deadlineIso, precision: deadlinePrecision } =
        parseDeadlineValue(rawDeadline, dominantYear);
      const deadlineTime = extractDeadlineTime(rawDeadline);
      const isPackage =
        !isAudio && width === 0 && height === 0 && isMultiSurfacePackageSpec(spec);
      const { widthRatio, heightRatio, ratioLabel } = isAudio
        ? { widthRatio: 1, heightRatio: 1, ratioLabel: "Audio" }
        : isPackage
        ? { widthRatio: 1, heightRatio: 1, ratioLabel: "Package" }
        : computeAspectRatio(width, height);
      const dimensions = isAudio
        ? "Audio deliverable"
        : isPackage
        ? "Multi-surface package"
        : formatDimensionsLabel(width, height, unit);

      const parseWarning =
        !isAudio && !isPackage && (width <= 0 || height <= 0)
          ? "Dimensions not detected — click to enter"
          : undefined;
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
        deadlinePrecision,
        safeZone,
        fileType,
        colorProfile,
        specsLabel,
        specsUrl,
        notes: effectiveNotes,
        bookingNumber: cleanOptionalProdField(rawBookingNumber),
        deliveryCode: cleanOptionalProdField(rawDeliveryCode),
        campaignPeriod: cleanOptionalProdField(rawCampaignPeriod),
        deadlineTime,
        proofDeadline: cleanOptionalProdField(rawProofDeadline),
        deliveryDestination: cleanOptionalProdField(rawDeliveryDestination),
        sourceSheet: sheet.name,
        sourceRow: sheet.rowNumbers?.[r] ?? r + 1,
        matchedSpecId: spec?.id,
        parseWarning,
        anomaly,
      });
    }
  }

  flushPendingNote();

  return {
    formats,
    deliveryNotes,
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
  let allDeliveryNotes: DeliveryNote[] = [];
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
      const res = parseSanitizedSheet(sheet, allFormats.length, sanitized.fileName);
      totalRowsInspected += res.rowsInspected;
      if (!res.headerFound) allHeadersClear = false;
      if (res.deliveryNotes.length > 0) {
        allDeliveryNotes = allDeliveryNotes.concat(res.deliveryNotes);
      }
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

  allFormats = expandGenericSoMeFormats(allFormats);
  warningCount = allFormats.filter((f) => Boolean(f.parseWarning)).length;
  enrichedCount = allFormats.filter((f) => Boolean(f.matchedSpecId)).length;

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
    confidence,
    privacyReport: sanitized.privacyReport,
  };

  return {
    plan: {
      id: `plan-${Date.now().toString(36)}`,
      version: 1,
      schemaVersion: 2,
      clientName: detectedClient || fallbackMeta.clientName,
      campaignName: detectedCampaign || fallbackMeta.campaignName,
      createdAt: now,
      updatedAt: now,
      sourceFileName: sanitized.fileName,
      parseReport,
      formats: allFormats,
      deliveryNotes: allDeliveryNotes.length > 0 ? allDeliveryNotes : undefined,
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

export interface ParseProgressUpdate {
  title?: string;
  subtitle?: string;
  progress?: number;
  /**
   * Fired as soon as the local parse has produced something usable. The
   * caller can render it right away and let the AI result replace it later,
   * instead of leaving the user on a spinner for half a minute.
   */
  partialPlan?: MediaPlanDocument;
}

interface AIAnalyzeEvent {
  type?: "progress" | "complete" | "fallback";
  stage?: string;
  title?: string;
  subtitle?: string;
  progress?: number;
  available?: boolean;
  reason?: string;
  provider?: string;
  model?: string;
  clientName?: string;
  campaignName?: string;
  formats?: MediaFormatItem[];
  deliveryNotes?: DeliveryNote[];
  agentTimingsMs?: Record<string, number>;
  missingSpecsLogged?: number;
}

function normalizeIdentityPart(value: string | undefined): string {
  return (value || "").toLowerCase().replace(/\s+/g, " ").trim();
}

function formatIdentityKey(format: MediaFormatItem): string {
  return [
    normalizeIdentityPart(format.publisher),
    normalizeIdentityPart(format.formatName),
    Math.round(format.width || 0),
    Math.round(format.height || 0),
    format.unit || "",
  ].join("|");
}

function noteIdentityKey(note: DeliveryNote): string {
  return [
    normalizeIdentityPart(note.sourceSheet),
    note.sourceRow ?? "",
    normalizeIdentityPart(note.title),
    normalizeIdentityPart(note.body),
  ].join("|");
}

/**
 * The local parse is the completeness baseline. The AI result is an
 * improvement proposal: it may replace matching rows, but it may not silently
 * drop sheets or rows that the local parser found. Anything uncovered is
 * restored from the local plan and reported.
 */
export function reconcileAIPlanWithLocal(params: {
  sanitized: SanitizedWorkbookPayload;
  localPlan: MediaPlanDocument;
  aiFormats: MediaFormatItem[];
  aiDeliveryNotes?: DeliveryNote[];
  clientName?: string;
  campaignName?: string;
  provider?: string;
  model?: string;
  agentTimingsMs?: Record<string, number>;
  missingSpecsLogged?: number;
}): MediaPlanDocument {
  const { sanitized, localPlan } = params;
  const validSheetNames = new Set(sanitized.sheets.map((s) => s.name));
  const localFormats = Array.isArray(localPlan.formats) ? localPlan.formats : [];
  const aiFormatsInput = Array.isArray(params.aiFormats) ? params.aiFormats : [];

  const aiFormats: MediaFormatItem[] = [];
  let rejectedAiFormats = 0;
  for (const format of aiFormatsInput) {
    if (!format || typeof format !== "object") {
      rejectedAiFormats++;
      continue;
    }
    if (format.sourceSheet && !validSheetNames.has(format.sourceSheet)) {
      rejectedAiFormats++;
      continue;
    }
    aiFormats.push(format);
  }

  const localBySheet = new Map<string, MediaFormatItem[]>();
  for (const format of localFormats) {
    const key = format.sourceSheet || "";
    const list = localBySheet.get(key) ?? [];
    list.push(format);
    localBySheet.set(key, list);
  }

  const aiBySheet = new Map<string, MediaFormatItem[]>();
  const unscopedAiIdentities = new Set<string>();
  for (const format of aiFormats) {
    const key = format.sourceSheet || "";
    if (!key) {
      unscopedAiIdentities.add(formatIdentityKey(format));
      continue;
    }
    const list = aiBySheet.get(key) ?? [];
    list.push(format);
    aiBySheet.set(key, list);
  }

  const mergedFormats: MediaFormatItem[] = [...aiFormats];
  const recoveredSheets = new Set<string>();
  let mergedLocalFormats = 0;

  for (const [sheetName, localList] of localBySheet) {
    const aiList = aiBySheet.get(sheetName) ?? [];
    const aiRowKeys = new Set<string>();
    const aiIdentityKeys = new Set<string>();

    for (const format of aiList) {
      if (typeof format.sourceRow === "number") {
        aiRowKeys.add(`${sheetName}#${format.sourceRow}`);
      }
      aiIdentityKeys.add(formatIdentityKey(format));
    }

    let recoveredForSheet = 0;
    for (const local of localList) {
      const rowKey =
        typeof local.sourceRow === "number"
          ? `${sheetName}#${local.sourceRow}`
          : null;
      if (rowKey && aiRowKeys.has(rowKey)) continue;
      if (aiIdentityKeys.has(formatIdentityKey(local))) continue;
      if (aiList.length === 0 && unscopedAiIdentities.has(formatIdentityKey(local))) {
        continue;
      }

      mergedFormats.push(local);
      mergedLocalFormats++;
      recoveredForSheet++;
    }

    if (recoveredForSheet > 0 && sheetName) {
      recoveredSheets.add(sheetName);
    }
  }

  const aiNotes = Array.isArray(params.aiDeliveryNotes)
    ? params.aiDeliveryNotes.filter((n) => n && typeof n === "object")
    : [];
  const mergedNotes: DeliveryNote[] = [...aiNotes];
  const noteKeys = new Set(aiNotes.map(noteIdentityKey));
  for (const note of localPlan.deliveryNotes ?? []) {
    const key = noteIdentityKey(note);
    if (noteKeys.has(key)) continue;
    noteKeys.add(key);
    mergedNotes.push(note);
  }

  const reconciliation: PlanReconciliationReport = {
    localFormatCount: localFormats.length,
    aiFormatCount: aiFormatsInput.length,
    finalFormatCount: mergedFormats.length,
    mergedLocalFormats,
    rejectedAiFormats,
    recoveredSheets: Array.from(recoveredSheets),
  };

  const notices: string[] = [];
  if (mergedLocalFormats > 0) {
    notices.push(
      `Kept ${mergedLocalFormats} local ${mergedLocalFormats === 1 ? "format" : "formats"} that the AI pass did not cover.`
    );
  }
  if (rejectedAiFormats > 0) {
    notices.push(
      `Ignored ${rejectedAiFormats} AI ${rejectedAiFormats === 1 ? "format" : "formats"} that referenced unknown sheets.`
    );
  }

  const warningCount = mergedFormats.filter((f) => Boolean(f.parseWarning)).length;
  const enrichedCount = mergedFormats.filter((f) => Boolean(f.matchedSpecId)).length;
  const sheetsUsed = Array.from(
    new Set(
      mergedFormats
        .map((f) => f.sourceSheet)
        .filter((name): name is string => Boolean(name))
    )
  );

  return {
    ...localPlan,
    schemaVersion: 2,
    clientName: params.clientName || localPlan.clientName,
    campaignName: params.campaignName || localPlan.campaignName,
    formats: mergedFormats,
    deliveryNotes: mergedNotes.length > 0 ? mergedNotes : undefined,
    parseReport: {
      fileName: sanitized.fileName,
      sheetsScanned: sanitized.sheets.map((s) => s.name),
      sheetsUsed,
      totalRowsInspected:
        localPlan.parseReport?.totalRowsInspected ||
        sanitized.sheets.reduce((sum, s) => sum + s.rows.length, 0),
      parsedCount: mergedFormats.length,
      enrichedCount,
      warningCount,
      detectedColumns: localPlan.parseReport?.detectedColumns || {},
      parseMethod: "ai-multi-agent",
      aiProvider: params.provider,
      aiModel: params.model,
      agentTimingsMs: params.agentTimingsMs,
      missingSpecsLogged: params.missingSpecsLogged,
      privacyReport: sanitized.privacyReport,
      reconciliation,
      notices: notices.length > 0 ? notices : undefined,
    },
  };
}

function buildAIDocumentFromResult(
  sanitized: SanitizedWorkbookPayload,
  localPlan: MediaPlanDocument,
  data: AIAnalyzeEvent
): MediaPlanDocument {
  return reconcileAIPlanWithLocal({
    sanitized,
    localPlan,
    aiFormats: Array.isArray(data.formats) ? data.formats : [],
    aiDeliveryNotes: data.deliveryNotes,
    clientName: data.clientName,
    campaignName: data.campaignName,
    provider: data.provider,
    model: data.model,
    agentTimingsMs: data.agentTimingsMs,
    missingSpecsLogged: data.missingSpecsLogged,
  });
}

export async function runAISmartParseOnSanitized(
  sanitized: SanitizedWorkbookPayload,
  localPlan: MediaPlanDocument,
  onProgress?: (update: ParseProgressUpdate) => void
): Promise<MediaPlanDocument> {
  const controller = new AbortController();
  const clientTimeout = setTimeout(() => controller.abort(), 55_000);

  try {
    const res = await fetch("/api/plan/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        fileName: sanitized.fileName,
        sanitized,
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

    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("text/event-stream") || !res.body) {
      const data = (await res.json()) as AIAnalyzeEvent;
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
      return buildAIDocumentFromResult(sanitized, localPlan, data);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let finalEvent: AIAnalyzeEvent | null = null;
    let fallbackReason: string | undefined;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const chunks = buffer.split("\n\n");
      buffer = chunks.pop() ?? "";

      for (const chunk of chunks) {
        const lines = chunk.split("\n");
        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr) continue;
          try {
            const ev = JSON.parse(jsonStr) as AIAnalyzeEvent;
            if (ev.type === "progress") {
              onProgress?.({
                title: ev.title,
                subtitle: ev.subtitle,
                progress: ev.progress,
              });
            } else if (ev.type === "complete") {
              finalEvent = ev;
            } else if (ev.type === "fallback") {
              fallbackReason = ev.reason || "ai_fallback";
            }
          } catch {
            // Ignore malformed SSE chunk
          }
        }
      }
    }

    if (
      finalEvent &&
      finalEvent.available &&
      Array.isArray(finalEvent.formats) &&
      finalEvent.formats.length > 0
    ) {
      onProgress?.({ progress: 100 });
      return buildAIDocumentFromResult(sanitized, localPlan, finalEvent);
    }

    // The local result is already on screen; don't take it away again.
    onProgress?.({ progress: 100 });

    return {
      ...localPlan,
      parseReport: localPlan.parseReport
        ? {
            ...localPlan.parseReport,
            aiFallbackReason: fallbackReason || "ai_unavailable",
          }
        : undefined,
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
  } finally {
    clearTimeout(clientTimeout);
  }
}

export async function parseMediaPlanHybrid(input: {
  file?: File;
  text?: string;
  sourceName?: string;
  mode: "hybrid" | "local";
  forceAI?: boolean;
  onProgress?: (update: ParseProgressUpdate) => void;
}): Promise<{
  plan: MediaPlanDocument;
  sanitized: SanitizedWorkbookPayload;
}> {
  input.onProgress?.({
    title: "Reading the spreadsheet",
    subtitle: "Prices stay in the browser",
    progress: 12,
  });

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

  const privacyBlocked =
    localResult.sanitized.privacyReport.aiTransmissionAllowed === false;
  const shouldTryAI =
    input.mode === "hybrid" &&
    localResult.sanitized.sheets.length > 0 &&
    !privacyBlocked &&
    (input.forceAI !== false);

  if (!shouldTryAI) {
    if (privacyBlocked) {
      const report = localResult.plan.parseReport;
      const reasons = localResult.sanitized.privacyReport.aiBlockedReasons ?? [];
      if (report) {
        localResult.plan.parseReport = {
          ...report,
          aiFallbackReason: `privacy_blocked:${reasons.join(",") || "residual_risk"}`,
          notices: [
            ...(report.notices ?? []),
            "AI analysis was skipped because the sanitized workbook still contained data that could not be cleared for transfer. The local parse is shown instead.",
          ],
        };
      }
    }
    return { plan: localResult.plan, sanitized: localResult.sanitized };
  }

  // The local parse already found formats. Hand them over now so the
  // workspace can open while the agents are still reading.
  if (localResult.plan.formats.length > 0) {
    input.onProgress?.({
      title: "Opening your plan",
      subtitle: `${localResult.plan.formats.length} formats found, checking sizes`,
      progress: 34,
      partialPlan: localResult.plan,
    });
  }

  const aiEnhancedPlan = await runAISmartParseOnSanitized(
    localResult.sanitized,
    localResult.plan,
    input.onProgress
  );

  const report = aiEnhancedPlan.parseReport;
  if (report) {
    const notices: string[] = [...(report.notices ?? [])];
    const skipped = report.sheetsScanned.filter((name) => !report.sheetsUsed.includes(name));
    if (skipped.length > 0) {
      notices.push(
        `Skipped ${skipped.length} sheet${skipped.length === 1 ? "" : "s"} without media formats: ${skipped.join(", ")}.`
      );
    }
    const aiSucceeded = report.parseMethod === "ai-multi-agent" || report.parseMethod === "ai-hybrid";
    aiEnhancedPlan.parseReport = {
      ...report,
      confidence: aiSucceeded ? report.confidence || "high" : report.confidence || localResult.confidence,
      notices: notices.length > 0 ? notices : undefined,
    };
  }

  return { plan: aiEnhancedPlan, sanitized: localResult.sanitized };
}
