import {
  CategoryTag,
  DimensionUnit,
  ExtractedRawDeliverable,
  SanitizedWorkbookPayload,
} from "@/types/mediaPlan";

export type { ExtractedRawDeliverable };
import { SheetBlock } from "@/lib/plan/agents/layoutAgent";
import {
  JsonSchemaNode,
  LLMProvider,
  StructuredLLMUsage,
  callStructuredLLM,
  mergeUsage,
} from "@/lib/plan/agents/llmClient";


interface RawExtractorResponse {
  deliverables?: Array<{
    publisher?: string;
    formatName?: string;
    channelHint?: string;
    categoryTag?: string;
    width?: number;
    height?: number;
    unit?: string;
    bleedMm?: number;
    safeMarginMm?: number;
    durationSec?: number;
    maxFileSizeMb?: number;
    deadlineIso?: string;
    deadlineLabel?: string;
    safeZone?: string;
    fileType?: string;
    specsUrl?: string;
    notes?: string;
    bookingNumber?: string;
    deliveryCode?: string;
    campaignPeriod?: string;
    deadlineTime?: string;
    proofDeadline?: string;
    deliveryDestination?: string;
    sourceRow?: number;
    confidence?: number;
  }>;
}

const VALID_CATEGORIES = new Set<CategoryTag>([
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

const EXTRACTOR_SCHEMA: JsonSchemaNode = {
  type: "OBJECT",
  properties: {
    deliverables: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          publisher: { type: "STRING" },
          formatName: { type: "STRING" },
          channelHint: { type: "STRING" },
          categoryTag: {
            type: "STRING",
            enum: [
              "SoMe",
              "OOH",
              "DOOH",
              "Print",
              "Display",
              "High-Impact",
              "Audio",
              "Video",
              "Other",
            ],
          },
          width: { type: "NUMBER" },
          height: { type: "NUMBER" },
          unit: { type: "STRING", enum: ["mm", "px"] },
          bleedMm: { type: "NUMBER" },
          safeMarginMm: { type: "NUMBER" },
          durationSec: { type: "NUMBER" },
          maxFileSizeMb: { type: "NUMBER" },
          deadlineIso: { type: "STRING" },
          deadlineLabel: { type: "STRING" },
          safeZone: { type: "STRING" },
          fileType: { type: "STRING" },
          specsUrl: { type: "STRING" },
          notes: { type: "STRING" },
          bookingNumber: { type: "STRING" },
          deliveryCode: { type: "STRING" },
          campaignPeriod: { type: "STRING" },
          deadlineTime: { type: "STRING" },
          proofDeadline: { type: "STRING" },
          deliveryDestination: { type: "STRING" },
          sourceRow: { type: "INTEGER" },
          confidence: { type: "NUMBER" },
        },
        required: [
          "publisher",
          "formatName",
          "categoryTag",
          "width",
          "height",
          "unit",
          "sourceRow",
          "confidence",
        ],
      },
    },
  },
  required: ["deliverables"],
};

