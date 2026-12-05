import { NextResponse } from "next/server";
import { getConfiguredProviders } from "@/lib/plan/agents/llmClient";
import { isBlobStorageEnabled } from "@/lib/plan/blobStorage";
import { isSharedRateLimitConfigured } from "@/lib/api/rateLimit";
import { getAnalysisUsage } from "@/lib/api/usageBudget";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Deployment self-check. Reports which optional integrations are wired up so a
 * new environment can be verified without reading the Vercel dashboard. Never
 * returns secret values.
 */
export async function GET() {
  const providers = getConfiguredProviders();
  const aiConfigured = providers.length > 0;
  const blobConfigured = isBlobStorageEnabled();
  const sharedRateLimit = isSharedRateLimitConfigured();
  const usage = await getAnalysisUsage();

  return NextResponse.json(
    {
      ok: true,
      commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
      environment: process.env.VERCEL_ENV ?? "local",
      ai: {
        configured: aiConfigured,
        preferred: process.env.AI_PROVIDER?.trim() || providers[0] || null,
        providers,
        fallback: process.env.AI_ALLOW_FALLBACK?.trim().toLowerCase() === "true",
      },
      storage: {
        sharedPlans: blobConfigured ? "vercel-blob" : "local-fs",
        configured: blobConfigured,
      },
      rateLimit: {
        shared: sharedRateLimit,
      },
      usage,
    },
    { status: 200 }
  );
}
