import { getSharedStoreConfig } from "@/lib/api/rateLimit";

export interface AnalysisBudgetLimits {
  perIp10Min: number;
  perIpDay: number;
  hour: number;
  day: number;
  tokensPerDay: number;
}

export const DEFAULT_ANALYZE_BUDGET_LIMITS: AnalysisBudgetLimits = {
  perIp10Min: 20,
  perIpDay: 60,
  hour: 60,
  day: 300,
  tokensPerDay: 5_000_000,
};

export interface AnalysisBudgetSnapshot {
  perIp10Min: number;
  perIpDay: number;
  hour: number;
  day: number;
  tokens: number;
  limits: AnalysisBudgetLimits;
}

export interface AnalysisBudgetResult {
  allowed: boolean;
  reason: "budget_reached" | null;
  snapshot: AnalysisBudgetSnapshot;
}

export interface AnalysisUsage {
  analysesToday: number;
  tokensToday: number;
  limits: AnalysisBudgetLimits;
}

function readEnvInt(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? Math.floor(value) : fallback;
}

export function getAnalysisBudgetLimits(): AnalysisBudgetLimits {
  return {
    perIp10Min: readEnvInt(
      "ANALYZE_MAX_PER_IP_10MIN",
      DEFAULT_ANALYZE_BUDGET_LIMITS.perIp10Min
    ),
    perIpDay: readEnvInt(
      "ANALYZE_MAX_PER_IP_DAY",
      DEFAULT_ANALYZE_BUDGET_LIMITS.perIpDay
    ),
    hour: readEnvInt("ANALYZE_MAX_PER_HOUR", DEFAULT_ANALYZE_BUDGET_LIMITS.hour),
    day: readEnvInt("ANALYZE_MAX_PER_DAY", DEFAULT_ANALYZE_BUDGET_LIMITS.day),
    tokensPerDay: readEnvInt(
      "ANALYZE_MAX_TOKENS_PER_DAY",
      DEFAULT_ANALYZE_BUDGET_LIMITS.tokensPerDay
    ),
  };
}

const TEN_MIN_MS = 10 * 60_000;
const HOUR_MS = 60 * 60_000;
const DAY_MS = 24 * 60 * 60_000;

function utcDayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function epochBucket(date: Date, windowMs: number): number {
  return Math.floor(date.getTime() / windowMs);
}

function safeIpKey(ip: string): string {
  // Keep the IP readable but encode characters (notably ":" and "%") so they
  // cannot collide with the key's own delimiters.
  return encodeURIComponent(ip);
}

interface BudgetKeys {
  ip10: string;
  ipDay: string;
  hour: string;
  day: string;
  tokens: string;
}

function budgetKeys(ip: string, now: Date): BudgetKeys {
  const day = utcDayKey(now);
  const ipKey = safeIpKey(ip);
  return {
    ip10: `finali:budget:analyze:ip10:${ipKey}:${epochBucket(now, TEN_MIN_MS)}`,
    ipDay: `finali:budget:analyze:ipday:${ipKey}:${day}`,
    hour: `finali:budget:analyze:hour:${epochBucket(now, HOUR_MS)}`,
    day: `finali:budget:analyze:day:${day}`,
    tokens: `finali:budget:analyze:tokens:${day}`,
  };
}

// In-memory fallback for local development and as a last-resort when the
// shared store is unreachable. Fixed windows mirror the shared INCR + PEXPIRE
// behaviour so behaviour stays consistent across both paths.
interface MemoryCounter {
  count: number;
  expiresAt: number;
}

const memoryCounters = new Map<string, MemoryCounter>();

function incrMemory(key: string, ttlMs: number): number {
  const now = Date.now();
  const existing = memoryCounters.get(key);
  if (!existing || existing.expiresAt <= now) {
    memoryCounters.set(key, { count: 1, expiresAt: now + ttlMs });
    return 1;
  }
  existing.count += 1;
  return existing.count;
}

function incrByMemory(key: string, amount: number, ttlMs: number): number {
  const now = Date.now();
  const existing = memoryCounters.get(key);
  if (!existing || existing.expiresAt <= now) {
    memoryCounters.set(key, { count: amount, expiresAt: now + ttlMs });
    return amount;
  }
  existing.count += amount;
  return existing.count;
}

function getMemory(key: string): number {
  const existing = memoryCounters.get(key);
  if (!existing || existing.expiresAt <= Date.now()) return 0;
  return existing.count;
}

let warnedNoStore = false;

function warnOnceNoStore(): void {
  if (warnedNoStore) return;
  warnedNoStore = true;
  console.warn(
    "[Finali budget] No shared Redis store configured; usage budget is per-instance (in-memory) and not global."
  );
}

interface SharedStore {
  url: string;
  token: string;
}

