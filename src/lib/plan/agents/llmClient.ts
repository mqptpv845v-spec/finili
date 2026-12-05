export type LLMProvider = "gemini" | "deepseek";
export type ModelTier = "standard" | "lite";

export interface JsonSchemaNode {
  type: "OBJECT" | "ARRAY" | "STRING" | "NUMBER" | "INTEGER" | "BOOLEAN";
  description?: string;
  enum?: string[];
  required?: string[];
  properties?: Record<string, JsonSchemaNode>;
  items?: JsonSchemaNode;
}

export interface StructuredLLMRequest {
  systemPrompt: string;
  userPrompt: string;
  schema: JsonSchemaNode;
  tier?: ModelTier;
  temperature?: number;
  timeoutMs?: number;
  thinkingBudget?: number;
  attemptTimeoutMs?: number;
}

export interface StructuredLLMUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface StructuredLLMResult<T> {
  data: T;
  provider: LLMProvider;
  model: string;
  usage?: StructuredLLMUsage;
}

export function mergeUsage(
  a: StructuredLLMUsage | undefined,
  b: StructuredLLMUsage | undefined
): StructuredLLMUsage | undefined {
  if (!a) return b;
  if (!b) return a;
  const promptTokens = a.promptTokens + b.promptTokens;
  const completionTokens = a.completionTokens + b.completionTokens;
  return {
    promptTokens,
    completionTokens,
    totalTokens: promptTokens + completionTokens,
  };
}

function getProviderKey(provider: LLMProvider): string {
  if (provider === "gemini") return process.env.GEMINI_API_KEY?.trim() || "";
  return process.env.DEEPSEEK_API_KEY?.trim() || "";
}

export function getConfiguredProviders(): LLMProvider[] {
  const prefRaw = process.env.AI_PROVIDER?.trim().toLowerCase();
  const all: LLMProvider[] = ["gemini", "deepseek"];

  if (prefRaw === "gemini" || prefRaw === "deepseek") {
    const allowFallback = process.env.AI_ALLOW_FALLBACK?.trim().toLowerCase() === "true";
    const preferred: LLMProvider = prefRaw;
    const candidates: LLMProvider[] = allowFallback
      ? [preferred, ...all.filter((p) => p !== preferred)]
      : [preferred];
    return candidates.filter((p) => getProviderKey(p).length > 0);
  }

  return all.filter((p) => getProviderKey(p).length > 0);
}

export function hasConfiguredAIProvider(): boolean {
  return getConfiguredProviders().length > 0;
}

function stripJsonFences(raw: string): string {
  let trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    trimmed = trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  }
  return trimmed;
}

function formatSchemaOutline(node: JsonSchemaNode, depth = 0): string {
  if (depth > 5) return node.type.toLowerCase();
  if (node.type === "OBJECT" && node.properties) {
    const req = new Set(node.required || []);
    const fields = Object.entries(node.properties).map(([k, v]) => {
      const opt = req.has(k) ? "" : "?";
      return `${k}${opt}: ${formatSchemaOutline(v, depth + 1)}`;
    });
    return `{ ${fields.join(", ")} }`;
  }
  if (node.type === "ARRAY" && node.items) {
    return `[${formatSchemaOutline(node.items, depth + 1)}]`;
  }
  if (node.enum && node.enum.length > 0) {
    return node.enum.map((v) => `"${v}"`).join("|");
  }
  return node.type.toLowerCase();
}

type GeminiEndpointMode = "aistudio" | "vertex";

const HEALTHY_TTL_MS = 5 * 60_000;
const UNHEALTHY_5XX_TTL_MS = 2 * 60_000;
const UNHEALTHY_404_TTL_MS = 10 * 60_000;

let cachedHealthyGemini: {
  endpointMode: GeminiEndpointMode;
  model: string;
  expiresAt: number;
} | null = null;

const unhealthyGeminiModels = new Map<string, number>();

// When a model is overloaded (503) we remember the endpoint and answer from a
// known-good model first for a while. Overload says nothing about the key or
// the model name, so this is a routing hint, not a health verdict.
const UNHEALTHY_OVERLOAD_TTL_MS = 30_000;
const overloadedGeminiEndpoints = new Map<GeminiEndpointMode, number>();
// Per model name: "this specific model is busy", independent of the endpoint
// being otherwise reachable.
const overloadedGeminiModels = new Map<string, number>();

