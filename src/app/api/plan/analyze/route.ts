import { NextRequest, NextResponse } from "next/server";
import { hasConfiguredAIProvider } from "@/lib/plan/agents/llmClient";
import { runMultiAgentPlanAnalysis } from "@/lib/plan/agents/orchestrator";
import {
  createSharedSlidingWindowRateLimiter,
  getClientIp,
  releaseSlot,
  tryAcquireSlot,
} from "@/lib/api/rateLimit";
import {
  recordAnalysisTokens,
  reserveAnalysisBudget,
} from "@/lib/api/usageBudget";
import { auditSanitizedPayload } from "@/lib/plan/privacySanitizer";
import { validateSanitizedWorkbookPayload } from "@/lib/plan/planValidation";

export const runtime = "nodejs";
export const maxDuration = 60;

const checkAnalyzeRateLimit = createSharedSlidingWindowRateLimiter({
  name: "analyze",
  windowMs: 10 * 60 * 1000,
  maxRequests: 20,
});

const checkAnalyzeDailyLimit = createSharedSlidingWindowRateLimiter({
  name: "analyze-daily",
  windowMs: 24 * 60 * 60 * 1000,
  maxRequests: 100,
});

const MAX_CONCURRENT_PER_IP = 2;
const MAX_CONCURRENT_PER_INSTANCE = 8;

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  let acquiredIpSlot = false;
  let acquiredGlobalSlot = false;

  try {
    if (
      !(await checkAnalyzeRateLimit(ip)) ||
      !(await checkAnalyzeDailyLimit(ip))
    ) {
      return NextResponse.json(
        { available: false, reason: "rate_limited" },
        { status: 429 }
      );
    }

    if (!hasConfiguredAIProvider()) {
      return NextResponse.json(
        { available: false, reason: "missing_api_key" },
        { status: 200 }
      );
    }

    const rawText = await req.text();
    if (!rawText) {
      return NextResponse.json(
        { available: false, reason: "empty_payload" },
        { status: 200 }
      );
    }
    if (rawText.length > 350_000) {
      return NextResponse.json(
        { available: false, reason: "payload_too_large" },
        { status: 413 }
      );
    }

    let body: unknown;
    try {
      body = JSON.parse(rawText);
    } catch {
      return NextResponse.json(
        { available: false, reason: "invalid_json" },
        { status: 400 }
      );
    }

    const rawSanitized = (body as { sanitized?: unknown })?.sanitized;
    const rawFileName = (body as { fileName?: unknown })?.fileName;
    const validation = validateSanitizedWorkbookPayload({
      ...(typeof rawSanitized === "object" && rawSanitized !== null
        ? rawSanitized
        : {}),
      fileName:
        typeof rawFileName === "string"
          ? rawFileName
          : (rawSanitized as { fileName?: unknown } | undefined)?.fileName,
    });

    if (!validation.ok) {
      return NextResponse.json(
        { available: false, reason: "invalid_payload", message: validation.error },
        { status: 422 }
      );
    }

    const payload = validation.value;

    // The browser is not trusted to mark its own payload safe. Run the same
    // independent residual-PII/currency audit before any paid model call.
    const audit = auditSanitizedPayload(payload);
    if (!audit.safe) {
      return NextResponse.json(
        {
          available: false,
          reason: "privacy_review_required",
          details: audit.reasons,
        },
        { status: 422 }
      );
    }

    const gotIpSlot = tryAcquireSlot(
      `analyze:ip:${ip}`,
      MAX_CONCURRENT_PER_IP
    );
    const gotGlobalSlot = gotIpSlot
      ? tryAcquireSlot("analyze:instance", MAX_CONCURRENT_PER_INSTANCE)
      : false;
    if (!gotIpSlot || !gotGlobalSlot) {
      // Roll back a partially acquired pair.
      if (gotIpSlot) releaseSlot(`analyze:ip:${ip}`);
      if (gotGlobalSlot) releaseSlot("analyze:instance");
      return NextResponse.json(
        { available: false, reason: "busy" },
        { status: 429 }
      );
    }
    acquiredIpSlot = true;
    acquiredGlobalSlot = true;

    // Global budget gate. Runs after validation/audit and after concurrency
    // slots are acquired, but BEFORE the SSE stream opens, so a budget breach
    // can never let an agent spend tokens. Invalid payloads never reach this
    // point and therefore do not consume the global budget.
    const budget = await reserveAnalysisBudget(ip);
    if (!budget.allowed) {
      releaseSlot(`analyze:ip:${ip}`);
      releaseSlot("analyze:instance");
      acquiredIpSlot = false;
      acquiredGlobalSlot = false;
      return NextResponse.json(
        { available: false, reason: "budget_reached" },
        { status: 200 }
      );
    }

    const encoder = new TextEncoder();

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        let closed = false;
        const sendEvent = (data: Record<string, unknown>) => {
          if (closed) return;
          try {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
          } catch {
            closed = true;
          }
        };

        try {
          const result = await runMultiAgentPlanAnalysis({
            payload,
            onProgress: (ev) => {
              sendEvent({
                type: "progress",
                stage: ev.stage,
                title: ev.title,
                subtitle: ev.subtitle,
                progress: ev.progress,
              });
            },
          });

          // Record the actual token spend against the shared budget after the
          // run. This is a spend cap: the next reservation reads this counter.
          await recordAnalysisTokens(result.usage?.totalTokens ?? 0);

          if (!result.formats || result.formats.length === 0) {
            sendEvent({
              type: "fallback",
              available: false,
              reason: "no_formats_detected",
            });
          } else {
            sendEvent({
              type: "complete",
              available: true,
              provider: result.provider,
              model: result.model,
              clientName: result.clientName,
              campaignName: result.campaignName,
              formats: result.formats,
              deliveryNotes: result.deliveryNotes,
              agentTimingsMs: result.agentTimingsMs,
              missingSpecsLogged: result.missingSpecsLogged,
              usage: result.usage,
            });
          }
        } catch (err) {
          sendEvent({
            type: "fallback",
            available: false,
            reason: err instanceof Error ? err.message : "ai_request_failed",
          });
        } finally {
          if (acquiredIpSlot) releaseSlot(`analyze:ip:${ip}`);
          if (acquiredGlobalSlot) releaseSlot("analyze:instance");
          if (!closed) {
            closed = true;
            try {
              controller.close();
            } catch {
              // Ignore already closed stream
            }
          }
        }
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch {
    if (acquiredIpSlot) releaseSlot(`analyze:ip:${ip}`);
    if (acquiredGlobalSlot) releaseSlot("analyze:instance");
    return NextResponse.json(
      { available: false, reason: "ai_request_failed" },
      { status: 200 }
    );
  }
}