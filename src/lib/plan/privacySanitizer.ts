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
  "ordernummer",
  "order id",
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

// Never strip columns that clearly describe dimensions, formats, publishers, or deadlines
const SAFE_HEADER_TOKENS = [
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
  "publicist",
  "publisher",
  "mediehus",
  "kanal",
  "channel",
  "placering",
  "placement",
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
  "client",
  "kund",
  "annonsör",
  "annonsor",
  "campaign",
  "kampanj",
  "datum",
  "date",
  "delivery",
  "tidning",
  "sajt",
  "site",
  "plattform",
  "platform",
  "medietyp",
  "media type",
  "kategori",
  "category",
  "produkt",
  "product",
  "beskrivning",
  "description",
];

const CURRENCY_VALUE_REGEX =
  /^(?:[-+]?\s*(?:€|£|\$|sek|eur|gbp|usd|nok|dkk|kr)\s*\d[\d\s.,]*|\d[\d\s.,]*\s*(?:kr|sek|eur|gbp|usd|nok|dkk|:-)|-\s*\d{1,3}(?:[.,]\d+)?\s*%|\d{1,2}(?:[.,]\d+)?\s*%)$/i;

const INLINE_CURRENCY_REGEX =
  /(?:\b\d[\d\s.,]*\s*(?:(?:kr|sek|eur|gbp|usd|nok|dkk)\b|:-)|[€£$]\s*\d[\d\s.,]*)/gi;
const INLINE_DISCOUNT_REGEX = /\b\d{1,2}(?:[.,]\d+)?\s*%\s*(?:rabatt|discount)\b/gi;
const EMAIL_REGEX = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_REGEX = /(?:\+(?:46|44|45|47|49)|\b0046|\b07\d)[-\s\d]{7,14}\b/g;

const FINANCIAL_SUMMARY_ROW_PREFIX =
  /^(total|totalt|summa|subtotal|delsumma|brutto|netto|moms|vat|byråarvode|byraarvode|agency fee|grand total|total budget)\b/i;

const MAX_ROWS_PER_SHEET = 250;
const MAX_COLS_PER_SHEET = 20;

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
  return SAFE_HEADER_TOKENS.some((safe) => norm.includes(safe));
}

function isFinancialHeader(headerText: string): boolean {
  const norm = headerText.toLowerCase().trim();
  if (!norm) return false;
  if (STRONG_FINANCIAL_HEADER_TOKENS.some((tok) => matchesHeaderToken(norm, tok))) {
    return true;
  }
  if (isSafeHeader(norm)) {
    return false;
  }
  return AMBIGUOUS_FINANCIAL_HEADER_TOKENS.some((tok) => matchesHeaderToken(norm, tok));
}

function scrubCellText(text: string): { value: string; redacted: boolean } {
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
  replaceWithFlag(EMAIL_REGEX, "[CONTACT REDACTED]");
  replaceWithFlag(PHONE_REGEX, "[PHONE REDACTED]");

  return {
    value: next.replace(/\s+/g, " ").trim(),
    redacted,
  };
}

