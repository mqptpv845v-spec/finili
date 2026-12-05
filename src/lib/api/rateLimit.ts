export function getClientIp(req: {
  headers: { get(name: string): string | null };
}): string {
  // Prefer x-real-ip: on Vercel it is written by the platform and cannot be
  // overridden by the client, so it is the trustworthy source of the real IP.
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  // x-forwarded-for is a comma-separated list appended by each proxy in the
  // chain. The FIRST value is client-controlled and trivially spoofable by
  // sending your own header, so it must never be trusted. Vercel appends the
  // real client IP at the END of the list, so read the last value instead.
  const forwardedFor = req.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const parts = forwardedFor.split(",");
    const last = parts[parts.length - 1]?.trim();
    if (last) return last;
  }

  return "anonymous";
}

export function createSlidingWindowRateLimiter(options: {
  windowMs: number;
  maxRequests: number;
  maxBuckets?: number;
}): (ip: string) => boolean {
  const { windowMs, maxRequests, maxBuckets = 2000 } = options;
  const buckets = new Map<string, number[]>();

  return (ip: string): boolean => {
    const now = Date.now();
    const prev = buckets.get(ip) || [];
    const recent = prev.filter((ts) => now - ts < windowMs);
    if (recent.length >= maxRequests) {
      buckets.set(ip, recent);
      return false;
    }
    recent.push(now);
    buckets.set(ip, recent);
    if (buckets.size > maxBuckets) {
      for (const [key, stamps] of buckets.entries()) {
        if (stamps.every((ts) => now - ts >= windowMs)) {
          buckets.delete(key);
        }
      }
    }
    return true;
  };
}

export function getSharedStoreConfig(): { url: string; token: string } | null {
  const url =
    process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || "";
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || "";
  if (!url || !token) return null;
  return { url: url.replace(/\/$/, ""), token };
}

export function isSharedRateLimitConfigured(): boolean {
  return getSharedStoreConfig() !== null;
}

/**
 * Rate limiter that uses a shared Redis-compatible REST store when one is
 * configured (Upstash or Vercel KV), and falls back to the per-instance
 * in-memory limiter for local development or when the store is unreachable.
 *
 * The shared implementation uses a fixed window (INCR + PEXPIRE). It is not a
 * perfect sliding window, but it is global across serverless instances, which
 * is the property that matters for abuse and AI-budget protection.
 */
export function createSharedSlidingWindowRateLimiter(options: {
  name: string;
  windowMs: number;
  maxRequests: number;
  maxBuckets?: number;
}): (ip: string) => Promise<boolean> {
  const local = createSlidingWindowRateLimiter(options);
  const store = getSharedStoreConfig();

  if (!store) {
    return async (ip: string) => local(ip);
  }

  return async (ip: string): Promise<boolean> => {
    const windowKey = Math.floor(Date.now() / options.windowMs);
    const key = `finali:rl:${options.name}:${ip}:${windowKey}`;
    try {
      const res = await fetch(`${store.url}/pipeline`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${store.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([
          ["INCR", key],
          ["PEXPIRE", key, options.windowMs],
        ]),
        cache: "no-store",
      });
      if (!res.ok) return local(ip);
      const data = (await res.json()) as Array<{ result?: unknown }>;
      const count = Number(data?.[0]?.result ?? 0);
      if (!Number.isFinite(count)) return local(ip);
      return count <= options.maxRequests;
    } catch {
      return local(ip);
    }
  };
}

/**
 * Per-instance in-flight guard. Shared rate limits stop sustained abuse; this
 * stops one client from opening many concurrent paid AI analyses on the same
 * server instance.
 */
const activeSlots = new Map<string, number>();

export function tryAcquireSlot(key: string, limit: number): boolean {
  const current = activeSlots.get(key) ?? 0;
  if (current >= limit) return false;
  activeSlots.set(key, current + 1);
  return true;
}

export function releaseSlot(key: string): void {
  const current = activeSlots.get(key) ?? 0;
  if (current <= 1) {
    activeSlots.delete(key);
  } else {
    activeSlots.set(key, current - 1);
  }
}