import { NextRequest, NextResponse } from "next/server";
import { SanitizedWorkbookPayload } from "@/types/mediaPlan";
import { hasConfiguredAIProvider } from "@/lib/plan/agents/llmClient";
import { runMultiAgentPlanAnalysis } from "@/lib/plan/agents/orchestrator";

export const runtime = "nodejs";

const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX = 20;
const ipRequests = new Map<string, number[]>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const prev = ipRequests.get(ip) || [];
  const recent = prev.filter((ts) => now - ts < RATE_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX) {
    ipRequests.set(ip, recent);
    return false;
  }
  recent.push(now);
  ipRequests.set(ip, recent);
  if (ipRequests.size > 2000) {
    for (const [key, stamps] of ipRequests.entries()) {
      if (stamps.every((ts) => now - ts >= RATE_WINDOW_MS)) {
        ipRequests.delete(key);
      }
    }
  }
  return true;
}

export async function POST(req: NextRequest) {
  try {
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip")?.trim() ||
      "anonymous";

    if (!checkRateLimit(ip)) {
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

    const body = JSON.parse(rawText) as {
      fileName?: string;
      sanitized?: SanitizedWorkbookPayload;
    };

    const sanitized = body?.sanitized;
    if (!sanitized || !Array.isArray(sanitized.sheets) || sanitized.sheets.length === 0) {
      return NextResponse.json(
        { available: false, reason: "empty_payload" },
        { status: 200 }
      );
    }

    const payload: SanitizedWorkbookPayload = {
      ...sanitized,
      fileName: body.fileName || sanitized.fileName || "media-plan.xlsx",
    };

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
            });
          }
        } catch (err) {
          sendEvent({
            type: "fallback",
            available: false,
            reason: err instanceof Error ? err.message : "ai_request_failed",
          });
        } finally {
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
    return NextResponse.json(
      { available: false, reason: "ai_request_failed" },
      { status: 200 }
    );
  }
}
