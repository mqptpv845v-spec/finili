import { NextRequest, NextResponse } from "next/server";
import { PlanPatchPayload } from "@/types/mediaPlan";
import { getSharedPlanWithHistory, updateSharedPlan } from "@/lib/plan/planStore";

// Results must never be cached: an open editor polls this for newer versions.
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };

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

    const rawText = await req.text();
    if (!rawText || rawText.length > 512_000) {
      return NextResponse.json(
        { error: "Patch payload is empty or exceeds size limit." },
        { status: 413 }
      );
    }

    const patch = JSON.parse(rawText) as PlanPatchPayload;
    const result = await updateSharedPlan(id, editToken, patch);

    if (!result.ok) {
      if (result.status === 409) {
        // Someone else saved first — hand back their version so the editor can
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
      { status: 500 }
    );
  }
}