const SYSTEM_PROMPT = `You are Agent 2 (Format Extractor & Classifier) for agency media plans.
You receive ONE table block at a time (with [HEADER] rows for column context and [DATA] rows prefixed by R<number>:).

Extraction & Normalization Rules:
1. Each deliverable placement becomes an object in "deliverables". NEVER emit [HEADER] rows, sub-table section titles, blank rows, totals, or instructions as deliverables.
2. INHERIT CONTEXT: If a row has no explicit publisher column, set "publisher" from the block's platformOrChannelContext (e.g. "Facebook", "YouTube", "Google Demand Gen", "Programmatic Display", "OLV").
3. MULTI-FORMAT CELLS: If one row lists multiple distinct formats or dimensions (e.g. "980x240, 320x320" or "1080x1920 & 1080x1080"), split them into SEPARATE deliverable objects sharing the same sourceRow and deadline. If a SoMe row explicitly lists aspect ratios without pixels (e.g. "1:1, 4:5, 9:16" or "4:5"), split them and use 1:1 -> 1080x1080 px, 4:5 -> 1080x1350 px, 9:16 -> 1080x1920 px, 16:9 -> 1920x1080 px.
4. UNITS & BLEED:
   - Physical Print & printed OOH use "mm". Convert cm (x10), m (x1000), and inches (x25.4) into "mm". E.g. 70x100 cm -> width=700, height=1000, unit="mm".
   - For Print and OOH: OMIT bleedMm and safeMarginMm UNLESS the row explicitly specifies a bleed/margin number OR explicitly states "no bleed" / "inget utfall". Never guess bleedMm=0 when bleed is simply omitted!
   - SoMe, Display, High-Impact, DOOH (digital screens/megaskärm/play), and Video (OLV/Cinema) ALWAYS use "px" and bleedMm=0.
   - If dimensions are omitted in the row (e.g. "Eurosize" or "YouTube Bumper"), set width=0, height=0 so Spec Matcher can enrich them, UNLESS clearly stated in the row text.
5. AUDIO CHANNELS (Radio, Podcast, Podd, Acast, Spotify Audio):
   - Set categoryTag="Audio", width=0, height=0, unit="px", bleedMm=0.
   - If spot length is mentioned (e.g. "20 sek", "30s"), set durationSec (e.g. 20 or 30).
6. CLASSIFICATION:
   - Audio: Radio, Podcast, Acast, Viaplay Radio, Bauer Audio.
   - Video: OLV, WebbTV, TV4 Play, Twitch, Cinema/Bio/Filmstaden DCP (not YouTube social unless OLV).
   - SoMe: Meta, Facebook, Instagram, TikTok, Snapchat, LinkedIn, Pinterest, YouTube, Google Demand Gen.
   - DOOH: Digital OOH screens, Ocean Outdoor, Clear Channel Play, Bauer Play, Megaskärm, LED screens.
   - OOH: Printed Eurosize, Adshel, Kulturtavla, Metro poster, Stortavla, Bus side, Billboards.
   - Print: Newspaper/Tabloid/Magazine (DN, Di, SvD, GP, Stampen, Aller, A4/A3 print).
   - High-Impact: Topscroll, Midscroll, Adnami, Takeover, Wallpaper, Skin.
   - Display: IAB/Programmatic banners, Panorama, Widescreen, MPU, Skyscraper, Leaderboard.
7. DEADLINES & URLs:
   - Normalize deadlines to YYYY-MM-DD in "deadlineIso" (anchor year-less dates like "17/9" or "2 sep" using dominantYear). Provide concise English "deadlineLabel" (e.g. "17 Sep" or "TBD").
   - Extract any https:// link belonging to THIS row's deliverable into "specsUrl" and keep additional delivery info cleanly in "notes". IGNORE unrelated reference URLs sitting in a right-hand legend column if that URL belongs to a completely different platform/publisher than this row!
8. PRODUCTION REFERENCES (extract when present; omit if "N/A", "-", or absent):
   - "bookingNumber": booking/order number (e.g. "SB025802", "1000019", "DN-RB-881").
   - "deliveryCode": Adtoox/delivery code (e.g. "BSY15SPX5Q4BLK7T").
   - "campaignPeriod": live run period or publish date distinct from material deadline (e.g. "V 39-40", "Fre 17 sep").
   - "deadlineTime": clock time on the deadline if stated (e.g. "08:00" from "7 sep kl 08:00").
   - "proofDeadline": proof/sketch deadline if stated.
   - "deliveryDestination": upload portal or delivery email/instructions from a delivery column.
9. Set "confidence" from 0.0 to 1.0 reflecting how clear and unambiguous the row data is.`;

function sliceSheetRowsForBlock(
  payload: SanitizedWorkbookPayload,
  block: SheetBlock
): { contextText: string; dataRowCount: number } {
  const sheet = payload.sheets.find((s) => s.name === block.sheetName) || payload.sheets[0];
  if (!sheet) return { contextText: "", dataRowCount: 0 };

  const headerSet = new Set(block.headerRows);
  const lines: string[] = [];
  let dataRowCount = 0;

  // Include explicit table headers even if slightly above startRow
  for (const hr of block.headerRows) {
    if (hr < block.startRow) {
      const idx = sheet.rowNumbers
        ? sheet.rowNumbers.indexOf(hr)
        : hr - 1;
      if (idx >= 0 && sheet.rows[idx]) {
        lines.push(`[HEADER] R${hr}: ${sheet.rows[idx].join(" | ")}`);
      }
    }
  }

  for (let i = 0; i < sheet.rows.length; i++) {
    const rowNum = sheet.rowNumbers?.[i] ?? i + 1;
    if (rowNum < block.startRow || rowNum > block.endRow) continue;

    const isHeader = headerSet.has(rowNum);
    const prefix = isHeader ? "[HEADER]" : "[DATA]";
    if (!isHeader) dataRowCount++;
    lines.push(`${prefix} R${rowNum}: ${sheet.rows[i].join(" | ")}`);
  }

  return {
    contextText: lines.join("\n"),
    dataRowCount,
  };
}

async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;

  const runWorker = async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx]);
    }
  };

  const count = Math.min(limit, items.length);
  await Promise.all(Array.from({ length: count }, () => runWorker()));
  return results;
}

const cleanRefField = (val?: string): string | undefined => {
  const t = val?.trim();
  if (!t || /^(?:n\/?a|null|none|-+|\u2013|\u2014)$/i.test(t)) return undefined;
  return t;
};

