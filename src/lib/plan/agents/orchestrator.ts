import { createHash } from "node:crypto";
import {
  DeliveryNote,
  MediaFormatItem,
  SanitizedWorkbookPayload,
} from "@/types/mediaPlan";
import {
  LLMProvider,
  StructuredLLMUsage,
  mergeUsage,
} from "@/lib/plan/agents/llmClient";
import { serializeSanitizedForAI } from "@/lib/plan/privacySanitizer";
import {
  runDeliveryNotesAgent,
  runLayoutBlocksAgent,
} from "@/lib/plan/agents/layoutAgent";
import { runExtractorAgent } from "@/lib/plan/agents/extractorAgent";
import { runSpecMatcherAgent } from "@/lib/plan/agents/specMatcherAgent";
import { runQAGuard } from "@/lib/plan/agents/qaGuard";
import { expandGenericSoMeDeliverables } from "@/lib/plan/somePresets";

const AI_CACHE_MAX_ENTRIES = 50;
const AI_CACHE_TTL_MS = 30 * 60 * 1000;

interface CachedAnalysisEntry {
  expiresAt: number;
  output: MultiAgentAnalysisOutput;
}

const aiAnalysisCache = new Map<string, CachedAnalysisEntry>();

export function computePlanCacheKey(payload: SanitizedWorkbookPayload): string {
  return createHash("sha256")
    .update(serializeSanitizedForAI(payload))
    .digest("hex");
}

export function clearPlanAnalysisCache(): void {
  aiAnalysisCache.clear();
}

export interface AgentPipelineProgressEvent {
  stage: "layout" | "extract" | "match" | "qa";
  title: string;
  subtitle: string;
  progress: number;
}

export interface MultiAgentAnalysisOutput {
  clientName: string;
  campaignName: string;
  formats: MediaFormatItem[];
  deliveryNotes: DeliveryNote[];
  provider: LLMProvider;
  model: string;
  agentTimingsMs: Record<string, number>;
  missingSpecsLogged: number;
  usage?: StructuredLLMUsage;
}

