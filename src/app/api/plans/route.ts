import { NextRequest, NextResponse } from "next/server";
import { BlobStorageNotConfiguredError } from "@/lib/plan/blobStorage";
import { createSharedPlan } from "@/lib/plan/planStore";
import {
  createSharedSlidingWindowRateLimiter,
  getClientIp,
} from "@/lib/api/rateLimit";
import { sanitizePlanForStorage } from "@/lib/plan/planValidation";

const checkCreatePlanRateLimit = createSharedSlidingWindowRateLimiter({
  name: "plan-create",
  windowMs: 10 * 60 * 1000,
  maxRequests: 30,
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    if (!(await checkCreatePlanRateLimit(ip))) {
      return NextResponse.json(
        { error: "Too many shared plans created from this IP. Please wait a few minutes and try again." },
        { status: 429 }
      );
    }
    const rawText = await req.text();
    if (!rawText || rawText.length > 512_000) {
      return NextResponse.json(
        { error: "Plan payload is empty or exceeds size limit." },
        { status: 413 }
      );
    }

    let body: unknown;
    try {
      body = JSON.parse(rawText);
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }

    const result = sanitizePlanForStorage(
      (body as { plan?: unknown })?.plan,
      { requireFormats: true }
    );
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    const created = await createSharedPlan(result.value);

    return NextResponse.json(
      {
        id: created.id,
        editToken: created.editToken,
        sharePath: `/p/${created.id}`,
        storageMode: created.storageMode,
        plan: created.document,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof BlobStorageNotConfiguredError) {
      console.error("[plans] Create failed:", err.message);
      return NextResponse.json(
        {
          error:
            "Sharing is not available right now. Please try again shortly.",
          reason: "storage_not_configured",
        },
        { status: 503 }
      );
    }
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to save shared plan.",
      },
      { status: 500 }
    );
  }
}