export async function runExtractorAgent(params: {
  payload: SanitizedWorkbookPayload;
  blocks: SheetBlock[];
  dominantYear?: number;
  clientName: string;
  campaignName: string;
}): Promise<{
  deliverables: ExtractedRawDeliverable[];
  provider: LLMProvider;
  model: string;
  usage?: StructuredLLMUsage;
}> {
  const deliverableBlocks = params.blocks.filter((b) => b.kind === "deliverable_table");
  if (deliverableBlocks.length === 0) {
    return { deliverables: [], provider: "gemini", model: "" };
  }

  let usedProvider: LLMProvider = "gemini";
  let usedModel = "";
  let usedUsage: StructuredLLMUsage | undefined;

  const perBlockResults = await runWithConcurrency(deliverableBlocks, 4, async (block) => {
    const { contextText, dataRowCount } = sliceSheetRowsForBlock(params.payload, block);
    if (!contextText || dataRowCount === 0) return [] as ExtractedRawDeliverable[];

    const res = await callStructuredLLM<RawExtractorResponse>({
      systemPrompt: SYSTEM_PROMPT,
      userPrompt: [
        `Client: ${params.clientName} | Campaign: ${params.campaignName}`,
        `Sheet: ${block.sheetName} | Platform/Channel Context: ${block.platformOrChannelContext}`,
        params.dominantYear ? `Dominant Year: ${params.dominantYear}` : "",
        block.notes ? `Block Notes: ${block.notes}` : "",
        "",
        "Block Rows:",
        contextText,
      ]
        .filter(Boolean)
        .join("\n"),
      schema: EXTRACTOR_SCHEMA,
      tier: "standard",
      temperature: 0.05,
      timeoutMs: 45_000,
      thinkingBudget: 0,
      attemptTimeoutMs: 18_000,
    });

    usedProvider = res.provider;
    usedModel = res.model;
    usedUsage = mergeUsage(usedUsage, res.usage);

    const rawItems = Array.isArray(res.data.deliverables) ? res.data.deliverables : [];
    return rawItems
      .filter((d) => Boolean(d.formatName?.trim() || d.publisher?.trim()))
      .map((d): ExtractedRawDeliverable => {
        const categoryTag: CategoryTag = VALID_CATEGORIES.has(d.categoryTag as CategoryTag)
          ? (d.categoryTag as CategoryTag)
          : "Other";
        const unit: DimensionUnit = d.unit === "px" ? "px" : "mm";
        const width =
          typeof d.width === "number" && Number.isFinite(d.width) && d.width > 0 ? d.width : 0;
        const height =
          typeof d.height === "number" && Number.isFinite(d.height) && d.height > 0 ? d.height : 0;

        const safeZoneText = d.safeZone?.trim() || "";
        const notesText = d.notes?.trim() || "";
        const explicitNoBleed = /\b(no bleed|0\s*mm|utan utfall|inget utfall)\b/i.test(
          `${safeZoneText} ${notesText}`
        );
        const rawBleed =
          typeof d.bleedMm === "number" && Number.isFinite(d.bleedMm)
            ? Math.max(0, d.bleedMm)
            : undefined;
        const bleedMm =
          (categoryTag === "Print" || categoryTag === "OOH") &&
          rawBleed === 0 &&
          !explicitNoBleed
            ? undefined
            : rawBleed;

        return {
          publisher: (d.publisher || block.platformOrChannelContext || "Media Partner").trim(),
          formatName: (d.formatName || `${block.platformOrChannelContext} Placement`).trim(),
          channelHint: d.channelHint?.trim() || block.platformOrChannelContext,
          categoryTag,
          width,
          height,
          unit,
          bleedMm,
          safeMarginMm:
            typeof d.safeMarginMm === "number" &&
            Number.isFinite(d.safeMarginMm) &&
            (d.safeMarginMm > 0 || explicitNoBleed)
              ? Math.max(0, d.safeMarginMm)
              : undefined,
          durationSec:
            typeof d.durationSec === "number" && Number.isFinite(d.durationSec) && d.durationSec > 0
              ? Math.round(d.durationSec)
              : undefined,
          maxFileSizeMb:
            typeof d.maxFileSizeMb === "number" &&
            Number.isFinite(d.maxFileSizeMb) &&
            d.maxFileSizeMb > 0
              ? d.maxFileSizeMb
              : undefined,
          deadlineIso: d.deadlineIso?.trim() || undefined,
          deadlineLabel: d.deadlineLabel?.trim() || undefined,
          safeZone: d.safeZone?.trim() || undefined,
          fileType: d.fileType?.trim() || undefined,
          specsUrl: d.specsUrl?.trim() || undefined,
          notes: d.notes?.trim() || undefined,
          bookingNumber: cleanRefField(d.bookingNumber),
          deliveryCode: cleanRefField(d.deliveryCode),
          campaignPeriod: cleanRefField(d.campaignPeriod),
          deadlineTime: cleanRefField(d.deadlineTime),
          proofDeadline: cleanRefField(d.proofDeadline),
          deliveryDestination: cleanRefField(d.deliveryDestination),
          sourceSheet: block.sheetName,
          sourceRow:
            typeof d.sourceRow === "number" && Number.isFinite(d.sourceRow)
              ? Math.round(d.sourceRow)
              : block.startRow,
          confidence:
            typeof d.confidence === "number" && Number.isFinite(d.confidence)
              ? Math.min(1, Math.max(0, d.confidence))
              : 0.8,
        };
      });
  });

  return {
    deliverables: perBlockResults.flat(),
    provider: usedProvider,
    model: usedModel,
    usage: usedUsage,
  };
}
