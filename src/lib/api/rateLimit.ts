import { NextRequest } from "next/server";

export function getClientIp(req: NextRequest): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    "anonymous"
  );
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
