import {
  FormatAnomaly,
  formatDimensionsLabel,
} from "@/types/mediaPlan";
import { ExtractedRawDeliverable } from "@/lib/plan/agents/extractorAgent";
import {
  JsonSchemaNode,
  LLMProvider,
  StructuredLLMUsage,
  callStructuredLLM,
  mergeUsage,
} from "@/lib/plan/agents/llmClient";
import { jsonSpecRepository } from "@/lib/plan/specHub/repository";
import {
  MissingSpecInput,
  logMissingSpecs,
} from "@/lib/plan/specHub/missingSpecLog";
import { MediaSpecRecord, SpecCandidate } from "@/lib/plan/specHub/types";

export interface EnrichedDeliverable extends ExtractedRawDeliverable {
  matchedSpec?: MediaSpecRecord;
  specMatchConfidence?: number;
  anomaly?: FormatAnomaly;
}

interface RawSpecMatcherResponse {
  decisions?: Array<{
    index?: number;
    matchedSpecId?: string;
    confidence?: number;
    isAnomaly?: boolean;
    anomalyReason?: string;
  }>;
}

const MATCHER_SCHEMA: JsonSchemaNode = {
  type: "OBJECT",
  properties: {
    decisions: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          index: { type: "INTEGER" },
          matchedSpecId: { type: "STRING" },
          confidence: { type: "NUMBER" },
          isAnomaly: { type: "BOOLEAN" },
          anomalyReason: { type: "STRING" },
        },
        required: ["index", "matchedSpecId", "confidence"],
      },
    },
  },
  required: ["decisions"],
};

const SYSTEM_PROMPT = `You are Agent 3 (Finali Spec Hub Matcher).
For each extracted media deliverable, inspect its candidate specifications retrieved from the Finali Spec Hub and decide which candidate (if any) is a TRUE match.

Strict Matching Rules:
1. Only pick a "matchedSpecId" from that item's listed candidates when BOTH the publisher/platform family AND the format match genuinely.
2. NEVER match across different social platforms (e.g. YouTube must NEVER match TikTok/Meta; Google Demand Gen must NEVER match LinkedIn).
3. NEVER match across opposite orientations or completely different format families (e.g. Wide Skyscraper 160x600 is NOT Desktop Widescreen 980x300; 1280x720 thumbnail is NOT 1080x1920 vertical).
4. If no candidate genuinely matches, set "matchedSpecId" to "" (empty string) and confidence to 0.
5. Set "isAnomaly" to true ONLY if the deliverable genuinely targets that exact named publisher format (same publisher + format name) yet its Excel dimensions deviate by >2% in a way that looks like a production typo or wrong unit. Do NOT flag valid distinct formats as anomalies.`;

interface PendingMatchItem {
  index: number;
  item: ExtractedRawDeliverable;
  candidates: SpecCandidate[];
}

function isHighConfidenceFastPath(
  item: ExtractedRawDeliverable,
  candidates: SpecCandidate[]
): boolean {
  if (candidates.length === 0) return false;
  const top = candidates[0];
  const second = candidates[1];
  const marginOk = !second || top.score - second.score >= 3;
  const isAudioExact =
    item.categoryTag === "Audio" && top.spec.categoryTag === "Audio" && top.score >= 10;

  return (
    top.score >= 12 &&
    marginOk &&
    (top.pubHit || top.distinctiveFormatHit) &&
    (top.exactDimHit || isAudioExact)
  );
}