export async function runMultiAgentPlanAnalysis(params: {
  payload: SanitizedWorkbookPayload;
  onProgress?: (event: AgentPipelineProgressEvent) => void;
}): Promise<MultiAgentAnalysisOutput> {
  const totalStart = Date.now();
  const { payload, onProgress } = params;
  if (payload.privacyReport?.aiTransmissionAllowed === false) {
    throw new Error("privacy_blocked");
  }
  const cacheDisabled = process.env.FINALI_DISABLE_AI_CACHE === "1";
  const cacheKey = computePlanCacheKey(payload);

  if (!cacheDisabled) {
    const cached = aiAnalysisCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      aiAnalysisCache.delete(cacheKey);
      aiAnalysisCache.set(cacheKey, cached);
      onProgress?.({
        stage: "qa",
        title: "Loaded cached spec check",
        subtitle: "Using verified result",
        progress: 94,
      });
      const cloned = structuredClone(cached.output);
      return {
        ...cloned,
        usage: undefined,
        agentTimingsMs: {
          layout: 0,
          extract: 0,
          match: 0,
          qa: 0,
          total: Date.now() - totalStart,
        },
      };
    }
    if (cached) {
      aiAnalysisCache.delete(cacheKey);
    }
  }

  // Agent 1: Layout & Structure (deterministic fast-path on simple single-table sheets)
  onProgress?.({
    stage: "layout",
    title: "Reading the spreadsheet",
    subtitle: "Finding tables and delivery notes",
    progress: 22,
  });
  const tLayout = Date.now();
  const layout = await runLayoutBlocksAgent(payload);
  const layoutMs = Date.now() - tLayout;

  const tableCount = layout.blocks.filter((b) => b.kind === "deliverable_table").length;
  const noteBlocks = layout.blocks.filter((b) => b.kind === "delivery_notes");
  console.info(
    `[Finali AI] Agent 1 layout: ${layoutMs}ms (${tableCount} tables, ${noteBlocks.length} note blocks, ${layout.model})`
  );

  // Agent 2: Parallel Format Extraction + Parallel Delivery Notes Extraction
  onProgress?.({
    stage: "extract",
    title: "Reading the formats",
    subtitle: `${tableCount || 1} ${tableCount === 1 ? "table" : "tables"}`,
    progress: 52,
  });
  const tExtract = Date.now();
  let notesMs = 0;
  const [extracted, notesRes] = await Promise.all([
    runExtractorAgent({
      payload,
      blocks: layout.blocks,
      dominantYear: layout.dominantYear,
      clientName: layout.clientName,
      campaignName: layout.campaignName,
    }),
    (async () => {
      const tNotes = Date.now();
      const res = await runDeliveryNotesAgent(payload, {
        noteBlocks,
        fastPathUsed: layout.fastPathUsed,
      });
      notesMs = Date.now() - tNotes;
      return res;
    })(),
  ]);
  const extractMs = Date.now() - tExtract;
  const expandedDeliverables = expandGenericSoMeDeliverables(extracted.deliverables);
  console.info(
    `[Finali AI] Agent 2 extract: ${extractMs}ms (${extracted.deliverables.length} raw -> ${expandedDeliverables.length} deliverables, notes ${notesMs}ms / ${notesRes.deliveryNotes.length} notes)`
  );

  const clientName =
    layout.fastPathUsed && notesRes.clientName ? notesRes.clientName : layout.clientName;
  const campaignName =
    layout.fastPathUsed && notesRes.campaignName ? notesRes.campaignName : layout.campaignName;
  const dominantYear = notesRes.dominantYear ?? layout.dominantYear;

  // Agent 3: Spec Hub RAG Matching
  onProgress?.({
    stage: "match",
    title: "Checking publisher sizes",
    subtitle: `${expandedDeliverables.length} ${expandedDeliverables.length === 1 ? "format" : "formats"}`,
    progress: 80,
  });
  const tMatch = Date.now();
  const matched = await runSpecMatcherAgent({
    deliverables: expandedDeliverables,
  });
  const matchMs = Date.now() - tMatch;
  console.info(
    `[Finali AI] Agent 3 match: ${matchMs}ms (${matched.missingSpecsLogged} missing logged)`
  );

  // Agent 4: Deterministic QA Guard
  onProgress?.({
    stage: "qa",
    title: "Checking units and deadlines",
    subtitle: "Bleed, size and delivery date",
    progress: 94,
  });
  const tQa = Date.now();
  const formats = runQAGuard({
    enriched: matched.enriched,
    dominantYear,
  });
  const qaMs = Date.now() - tQa;
  console.info(`[Finali AI] Agent 4 qa: ${qaMs}ms (${formats.length} final formats)`);

  const usage = mergeUsage(
    mergeUsage(layout.usage, extracted.usage),
    mergeUsage(notesRes.usage, matched.usage)
  );

  const output: MultiAgentAnalysisOutput = {
    clientName,
    campaignName,
    formats,
    deliveryNotes: notesRes.deliveryNotes,
    provider: extracted.provider || layout.provider,
    model: extracted.model || layout.model,
    agentTimingsMs: {
      layout: layoutMs,
      extract: extractMs,
      notes: notesMs,
      match: matchMs,
      qa: qaMs,
      total: Date.now() - totalStart,
    },
    missingSpecsLogged: matched.missingSpecsLogged,
    usage,
  };

  if (!cacheDisabled && output.formats.length > 0) {
    if (aiAnalysisCache.size >= AI_CACHE_MAX_ENTRIES) {
      const oldestKey = aiAnalysisCache.keys().next().value;
      if (oldestKey !== undefined) {
        aiAnalysisCache.delete(oldestKey);
      }
    }
    aiAnalysisCache.set(cacheKey, {
      expiresAt: Date.now() + AI_CACHE_TTL_MS,
      output: structuredClone(output),
    });
  }

  return output;
}
