import * as XLSX from "xlsx";
import {
  PrivacySanitizationReport,
  SanitizedSheet,
  SanitizedWorkbookPayload,
} from "@/types/mediaPlan";

const STRONG_FINANCIAL_HEADER_TOKENS = [
  "pris",
  "price",
  "kostnad",
  "cost",
  "budget",
  "brutto",
  "gross",
  "netto",
  "rabatt",
  "discount",
  "cpm",
  "cpc",
  "cpv",
  "cpa",
  "ctr",
  "spend",
  "belopp",
  "amount",
  "arvode",
  "fee",
  "provision",
  "commission",
  "moms",
  "vat",
  "sek",
  "kr",
  "eur",
  "gbp",
  "usd",
  "nok",
  "dkk",
  "valuta",
  "currency",
  "faktura",
  "invoice",
  "ratecard",
  "listpris",
  "kontaktpris",
  "investering",
  "investment",
  "email",
  "e-post",
  "epost",
  "telefon",
  "phone",
  "mobilnummer",
  "mobilnr",
  "mobiltelefon",
  "mobile phone",
  "tel",
  "kontaktperson",
  "kundnummer",
  "org.nr",
  "orgnr",
  "byrå-id",
  "byra-id",
  "agency id",
];

const AMBIGUOUS_FINANCIAL_HEADER_TOKENS = [
  "net",
  "total",
  "totalt",
  "summa",
  "sum",
  "po",
  "avtal",
  "deal",
  "rate",
  "impressions",
  "visningar",
  "räckvidd",
  "rackvidd",
  "reach",
  "ots",
  "trp",
  "grp",
  "frekvens",
  "frequency",
  "klick",
  "clicks",
  "contact",
];

// Descriptive dimension/spec words. When one of these is the only safe
// context for an ambiguous word such as "total" (e.g. "Synlig yta / Total"),
// the column is a dimension descriptor rather than a money column.
const DIMENSION_SAFE_HEADER_TOKENS = [
  "format",
  "mått",
  "matt",
  "storlek",
  "size",
  "dimension",
  "bredd",
  "width",
  "höjd",
  "hojd",
  "height",
  "enhet",
  "unit",
  "yta",
  "deadline",
  "materialdag",
  "leverans",
  "utfall",
  "bleed",
  "safe",
  "marginal",
  "file",
  "fil",
  "spec",
  "url",
  "länk",
  "link",
  "kommentar",
  "comment",
  "note",
  "notering",
  "datum",
  "date",
  "delivery",
  "kategori",
  "category",
  "produkt",
  "product",
  "beskrivning",
  "description",
  "kampanjperiod",
  "period",
  "materialleverans",
  "korrektur",
  "proof",
];

// Entity/commercial-context words. "Client net total" is still a money
// column even though "client" is a safe word on its own.
const ENTITY_SAFE_HEADER_TOKENS = [
  "publicist",
  "publisher",
  "mediehus",
  "kanal",
  "channel",
  "placering",
  "placement",
  "client",
  "kund",
  "annonsör",
  "annonsor",
  "campaign",
  "kampanj",
  "tidning",
  "sajt",
  "site",
  "plattform",
  "platform",
  "medietyp",
  "media type",
  "bokningsnummer",
  "bokningsnr",
  "booking",
  "ordernummer",
  "ordernr",
  "order id",
  "delivery code",
  "leveranskod",
];

const SAFE_HEADER_TOKENS = [
  ...DIMENSION_SAFE_HEADER_TOKENS,
  ...ENTITY_SAFE_HEADER_TOKENS,
];

const CURRENCY_VALUE_REGEX =
  /^(?:[-+]?\s*(?:€|£|\$|sek|eur|gbp|usd|nok|dkk|kr)\s*\d[\d\s.,]*|\d[\d\s.,]*\s*(?:kr|sek|eur|gbp|usd|nok|dkk|:-)|-\s*\d{1,3}(?:[.,]\d+)?\s*%|\d{1,2}(?:[.,]\d+)?\s*%)$/i;

const CURRENCY_FORMAT_REGEX = /(?:€|£|\$|kr|sek|eur|gbp|usd|nok|dkk|:-|%)/i;

const INLINE_CURRENCY_REGEX =
  /(?:\b\d[\d\s.,]*\s*(?:(?:kr|sek|eur|gbp|usd|nok|dkk)\b|:-)|[€£$]\s*\d[\d\s.,]*)/gi;
const INLINE_DISCOUNT_REGEX = /\b\d{1,2}(?:[.,]\d+)?\s*%\s*(?:rabatt|discount)\b/gi;
const EMAIL_REGEX = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const MATERIAL_DELIVERY_EMAIL_PREFIX =
  /^(?:material|annons|annonsmaterial|traffic|adops|produktion|repro|tryck|leverans|delivery|specs?|booking|bokning|order|print|media)@/i;
