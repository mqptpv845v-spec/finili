import { DeliveryNote, SanitizedWorkbookPayload } from "@/types/mediaPlan";
import { serializeSanitizedForAI } from "@/lib/plan/privacySanitizer";
import {
  JsonSchemaNode,
  LLMProvider,
  StructuredLLMUsage,
  callStructuredLLM,
} from "@/lib/plan/agents/llmClient";

export interface SheetBlock {
  id: string;
  sheetName: string;
  kind: "deliverable_table" | "delivery_notes" | "ignore";
  startRow: number;
  endRow: number;
  headerRows: number[];
  platformOrChannelContext: string;
  notes?: string;
}

export interface LayoutBlocksResult {
  clientName: string;
  campaignName: string;
  dominantYear?: number;
  blocks: SheetBlock[];
  hasNotesBlocks: boolean;
  fastPathUsed: boolean;
  provider: LLMProvider;
  model: string;
  usage?: StructuredLLMUsage;
}

export interface LayoutAnalysisResult {
  clientName: string;
  campaignName: string;
  dominantYear?: number;
  blocks: SheetBlock[];
  deliveryNotes: DeliveryNote[];
  provider: LLMProvider;
  model: string;
}

interface RawLayoutBlocksResponse {
  clientName?: string;
  campaignName?: string;
  dominantYear?: number;
  blocks?: Array<{
    sheetName?: string;
    kind?: string;
    startRow?: number;
    endRow?: number;
    headerRows?: number[];
    platformOrChannelContext?: string;
    notes?: string;
  }>;
}

interface RawDeliveryNotesResponse {
  clientName?: string;
  campaignName?: string;
  dominantYear?: number;
  deliveryNotes?: Array<{
    title?: string;
    body?: string;
    appliesTo?: string;
    sourceSheet?: string;
    sourceRow?: number;
  }>;
}

const LAYOUT_BLOCKS_SCHEMA: JsonSchemaNode = {
  type: "OBJECT",
  properties: {
    clientName: { type: "STRING" },
    campaignName: { type: "STRING" },
    dominantYear: { type: "INTEGER" },
    blocks: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          sheetName: { type: "STRING" },
          kind: {
            type: "STRING",
            enum: ["deliverable_table", "delivery_notes", "ignore"],
          },
          startRow: { type: "INTEGER" },
          endRow: { type: "INTEGER" },
          headerRows: {
            type: "ARRAY",
            items: { type: "INTEGER" },
          },
          platformOrChannelContext: { type: "STRING" },
          notes: { type: "STRING" },
        },
        required: [
          "sheetName",
          "kind",
          "startRow",
          "endRow",
          "platformOrChannelContext",
        ],
      },
    },
  },
  required: ["clientName", "campaignName", "blocks"],
};

const DELIVERY_NOTES_SCHEMA: JsonSchemaNode = {
  type: "OBJECT",
  properties: {
    clientName: { type: "STRING" },
    campaignName: { type: "STRING" },
    dominantYear: { type: "INTEGER" },
    deliveryNotes: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          title: { type: "STRING" },
          body: { type: "STRING" },
          appliesTo: { type: "STRING" },
          sourceSheet: { type: "STRING" },
          sourceRow: { type: "INTEGER" },
        },
        required: ["title", "body"],
      },
    },
  },
  required: ["deliveryNotes"],
};

const LAYOUT_SYSTEM_PROMPT = `You are Agent 1 (Layout & Structure Analyst) for European & Nordic agency media plans.
Your job is to inspect a sanitized spreadsheet grid (rows prefixed with R<number>: and blank gaps marked with ---) and map its exact table/note block boundaries BEFORE formats are extracted.

Rules:
1. Identify clientName and campaignName cleanly (infer from header cells or filename if absent, never leave blank).
2. Identify dominantYear (e.g. 2026 or 2027) from explicit dates or campaign headers so year-less deadlines can be anchored accurately.
3. Split sheets into logical blocks using exact R<number> line numbers (startRow..endRow inclusive):
   - kind = "deliverable_table": Any table or sub-table listing media placements, creative formats, dimensions, specs, or deadlines.
   - CRITICAL FOR STACKED SUB-TABLES: If a single sheet contains multiple stacked platform blocks separated by blank gaps (---) or section titles (e.g., "Facebook", "Instagram", "Google demand gen", "YouTube", "Programmatic display", "OLV"), create ONE SEPARATE "deliverable_table" block per platform sub-table! Set platformOrChannelContext to that section's platform/channel name (e.g. "Facebook", "YouTube", "Programmatic Display") and include the repeated column header row numbers in headerRows so those headers are NEVER extracted as ad formats.
   - kind = "delivery_notes": Footnote blocks, printer shipping addresses, upload portals, technical guidelines, or campaign period instructions (typically at the bottom or top of a sheet). Never classify footnotes as deliverable_table.
   - kind = "ignore": Empty banners, budget/summary remnants, pure metadata rows outside tables, OR copy/messaging sheets (e.g. "SOCIAL COPY", "COPY", "AD COPY", "TEXT", "MESSAGING") that only list ad copy, headlines, CTAs, or creative copy variations for deliverables already listed on a media spec sheet!
4. Preserve exact 1-based row numbers from the R<number> prefixes.`;

