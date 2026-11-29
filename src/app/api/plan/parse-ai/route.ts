import { NextRequest, NextResponse } from "next/server";
import {
  DimensionUnit,
  MediaFormatItem,
  computeAspectRatio,
  formatDimensionsLabel,
} from "@/types/mediaPlan";
import {
  classifyFormat,
  inferDefaultBleedMm,
  inferDefaultSafeMarginMm,
  matchPublisherSpec,
} from "@/lib/plan/specDatabase";
import { parseDeadlineValue } from "@/lib/plan/excelParser";

interface RawAIFormat {
  publisher?: string;
  formatName?: string;
  channelHint?: string;
  width?: number;
  height?: number;
  unit?: string;
  bleedMm?: number;
  safeMarginMm?: number;
  deadlineIso?: string;
  deadlineLabel?: string;
  safeZone?: string;
  fileType?: string;
  specsUrl?: string;
  notes?: string;
}

interface RawAIOutput {
  clientName?: string;
  campaignName?: string;
  formats?: RawAIFormat[];
}

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    clientName: { type: "STRING" },
    campaignName: { type: "STRING" },
    formats: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          publisher: { type: "STRING" },
          formatName: { type: "STRING" },
          channelHint: { type: "STRING" },
          width: { type: "NUMBER" },
          height: { type: "NUMBER" },
          unit: { type: "STRING", enum: ["mm", "px"] },
          bleedMm: { type: "NUMBER" },
          safeMarginMm: { type: "NUMBER" },
          deadlineIso: { type: "STRING" },
          deadlineLabel: { type: "STRING" },
          safeZone: { type: "STRING" },
          fileType: { type: "STRING" },
          specsUrl: { type: "STRING" },
          notes: { type: "STRING" },
        },
        required: ["publisher", "formatName", "width", "height", "unit"],
      },
    },
  },
  required: ["formats"],
};