function markOverloaded(endpointMode: GeminiEndpointMode, model: string): void {
  overloadedGeminiModels.set(model, Date.now() + UNHEALTHY_OVERLOAD_TTL_MS);
  overloadedGeminiEndpoints.set(endpointMode, Date.now() + UNHEALTHY_OVERLOAD_TTL_MS);
}

function isModelOverloaded(model: string): boolean {
  const until = overloadedGeminiModels.get(model);
  if (!until) return false;
  if (Date.now() >= until) {
    overloadedGeminiModels.delete(model);
    return false;
  }
  return true;
}

function isConfiguredModel(model: string): boolean {
  return (
    model === process.env.GEMINI_MODEL?.trim() ||
    model === process.env.GEMINI_MODEL_LITE?.trim()
  );
}

function isTransientStatus(status: number): boolean {
  return status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

function isOverloaded(endpointMode: GeminiEndpointMode): boolean {
  const until = overloadedGeminiEndpoints.get(endpointMode);
  if (!until) return false;
  if (Date.now() >= until) {
    overloadedGeminiEndpoints.delete(endpointMode);
    return false;
  }
  return true;
}

function orderEndpoints(endpoints: GeminiEndpointMode[]): GeminiEndpointMode[] {
  if (endpoints.length < 2) return endpoints;
  const healthy = endpoints.filter((e) => !isOverloaded(e));
  if (healthy.length === 0 || healthy.length === endpoints.length) return endpoints;
  return [...healthy, ...endpoints.filter((e) => isOverloaded(e))];
}

function isMarkedUnhealthy(endpointMode: GeminiEndpointMode, model: string): boolean {
  const key = `${endpointMode}:${model}`;
  const until = unhealthyGeminiModels.get(key);
  if (!until) return false;
  if (Date.now() >= until) {
    unhealthyGeminiModels.delete(key);
    return false;
  }
  return true;
}

function markUnhealthy(endpointMode: GeminiEndpointMode, model: string, status: number): void {
  const ttl = status === 404 ? UNHEALTHY_404_TTL_MS : UNHEALTHY_5XX_TTL_MS;
  unhealthyGeminiModels.set(`${endpointMode}:${model}`, Date.now() + ttl);
  if (
    cachedHealthyGemini &&
    cachedHealthyGemini.endpointMode === endpointMode &&
    cachedHealthyGemini.model === model
  ) {
    cachedHealthyGemini = null;
  }
}

function getGeminiEndpoints(apiKey: string): GeminiEndpointMode[] {
  const forced = process.env.GEMINI_API_MODE?.trim().toLowerCase();
  if (forced === "vertex") return ["vertex"];
  if (forced === "aistudio") return ["aistudio"];
  if (apiKey.startsWith("AQ.")) {
    return ["aistudio", "vertex"];
  }
  return ["aistudio"];
}

function getGeminiCandidateModels(
  endpointMode: GeminiEndpointMode,
  tier: ModelTier
): string[] {
  const envStd = process.env.GEMINI_MODEL?.trim() || "";
  const envLite = process.env.GEMINI_MODEL_LITE?.trim() || "";

  const cachedMatch =
    cachedHealthyGemini &&
    cachedHealthyGemini.endpointMode === endpointMode &&
    Date.now() < cachedHealthyGemini.expiresAt
      ? cachedHealthyGemini.model
      : "";

  const rawList =
    endpointMode === "vertex"
      ? tier === "lite"
        ? [
            cachedMatch,
            envLite,
            envStd,
            "gemini-3.5-flash-lite",
            "gemini-3.8-flash",
            "gemini-3-flash-preview",
          ]
        : [
            cachedMatch,
            envStd,
            "gemini-3.8-flash",
            "gemini-3.5-flash-lite",
            "gemini-3-flash-preview",
          ]
      : tier === "lite"
      ? [
          cachedMatch,
          envLite,
          "gemini-flash-lite-latest",
          "gemini-3.5-flash-lite",
          envStd,
          "gemini-flash-latest",
          "gemini-3.8-flash",
          "gemini-3-flash-preview",
        ]
      : [
          cachedMatch,
          envStd,
          "gemini-flash-latest",
          "gemini-flash-lite-latest",
          "gemini-3.8-flash",
          "gemini-3.5-flash-lite",
          "gemini-3-flash-preview",
        ];

  const deduped: string[] = [];
  for (const item of rawList) {
    if (item && !deduped.includes(item)) {
      deduped.push(item);
    }
  }

  const healthyOnly = deduped.filter((m) => !isMarkedUnhealthy(endpointMode, m));
  return healthyOnly.length > 0 ? healthyOnly : deduped;
}

/**
 * Models that rejected `thinkingConfig` with a 400. Learned once per process so
 * the retry-without-thinking path is paid for at most once; the models we pin
 * in production are pre-seeded so a cold start never spends a failed request.
 */
const modelsWithoutThinkingConfig = new Set<string>(["gemini-3.5-flash-lite"]);

async function invokeGeminiRaw(params: {
  endpointMode: GeminiEndpointMode;
  apiKey: string;
  model: string;
  systemPrompt: string;
  userPrompt: string;
  schema: JsonSchemaNode;
  temperature: number;
  timeoutMs: number;
  thinkingBudget?: number;
  attemptTimeoutMs?: number;
}): Promise<{ text: string; status: number; usage?: StructuredLLMUsage }> {
  const endpoint =
    params.endpointMode === "vertex"
      ? `https://aiplatform.googleapis.com/v1/publishers/google/models/${encodeURIComponent(
          params.model
        )}:generateContent`
      : `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          params.model
        )}:generateContent`;

  const attemptTimeoutMs = Math.min(params.timeoutMs, params.attemptTimeoutMs ?? 14_000);
  // Thinking support is a property of the model, not of the endpoint serving it.
  const modelKey = params.model;

  const runAttempt = async (attachThinkingConfig: boolean): Promise<{ text: string; status: number; usage?: StructuredLLMUsage }> => {
    const startedAt = Date.now();
    console.info("[Finali AI] ->", params.endpointMode, params.model);

    const generationConfig: Record<string, unknown> = {
      temperature: params.temperature,
      responseMimeType: "application/json",
      responseSchema: params.schema,
    };
    if (attachThinkingConfig && params.thinkingBudget !== undefined) {
      generationConfig.thinkingConfig = { thinkingBudget: params.thinkingBudget };
    }

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": params.apiKey,
        },
        signal: AbortSignal.timeout(attemptTimeoutMs),
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: params.systemPrompt }],
          },
          contents: [
            {
              role: "user",
              parts: [{ text: params.userPrompt }],
            },
          ],
          generationConfig,
        }),
      });

      const elapsedMs = Date.now() - startedAt;

      if (!res.ok) {
        let snippet = "";
        try {
          snippet = (await res.text()).replace(/\s+/g, " ").trim().slice(0, 200);
        } catch {
          snippet = "";
        }
        console.warn(
          "[Finali AI] x",
          params.endpointMode,
          params.model,
          res.status,
          `(${elapsedMs}ms)`,
          snippet
        );
        return { text: "", status: res.status };
      }

      const payload = (await res.json()) as {
        candidates?: Array<{
          content?: {
            parts?: Array<{ text?: string }>;
          };
        }>;
        usageMetadata?: {
          promptTokenCount?: number;
          candidatesTokenCount?: number;
        };
      };

      const text = payload?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      const usage = payload?.usageMetadata
        ? (() => {
            const promptTokens = payload.usageMetadata?.promptTokenCount ?? 0;
            const completionTokens =
              payload.usageMetadata?.candidatesTokenCount ?? 0;
            return {
              promptTokens,
              completionTokens,
              totalTokens: promptTokens + completionTokens,
            } as StructuredLLMUsage;
          })()
        : undefined;
      console.info("[Finali AI] ok", params.endpointMode, params.model, `(${elapsedMs}ms)`);
      return { text, status: res.status, usage };
    } catch (err) {
      const elapsedMs = Date.now() - startedAt;
      const msg = err instanceof Error ? err.message : "network_timeout";
      console.warn(
        "[Finali AI] x",
        params.endpointMode,
        params.model,
        "504",
        `(${elapsedMs}ms)`,
        msg.slice(0, 120)
      );
      return { text: "", status: 504 };
    }
  };

  const shouldUseThinkingConfig =
    params.thinkingBudget !== undefined && !modelsWithoutThinkingConfig.has(modelKey);
  const first = await runAttempt(shouldUseThinkingConfig);
  if (first.status === 400 && shouldUseThinkingConfig) {
    modelsWithoutThinkingConfig.add(modelKey);
    return runAttempt(false);
  }
  return first;
}