const NOTES_SYSTEM_PROMPT = `You are a Delivery Notes & Metadata Extractor for European & Nordic agency media plans.
Extract campaign-wide or channel-wide production guidelines, technical rules, printer shipping addresses, upload portals, legal disclaimers, and overall campaign period instructions into "deliveryNotes".
Also fill clientName, campaignName, and dominantYear if clearly visible in header metadata.
Rules:
1. Each note gets a concise English title, clear actionable body, and optional appliesTo (e.g. "Print", "OOH", "Social Media", "All formats"), sourceSheet, and sourceRow.
2. Do NOT emit individual placement rows (formats/dimensions/deadlines already belonging to deliverable tables) as deliveryNotes.
3. If there are no campaign/section-wide delivery notes or footnotes, return an empty deliveryNotes array.`;

const COPY_ONLY_SHEET_REGEX =
  /\b(?:social\s*copy|ad\s*copy|copywriting|copy|texter|rubriker|messaging)\b/i;

const KNOWN_HEADER_KEYWORDS = [
  "format",
  "dimension",
  "dimensions",
  "mått",
  "matt",
  "storlek",
  "size",
  "publicist",
  "publisher",
  "leverantör",
  "leverantor",
  "media",
  "kanal",
  "channel",
  "deadline",
  "materialdag",
  "filtyp",
  "file type",
  "bokningsnummer",
];

function truncateAtLineBoundary(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  const slice = text.slice(0, maxChars);
  const lastNewline = slice.lastIndexOf("\n");
  return lastNewline > maxChars * 0.5 ? slice.slice(0, lastNewline) : slice;
}

function prettifyFileFallback(fileName: string): { clientName: string; campaignName: string } {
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
    return { clientName: parts[0], campaignName: parts.slice(1).join(" ") };
  }
  return { clientName: base, campaignName: "Media Plan" };
}

function countHeaderKeywordHits(row: string[]): number {
  let hits = 0;
  const seenRoles = new Set<string>();
  for (const rawCell of row) {
    const cell = rawCell.trim().toLowerCase();
    if (!cell || cell.length > 40) continue;
    for (const kw of KNOWN_HEADER_KEYWORDS) {
      if (cell === kw || (kw.length >= 4 && cell.includes(kw))) {
        if (!seenRoles.has(kw)) {
          seenRoles.add(kw);
          hits++;
        }
        break;
      }
    }
  }
  return hits;
}