interface MatchedEntryValue {
  spec: MediaSpecRecord;
  confidence: number;
  isAnomaly?: boolean;
  anomalyReason?: string;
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

export async function runSpecMatcherAgent(params: {
  deliverables: ExtractedRawDeliverable[];
}): Promise<{
  enriched: EnrichedDeliverable[];
  missingSpecsLogged: number;
  provider?: LLMProvider;
  model?: string;
  usage?: StructuredLLMUsage;
}> {
  const deliverables = params.deliverables;
  if (deliverables.length === 0) {
    return { enriched: [], missingSpecsLogged: 0 };
  }

  const matchedMap = new Map<number, MatchedEntryValue>();

  const pending: PendingMatchItem[] = [];

  for (let i = 0; i < deliverables.length; i++) {
    const item = deliverables[i];
    const candidates = jsonSpecRepository.findCandidates({
      publisher: item.publisher,
      formatName: item.formatName,
      channelHint: item.channelHint,
      categoryTag: item.categoryTag,
      width: item.width > 0 ? item.width : undefined,
      height: item.height > 0 ? item.height : undefined,
      unit: item.width > 0 ? item.unit : undefined,
      limit: 5,
    });

    if (candidates.length === 0) continue;

    if (isHighConfidenceFastPath(item, candidates)) {
      matchedMap.set(i, {
        spec: candidates[0].spec,
        confidence: 0.96,
      });
    } else {
      pending.push({ index: i, item, candidates });
    }
  }

  let usedProvider: LLMProvider | undefined;
  let usedModel: string | undefined;
  let usedUsage: StructuredLLMUsage | undefined;

  // Batch verify ambiguous candidates in parallel with lite model (chunks of 25)
  const CHUNK_SIZE = 25;
  const chunks: PendingMatchItem[][] = [];
  for (let start = 0; start < pending.length; start += CHUNK_SIZE) {
    chunks.push(pending.slice(start, start + CHUNK_SIZE));
  }

  const chunkResults = await runWithConcurrency(chunks, 4, async (chunk) => {
    const serializedItems = chunk.map((entry) => ({
      index: entry.index,
      extracted: {
        publisher: entry.item.publisher,
        formatName: entry.item.formatName,
        channelHint: entry.item.channelHint,
        categoryTag: entry.item.categoryTag,
        dimensions:
          entry.item.width > 0 && entry.item.height > 0
            ? `${entry.item.width}x${entry.item.height} ${entry.item.unit}`
            : "missing",
      },
      candidates: entry.candidates.map((c) => ({
        id: c.spec.id,
        publisher: c.spec.publisher,
        formatName: c.spec.formatName,
        categoryTag: c.spec.categoryTag,
        dimensions:
          c.spec.width > 0 && c.spec.height > 0
            ? `${c.spec.width}x${c.spec.height} ${c.spec.unit}`
            : "non-visual",
        safeZone: c.spec.safeZone,
      })),
    }));

    const entries: Array<[number, MatchedEntryValue]> = [];
    let chunkProvider: LLMProvider | undefined;
    let chunkModel: string | undefined;
    let chunkUsage: StructuredLLMUsage | undefined;

    try {
      const res = await callStructuredLLM<RawSpecMatcherResponse>({
        systemPrompt: SYSTEM_PROMPT,
        userPrompt: `Select valid Finali Spec Hub matches for each item:\n\n${JSON.stringify(
          serializedItems,
          null,
          2
        )}`,
        schema: MATCHER_SCHEMA,
        tier: "lite",
        temperature: 0.05,
        timeoutMs: 35_000,
        thinkingBudget: 0,
        attemptTimeoutMs: 16_000,
      });

      chunkProvider = res.provider;
      chunkModel = res.model;
      chunkUsage = res.usage;

      const decisions = Array.isArray(res.data.decisions) ? res.data.decisions : [];
      for (const dec of decisions) {
        if (typeof dec.index !== "number" || !dec.matchedSpecId?.trim()) continue;
        const entry = chunk.find((c) => c.index === dec.index);
        if (!entry) continue;

        // Guard: only accept IDs actually present in that item's RAG candidate list
        const validCandidate = entry.candidates.find(
          (c) => c.spec.id === dec.matchedSpecId!.trim()
        );
        if (!validCandidate) continue;
        // Dimensions alone must never enrich an unknown publisher.
        if (!validCandidate.pubHit && !validCandidate.distinctiveFormatHit) continue;

        const conf =
          typeof dec.confidence === "number" && Number.isFinite(dec.confidence)
            ? Math.min(1, Math.max(0, dec.confidence))
            : 0.75;
        if (conf < 0.55) continue;

        entries.push([
          entry.index,
          {
            spec: validCandidate.spec,
            confidence: conf,
            isAnomaly: Boolean(dec.isAnomaly),
            anomalyReason: dec.anomalyReason?.trim() || undefined,
          },
        ]);
      }
    } catch {
      // Fallback safely: accept only strong exact-dimension candidate if available
      for (const entry of chunk) {
        const top = entry.candidates[0];
        if (top && top.exactDimHit && top.pubHit && top.score >= 10) {
          entries.push([
            entry.index,
            {
              spec: top.spec,
              confidence: 0.85,
            },
          ]);
        }
      }
    }

    return { provider: chunkProvider, model: chunkModel, usage: chunkUsage, entries };
  });

  for (const chunkRes of chunkResults) {
    if (chunkRes.provider) usedProvider = chunkRes.provider;
    if (chunkRes.model) usedModel = chunkRes.model;
    usedUsage = mergeUsage(usedUsage, chunkRes.usage);
    for (const [idx, value] of chunkRes.entries) {
      matchedMap.set(idx, value);
    }
  }

  const missingToLog: MissingSpecInput[] = [];

  const enriched: EnrichedDeliverable[] = deliverables.map((item, idx) => {
    const match = matchedMap.get(idx);
    if (!match) {
      missingToLog.push({
        publisher: item.publisher,
        formatName: item.formatName,
        categoryTag: item.categoryTag,
        dimensions:
          item.width > 0 && item.height > 0
            ? `${item.width}x${item.height}`
            : undefined,
        unit: item.width > 0 ? item.unit : undefined,
        specsUrl: item.specsUrl,
      });
      return item;
    }

    const spec = match.spec;
    const explicitNoBleed = /\b(no bleed|0\s*mm|utan utfall|inget utfall)\b/i.test(
      `${item.safeZone || ""} ${item.notes || ""}`
    );
    let anomaly: FormatAnomaly | undefined;
    if (
      match.isAnomaly &&
      item.width > 0 &&
      item.height > 0 &&
      spec.width > 0 &&
      spec.height > 0 &&
      item.unit === spec.unit
    ) {
      const wDiff = Math.abs(item.width - spec.width) / spec.width;
      const hDiff = Math.abs(item.height - spec.height) / spec.height;
      if (wDiff > 0.02 || hDiff > 0.02) {
        const standardDimensions = formatDimensionsLabel(spec.width, spec.height, spec.unit);
        anomaly = {
          message:
            match.anomalyReason ||
            `Dimensions deviate from ${spec.publisher} standard (${standardDimensions})`,
          standardDimensions,
          standardWidth: spec.width,
          standardHeight: spec.height,
          standardUnit: spec.unit,
          standardBleedMm: spec.bleedMm,
        };
      }
    }

    return {
      ...item,
      width: item.width > 0 ? item.width : spec.width,
      height: item.height > 0 ? item.height : spec.height,
      unit: item.width > 0 ? item.unit : spec.unit,
      bleedMm:
        item.bleedMm !== undefined && (item.bleedMm > 0 || explicitNoBleed)
          ? item.bleedMm
          : spec.bleedMm,
      safeMarginMm:
        item.safeMarginMm !== undefined && (item.safeMarginMm > 0 || explicitNoBleed)
          ? item.safeMarginMm
          : spec.safeMarginMm,
      safeZone: item.safeZone || spec.safeZone,
      fileType: item.fileType || spec.fileType,
      specsUrl: item.specsUrl || spec.specsUrl,
      maxFileSizeMb: item.maxFileSizeMb ?? spec.maxFileSizeMb,
      matchedSpec: spec,
      specMatchConfidence: match.confidence,
      anomaly,
    };
  });

  const missingSpecsLogged = await logMissingSpecs(missingToLog);

  return {
    enriched,
    missingSpecsLogged,
    provider: usedProvider,
    model: usedModel,
    usage: usedUsage,
  };
}
