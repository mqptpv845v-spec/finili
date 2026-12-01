"use client";

import React, { useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, FileUp, XCircle } from "lucide-react";
import {
  PreflightReport,
  PreflightTargetSpec,
  evaluateLocalPreflight,
  parsePdfPageBoxesMm,
} from "@/lib/check/localPreflight";

interface QuickPreflightCardProps {
  target: PreflightTargetSpec;
}

const STANDALONE_PRESETS: Array<{ label: string; spec: PreflightTargetSpec }> = [
  {
    label: "DN Helsida (248×372 mm)",
    spec: {
      publisher: "Dagens Nyheter",
      formatName: "Helsida 6-spalt",
      width: 248,
      height: 372,
      unit: "mm",
      bleedMm: 0,
      safeMarginMm: 5,
      colorProfile: "ISOnewspaper26v4.icc",
      fileType: "PDF/X-4",
    },
  },
  {
    label: "Eurosize (1185×1750 mm)",
    spec: {
      publisher: "JCDecaux",
      formatName: "Eurosize Classic",
      width: 1185,
      height: 1750,
      unit: "mm",
      bleedMm: 5,
      safeMarginMm: 15,
      colorProfile: "CoatedFOGRA39.icc",
      fileType: "PDF/X-4",
    },
  },
  {
    label: "Meta Story (1080×1920 px)",
    spec: {
      publisher: "Meta",
      formatName: "Instagram / Meta Story 9:16",
      width: 1080,
      height: 1920,
      unit: "px",
      fileType: "JPG, PNG, MP4",
    },
  },
];

