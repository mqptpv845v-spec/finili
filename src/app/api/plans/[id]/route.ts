import { NextRequest, NextResponse } from "next/server";
import { getSharedPlanWithHistory, updateSharedPlan } from "@/lib/plan/planStore";
import { sanitizePlanPatchPayload } from "@/lib/plan/planValidation";
import {
  createSharedSlidingWindowRateLimiter,
  getClientIp,
} from "@/lib/api/rateLimit";

// Results must never be cached: an open editor polls this for newer versions.
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };

const checkPatchRateLimit = createSharedSlidingWindowRateLimiter({
  name: "plan-patch",
  windowMs: 10 * 60 * 1000,
  maxRequests: 120,
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const stored = await getSharedPlanWithHistory(id);

  if (!stored) {
    return NextResponse.json({ error: "Plan not found" }, { status: 404, headers: NO_STORE });
  }

  return NextResponse.json(
    { plan: stored.plan, edits: stored.edits },
    { status: 200, headers: NO_STORE }
  );
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const editToken = req.headers.get("x-plan-edit-token")?.trim() || "";

    const ip = getClientIp(req);
    if (!(await checkPatchRateLimit(ip))) {
      return NextResponse.json(
        { error: "Too many save attempts. Please wait a moment." },
        { status: 429, headers: NO_STORE }
      );
    }

    const rawText = await req.text();
    if (!rawText || rawText.length > 512_000) {
      return NextResponse.json(
        { error: "Patch payload is empty or exceeds size limit." },
        { status: 413, headers: NO_STORE }
      );
    }

    let rawPatch: unknown;
    try {
      rawPatch = JSON.parse(rawText);
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON payload." },
        { status: 400, headers: NO_STORE }
      );
    }

    const validation = sanitizePlanPatchPayload(rawPatch);
    if (!validation.ok) {
      return NextResponse.json(
        { error: validation.error },
        { status: 400, headers: NO_STORE }
      );
    }

    const result = await updateSharedPlan(id, editToken, validation.value);

    if (!result.ok) {
      if (result.status === 409) {
        // Someone else saved first -- hand back their version so the editor can
        // show what they would be overwriting.
        return NextResponse.json(
          {
            error: result.error,
            conflict: true,
            plan: result.latest ?? null,
          },
          { status: 409, headers: NO_STORE }
        );
      }
      return NextResponse.json(
        { error: result.error },
        { status: result.status, headers: NO_STORE }
      );
    }

    const stored = await getSharedPlanWithHistory(id);
    return NextResponse.json(
      { plan: result.document, edits: stored?.edits ?? [{ at: result.document.updatedAt, version: result.document.version }] },
      { status: 200, headers: NO_STORE }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update plan." },
      { status: 500, headers: NO_STORE }
    );
  }
}