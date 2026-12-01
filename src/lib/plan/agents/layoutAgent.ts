import { DeliveryNote, SanitizedWorkbookPayload } from "@/types/mediaPlan";
import { serializeSanitizedForAI } from "@/lib/plan/privacySanitizer";
import {
  JsonSchemaNode,
  LLMProvider,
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

export interface LayoutAnalysisResult {
  clientName: string;
  campaignName: string;
  dominantYear?: number;
  blocks: SheetBlock[];
  deliveryNotes: DeliveryNote[];
  provider: LLMProvider;
  model: string;
}

interface RawLayoutResponse {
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
  deliveryNotes?: Array<{
    title?: string;
    body?: string;
    appliesTo?: string;
    sourceSheet?: string;
    sourceRow?: number;
  }>;
}

const LAYOUT_SCHEMA: JsonSchemaNode = {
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
  required: ["clientName", "campaignName", "blocks"],
};

const SYSTEM_PROMPT = `You are Agent 1 (Layout & Structure Analyst) for European & Nordic agency media plans.
Your job is to inspect a sanitized spreadsheet grid (rows prefixed with R<number>: and blank gaps marked with ---) and map its exact structure BEFORE formats are extracted.

Rules:
1. Identify clientName and campaignName cleanly (infer from header cells or filename if absent, never leave blank).
2. Identify dominantYear (e.g. 2026 or 2027) from explicit dates or campaign headers so year-less deadlines can be anchored accurately.
3. Split sheets into logical blocks using exact R<number> line numbers (startRow..endRow inclusive):
   - kind = "deliverable_table": Any table or sub-table listing media placements, creative formats, dimensions, specs, or deadlines.
   - CRITICAL FOR STACKED SUB-TABLES: If a single sheet contains multiple stacked platform blocks separated by blank gaps (---) or section titles (e.g., "Facebook", "Instagram", "Google demand gen", "YouTube", "Programmatic display", "OLV"), create ONE SEPARATE "deliverable_table" block per platform sub-table! Set platformOrChannelContext to that section's platform/channel name (e.g. "Facebook", "YouTube", "Programmatic Display") and include the repeated column header row numbers in headerRows so those headers are NEVER extracted as ad formats.
   - kind = "delivery_notes": Footnote blocks, printer shipping addresses, upload portals, technical guidelines, or campaign period instructions (typically at the bottom or top of a sheet). Extract their essence cleanly into deliveryNotes (concise English title + body). Never classify footnotes as deliverable_table.
   - kind = "ignore": Empty banners, budget/summary remnants, pure metadata rows outside tables, OR copy/messaging sheets (e.g. "SOCIAL COPY", "COPY", "AD COPY", "TEXT", "MESSAGING") that only list ad copy, headlines, CTAs, or creative copy variations for deliverables already listed on a media spec sheet! (Still extract any standalone policy/audio/campaign instructions from such sheets into deliveryNotes.)
4. Preserve exact 1-based row numbers from the R<number> prefixes.`;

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

function synthesizeFallbackBlocks(payload: SanitizedWorkbookPayload): SheetBlock[] {
  return payload.sheets
    .filter((s) => s.rows.length > 0)
    .map((sheet, idx) => {
      const nums = sheet.rowNumbers;
      const startRow = nums && nums.length > 0 ? nums[0] : 1;
      const endRow = nums && nums.length > 0 ? nums[nums.length - 1] : sheet.rows.length;
      return {
        id: `blk-fallback-${idx + 1}`,
        sheetName: sheet.name,
        kind: "deliverable_table" as const,
        startRow,
        endRow,
        headerRows: [startRow],
        platformOrChannelContext: sheet.name,
      };
    });
}

export async function runLayoutAgent(
  payload: SanitizedWorkbookPayload
): Promise<LayoutAnalysisResult> {
  const serialized = truncateAtLineBoundary(serializeSanitizedForAI(payload), 140_000);

  const res = await callStructuredLLM<RawLayoutResponse>({
    systemPrompt: SYSTEM_PROMPT,
    userPrompt: `Analyze the layout and blocks of this sanitized media plan (${payload.fileName}):\n\n${serialized}`,
    schema: LAYOUT_SCHEMA,
    tier: "standard",
    temperature: 0.05,
    timeoutMs: 45_000,
    attemptTimeoutMs: 24_000,
  });

  const fallbackMeta = prettifyFileFallback(payload.fileName);
  const clientName = res.data.clientName?.trim() || fallbackMeta.clientName;
  const campaignName = res.data.campaignName?.trim() || fallbackMeta.campaignName;

  const validSheetNames = new Set(payload.sheets.map((s) => s.name));
  const rawBlocks = Array.isArray(res.data.blocks) ? res.data.blocks : [];

  let blocks: SheetBlock[] = rawBlocks
    .filter((b) => typeof b.startRow === "number" && typeof b.endRow === "number")
    .map((b, idx) => {
      const kind: SheetBlock["kind"] =
        b.kind === "delivery_notes" || b.kind === "ignore" ? b.kind : "deliverable_table";
      const sheetName =
        b.sheetName && validSheetNames.has(b.sheetName)
          ? b.sheetName
          : payload.sheets[0]?.name || "Sheet1";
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

  const COPY_ONLY_SHEET_REGEX =
    /\b(?:social\s*copy|ad\s*copy|copywriting|copy|texter|rubriker|messaging)\b/i;

  if (blocks.some((b) => b.kind === "deliverable_table" && !COPY_ONLY_SHEET_REGEX.test(b.sheetName))) {
    blocks = blocks.map((b) =>
      b.kind === "deliverable_table" && COPY_ONLY_SHEET_REGEX.test(b.sheetName)
        ? { ...b, kind: "ignore" as const }
        : b
    );
  }

  if (!blocks.some((b) => b.kind === "deliverable_table")) {
    blocks = synthesizeFallbackBlocks(payload);
  }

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
    clientName,
    campaignName,
    dominantYear,
    blocks,
    deliveryNotes,
    provider: res.provider,
    model: res.model,
  };
}