async function invokeOpenAICompatRaw(params: {
  baseUrl: string;
  apiKey: string;
  model: string;
  systemPrompt: string;
  userPrompt: string;
  schema: JsonSchemaNode;
  temperature: number;
  timeoutMs: number;
}): Promise<{ text: string; status: number }> {
  const endpoint = `${params.baseUrl.replace(/\/$/, "")}/chat/completions`;
  const outline = formatSchemaOutline(params.schema);
  const fullSystemPrompt = `${params.systemPrompt}\n\nOutput strict JSON matching this schema:\n${outline}\nRespond with valid JSON only.`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${params.apiKey}`,
    },
    signal: AbortSignal.timeout(params.timeoutMs),
    body: JSON.stringify({
      model: params.model,
      temperature: params.temperature,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: fullSystemPrompt },
        { role: "user", content: params.userPrompt },
      ],
    }),
  });

  if (!res.ok) {
    let snippet = "";
    try {
      snippet = (await res.text()).replace(/\s+/g, " ").trim().slice(0, 240);
    } catch {
      snippet = "";
    }
    console.warn("[Finali AI]", params.model, res.status, snippet);
    return { text: "", status: res.status };
  }

  const payload = (await res.json()) as {
    choices?: Array<{
      message?: {
        content?: string;
      };
    }>;
  };

  const text = payload?.choices?.[0]?.message?.content || "";
  return { text, status: res.status };
}

async function callSingleProvider<T>(
  provider: LLMProvider,
  req: StructuredLLMRequest
): Promise<StructuredLLMResult<T>> {
  const apiKey = getProviderKey(provider);
  const tier = req.tier || "standard";
  const temperature = req.temperature ?? 0.1;
  const timeoutMs = req.timeoutMs ?? 45_000;

  let model = "";
  let activeEndpointMode: GeminiEndpointMode | undefined;
  const runOnce = async (
    userPrompt: string,
    overrideModel?: string
  ): Promise<{ text: string; usage?: StructuredLLMUsage }> => {
    if (provider === "gemini") {
      const endpoints = orderEndpoints(
        activeEndpointMode ? [activeEndpointMode] : getGeminiEndpoints(apiKey)
      );

      const maxDeadlineBudget = Math.max(28_000, (req.attemptTimeoutMs ?? 14_000) + 12_000);
      const deadlineAt = Date.now() + Math.min(timeoutMs, maxDeadlineBudget);
      let lastStatus = 0;
      let overloadedEndpoints = 0;
      for (const endpointMode of endpoints) {
        const candidates = overrideModel
          ? [overrideModel]
          : getGeminiCandidateModels(endpointMode, tier);

        const knownGood =
          cachedHealthyGemini?.endpointMode === endpointMode ? cachedHealthyGemini.model : "";
        const preferred = knownGood
          ? [knownGood, ...candidates.filter((m) => m !== knownGood)]
          : candidates;
        // Models that recently answered 503 go last: they are the most likely
        // to burn a 4-6 second round trip for nothing.
        const ordered = [
          ...preferred.filter((m) => !isModelOverloaded(m)),
          ...preferred.filter((m) => isModelOverloaded(m)),
        ];

        if (ordered.length === 0) continue;
        let endpointOverloaded = false;
        let sawTransient = false;
        for (const candidateModel of ordered) {
          if (Date.now() > deadlineAt) {
            throw new Error(`gemini_deadline_exceeded_${lastStatus || 504}`);
          }
          model = candidateModel;
          const res = await invokeGeminiRaw({
            endpointMode,
            apiKey,
            model: candidateModel,
            systemPrompt: req.systemPrompt,
            userPrompt,
            schema: req.schema,
            temperature,
            timeoutMs: Math.min(timeoutMs, Math.max(4_000, deadlineAt - Date.now())),
            thinkingBudget: req.thinkingBudget,
            attemptTimeoutMs: req.attemptTimeoutMs,
          });

          if (res.text) {
            activeEndpointMode = endpointMode;
            cachedHealthyGemini = {
              endpointMode,
              model: candidateModel,
              expiresAt: Date.now() + HEALTHY_TTL_MS,
            };
            unhealthyGeminiModels.delete(`${endpointMode}:${candidateModel}`);
            // A success here means the service is fine, even if the last
            // attempt merely said "busy, try later".
            overloadedGeminiEndpoints.delete(endpointMode);
            overloadedGeminiModels.delete(candidateModel);
            return { text: res.text, usage: res.usage };
          }

          // Remember it before deciding what to do with it: if a retry
          // finally succeeds, the cooldown above is cleared again.
          if (res.status === 429 || res.status === 503) {
            markOverloaded(endpointMode, candidateModel);
          }

          lastStatus = res.status;
          if (isTransientStatus(res.status)) sawTransient = true;
          // A 503 on a specific model means that model is overloaded, not
          // that the key or endpoint is wrong. Skip the rest of this model's
          // list only when nothing on this endpoint has been reachable.
          if (!cachedHealthyGemini && !isConfiguredModel(candidateModel)) {
            endpointOverloaded = true;
            break;
          }
          // 404 or transient 5xx/429: mark unhealthy briefly and immediately try next model
          if (
            res.status === 404 ||
            res.status === 429 ||
            res.status === 500 ||
            res.status === 502 ||
            res.status === 503 ||
            res.status === 504
          ) {
            markUnhealthy(endpointMode, candidateModel, res.status);
            continue;
          }
          // 401/403: break to next endpoint if another exists
          if (res.status === 401 || res.status === 403) {
            break;
          }
          throw new Error(`gemini_${endpointMode}_http_${res.status || "empty"}`);
        }

        if (endpointOverloaded && sawTransient) {
          overloadedEndpoints++;
          continue;
        }
      }

      if (overloadedEndpoints > 0 || isTransientStatus(lastStatus)) {
        throw new Error(`gemini_unavailable_${lastStatus || 503}`);
      }
      throw new Error(`gemini_http_${lastStatus || "empty"}`);
    }

    if (provider === "deepseek") {
      model = process.env.DEEPSEEK_MODEL?.trim() || "deepseek-flash";
      const baseUrl = process.env.DEEPSEEK_BASE_URL?.trim() || "https://api.deepseek.com";
      const res = await invokeOpenAICompatRaw({
        baseUrl,
        apiKey,
        model,
        systemPrompt: req.systemPrompt,
        userPrompt,
        schema: req.schema,
        temperature,
        timeoutMs,
      });
      if (!res.text) {
        throw new Error(`deepseek_http_${res.status || "empty"}`);
      }
      return { text: res.text };
    }

    throw new Error(`unsupported_provider_${provider}`);
  };

  const first = await runOnce(req.userPrompt);
  try {
    const parsed = JSON.parse(stripJsonFences(first.text)) as T;
    return { data: parsed, provider, model, usage: first.usage };
  } catch {
    // One fast JSON repair retry on the same provider/model
    const repairPrompt = `${req.userPrompt}\n\nIMPORTANT: Your previous response could not be parsed as valid JSON. Return ONLY valid JSON matching the schema, with properly escaped strings.`;
    const repaired = await runOnce(repairPrompt, model);
    const parsed = JSON.parse(stripJsonFences(repaired.text)) as T;
    return { data: parsed, provider, model, usage: repaired.usage };
  }
}

export async function callStructuredLLM<T>(
  req: StructuredLLMRequest
): Promise<StructuredLLMResult<T>> {
  const providers = getConfiguredProviders();
  if (providers.length === 0) {
    throw new Error("missing_api_key");
  }

  const errors: string[] = [];
  for (const provider of providers) {
    try {
      return await callSingleProvider<T>(provider, req);
    } catch (err) {
      errors.push(err instanceof Error ? err.message : `${provider}_failed`);
    }
  }

  throw new Error(errors.join(" | ") || "all_ai_providers_failed");
}