async function readImageDimensions(file: File): Promise<{ width: number; height: number } | undefined> {
  const url = URL.createObjectURL(file);
  try {
    const dims = await new Promise<{ width: number; height: number }>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
      img.onerror = () => reject(new Error("image_decode_failed"));
      img.src = url;
    });
    return dims;
  } catch {
    return undefined;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function QuickPreflightCard({ target }: QuickPreflightCardProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedPresetIdx, setSelectedPresetIdx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [report, setReport] = useState<PreflightReport | null>(null);

  const hasExplicitTarget = Boolean(target.formatName || (target.width && target.height));
  const activeTarget = hasExplicitTarget ? target : STANDALONE_PRESETS[selectedPresetIdx].spec;

  const inspectFile = async (file: File) => {
    setIsChecking(true);
    try {
      const lower = file.name.toLowerCase();
      const isPdf = lower.endsWith(".pdf") || file.type === "application/pdf";
      const isImg =
        /\.(jpg|jpeg|png|webp|gif)$/i.test(lower) || file.type.startsWith("image/");

      if (isPdf) {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const pdf = parsePdfPageBoxesMm(bytes);
        setReport(
          evaluateLocalPreflight(
            {
              fileName: file.name,
              fileSizeBytes: file.size,
              mimeType: file.type,
              pdf,
            },
            activeTarget
          )
        );
      } else if (isImg) {
        const imageDims = await readImageDimensions(file);
        setReport(
          evaluateLocalPreflight(
            {
              fileName: file.name,
              fileSizeBytes: file.size,
              mimeType: file.type,
              imageDims,
            },
            activeTarget
          )
        );
      } else {
        setReport(
          evaluateLocalPreflight(
            {
              fileName: file.name,
              fileSizeBytes: file.size,
              mimeType: file.type,
            },
            activeTarget
          )
        );
      }
    } finally {
      setIsChecking(false);
    }
  };

  return (
    <div className="w-full bg-white border border-[#191A1C]/15 p-4 sm:p-5 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#520037] block">
            Instant browser check
          </span>
          <p className="text-[12.5px] text-[#191A1C]/75">
            Drop a finished PDF or image to verify size, bleed, and file limits locally against{" "}
            <strong className="font-semibold text-[#191A1C]">
              {activeTarget.width && activeTarget.height
                ? `${activeTarget.width} × ${activeTarget.height} ${activeTarget.unit || "mm"}`
                : activeTarget.formatName || "this spec"}
            </strong>
            .
          </p>
        </div>

        {!hasExplicitTarget && (
          <div className="flex flex-wrap items-center gap-1.5">
            {STANDALONE_PRESETS.map((preset, idx) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setSelectedPresetIdx(idx);
                  setReport(null);
                }}
                className={`px-2.5 py-1 text-[11px] font-semibold border cursor-pointer ${
                  selectedPresetIdx === idx
                    ? "bg-[#191A1C] text-white border-[#191A1C]"
                    : "bg-[#F7F7F7] text-[#191A1C]/75 border-black/10 hover:border-black/30"
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          const file = e.dataTransfer?.files?.[0];
          if (file) void inspectFile(file);
        }}
        className={`w-full border border-dashed px-4 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 cursor-pointer transition-colors ${
          isDragging
            ? "border-[#520037] bg-[#FFADEB]/20"
            : "border-black/25 bg-[#F7F7F7] hover:border-black"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.jpg,.jpeg,.png,.webp,.gif"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void inspectFile(file);
            e.target.value = "";
          }}
        />
        <div className="flex items-center gap-3 text-left">
          <FileUp className="w-5 h-5 text-[#520037] shrink-0" />
          <div>
            <span className="text-[13px] font-bold text-[#191A1C] block">
              {isChecking ? "Inspecting file..." : "Drop finished PDF or image here"}
            </span>
            <span className="text-[11.5px] text-[#191A1C]/60">
              Stays 100% in your browser — nothing is uploaded.
            </span>
          </div>
        </div>
        <span className="px-4 py-2 bg-[#191A1C] text-white text-[12px] font-semibold shrink-0">
          Choose file
        </span>
      </div>

      {report && (
        <div
          className={`border p-4 flex flex-col gap-3 ${
            report.verdict === "pass"
              ? "bg-emerald-50/70 border-emerald-700/30"
              : report.verdict === "warn"
              ? "bg-[#FFFFA8]/45 border-[#7C705A]/35"
              : "bg-[#FFADEB]/20 border-[#520037]/30"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-black/10">
            <div className="min-w-0">
              <span className="text-[13px] font-bold text-[#191A1C] block truncate">
                {report.fileName}
              </span>
              <span className="text-[11px] text-[#191A1C]/65">{report.detectedSummary}</span>
            </div>
            <span
              className={`px-2.5 py-1 text-[11px] font-bold shrink-0 ${
                report.verdict === "pass"
                  ? "bg-emerald-700 text-white"
                  : report.verdict === "warn"
                  ? "bg-[#7C705A] text-[#FFFFA8]"
                  : "bg-[#520037] text-[#FFADEB]"
              }`}
            >
              {report.verdict === "pass"
                ? "Green · Geometry matches"
                : report.verdict === "warn"
                ? "Amber · Check warnings"
                : "Red · Needs fix"}
            </span>
          </div>

          <ul className="flex flex-col gap-2 text-[12px]">
            {report.checks.map((item) => (
              <li key={item.id} className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2 min-w-0">
                  {item.status === "pass" ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  ) : item.status === "warn" ? (
                    <AlertTriangle className="w-4 h-4 text-[#7C705A] shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-4 h-4 text-[#520037] shrink-0 mt-0.5" />
                  )}
                  <div>
                    <strong className="font-semibold text-[#191A1C]">{item.label}: </strong>
                    <span className="text-[#191A1C]/80">{item.detail}</span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="text-[11px] text-[#191A1C]/55 leading-snug">
        Runs 100% locally in your browser (dimensions, 1:10 scale, bleed, aspect ratio &amp; file
        size). Deep CMYK/ICC, ink-limit, image DPI &amp; embedded font checks open in the Q2 pilot.
      </p>
    </div>
  );
}
