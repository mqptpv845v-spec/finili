import { NextRequest, NextResponse } from "next/server";
import { SanitizedSheet, SanitizedWorkbookPayload } from "@/types/mediaPlan";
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

function parseSerializedTextToPayload(
  fileName: string,
  text: string
): SanitizedWorkbookPayload {
  const sheets: SanitizedSheet[] = [];
  let current: SanitizedSheet | null = null;

  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    if (!line || line === "---" || line.startsWith("FILE:")) continue;

    const sheetMatch = line.match(/^===\s*SHEET:\s*(.+?)\s*===$/);
    if (sheetMatch) {
      current = { name: sheetMatch[1], rows: [], rowNumbers: [] };
      sheets.push(current);
      continue;
    }

    const rowMatch = line.match(/^(?:R|Row\s+)(\d+):\s*(.*)$/);
    if (rowMatch) {
      if (!current) {
        current = { name: "Sheet1", rows: [], rowNumbers: [] };
        sheets.push(current);
      }
      current.rows.push(rowMatch[2].split(" | ").map((c) => c.trim()));
      current.rowNumbers!.push(Number(rowMatch[1]));
    }
  }

  return {
    fileName,
    sheets,
    privacyReport: {
      strippedColumns: [],
      redactedCellsCount: 0,
      droppedFinancialRows: 0,
      sheetsIncluded: sheets.map((s) => s.name),
    },
  };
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

    const rawBody = await req.text();
    if (!rawBody) {
      return NextResponse.json(
        { available: false, reason: "empty_payload" },
        { status: 200 }
      );
    }

    if (rawBody.length > 350_000) {
      return NextResponse.json(
        { available: false, reason: "payload_too_large" },
        { status: 413 }
      );
    }

    const body = JSON.parse(rawBody) as {
      fileName?: string;
      sanitizedText?: string;
      sanitized?: SanitizedWorkbookPayload;
    };

    const fileName = body.fileName || body.sanitized?.fileName || "media-plan.xlsx";
    const payload: SanitizedWorkbookPayload =
      body.sanitized && Array.isArray(body.sanitized.sheets) && body.sanitized.sheets.length > 0
        ? { ...body.sanitized, fileName }
        : parseSerializedTextToPayload(fileName, (body.sanitizedText || "").trim());

    if (payload.sheets.length === 0) {
      return NextResponse.json(
        { available: false, reason: "empty_payload" },
        { status: 200 }
      );
    }

    const result = await runMultiAgentPlanAnalysis({ payload });

    return NextResponse.json(
      {
        available: true,
        provider: result.provider,
        model: result.model,
        clientName: result.clientName,
        campaignName: result.campaignName,
        formats: result.formats,
        deliveryNotes: result.deliveryNotes,
        agentTimingsMs: result.agentTimingsMs,
        missingSpecsLogged: result.missingSpecsLogged,
      },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        available: false,
        reason: err instanceof Error ? err.message : "ai_request_failed",
      },
      { status: 200 }
    );
  }
}