async function runRedisPipeline(
  store: SharedStore,
  commands: Array<Array<string | number>>
): Promise<Array<{ result?: unknown }>> {
  const res = await fetch(`${store.url}/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${store.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(commands),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`redis_pipeline_${res.status}`);
  return (await res.json()) as Array<{ result?: unknown }>;
}

function toCount(value: unknown): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function evaluate(
  ip10: number,
  ipDay: number,
  hour: number,
  day: number,
  tokens: number,
  limits: AnalysisBudgetLimits
): AnalysisBudgetResult {
  const snapshot: AnalysisBudgetSnapshot = {
    perIp10Min: ip10,
    perIpDay: ipDay,
    hour,
    day,
    tokens,
    limits,
  };
  const allowed =
    ip10 <= limits.perIp10Min &&
    ipDay <= limits.perIpDay &&
    hour <= limits.hour &&
    day <= limits.day &&
    tokens < limits.tokensPerDay;
  return { allowed, reason: allowed ? null : "budget_reached", snapshot };
}

function reserveInMemory(ip: string, limits: AnalysisBudgetLimits): AnalysisBudgetResult {
  const keys = budgetKeys(ip, new Date());
  return evaluate(
    incrMemory(keys.ip10, TEN_MIN_MS),
    incrMemory(keys.ipDay, DAY_MS),
    incrMemory(keys.hour, HOUR_MS),
    incrMemory(keys.day, DAY_MS),
    getMemory(keys.tokens),
    limits
  );
}

/**
 * Reserves one analysis slot against the global (and per-IP) budget before any
 * paid model call is allowed to start. Called from the analyze route before the
 * SSE stream opens so a budget breach can never let an agent spend tokens.
 */
export async function reserveAnalysisBudget(
  ip: string
): Promise<AnalysisBudgetResult> {
  const limits = getAnalysisBudgetLimits();
  const store = getSharedStoreConfig();

  if (!store) {
    warnOnceNoStore();
    return reserveInMemory(ip, limits);
  }

  const now = new Date();
  const keys = budgetKeys(ip, now);

  try {
    const data = await runRedisPipeline(store, [
      ["INCR", keys.ip10],
      ["PEXPIRE", keys.ip10, TEN_MIN_MS],
      ["INCR", keys.ipDay],
      ["PEXPIRE", keys.ipDay, DAY_MS],
      ["INCR", keys.hour],
      ["PEXPIRE", keys.hour, HOUR_MS],
      ["INCR", keys.day],
      ["PEXPIRE", keys.day, DAY_MS],
      ["GET", keys.tokens],
    ]);

    return evaluate(
      toCount(data[0]?.result),
      toCount(data[2]?.result),
      toCount(data[4]?.result),
      toCount(data[6]?.result),
      toCount(data[8]?.result),
      limits
    );
  } catch (err) {
    console.warn(
      "[Finali budget] Shared store unavailable; using in-memory fallback.",
      err instanceof Error ? err.message : "unknown_error"
    );
    return reserveInMemory(ip, limits);
  }
}

/**
 * Records actual token spend after an analysis has completed. The spend cap is
 * enforced reactively: the next reservation reads this counter and refuses new
 * work once the daily token budget is exhausted.
 */
export async function recordAnalysisTokens(tokens: number): Promise<number> {
  if (!tokens || tokens <= 0) return 0;

  const rounded = Math.round(tokens);
  const key = `finali:budget:analyze:tokens:${utcDayKey(new Date())}`;
  const store = getSharedStoreConfig();

  if (!store) {
    return incrByMemory(key, rounded, DAY_MS);
  }

  try {
    const data = await runRedisPipeline(store, [
      ["INCRBY", key, rounded],
      ["PEXPIRE", key, DAY_MS],
    ]);
    return toCount(data[0]?.result);
  } catch (err) {
    console.warn(
      "[Finali budget] Token recording fell back to in-memory.",
      err instanceof Error ? err.message : "unknown_error"
    );
    return incrByMemory(key, rounded, DAY_MS);
  }
}

/**
 * Read-only usage snapshot for /api/health. Returns null when no shared store
 * is configured (or the store is unreachable) rather than throwing.
 */
export async function getAnalysisUsage(): Promise<AnalysisUsage | null> {
  const store = getSharedStoreConfig();
  if (!store) return null;

  const day = utcDayKey(new Date());
  try {
    const data = await runRedisPipeline(store, [
      ["GET", `finali:budget:analyze:day:${day}`],
      ["GET", `finali:budget:analyze:tokens:${day}`],
    ]);
    return {
      analysesToday: toCount(data[0]?.result),
      tokensToday: toCount(data[1]?.result),
      limits: getAnalysisBudgetLimits(),
    };
  } catch {
    return null;
  }
}
