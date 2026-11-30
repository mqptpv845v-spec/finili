import {
  DeliveryNote,
  MediaFormatItem,
  SanitizedWorkbookPayload,
} from "@/types/mediaPlan";
import { LLMProvider } from "@/lib/plan/agents/llmClient";
import { runLayoutAgent } from "@/lib/plan/agents/layoutAgent";
import { runExtractorAgent } from "@/lib/plan/agents/extractorAgent";
import { runSpecMatcherAgent } from "@/lib/plan/agents/specMatcherAgent";
import { runQAGuard } from "@/lib/plan/agents/qaGuard";
import { expandGenericSoMeDeliverables } from "@/lib/plan/somePresets";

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
}

export async function runMultiAgentPlanAnalysis(params: {
  payload: SanitizedWorkbookPayload;
  onProgress?: (event: AgentPipelineProgressEvent) => void;
}): Promise<MultiAgentAnalysisOutput> {
  const totalStart = Date.now();
  const { payload, onProgress } = params;

  // Agent 1: Layout & Structure
  onProgress?.({
    stage: "layout",
    title: "Mapping spreadsheet layout...",
    subtitle: "Detecting sub-tables, platforms & delivery notes",
    progress: 22,
  });
  const tLayout = Date.now();
  const layout = await runLayoutAgent(payload);
  const layoutMs = Date.now() - tLayout;

  const tableCount = layout.blocks.filter((b) => b.kind === "deliverable_table").length;
  console.info(
    `[Finali AI] Agent 1 layout: ${layoutMs}ms (${tableCount} tables, ${layout.deliveryNotes.length} notes, ${layout.model})`
  );

  // Agent 2: Parallel Format Extraction
  onProgress?.({
    stage: "extract",
    title: "Extracting formats & specifications...",
    subtitle: `Reading ${tableCount || 1} ${tableCount === 1 ? "table" : "tables"} in parallel`,
    progress: 52,
  });
  const tExtract = Date.now();
  const extracted = await runExtractorAgent({
    payload,
    blocks: layout.blocks,
    dominantYear: layout.dominantYear,
    clientName: layout.clientName,
    campaignName: layout.campaignName,
  });
  const extractMs = Date.now() - tExtract;
  const expandedDeliverables = expandGenericSoMeDeliverables(extracted.deliverables);
  console.info(
    `[Finali AI] Agent 2 extract: ${extractMs}ms (${extracted.deliverables.length} raw -> ${expandedDeliverables.length} deliverables)`
  );

  // Agent 3: Spec Hub RAG Matching
  onProgress?.({
    stage: "match",
    title: "Matching Finali Spec Hub...",
    subtitle: `Verifying ${expandedDeliverables.length} placements against spec catalog`,
    progress: 80,
  });
  const tMatch = Date.now();
  const matched = await runSpecMatcherAgent({
    deliverables: expandedDeliverables,
    sampleFileName: payload.fileName,
  });
  const matchMs = Date.now() - tMatch;
  console.info(
    `[Finali AI] Agent 3 match: ${matchMs}ms (${matched.missingSpecsLogged} missing logged)`
  );

  // Agent 4: Deterministic QA Guard
  onProgress?.({
    stage: "qa",
    title: "Running final spec check...",
    subtitle: "Normalizing units, bleed & deadlines",
    progress: 94,
  });
  const tQa = Date.now();
  const formats = runQAGuard({
    enriched: matched.enriched,
    dominantYear: layout.dominantYear,
  });
  const qaMs = Date.now() - tQa;
  console.info(`[Finali AI] Agent 4 qa: ${qaMs}ms (${formats.length} final formats)`);

  return {
    clientName: layout.clientName,
    campaignName: layout.campaignName,
    formats,
    deliveryNotes: layout.deliveryNotes,
    provider: extracted.provider || layout.provider,
    model: extracted.model || layout.model,
    agentTimingsMs: {
      layout: layoutMs,
      extract: extractMs,
      match: matchMs,
      qa: qaMs,
      total: Date.now() - totalStart,
    },
    missingSpecsLogged: matched.missingSpecsLogged,
  };
}