const SYSTEM_INSTRUCTION = `You extract structured advertising production format specifications from sanitized European and Nordic agency media plans (Swedish, English, German).
Rules:
1. Each row representing a creative deliverable / placement becomes one object in "formats".
2. Ignore summary rows, blank separator rows, and redacted "[COST REDACTED]" markers.
3. Always convert physical units (cm, m, inches) into millimeters ("mm"): e.g. 70x100 cm -> width 700, height 1000, unit "mm". Digital banners, social, and DOOH screens use pixels ("px").
4. If dimensions are omitted for a well-known standard format (like "Eurosize", "Meta Story", "A4"), supply the standard width/height/unit. If truly unknown, set width=0 and height=0.
5. Normalize deadlines to YYYY-MM-DD in "deadlineIso" when a date is present, and concise English "deadlineLabel" (e.g. "17 Sep" or "TBD").
6. Keep all output labels in concise English.`;

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        { available: false, reason: "missing_api_key" },
        { status: 200 }
      );
    }

    const body = (await req.json()) as {
      fileName?: string;
      sanitizedText?: string;
    };

    const sanitizedText = (body?.sanitizedText || "").trim();
    if (!sanitizedText) {
      return NextResponse.json(
        { available: false, reason: "empty_payload" },
        { status: 200 }
      );
    }

    const cappedText = sanitizedText.slice(0, 60000);
    const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash-lite";
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const upstreamRes = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: SYSTEM_INSTRUCTION }],
        },
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `Extract the media plan formats from this sanitized spreadsheet (${
                  body.fileName || "media-plan.xlsx"
                }):\n\n${cappedText}`,
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
          responseSchema: RESPONSE_SCHEMA,
        },
      }),
    });

    if (!upstreamRes.ok) {
      return NextResponse.json(
        { available: false, reason: `upstream_${upstreamRes.status}` },
        { status: 200 }
      );
    }

    const payload = (await upstreamRes.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string }>;
        };
      }>;
    };

    const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return NextResponse.json(
        { available: false, reason: "empty_ai_response" },
        { status: 200 }
      );
    }

    let parsed: RawAIOutput;
    try {
      parsed = JSON.parse(rawText) as RawAIOutput;
    } catch {
      return NextResponse.json(
        { available: false, reason: "ai_json_parse_error" },
        { status: 200 }
      );
    }

    const rawFormats = Array.isArray(parsed.formats) ? parsed.formats.slice(0, 300) : [];
    const formats: MediaFormatItem[] = rawFormats.map((item, idx) => {
      const publisher = (item.publisher || "Media Partner").trim();
      const formatName = (item.formatName || `Placement ${idx + 1}`).trim();
      const rawUnit: DimensionUnit = item.unit === "px" ? "px" : "mm";
      const rawW = Number.isFinite(Number(item.width)) ? Math.max(0, Number(item.width)) : 0;
      const rawH = Number.isFinite(Number(item.height)) ? Math.max(0, Number(item.height)) : 0;

      const { spec, anomaly } = matchPublisherSpec({
        publisher,
        formatName,
        channelHint: item.channelHint,
        width: rawW > 0 ? rawW : undefined,
        height: rawH > 0 ? rawH : undefined,
        unit: rawW > 0 ? rawUnit : undefined,
      });

      const width = rawW > 0 ? rawW : spec?.width ?? 0;
      const height = rawH > 0 ? rawH : spec?.height ?? 0;
      const unit: DimensionUnit = rawW > 0 ? rawUnit : spec?.unit ?? rawUnit;

      const classification = spec
        ? { categoryTag: spec.categoryTag, sectionCategory: spec.sectionCategory }
        : classifyFormat({
            publisher,
            formatName,
            channelHint: item.channelHint,
            fileType: item.fileType,
            unit,
            width,
            height,
          });

      const bleedMm =
        unit === "px"
          ? 0
          : typeof item.bleedMm === "number" && Number.isFinite(item.bleedMm)
          ? Math.max(0, item.bleedMm)
          : spec
          ? spec.bleedMm
          : inferDefaultBleedMm(unit, classification.sectionCategory, item.safeZone);

      const safeMarginMm =
        unit === "px"
          ? 0
          : typeof item.safeMarginMm === "number" && Number.isFinite(item.safeMarginMm)
          ? Math.max(0, item.safeMarginMm)
          : spec?.safeMarginMm ??
            inferDefaultSafeMarginMm(unit, classification.sectionCategory, item.safeZone);

      const parsedDeadline = parseDeadlineValue(item.deadlineIso || item.deadlineLabel || "");
      const { widthRatio, heightRatio, ratioLabel } = computeAspectRatio(width, height);
      const dimensions = formatDimensionsLabel(width, height, unit);

      const specsUrl =
        item.specsUrl && /^https?:\/\//i.test(item.specsUrl)
          ? item.specsUrl
          : spec?.specsUrl || "";

      const specsLabel =
        item.specsUrl && /^https?:\/\//i.test(item.specsUrl)
          ? item.specsUrl.replace(/^https?:\/\/(www\.)?/i, "").split("/")[0] || "Publisher specs"
          : spec?.specsLabel || "";

      const safeZone =
        item.safeZone?.trim() ||
        spec?.safeZone ||
        (unit === "mm"
          ? bleedMm > 0
            ? `+${bleedMm} mm bleed / ${safeMarginMm} mm text margin`
            : `Type area ${safeMarginMm} mm from trim · No bleed`
          : "Full canvas");

      const fileType =
        item.fileType?.trim() ||
        spec?.fileType ||
        (unit === "mm" ? "PDF/X-4 (CMYK 300 dpi)" : "HTML5, JPG, PNG, MP4");

      return {
        id: `ai-fmt-${idx + 1}`,
        publisher,
        formatName,
        categoryTag: classification.categoryTag,
        sectionCategory: classification.sectionCategory,
        width,
        height,
        unit,
        bleedMm,
        safeMarginMm,
        dimensions,
        widthRatio,
        heightRatio,
        ratioLabel,
        deadline:
          parsedDeadline.label !== "TBD"
            ? parsedDeadline.label
            : item.deadlineLabel?.trim() || "TBD",
        deadlineIso: parsedDeadline.iso,
        safeZone,
        fileType,
        colorProfile: spec?.colorProfile || (unit === "mm" ? "CoatedFOGRA39.icc" : "sRGB"),
        specsLabel,
        specsUrl,
        notes: item.notes?.trim() || undefined,
        matchedSpecId: spec?.id,
        parseWarning:
          width <= 0 || height <= 0 ? "Dimensions not detected — click to enter" : undefined,
        anomaly,
      };
    });

    return NextResponse.json(
      {
        available: true,
        model,
        clientName: parsed.clientName?.trim() || undefined,
        campaignName: parsed.campaignName?.trim() || undefined,
        formats,
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { available: false, reason: "ai_request_failed" },
      { status: 200 }
    );
  }
}