function sanitizeMatrix(
  rawMatrix: unknown[][],
  sheetName: string,
  report: PrivacySanitizationReport
): SanitizedSheet | null {
  if (!Array.isArray(rawMatrix) || rawMatrix.length === 0) return null;

  const boundedRows = rawMatrix.slice(0, MAX_ROWS_PER_SHEET);
  let maxCols = 0;
  for (const row of boundedRows) {
    if (Array.isArray(row)) {
      maxCols = Math.min(MAX_COLS_PER_SHEET, Math.max(maxCols, row.length));
    }
  }
  if (maxCols === 0) return null;

  const textMatrix: string[][] = boundedRows.map((row) => {
    const out: string[] = [];
    for (let c = 0; c < maxCols; c++) {
      out.push(Array.isArray(row) ? cleanRawCell(row[c]) : "");
    }
    return out;
  });

  // Detect actual header row(s) first — never scan data or summary rows as headers
  const scanLimit = Math.min(20, textMatrix.length);
  let headerRowIdx = -1;
  let bestHeaderMatches = 0;
  const minMatchesRequired = maxCols <= 2 ? 1 : 2;

  for (let r = 0; r < scanLimit; r++) {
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
    for (const cell of row) {
      if (cell.length > 0 && cell.length <= 48 && (isSafeHeader(cell) || isFinancialHeader(cell))) {
        matchCount++;
      }
    }

    if (matchCount >= minMatchesRequired && matchCount > bestHeaderMatches) {
      bestHeaderMatches = matchCount;
      headerRowIdx = r;
    }
  }

  const headerRowIndices: number[] = [];
  if (headerRowIdx >= 0) {
    headerRowIndices.push(headerRowIdx);
    const nextIdx = headerRowIdx + 1;
    if (nextIdx < textMatrix.length) {
      const nextRow = textMatrix[nextIdx];
      let nextMatchCount = 0;
      let hasDataLikeValue = false;
      for (const cell of nextRow) {
        if (!cell) continue;
        if (/\d+\s*[x×*]\s*\d+/i.test(cell) || /^\d{4}-\d{2}-\d{2}/.test(cell)) {
          hasDataLikeValue = true;
          break;
        }
        if (cell.length <= 48 && (isSafeHeader(cell) || isFinancialHeader(cell))) {
          nextMatchCount++;
        }
      }
      if (!hasDataLikeValue && nextMatchCount >= 2) {
        headerRowIndices.push(nextIdx);
      }
    }
  }

  const lastHeaderRow =
    headerRowIndices.length > 0 ? headerRowIndices[headerRowIndices.length - 1] : -1;

  const strippedColIndices = new Set<number>();
  const columnLabels = new Map<number, string>();

  for (let c = 0; c < maxCols; c++) {
    let flaggedByHeader = false;
    let colHasSafeHeader = false;
    let headerLabel = "";

    for (const r of headerRowIndices) {
      const cell = textMatrix[r][c];
      if (!cell) continue;
      if (!headerLabel && cell.length <= 48) {
        headerLabel = cell;
      }
      if (isSafeHeader(cell)) {
        colHasSafeHeader = true;
      }
      if (isFinancialHeader(cell)) {
        flaggedByHeader = true;
        headerLabel = cell;
        break;
      }
    }

    if (flaggedByHeader) {
      strippedColIndices.add(c);
      columnLabels.set(c, headerLabel || `Column ${c + 1}`);
      continue;
    }

    if (colHasSafeHeader) {
      continue;
    }

    // Value-based heuristic: >= 60% of data cells below header look like currency or % discount
    let nonEmptyCount = 0;
    let currencyLikeCount = 0;
    for (let r = lastHeaderRow + 1; r < textMatrix.length; r++) {
      const rowFirstNonEmpty = textMatrix[r].find((v) => v.length > 0) || "";
      if (!rowFirstNonEmpty || FINANCIAL_SUMMARY_ROW_PREFIX.test(rowFirstNonEmpty)) continue;

      const cell = textMatrix[r][c];
      if (!cell) continue;
      nonEmptyCount++;
      if (CURRENCY_VALUE_REGEX.test(cell)) {
        currencyLikeCount++;
      }
    }

    if (nonEmptyCount >= 2 && currencyLikeCount / nonEmptyCount >= 0.6) {
      strippedColIndices.add(c);
      columnLabels.set(c, headerLabel || `Column ${c + 1} (currency/discount)`);
    }
  }

  for (const [, label] of columnLabels.entries()) {
    if (!report.strippedColumns.includes(label)) {
      report.strippedColumns.push(label);
    }
  }

  const keptColIndices: number[] = [];
  for (let c = 0; c < maxCols; c++) {
    if (!strippedColIndices.has(c)) {
      keptColIndices.push(c);
    }
  }

  if (keptColIndices.length === 0) return null;

  const cleanedRows: string[][] = [];
  for (const row of textMatrix) {
    const rawFirstNonEmpty = row.find((cell) => cell.length > 0) || "";
    const projected = keptColIndices.map((c) => row[c]);
    const projectedFirstNonEmpty = projected.find((cell) => cell.length > 0) || "";

    if (!rawFirstNonEmpty && !projectedFirstNonEmpty) continue;

    if (
      (rawFirstNonEmpty && FINANCIAL_SUMMARY_ROW_PREFIX.test(rawFirstNonEmpty)) ||
      (projectedFirstNonEmpty && FINANCIAL_SUMMARY_ROW_PREFIX.test(projectedFirstNonEmpty))
    ) {
      report.droppedFinancialRows++;
      continue;
    }

    if (!projectedFirstNonEmpty) continue;

    const scrubbedRow = projected.map((cell) => {
      const res = scrubCellText(cell);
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
    }
  }

  if (cleanedRows.length === 0) return null;

  report.sheetsIncluded.push(sheetName);
  return {
    name: sheetName,
    rows: cleanedRows,
  };
}

export function sanitizeWorkbookBuffer(
  data: ArrayBuffer | Uint8Array,
  fileName: string
): SanitizedWorkbookPayload {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  const workbook = XLSX.read(bytes, { type: "array", cellDates: true });

  const privacyReport: PrivacySanitizationReport = {
    strippedColumns: [],
    redactedCellsCount: 0,
    droppedFinancialRows: 0,
    sheetsIncluded: [],
  };

  const sheets: SanitizedSheet[] = [];
  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      raw: true,
      defval: "",
    });
    const sanitized = sanitizeMatrix(matrix, sheetName, privacyReport);
    if (sanitized) {
      sheets.push(sanitized);
    }
  }

  return {
    fileName,
    sheets,
    privacyReport,
  };
}

function splitDelimitedLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function sanitizeDelimitedText(
  rawText: string,
  sourceName = "Pasted Media Plan"
): SanitizedWorkbookPayload {
  const lines = rawText
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .filter((l) => l.trim().length > 0);

  const sample = lines.slice(0, 5).join("\n");
  const delimiter = sample.includes("\t")
    ? "\t"
    : (sample.match(/;/g)?.length || 0) >= (sample.match(/,/g)?.length || 0) &&
      sample.includes(";")
    ? ";"
    : ",";

  const matrix = lines.map((line) => splitDelimitedLine(line, delimiter));

  const privacyReport: PrivacySanitizationReport = {
    strippedColumns: [],
    redactedCellsCount: 0,
    droppedFinancialRows: 0,
    sheetsIncluded: [],
  };

  const sanitized = sanitizeMatrix(matrix, "Pasted Table", privacyReport);
  return {
    fileName: sourceName,
    sheets: sanitized ? [sanitized] : [],
    privacyReport,
  };
}

export function serializeSanitizedForAI(payload: SanitizedWorkbookPayload): string {
  const chunks: string[] = [`FILE: ${payload.fileName}`];
  for (const sheet of payload.sheets) {
    chunks.push(`\n=== SHEET: ${sheet.name} ===`);
    for (let i = 0; i < sheet.rows.length; i++) {
      chunks.push(`Row ${i + 1}: ${sheet.rows[i].join(" | ")}`);
    }
  }
  return chunks.join("\n");
}