const INTL_MOBILE_PHONE_REGEX = /(?:\+(?:46|44|45|47|49)|\b0046|\b07\d)[-\s\d]{7,14}\b/g;
const NORDIC_LANDLINE_REGEX = /(^|[\s(,;:])(0[1-9]\d{0,2}[-\s]\d{2,3}[-\s\d]{3,8})\b/g;
// Compact Nordic landlines such as 081234567. Applied only outside columns
// explicitly labelled as booking/order/delivery identifiers.
const COMPACT_NORDIC_PHONE_REGEX = /\b0[1-9]\d{6,8}\b/g;
const PLAIN_NUMERIC_VALUE_REGEX = /^[-+]?\d+(?:[\s ]\d{3})*(?:[.,]\d+)?$/;
const PROTECTED_IDENTIFIER_HEADER_REGEX =
  /bokning|booking|order|leverans|delivery|kod|code|kampanj|campaign|period|kundnummer|customer|org\.?nr/i;
const DATE_HEADER_REGEX =
  /datum|date|deadline|materialdag|leveransdag|proof|korrektur|publiceringsdag|startdag|slutdag|\b(?:januari|februari|mars|april|maj|juni|juli|augusti|september|oktober|november|december|jan|feb|mar|apr|jun|jul|aug|sep|okt|nov|dec)\b/i;

const CREDENTIAL_ROW_PREFIX =
  /^(?:användarnamn|anvandarnamn|username|user\s*id|lösenord|losenord|password|pass|login|inloggning|pin-?kod)\s*[:=]/i;
const INLINE_CREDENTIAL_REGEX =
  /\b(?:användarnamn|anvandarnamn|username|lösenord|losenord|password|inloggning)\s*[:=]\s*\S+/gi;

const WEEKLY_GANTT_HEADER_REGEX = /^(?:v\.?|w|wk|week|vecka)\s*\d{1,2}$/i;
const WEEKLY_GANTT_MARK_REGEX = /^(?:x|✓|✔|•|1|0)?$/i;

const FINANCIAL_SUMMARY_ROW_PREFIX =
  /^(total|totalt|summa|subtotal|delsumma|brutto|netto|moms|vat|byråarvode|byraarvode|agency fee|grand total|total budget)\b/i;

const MAX_ROWS_PER_SHEET = 500;
const MAX_COLS_PER_SHEET = 64;

function parsePlainNumericValue(text: string): number | null {
  const trimmed = text.trim();
  if (!trimmed || !PLAIN_NUMERIC_VALUE_REGEX.test(trimmed)) return null;
  const normalized = trimmed.replace(/[\s ]/g, "").replace(",", ".");
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

function cleanRawCell(val: unknown): string {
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

function isCellFinancialFormatted(cell: XLSX.CellObject | undefined): boolean {
  if (!cell) return false;
  if (cell.t !== "n") return false;
  const fmtStr = typeof cell.z === "string" ? cell.z : "";
  const formattedText = typeof cell.w === "string" ? cell.w : "";
  return CURRENCY_FORMAT_REGEX.test(fmtStr) || CURRENCY_FORMAT_REGEX.test(formattedText);
}

function matchesHeaderToken(norm: string, tok: string): boolean {
  if (tok.length <= 4 && tok !== "pris") {
    const escaped = tok.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?:^|[^a-zåäö0-9])${escaped}(?=$|[^a-zåäö0-9])`, "i").test(norm);
  }
  return norm.includes(tok);
}

function isSafeHeader(headerText: string): boolean {
  const norm = headerText.toLowerCase().trim();
  if (!norm) return false;
  // Short tokens such as "fil" and "spec" must be whole words, otherwise
  // prose like "separata filer" or "specifikationer" makes a data row look
  // like a stacked header and can cost us booking numbers downstream.
  return SAFE_HEADER_TOKENS.some((safe) => matchesHeaderToken(norm, safe));
}

function isFinancialHeader(headerText: string): boolean {
  const norm = headerText.toLowerCase().trim();
  if (!norm) return false;
  if (STRONG_FINANCIAL_HEADER_TOKENS.some((tok) => matchesHeaderToken(norm, tok))) {
    return true;
  }

  const hasAmbiguousToken = AMBIGUOUS_FINANCIAL_HEADER_TOKENS.some((tok) =>
    matchesHeaderToken(norm, tok)
  );
  if (!hasAmbiguousToken) return false;

  // "Summa per format" leads with a financial noun. A descriptor such as
  // "Total width" / "Net height" leads with an adjective and is a dimension.
  const firstWord = norm.match(/^[a-zåäö0-9]+/i)?.[0] ?? "";
  if (
    firstWord &&
    AMBIGUOUS_FINANCIAL_HEADER_TOKENS.some((tok) =>
      matchesHeaderToken(firstWord, tok)
    )
  ) {
    const isDescriptorLead =
      (firstWord === "total" || firstWord === "totalt" || firstWord === "net") &&
      DIMENSION_SAFE_HEADER_TOKENS.some((tok) => norm.includes(tok));
    return !isDescriptorLead;
  }

  // "Client net total" keeps its financial meaning even though "client" is
  // safe on its own. A pure dimension descriptor such as
  // "Format (Synlig yta / Total)" does not.
  if (ENTITY_SAFE_HEADER_TOKENS.some((tok) => norm.includes(tok))) {
    return true;
  }
  if (DIMENSION_SAFE_HEADER_TOKENS.some((tok) => norm.includes(tok))) {
    return false;
  }

  // No safe context at all: fail closed.
  return true;
}

function scrubCellText(
  text: string,
  options?: { preserveCompactNumbers?: boolean }
): { value: string; redacted: boolean } {
  if (!text) return { value: "", redacted: false };
  let next = text;
  let redacted = false;

  const replaceWithFlag = (re: RegExp, replacement: string) => {
    re.lastIndex = 0;
    if (re.test(next)) {
      redacted = true;
      re.lastIndex = 0;
      next = next.replace(re, replacement);
    }
  };

  replaceWithFlag(INLINE_CURRENCY_REGEX, "[COST REDACTED]");
  replaceWithFlag(INLINE_DISCOUNT_REGEX, "[DISCOUNT REDACTED]");

  EMAIL_REGEX.lastIndex = 0;
  if (EMAIL_REGEX.test(next)) {
    EMAIL_REGEX.lastIndex = 0;
    next = next.replace(EMAIL_REGEX, (match) => {
      if (MATERIAL_DELIVERY_EMAIL_PREFIX.test(match)) {
        return match;
      }
      redacted = true;
      return "[CONTACT REDACTED]";
    });
  }

  replaceWithFlag(INTL_MOBILE_PHONE_REGEX, "[PHONE REDACTED]");
  replaceWithFlag(INLINE_CREDENTIAL_REGEX, "[CREDENTIALS REDACTED]");

  NORDIC_LANDLINE_REGEX.lastIndex = 0;
  if (NORDIC_LANDLINE_REGEX.test(next)) {
    redacted = true;
    NORDIC_LANDLINE_REGEX.lastIndex = 0;
    next = next.replace(NORDIC_LANDLINE_REGEX, "$1[PHONE REDACTED]");
  }

  if (!options?.preserveCompactNumbers) {
    replaceWithFlag(COMPACT_NORDIC_PHONE_REGEX, "[PHONE REDACTED]");
  }

  return {
    value: next.replace(/\s+/g, " ").trim(),
    redacted,
  };
}

const GENERIC_LINK_TEXT_REGEX =
  /^(?:länk|lank|link|spec|specs|specifikation|specifikationer|här|har|here|url|info|materialinfo|materialspec|guidelines|click here|se här)$/i;

function extractCellValueWithHyperlink(cell: XLSX.CellObject | undefined): unknown {
  if (!cell) return "";
  if (cell.v instanceof Date) return cell.v;

  const target =
    typeof cell.l?.Target === "string" ? cell.l.Target.trim() : "";
  const hasHttpLink = /^https?:\/\//i.test(target);
  const rawText = cell.v !== undefined ? cleanRawCell(cell.v) : "";

  if (hasHttpLink) {
    if (!rawText || GENERIC_LINK_TEXT_REGEX.test(rawText)) {
      return target;
    }
    if (!rawText.toLowerCase().includes(target.toLowerCase())) {
      return `${rawText} (${target})`;
    }
  }

  return cell.v ?? "";
}

function sanitizeMatrix(
  rawMatrix: unknown[][],
  sheetName: string,
  report: PrivacySanitizationReport,
  financialFlagMatrix?: boolean[][],
  rawRowNumbers?: number[],
  sourceShape?: { originalRows: number; originalCols: number }
): SanitizedSheet | null {
  if (!Array.isArray(rawMatrix) || rawMatrix.length === 0) return null;

  const originalRows = Math.max(sourceShape?.originalRows ?? 0, rawMatrix.length);
  let originalCols = Math.max(sourceShape?.originalCols ?? 0, 0);
  if (!sourceShape) {
    for (const row of rawMatrix) {
      if (Array.isArray(row)) originalCols = Math.max(originalCols, row.length);
    }
  }

  const boundedRows = rawMatrix.slice(0, MAX_ROWS_PER_SHEET);
  let maxCols = 0;
  for (const row of boundedRows) {
    if (Array.isArray(row)) {
      maxCols = Math.min(MAX_COLS_PER_SHEET, Math.max(maxCols, row.length));
    }
  }
  if (maxCols === 0) return null;

  if (originalRows > boundedRows.length || originalCols > maxCols) {
    report.truncatedSheets ??= [];
    report.truncatedSheets.push({
      sheetName,
      includedRows: boundedRows.length,
      originalRows,
      omittedRows: Math.max(0, originalRows - boundedRows.length),
    });
    report.privacyWarnings ??= [];
    report.privacyWarnings.push(
      originalRows > boundedRows.length
        ? `${sheetName}: only the first ${boundedRows.length} of ${originalRows} rows were kept for AI analysis.`
        : `${sheetName}: only the first ${maxCols} of ${originalCols} columns were kept for AI analysis.`
    );
  }

  const textMatrix: string[][] = boundedRows.map((row) => {
    const out: string[] = [];
    for (let c = 0; c < maxCols; c++) {
      out.push(Array.isArray(row) ? cleanRawCell(row[c]) : "");
    }
    return out;
  });

  // Detect actual header row(s) across the entire sheet so stacked sub-tables
  // beyond row 25 cannot sneak budget/price columns past the sanitizer.
  const minMatchesRequired = maxCols <= 2 ? 1 : 2;
  const headerBlocks: number[][] = [];

  for (let r = 0; r < textMatrix.length; r++) {
    const row = textMatrix[r];
    const nonEmptyCells = row.filter((cell) => cell.length > 0);
    if (nonEmptyCells.length === 0) continue;
    const firstNonEmpty = nonEmptyCells[0];

    if (FINANCIAL_SUMMARY_ROW_PREFIX.test(firstNonEmpty)) continue;
    if (
      nonEmptyCells.length <= 2 &&
      (firstNonEmpty.endsWith(":") ||
        /^(client|kund|annonsör|annonsor|campaign|kampanj|projekt|project|brand):?$/i.test(
          firstNonEmpty
        ))
    ) {
      continue;
    }

    let matchCount = 0;
    let hasDataLikeValue = false;
    for (const cell of row) {
      if (!cell) continue;
      if (/\d+\s*[x×*]\s*\d+/i.test(cell) || /^\d{4}-\d{2}-\d{2}/.test(cell)) {
        hasDataLikeValue = true;
        break;
      }
      // URLs and email addresses are data, not column labels. Counting them
      // as header evidence turns ordinary rows into fake stacked headers.
      if (/https?:\/\/|[^@\s]+@[^@\s]+/i.test(cell)) continue;
      if (cell.length <= 48 && (isSafeHeader(cell) || isFinancialHeader(cell))) {
        matchCount++;
      }
    }

    if (hasDataLikeValue || matchCount < minMatchesRequired) continue;

    const prevBlock = headerBlocks[headerBlocks.length - 1];
    if (prevBlock && prevBlock.length === 1 && prevBlock[0] === r - 1) {
      prevBlock.push(r);
    } else {
      headerBlocks.push([r]);
    }
  }

  interface TableSegment {
    headerRows: number[];
    dataStart: number;
    dataEnd: number; // exclusive
    strippedCols: Set<number>;
    ganttCols: Set<number>;
    protectedIdCols: Set<number>;
    labels: Map<number, string>;
  }

  const segments: TableSegment[] = [];
  if (headerBlocks.length === 0) {
    segments.push({
      headerRows: [],
      dataStart: 0,
      dataEnd: textMatrix.length,
      strippedCols: new Set<number>(),
      ganttCols: new Set<number>(),
      protectedIdCols: new Set<number>(),
      labels: new Map<number, string>(),
    });
  } else {
    for (let b = 0; b < headerBlocks.length; b++) {
      const hRows = headerBlocks[b];
      const lastHeaderRow = hRows[hRows.length - 1];
      const nextHeaderStart =
        b + 1 < headerBlocks.length ? headerBlocks[b + 1][0] : textMatrix.length;
      segments.push({
        headerRows: hRows,
        dataStart: lastHeaderRow + 1,
        dataEnd: nextHeaderStart,
        strippedCols: new Set<number>(),
        ganttCols: new Set<number>(),
        protectedIdCols: new Set<number>(),
        labels: new Map<number, string>(),
      });
    }
  }

  const columnLabels = new Map<number, string>();
  const rowToSegment = new Map<number, TableSegment>();

  for (const seg of segments) {
    const segStart = seg.headerRows.length > 0 ? seg.headerRows[0] : seg.dataStart;
    for (let r = segStart; r < seg.dataEnd; r++) {
      rowToSegment.set(r, seg);
    }

    for (let c = 0; c < maxCols; c++) {
      let flaggedByHeader = false;
      let colHasSafeHeader = false;
      let isWeeklyGanttHeader = false;
      let hasDateHeader = false;
      let headerLabel = "";

      for (const r of seg.headerRows) {
        const cell = textMatrix[r][c];
        if (!cell) continue;
        if (!headerLabel && cell.length <= 48) {
          headerLabel = cell;
        }
        if (isSafeHeader(cell)) {
          colHasSafeHeader = true;
        }
        if (DATE_HEADER_REGEX.test(cell)) {
          hasDateHeader = true;
        }
        if (WEEKLY_GANTT_HEADER_REGEX.test(cell.trim())) {
          isWeeklyGanttHeader = true;
        }
        if (isFinancialHeader(cell)) {
          flaggedByHeader = true;
          headerLabel = cell;
          break;
        }
      }

      if (headerLabel && PROTECTED_IDENTIFIER_HEADER_REGEX.test(headerLabel)) {
        seg.protectedIdCols.add(c);
      }

      if (flaggedByHeader) {
        seg.strippedCols.add(c);
        const label = headerLabel || `Column ${c + 1}`;
        seg.labels.set(c, label);
        columnLabels.set(c, label);
        continue;
      }

      const headerlessSegment = seg.headerRows.length === 0;
      let nonEmptyCount = 0;
      let currencyLikeCount = 0;
      let formattedFinancialCount = 0;
      let ganttMarkCount = 0;
      let numericOnlyCount = 0;
      let largeNumericCount = 0;
      let veryLargeNumericCount = 0;
      let dateSerialCount = 0;

      for (let r = seg.dataStart; r < seg.dataEnd; r++) {
        const rowFirstNonEmpty = textMatrix[r].find((v) => v.length > 0) || "";
        if (!rowFirstNonEmpty || FINANCIAL_SUMMARY_ROW_PREFIX.test(rowFirstNonEmpty)) continue;

        const cell = textMatrix[r][c];
        const isFlaggedFmt = Boolean(financialFlagMatrix?.[r]?.[c]);
        if (!cell && !isFlaggedFmt) continue;

        nonEmptyCount++;
        if (isFlaggedFmt) {
          formattedFinancialCount++;
        } else if (CURRENCY_VALUE_REGEX.test(cell)) {
          currencyLikeCount++;
        } else {
          const plainNumeric = parsePlainNumericValue(cell);
          if (plainNumeric !== null) {
            numericOnlyCount++;
            if (Math.abs(plainNumeric) >= 1000) largeNumericCount++;
            if (Math.abs(plainNumeric) >= 10_000) veryLargeNumericCount++;
            if (
              Number.isInteger(plainNumeric) &&
              plainNumeric >= 20_000 &&
              plainNumeric <= 80_000
            ) {
              dateSerialCount++;
            }
          }
        }

        if (isWeeklyGanttHeader && WEEKLY_GANTT_MARK_REGEX.test(cell)) {
          ganttMarkCount++;
        }
      }

      if (nonEmptyCount >= 1 && formattedFinancialCount / nonEmptyCount >= 0.5) {
        seg.strippedCols.add(c);
        const label = headerLabel || `Column ${c + 1} (currency/discount)`;
        seg.labels.set(c, label);
        columnLabels.set(c, label);
        continue;
      }

      if (!colHasSafeHeader && nonEmptyCount >= 2 && currencyLikeCount / nonEmptyCount >= 0.5) {
        seg.strippedCols.add(c);
        const label = headerLabel || `Column ${c + 1} (currency/discount)`;
        seg.labels.set(c, label);
        columnLabels.set(c, label);
        continue;
      }

      // Headerless sheets have no labels to prove a numeric column is safe.
      // Treat bare numbers as commercial data and keep them out of the AI
      // payload; the local parser still sees the original workbook.
      const isProtectedIdColumn = seg.protectedIdCols.has(c);
      const looksLikeDateColumn =
        hasDateHeader &&
        numericOnlyCount > 0 &&
        dateSerialCount === numericOnlyCount;
      if (
        !isProtectedIdColumn &&
        !looksLikeDateColumn &&
        ((!colHasSafeHeader && largeNumericCount >= 1) ||
          veryLargeNumericCount >= 1)
      ) {
        seg.strippedCols.add(c);
        const label = headerLabel || `Column ${c + 1} (unclassified numeric)`;
        seg.labels.set(c, label);
        columnLabels.set(c, label);
        report.requiresPrivacyReview = true;
        report.privacyWarnings ??= [];
        report.privacyWarnings.push(
          `${sheetName}: column ${c + 1} contained bare numbers and was excluded from AI analysis.`
        );
        continue;
      }

      if (
        !isProtectedIdColumn &&
        !looksLikeDateColumn &&
        headerlessSegment &&
        !colHasSafeHeader &&
        nonEmptyCount >= 1 &&
        numericOnlyCount / nonEmptyCount >= 0.8
      ) {
        seg.strippedCols.add(c);
        const label = headerLabel || `Column ${c + 1} (unclassified numeric)`;
        seg.labels.set(c, label);
        columnLabels.set(c, label);
        report.requiresPrivacyReview = true;
        report.privacyWarnings ??= [];
        report.privacyWarnings.push(
          `${sheetName}: headerless numeric column ${c + 1} was excluded from AI analysis.`
        );
        continue;
      }

      if (
        isWeeklyGanttHeader &&
        !colHasSafeHeader &&
        (nonEmptyCount === 0 || ganttMarkCount / nonEmptyCount >= 0.85)
      ) {
        seg.ganttCols.add(c);
      }
    }
  }

  // Columns flagged in every segment can be removed from the table completely.
  // Columns flagged only in a subset of stacked sub-tables are blanked out per-row in those segments.
  const strippedColIndices = new Set<number>();
  const droppedGanttColIndices = new Set<number>();
  for (let c = 0; c < maxCols; c++) {
    if (segments.every((seg) => seg.strippedCols.has(c))) {
      strippedColIndices.add(c);
    }
    if (segments.every((seg) => seg.ganttCols.has(c))) {
      droppedGanttColIndices.add(c);
    }
  }

  for (const [, label] of columnLabels.entries()) {
    if (!report.strippedColumns.includes(label)) {
      report.strippedColumns.push(label);
    }
  }

  const keptColIndices: number[] = [];
  for (let c = 0; c < maxCols; c++) {
    if (!strippedColIndices.has(c) && !droppedGanttColIndices.has(c)) {
      keptColIndices.push(c);
    }
  }

  if (keptColIndices.length === 0) return null;

  const cleanedRows: string[][] = [];
  const keptRowNumbers: number[] = [];
  for (let r = 0; r < textMatrix.length; r++) {
    const row = textMatrix[r];
    const seg = rowToSegment.get(r);
    const segLastHeader =
      seg && seg.headerRows.length > 0 ? seg.headerRows[seg.headerRows.length - 1] : -1;
    const rawFirstNonEmpty = row.find((cell) => cell.length > 0) || "";
    const projected = keptColIndices.map((c) => {
      if (seg && (seg.strippedCols.has(c) || seg.ganttCols.has(c))) {
        if (seg.strippedCols.has(c) && row[c] && r > segLastHeader) {
          report.redactedCellsCount++;
        }
        return "";
      }
      // Redact isolated formatted-currency cells even in mixed/unusual columns
      if (financialFlagMatrix?.[r]?.[c] && r > segLastHeader) {
        report.redactedCellsCount++;
        return "[COST REDACTED]";
      }
      return row[c];
    });
    const projectedFirstNonEmpty = projected.find((cell) => cell.length > 0) || "";

    if (!rawFirstNonEmpty && !projectedFirstNonEmpty) continue;

    if (
      (rawFirstNonEmpty && FINANCIAL_SUMMARY_ROW_PREFIX.test(rawFirstNonEmpty)) ||
      (projectedFirstNonEmpty && FINANCIAL_SUMMARY_ROW_PREFIX.test(projectedFirstNonEmpty))
    ) {
      report.droppedFinancialRows++;
      continue;
    }

    if (
      (rawFirstNonEmpty && CREDENTIAL_ROW_PREFIX.test(rawFirstNonEmpty)) ||
      (projectedFirstNonEmpty && CREDENTIAL_ROW_PREFIX.test(projectedFirstNonEmpty))
    ) {
      report.redactedCellsCount++;
      continue;
    }

    if (!projectedFirstNonEmpty) continue;

    const scrubbedRow = projected.map((cell, projectedIdx) => {
      const sourceCol = keptColIndices[projectedIdx];
      const preserveCompactNumbers = Boolean(seg?.protectedIdCols.has(sourceCol));
      const res = scrubCellText(cell, { preserveCompactNumbers });
      if (res.redacted) {
        report.redactedCellsCount++;
      }
      return res.value;
    });

    // Trim trailing empty cells
    while (scrubbedRow.length > 0 && scrubbedRow[scrubbedRow.length - 1] === "") {
      scrubbedRow.pop();
    }

    if (scrubbedRow.some((c) => c.length > 0)) {
      cleanedRows.push(scrubbedRow);
      keptRowNumbers.push(rawRowNumbers?.[r] ?? r + 1);
    }
  }

  if (cleanedRows.length === 0) return null;

  report.sheetsIncluded.push(sheetName);
  return {
    name: sheetName,
    rows: cleanedRows,
    rowNumbers: keptRowNumbers,
  };
}

export interface PrivacyAuditResult {
  safe: boolean;
  reasons: string[];
}

/**
 * Independent final check over the exact structure that would leave the
 * browser. The sanitizer is allowed to be clever; this audit is deliberately
 * simple and fails closed.
 */
export function auditSanitizedPayload(
  payload: SanitizedWorkbookPayload
): PrivacyAuditResult {
  const reasons = new Set<string>();

  if (!payload || !Array.isArray(payload.sheets)) {
    return { safe: false, reasons: ["invalid_payload"] };
  }

  for (const sheet of payload.sheets) {
    if (!sheet || !Array.isArray(sheet.rows)) {
      reasons.add("invalid_sheet");
      continue;
    }
    for (const row of sheet.rows) {
      if (!Array.isArray(row)) {
        reasons.add("invalid_row");
        continue;
      }
      for (const cell of row) {
        if (typeof cell !== "string") {
          reasons.add("non_string_cell");
          continue;
        }
        if (!cell) continue;

        EMAIL_REGEX.lastIndex = 0;
        const emails = cell.match(EMAIL_REGEX) || [];
        if (emails.some((email) => !MATERIAL_DELIVERY_EMAIL_PREFIX.test(email))) {
          reasons.add("residual_email");
        }

        INLINE_CURRENCY_REGEX.lastIndex = 0;
        if (INLINE_CURRENCY_REGEX.test(cell) || CURRENCY_VALUE_REGEX.test(cell)) {
          reasons.add("residual_currency");
        }

        INTL_MOBILE_PHONE_REGEX.lastIndex = 0;
        NORDIC_LANDLINE_REGEX.lastIndex = 0;
        if (INTL_MOBILE_PHONE_REGEX.test(cell) || NORDIC_LANDLINE_REGEX.test(cell)) {
          reasons.add("residual_phone");
        }

        INLINE_CREDENTIAL_REGEX.lastIndex = 0;
        if (INLINE_CREDENTIAL_REGEX.test(cell)) {
          reasons.add("residual_credentials");
        }
      }
    }
  }

  return { safe: reasons.size === 0, reasons: Array.from(reasons) };
}

function extractSheetMatrices(sheet: XLSX.WorkSheet): {
  rawMatrix: unknown[][];
  financialFlagMatrix: boolean[][];
  rowNumbers: number[];
  originalRows: number;
  originalCols: number;
} | null {
  const ref = sheet["!ref"];
  if (!ref) return null;

  const range = XLSX.utils.decode_range(ref);
  const originalRows = range.e.r + 1;
  const originalCols = range.e.c + 1;
  const rowCount = Math.min(originalRows, MAX_ROWS_PER_SHEET);
  const colCount = Math.min(originalCols, MAX_COLS_PER_SHEET);
  if (rowCount <= 0 || colCount <= 0) return null;

  const hiddenRowSet = new Set<number>();
  const rowMeta = sheet["!rows"];
  if (Array.isArray(rowMeta)) {
    for (let r = 0; r < rowCount; r++) {
      if (rowMeta[r]?.hidden) {
        hiddenRowSet.add(r);
      }
    }
  }

  // Build lookup of merged cells -> top-left anchor coordinates (for practical table merges)
  const mergeAnchor = new Map<string, { r: number; c: number }>();
  const merges = sheet["!merges"];
  if (Array.isArray(merges)) {
    for (const m of merges) {
      const spanR = m.e.r - m.s.r + 1;
      const spanC = m.e.c - m.s.c + 1;
      if (spanR > 12 || spanC > 12) continue;
      for (let mr = m.s.r; mr <= Math.min(m.e.r, rowCount - 1); mr++) {
        for (let mc = m.s.c; mc <= Math.min(m.e.c, colCount - 1); mc++) {
          if (mr === m.s.r && mc === m.s.c) continue;
          mergeAnchor.set(`${mr}:${mc}`, { r: m.s.r, c: m.s.c });
        }
      }
    }
  }

  const rawMatrix: unknown[][] = [];
  const financialFlagMatrix: boolean[][] = [];
  const rowNumbers: number[] = [];

  for (let r = 0; r < rowCount; r++) {
    if (hiddenRowSet.has(r)) continue;

    const rawRow: unknown[] = [];
    const flagRow: boolean[] = [];

    for (let c = 0; c < colCount; c++) {
      const addr = XLSX.utils.encode_cell({ r, c });
      let cell = sheet[addr] as XLSX.CellObject | undefined;

      if (
        (!cell || cell.v === undefined || cell.v === "") &&
        !(typeof cell?.l?.Target === "string" && /^https?:\/\//i.test(cell.l.Target.trim()))
      ) {
        const anchor = mergeAnchor.get(`${r}:${c}`);
        if (anchor) {
          const anchorAddr = XLSX.utils.encode_cell(anchor);
          cell = sheet[anchorAddr] as XLSX.CellObject | undefined;
        }
      }

      const hasHttpLink =
        typeof cell?.l?.Target === "string" && /^https?:\/\//i.test(cell.l.Target.trim());

      if (!cell || (cell.v === undefined && !hasHttpLink)) {
        rawRow.push("");
        flagRow.push(false);
      } else {
        rawRow.push(extractCellValueWithHyperlink(cell));
        flagRow.push(isCellFinancialFormatted(cell));
      }
    }

    rawMatrix.push(rawRow);
    financialFlagMatrix.push(flagRow);
    rowNumbers.push(r + 1);
  }

  return { rawMatrix, financialFlagMatrix, rowNumbers, originalRows, originalCols };
}

function decodeTextBuffer(bytes: Uint8Array): string {
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return new TextDecoder("utf-8").decode(bytes.subarray(3));
  }
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder("utf-16le").decode(bytes.subarray(2));
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder("utf-16be").decode(bytes.subarray(2));
  }

  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

function detectDelimiterFromText(text: string, forcedDelimiter?: string): string {
  if (forcedDelimiter) return forcedDelimiter;

  // Inspect up to the first 10 non-empty lines outside quoted strings
  let tabs = 0;
  let semis = 0;
  let commas = 0;
  let inQuotes = false;
  let linesSeen = 0;

  for (let i = 0; i < text.length && linesSeen < 10; i++) {
    const ch = text[i];
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') {
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (!inQuotes) {
      if (ch === "\n") {
        linesSeen++;
      } else if (ch === "\t") {
        tabs++;
      } else if (ch === ";") {
        semis++;
      } else if (ch === ",") {
        commas++;
      }
    }
  }

  if (tabs > 0 && tabs >= semis && tabs >= commas) return "\t";
  if (semis > 0 && semis >= commas) return ";";
  return ",";
}

function parseDelimitedMatrix(
  rawText: string,
  forcedDelimiter?: string
): { matrix: string[][]; rowNumbers: number[] } {
  const normalized = rawText.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const delimiter = detectDelimiterFromText(normalized, forcedDelimiter);

  const matrix: string[][] = [];
  const rowNumbers: number[] = [];

  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  let lineNumber = 1;
  let rowStartLine = 1;
  let atFieldStart = true;

  const pushRowIfNonEmpty = () => {
    row.push(field.trim());
    if (row.some((cell) => cell.length > 0)) {
      matrix.push(row);
      rowNumbers.push(rowStartLine);
    }
    row = [];
    field = "";
    atFieldStart = true;
  };

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];

    if (inQuotes) {
      if (ch === '"') {
        if (normalized[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        if (ch === "\n") {
          lineNumber++;
        }
        field += ch;
      }
      continue;
    }

    if (atFieldStart && ch === '"') {
      inQuotes = true;
      atFieldStart = false;
      continue;
    }

    if (ch === delimiter) {
      row.push(field.trim());
      field = "";
      atFieldStart = true;
      continue;
    }

    if (ch === "\n") {
      pushRowIfNonEmpty();
      lineNumber++;
      rowStartLine = lineNumber;
      continue;
    }

    atFieldStart = false;
    field += ch;
  }

  if (field.length > 0 || row.length > 0) {
    pushRowIfNonEmpty();
  }

  return { matrix, rowNumbers };
}

export function sanitizeWorkbookBuffer(
  data: ArrayBuffer | Uint8Array,
  fileName: string
): SanitizedWorkbookPayload {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);

  if (/\.(csv|tsv|txt)$/i.test(fileName)) {
    const text = decodeTextBuffer(bytes);
    const sheetName = fileName.replace(/\.[^.]+$/, "").trim() || "Sheet1";
    const forcedDelimiter = /\.tsv$/i.test(fileName) ? "\t" : undefined;
    return sanitizeDelimitedText(text, fileName, sheetName, forcedDelimiter);
  }

  const isNumbersFile = /\.numbers$/i.test(fileName);
  if (isNumbersFile && bytes.length === 0) {
    throw new Error(
      "This Apple Numbers file is saved as a macOS package folder. Drag and drop it onto the page, or in Numbers go to File → Advanced → Change File Type → Single File (or Export To → Excel / CSV)."
    );
  }

  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(bytes, {
      type: "array",
      cellDates: true,
      cellNF: true,
      cellText: true,
    });
  } catch (err) {
    if (isNumbersFile) {
      const msg = err instanceof Error ? err.message : "";
      if (/password/i.test(msg)) {
        throw new Error(
          "This Apple Numbers file is password-protected. Unlock it in Numbers or export it as .xlsx or .csv."
        );
      }
      throw new Error(
        "Could not read this Apple Numbers file. Try exporting from Numbers via File → Export To → Excel (.xlsx) or CSV."
      );
    }
    throw err;
  }

  const privacyReport: PrivacySanitizationReport = {
    strippedColumns: [],
    redactedCellsCount: 0,
    droppedFinancialRows: 0,
    sheetsIncluded: [],
  };

  const sheets: SanitizedSheet[] = [];
  const sheetVisibility = workbook.Workbook?.Sheets || [];

  for (let i = 0; i < workbook.SheetNames.length; i++) {
    const sheetName = workbook.SheetNames[i];
    const hiddenFlag = sheetVisibility[i]?.Hidden;
    if (hiddenFlag === 1 || hiddenFlag === 2) {
      continue;
    }

    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;

    const extracted = extractSheetMatrices(sheet);
    if (!extracted) continue;

    const sanitized = sanitizeMatrix(
      extracted.rawMatrix,
      sheetName,
      privacyReport,
      extracted.financialFlagMatrix,
      extracted.rowNumbers,
      { originalRows: extracted.originalRows, originalCols: extracted.originalCols }
    );
    if (sanitized) {
      sheets.push(sanitized);
    }
  }

  const payload: SanitizedWorkbookPayload = {
    fileName,
    sheets,
    privacyReport,
  };
  const audit = auditSanitizedPayload(payload);
  if (!audit.safe) {
    privacyReport.aiTransmissionAllowed = false;
    privacyReport.aiBlockedReasons = audit.reasons;
  } else if (privacyReport.aiTransmissionAllowed === undefined) {
    privacyReport.aiTransmissionAllowed = true;
  }
  return payload;
}

export function sanitizeDelimitedText(
  rawText: string,
  sourceName = "Pasted Media Plan",
  sheetName = "Pasted Table",
  forcedDelimiter?: string
): SanitizedWorkbookPayload {
  const { matrix, rowNumbers } = parseDelimitedMatrix(rawText, forcedDelimiter);

  const privacyReport: PrivacySanitizationReport = {
    strippedColumns: [],
    redactedCellsCount: 0,
    droppedFinancialRows: 0,
    sheetsIncluded: [],
  };

  const sanitized = sanitizeMatrix(matrix, sheetName, privacyReport, undefined, rowNumbers);
  const payload: SanitizedWorkbookPayload = {
    fileName: sourceName,
    sheets: sanitized ? [sanitized] : [],
    privacyReport,
  };
  const audit = auditSanitizedPayload(payload);
  if (!audit.safe) {
    privacyReport.aiTransmissionAllowed = false;
    privacyReport.aiBlockedReasons = audit.reasons;
  } else if (privacyReport.aiTransmissionAllowed === undefined) {
    privacyReport.aiTransmissionAllowed = true;
  }
  return payload;
}

export function serializeSanitizedForAI(payload: SanitizedWorkbookPayload): string {
  const chunks: string[] = [`FILE: ${payload.fileName}`];
  for (const sheet of payload.sheets) {
    chunks.push(`\n=== SHEET: ${sheet.name} ===`);
    for (let i = 0; i < sheet.rows.length; i++) {
      const rowNum = sheet.rowNumbers?.[i] ?? i + 1;
      const prevRowNum = i > 0 ? sheet.rowNumbers?.[i - 1] ?? i : rowNum;
      if (i > 0 && rowNum - prevRowNum > 1) {
        chunks.push("---");
      }
      chunks.push(`R${rowNum}: ${sheet.rows[i].join(" | ")}`);
    }
  }
  return chunks.join("\n");
}