function inferDeterministicMeta(
  rows: string[][],
  headerIdx: number,
  fileName: string
): { clientName: string; campaignName: string; dominantYear?: number } {
  const fallback = prettifyFileFallback(fileName);
  let clientName = fallback.clientName;
  let campaignName = fallback.campaignName;
  const yearCounts = new Map<number, number>();

  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    for (let c = 0; c < row.length; c++) {
      const cell = row[c]?.trim();
      if (!cell) continue;

      if (r < headerIdx) {
        const inlineClient = cell.match(/^(?:client|kund|annonsör|annonsor|brand|varumärke)\s*:\s*(.+)$/i);
        if (inlineClient?.[1]?.trim()) {
          clientName = inlineClient[1].trim();
        } else if (/^(?:client|kund|annonsör|annonsor|brand):?$/i.test(cell) && row[c + 1]?.trim()) {
          clientName = row[c + 1].trim();
        }

        const inlineCampaign = cell.match(/^(?:campaign|kampanj|projekt|project)\s*:\s*(.+)$/i);
        if (inlineCampaign?.[1]?.trim()) {
          campaignName = inlineCampaign[1].trim();
        } else if (/^(?:campaign|kampanj|projekt|project):?$/i.test(cell) && row[c + 1]?.trim()) {
          campaignName = row[c + 1].trim();
        }
      }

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

  let dominantYear: number | undefined;
  if (yearCounts.size > 0) {
    dominantYear = Array.from(yearCounts.entries()).sort((a, b) => b[1] - a[1])[0][0];
  } else {
    const fnMatch = fileName.match(/\b(202[4-9]|203[0-5])\b/);
    if (fnMatch) dominantYear = Number(fnMatch[1]);
  }

  return { clientName, campaignName, dominantYear };
}

export function tryBuildFastSingleTableLayout(
  payload: SanitizedWorkbookPayload
): LayoutBlocksResult | null {
  if (payload.sheets.length !== 1) return null;
  const sheet = payload.sheets[0];
  if (!sheet || sheet.rows.length === 0 || sheet.rows.length > 45) return null;

  const headerSearchLimit = Math.min(sheet.rows.length, 15);
  let headerIdx = -1;
  let bestHits = 0;

  for (let r = 0; r < headerSearchLimit; r++) {
    const hits = countHeaderKeywordHits(sheet.rows[r]);
    if (hits >= 2 && hits > bestHits) {
      bestHits = hits;
      headerIdx = r;
    }
  }

  if (headerIdx === -1) return null;

  // Reject stacked sub-tables: if another row after headerIdx also looks like a table header, use LLM layout.
  for (let r = headerIdx + 1; r < sheet.rows.length; r++) {
    const hits = countHeaderKeywordHits(sheet.rows[r]);
    if (hits >= 2) {
      return null;
    }
  }

  const rowNumFor = (idx: number) => sheet.rowNumbers?.[idx] ?? idx + 1;
  const startRow = rowNumFor(headerIdx);
  const endRow = rowNumFor(sheet.rows.length - 1);
  const meta = inferDeterministicMeta(sheet.rows, headerIdx, payload.fileName);

  return {
    clientName: meta.clientName,
    campaignName: meta.campaignName,
    dominantYear: meta.dominantYear,
    blocks: [
      {
        id: "blk-fast-1",
        sheetName: sheet.name,
        kind: "deliverable_table",
        startRow,
        endRow,
        headerRows: [startRow],
        platformOrChannelContext: sheet.name,
      },
    ],
    hasNotesBlocks: true,
    fastPathUsed: true,
    provider: "gemini",
    model: "deterministic-fast-path",
  };
}

function synthesizeFallbackBlocks(payload: SanitizedWorkbookPayload): SheetBlock[] {
  return payload.sheets
    .filter((s) => s.rows.length > 0)
    .map((sheet, idx) => {
      const nums = sheet.rowNumbers;
      const startRow = nums && nums.length > 0 ? nums[0] : 1;
      const endRow = nums && nums.length > 0 ? nums[nums.length - 1] : sheet.rows.length;
      return {
        id: `blk-fallback-${idx + 1}-${sheet.name.replace(/[^a-z0-9]+/gi, "-")}`,
        sheetName: sheet.name,
        kind: "deliverable_table" as const,
        startRow,
        endRow,
        headerRows: [startRow],
        platformOrChannelContext: sheet.name,
      };
    });
}

/**
 * Guarantees that every non-empty sheet has at least one block. The layout
 * prompt is truncated, so later sheets can be invisible to the model; those
 * sheets must still reach extraction instead of disappearing silently.
 */
export function ensureSheetCoverage(
  payload: SanitizedWorkbookPayload,
  blocks: SheetBlock[]
): SheetBlock[] {
  const nonEmptySheets = payload.sheets.filter((s) => s.rows.length > 0);
  const validNames = new Set(nonEmptySheets.map((s) => s.name));

  const clamped: SheetBlock[] = [];
  for (const block of blocks) {
    if (!validNames.has(block.sheetName)) continue;
    const sheet = nonEmptySheets.find((s) => s.name === block.sheetName)!;
    const nums =
      sheet.rowNumbers && sheet.rowNumbers.length > 0
        ? sheet.rowNumbers
        : sheet.rows.map((_, idx) => idx + 1);
    const minRow = Math.min(...nums);
    const maxRow = Math.max(...nums);
    if (block.endRow < minRow || block.startRow > maxRow) continue;

    const startRow = Math.max(minRow, Math.min(block.startRow, maxRow));
    const endRow = Math.max(startRow, Math.min(block.endRow, maxRow));
    clamped.push({
      ...block,
      startRow,
      endRow,
      headerRows: block.headerRows.filter((r) => r >= minRow && r <= maxRow),
    });
  }

  const covered = new Set(clamped.map((b) => b.sheetName));
  const missingSheets = nonEmptySheets.filter((s) => !covered.has(s.name));
  if (missingSheets.length === 0) return clamped;

  return [
    ...clamped,
    ...synthesizeFallbackBlocks({ ...payload, sheets: missingSheets }),
  ];
}

function sliceBlocksForNotesPrompt(
  payload: SanitizedWorkbookPayload,
  noteBlocks: SheetBlock[]
): string {
  const parts: string[] = [];
  for (const blk of noteBlocks) {
    const sheet = payload.sheets.find((s) => s.name === blk.sheetName) || payload.sheets[0];
    if (!sheet) continue;
    const rows: string[] = [`[SHEET ${sheet.name} -- ${blk.platformOrChannelContext}]`];
    for (let i = 0; i < sheet.rows.length; i++) {
      const rn = sheet.rowNumbers?.[i] ?? i + 1;
      if (rn < blk.startRow || rn > blk.endRow) continue;
      rows.push(`R${rn}: ${sheet.rows[i].filter(Boolean).join(" | ")}`);
    }
    if (rows.length > 1) parts.push(rows.join("\n"));
  }
  return parts.join("\n\n");
}

function sheetHasFootnoteCandidates(payload: SanitizedWorkbookPayload): boolean {
  for (const sheet of payload.sheets) {
    for (const row of sheet.rows) {
      for (const cell of row) {
        const text = cell?.trim() || "";
        if (text.length > 65 && text.split(/\s+/).length >= 8) {
          return true;
        }
        if (
          /^(?:obs[:!\s]|observera\b|viktig|tekniska|alkohol|kom\s+ihåg|notera\b|please\s+note|note:)/i.test(
            text
          )
        ) {
          return true;
        }
      }
    }
  }
  return false;
}

export async function runLayoutBlocksAgent(
  payload: SanitizedWorkbookPayload
): Promise<LayoutBlocksResult> {
  const fastPath = tryBuildFastSingleTableLayout(payload);
  if (fastPath) {
    return fastPath;
  }

  const serialized = truncateAtLineBoundary(serializeSanitizedForAI(payload), 140_000);

  const res = await callStructuredLLM<RawLayoutBlocksResponse>({
    systemPrompt: LAYOUT_SYSTEM_PROMPT,
    userPrompt: `Analyze the layout and blocks of this sanitized media plan (${payload.fileName}):\n\n${serialized}`,
    schema: LAYOUT_BLOCKS_SCHEMA,
    tier: "standard",
    temperature: 0.05,
    timeoutMs: 45_000,
    attemptTimeoutMs: 24_000,
    thinkingBudget: 256,
  });

  const fallbackMeta = prettifyFileFallback(payload.fileName);
  const clientName = res.data.clientName?.trim() || fallbackMeta.clientName;
  const campaignName = res.data.campaignName?.trim() || fallbackMeta.campaignName;

  const validSheetNames = new Set(payload.sheets.map((s) => s.name));
  const rawBlocks = Array.isArray(res.data.blocks) ? res.data.blocks : [];

  const mappedBlocks: Array<SheetBlock | null> = rawBlocks
    .filter((b) => typeof b.startRow === "number" && typeof b.endRow === "number")
    .map((b, idx) => {
      const kind: SheetBlock["kind"] =
        b.kind === "delivery_notes" || b.kind === "ignore" ? b.kind : "deliverable_table";
      const requestedSheet =
        typeof b.sheetName === "string" ? b.sheetName.trim() : "";
      const sheetName = requestedSheet
        ? validSheetNames.has(requestedSheet)
          ? requestedSheet
          : null
        : payload.sheets[0]?.name || "Sheet1";
      if (!sheetName) return null;
      const startRow = Math.max(1, Math.round(b.startRow!));
      const endRow = Math.max(startRow, Math.round(b.endRow!));
      const headerRows = Array.isArray(b.headerRows)
        ? b.headerRows.filter((n) => typeof n === "number" && Number.isFinite(n))
        : [];
      return {
        id: `blk-${idx + 1}`,
        sheetName,
        kind,
        startRow,
        endRow,
        headerRows,
        platformOrChannelContext: (b.platformOrChannelContext || sheetName).trim(),
        notes: b.notes?.trim() || undefined,
      };
    });

  let blocks: SheetBlock[] = mappedBlocks.filter(
    (b): b is SheetBlock => b !== null
  );

  if (blocks.some((b) => b.kind === "deliverable_table" && !COPY_ONLY_SHEET_REGEX.test(b.sheetName))) {
    blocks = blocks.map((b) =>
      b.kind === "deliverable_table" && COPY_ONLY_SHEET_REGEX.test(b.sheetName)
        ? { ...b, kind: "ignore" as const }
        : b
    );
  }

  blocks = ensureSheetCoverage(payload, blocks);

  if (!blocks.some((b) => b.kind === "deliverable_table")) {
    blocks = synthesizeFallbackBlocks(payload);
  }

  const dominantYear =
    typeof res.data.dominantYear === "number" &&
    res.data.dominantYear >= 2024 &&
    res.data.dominantYear <= 2035
      ? Math.round(res.data.dominantYear)
      : undefined;

  return {
    clientName,
    campaignName,
    dominantYear,
    blocks,
    hasNotesBlocks: blocks.some((b) => b.kind === "delivery_notes"),
    fastPathUsed: false,
    provider: res.provider,
    model: res.model,
    usage: res.usage,
  };
}

export async function runDeliveryNotesAgent(
  payload: SanitizedWorkbookPayload,
  options: { noteBlocks: SheetBlock[]; fastPathUsed: boolean }
): Promise<{
  deliveryNotes: DeliveryNote[];
  clientName?: string;
  campaignName?: string;
  dominantYear?: number;
  usage?: StructuredLLMUsage;
}> {
  const hasExplicitNoteBlocks = options.noteBlocks.length > 0;
  if (!options.fastPathUsed && !hasExplicitNoteBlocks && !sheetHasFootnoteCandidates(payload)) {
    return { deliveryNotes: [] };
  }

  try {
    const promptInput = hasExplicitNoteBlocks
      ? truncateAtLineBoundary(sliceBlocksForNotesPrompt(payload, options.noteBlocks), 40_000)
      : truncateAtLineBoundary(serializeSanitizedForAI(payload), 40_000);

    if (!promptInput.trim()) {
      return { deliveryNotes: [] };
    }

    const res = await callStructuredLLM<RawDeliveryNotesResponse>({
      systemPrompt: NOTES_SYSTEM_PROMPT,
      userPrompt: `Extract delivery notes and campaign metadata from this media plan (${payload.fileName}):\n\n${promptInput}`,
      schema: DELIVERY_NOTES_SCHEMA,
      tier: "lite",
      temperature: 0.05,
      timeoutMs: 30_000,
      attemptTimeoutMs: 16_000,
      thinkingBudget: 0,
    });

    const rawNotes = Array.isArray(res.data.deliveryNotes) ? res.data.deliveryNotes : [];
    const deliveryNotes: DeliveryNote[] = rawNotes
      .filter((n) => Boolean(n.title?.trim() && n.body?.trim()))
      .map((n, idx) => ({
        id: `note-${idx + 1}`,
        title: n.title!.trim(),
        body: n.body!.trim(),
        appliesTo: n.appliesTo?.trim() || undefined,
        sourceSheet: n.sourceSheet?.trim() || undefined,
        sourceRow:
          typeof n.sourceRow === "number" && Number.isFinite(n.sourceRow)
            ? Math.round(n.sourceRow)
            : undefined,
      }));

    const dominantYear =
      typeof res.data.dominantYear === "number" &&
      res.data.dominantYear >= 2024 &&
      res.data.dominantYear <= 2035
        ? Math.round(res.data.dominantYear)
        : undefined;

    return {
      deliveryNotes,
      clientName: res.data.clientName?.trim() || undefined,
      campaignName: res.data.campaignName?.trim() || undefined,
      dominantYear,
      usage: res.usage,
    };
  } catch {
    return { deliveryNotes: [] };
  }
}

export async function runLayoutAgent(
  payload: SanitizedWorkbookPayload
): Promise<LayoutAnalysisResult> {
  const layout = await runLayoutBlocksAgent(payload);
  const noteBlocks = layout.blocks.filter((b) => b.kind === "delivery_notes");
  const notesRes = await runDeliveryNotesAgent(payload, {
    noteBlocks,
    fastPathUsed: layout.fastPathUsed,
  });

  return {
    clientName:
      layout.fastPathUsed && notesRes.clientName ? notesRes.clientName : layout.clientName,
    campaignName:
      layout.fastPathUsed && notesRes.campaignName ? notesRes.campaignName : layout.campaignName,
    dominantYear: notesRes.dominantYear ?? layout.dominantYear,
    blocks: layout.blocks,
    deliveryNotes: notesRes.deliveryNotes,
    provider: layout.provider,
    model: layout.model,
  };
}
