import { NextRequest, NextResponse } from "next/server";
import { MediaPlanDocument } from "@/types/mediaPlan";
import { createSharedPlan } from "@/lib/plan/planStore";
import { createSlidingWindowRateLimiter, getClientIp } from "@/lib/api/rateLimit";

const checkCreatePlanRateLimit = createSlidingWindowRateLimiter({
  windowMs: 10 * 60 * 1000,
  maxRequests: 30,
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    if (!checkCreatePlanRateLimit(ip)) {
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

    const body = JSON.parse(rawText) as { plan?: MediaPlanDocument };
    const plan = body?.plan;

    if (!plan || !Array.isArray(plan.formats) || plan.formats.length === 0) {
      return NextResponse.json(
        { error: "A valid plan with at least one format is required." },
        { status: 400 }
      );
    }

    if (plan.formats.length > 500) {
      return NextResponse.json(
        { error: "Plans are limited to 500 formats." },
        { status: 400 }
      );
    }

    const sanitizedPlan: MediaPlanDocument = {
      ...plan,
      clientName: (plan.clientName || "Client").trim().slice(0, 120),
      campaignName: (plan.campaignName || "Media Campaign").trim().slice(0, 160),
      formats: plan.formats.slice(0, 500),
    };

    const created = await createSharedPlan(sanitizedPlan);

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
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to save shared plan.",
      },
      { status: 500 }
    );
  }
}
