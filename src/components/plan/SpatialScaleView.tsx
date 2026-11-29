"use client";

import React, { useMemo, useState } from "react";
import { MediaFormatItem } from "@/types/mediaPlan";
import { Maximize2, Ruler, User, AlertTriangle } from "lucide-react";

interface SpatialScaleViewProps {
  formats: MediaFormatItem[];
  onSelectFormat: (formatId: string) => void;
}

const CATEGORY_COLORS: Record<
  string,
  { stripe: string; border: string; fill: string; text: string }
> = {
  "Social Media (SoMe)": {
    stripe: "bg-[#FFFFA8]",
    border: "border-[#7C705A]",
    fill: "bg-[#FFFFA8]/35",
    text: "text-[#7C705A]",
  },
  "Digital Display & High-Impact": {
    stripe: "bg-[#FFADEB]",
    border: "border-[#520037]",
    fill: "bg-[#FFADEB]/25",
    text: "text-[#520037]",
  },
  "Out of Home (OOH & DOOH)": {
    stripe: "bg-[#84CCEF]",
    border: "border-[#173537]",
    fill: "bg-[#84CCEF]/30",
    text: "text-[#173537]",
  },
  "Newsprint & Magazines (Print)": {
    stripe: "bg-[#191A1C]",
    border: "border-[#191A1C]",
    fill: "bg-black/[0.04]",
    text: "text-[#191A1C]",
  },
  "Other Formats": {
    stripe: "bg-black/30",
    border: "border-black/50",
    fill: "bg-black/[0.03]",
    text: "text-black/70",
  },
};

export function SpatialScaleView({ formats, onSelectFormat }: SpatialScaleViewProps) {
  const [scaleMode, setScaleMode] = useState<"true" | "compare">("true");
  const [showHumanRef, setShowHumanRef] = useState(true);

  const physicalFormats = useMemo(
    () =>
      formats
        .filter((f) => f.unit === "mm" && f.width > 0 && f.height > 0)
        .sort((a, b) => b.width * b.height - a.width * a.height),
    [formats]
  );

  const digitalFormats = useMemo(
    () =>
      formats
        .filter((f) => f.unit === "px" && f.width > 0 && f.height > 0)
        .sort((a, b) => b.width * b.height - a.width * a.height),
    [formats]
  );

  const missingDimensionFormats = useMemo(
    () => formats.filter((f) => f.width <= 0 || f.height <= 0),
    [formats]
  );

  // Compute shared px-per-mm scale factor for Physical Arena
  const pxPerMm = useMemo(() => {
    if (physicalFormats.length === 0) return 0.15;
    const maxW = Math.max(...physicalFormats.map((f) => f.width));
    const maxH = Math.max(
      ...physicalFormats.map((f) => f.height),
      showHumanRef ? 1750 : 0
    );
    const maxTargetH = 310;
    const maxTargetW = 360;
    return Math.min(maxTargetH / maxH, maxTargetW / maxW);
  }, [physicalFormats, showHumanRef]);

  // Compute shared scale factor for Digital Arena
  const digitalScale = useMemo(() => {
    if (digitalFormats.length === 0) return 0.15;
    const maxW = Math.max(...digitalFormats.map((f) => f.width));
    const maxH = Math.max(...digitalFormats.map((f) => f.height));
    const maxTargetH = 270;
    const maxTargetW = 320;
    return Math.min(maxTargetH / maxH, maxTargetW / maxW);
  }, [digitalFormats]);

  const computeCompareBox = (width: number, height: number) => {
    const maxBox = 140;
    const ratio = width / height;
    let w = maxBox;
    let h = w / ratio;
    if (h > maxBox) {
      h = maxBox;
      w = h * ratio;
    }
    return {
      drawW: Math.max(20, Math.round(w)),
      drawH: Math.max(16, Math.round(h)),
    };
  };

  const humanHeightPx = Math.round(1750 * pxPerMm);

  return (
    <div className="w-full flex flex-col gap-6">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
        <div>
          <h2 className="text-[28px] sm:text-[32px] font-bold text-black tracking-tight leading-none">
            Spatial Scale View
          </h2>
          <p className="text-[13px] text-black/70 mt-1">
            Compare physical print &amp; OOH dimensions against each other and inspect digital
            aspect ratios side by side.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-0.5 bg-black/[0.05] rounded-xs">
            <button
              type="button"
              onClick={() => setScaleMode("true")}
              className={`px-3 py-1.5 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer rounded-xs transition-all ${
                scaleMode === "true"
                  ? "bg-white text-black shadow-xs"
                  : "text-black/60 hover:text-black"
              }`}
            >
              <Ruler className="w-3.5 h-3.5" />
              <span>True scale</span>
            </button>
            <button
              type="button"
              onClick={() => setScaleMode("compare")}
              className={`px-3 py-1.5 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer rounded-xs transition-all ${
                scaleMode === "compare"
                  ? "bg-white text-black shadow-xs"
                  : "text-black/60 hover:text-black"
              }`}
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Compare proportions</span>
            </button>
          </div>

          {physicalFormats.length > 0 && scaleMode === "true" && (
            <button
              type="button"
              onClick={() => setShowHumanRef((v) => !v)}
              className={`px-3 py-1.5 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer border transition-colors ${
                showHumanRef
                  ? "bg-[#173537] text-[#84CCEF] border-[#173537]"
                  : "bg-white text-black border-black/15 hover:border-black"
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span>175 cm human ref</span>
            </button>
          )}
        </div>
      </div>

      {/* ARENA 1: Physical Print & OOH (mm) */}
      {formats.length === 0 && (
        <div className="w-full bg-[#FAFAFA] border border-black/10 p-10 flex flex-col items-center justify-center text-center gap-2">
          <h3 className="text-[16px] font-bold text-black">No formats in plan yet</h3>
          <p className="text-[12px] text-black/65">
            Upload a spreadsheet or add formats in the sidebar to compare physical and digital
            scales side by side.
          </p>
        </div>
      )}

      {physicalFormats.length > 0 && (
        <section className="w-full bg-[#173537] text-[#84CCEF] p-5 sm:p-7 flex flex-col gap-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#84CCEF]/20 pb-3">
            <div>
              <h3 className="text-[22px] sm:text-[26px] font-bold text-[#84CCEF] leading-none">
                Physical Scale · Print &amp; Out of Home (mm)
              </h3>
              <p className="text-[12px] text-[#84CCEF]/80 mt-1">
                {scaleMode === "true"
                  ? `Shared scale: 100 mm = ${(100 * pxPerMm).toFixed(1)} px on screen`
                  : "Normalized bounding box mode — inspect aspect ratios evenly"}
                {" · "}
                <span className="text-[#FFADEB]">Dashed frame = print bleed</span>
              </p>
            </div>
            <span className="text-[11px] font-bold text-[#84CCEF]/90">
              {physicalFormats.length} physical formats
            </span>
          </div>

          <div className="w-full bg-white text-black p-5 sm:p-7 overflow-x-auto">
            <div className="flex flex-wrap items-end gap-6 sm:gap-8 min-h-[220px]">
              {/* Optional 175 cm Human Reference */}
              {scaleMode === "true" && showHumanRef && (
                <div className="flex flex-col items-center gap-2 shrink-0 select-none">
                  <div
                    className="flex flex-col items-center justify-end"
                    style={{ height: `${Math.max(48, humanHeightPx)}px` }}
                    title="175 cm (1750 mm) human reference"
                  >
                    <svg
                      viewBox="0 0 60 175"
                      className="h-full w-auto text-[#173537]/70"
                      fill="currentColor"
                      aria-label="175 cm human scale reference"
                    >
                      <circle cx="30" cy="14" r="10" />
                      <path d="M18 30 C14 30 11 34 11 40 L11 86 L18 86 L18 52 L21 52 L21 168 L28 168 L28 102 L32 102 L32 168 L39 168 L39 52 L42 52 L42 86 L49 86 L49 40 C49 34 46 30 42 30 Z" />
                    </svg>
                  </div>
                  <div className="text-center">
                    <div className="text-[10px] font-bold text-[#173537]">Human ref</div>
                    <div className="text-[10px] font-mono text-black/60">175 cm</div>
                  </div>
                </div>
              )}

              {physicalFormats.map((fmt) => {
                const style = CATEGORY_COLORS[fmt.sectionCategory] || CATEGORY_COLORS["Other Formats"];
                const rawW =
                  scaleMode === "true"
                    ? Math.round(fmt.width * pxPerMm)
                    : computeCompareBox(fmt.width, fmt.height).drawW;
                const rawH =
                  scaleMode === "true"
                    ? Math.round(fmt.height * pxPerMm)
                    : computeCompareBox(fmt.width, fmt.height).drawH;

                const drawW = Math.max(12, rawW);
                const drawH = Math.max(12, rawH);
                const isClamped = rawW < 12 || rawH < 12;

                return (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => onSelectFormat(fmt.id)}
                    className="group flex flex-col items-center gap-2.5 text-left cursor-pointer shrink-0 focus:outline-none"
                    title={`${fmt.publisher} · ${fmt.formatName} (${fmt.dimensions})`}
                  >
                    <div
                      className={`relative transition-transform duration-200 group-hover:-translate-y-1 ${
                        fmt.bleedMm > 0
                          ? "p-[3px] border border-dashed border-[#520037]/50 bg-[#FFADEB]/20"
                          : ""
                      }`}
                    >
                      <div
                        className={`border ${style.border} ${style.fill} relative flex items-center justify-center overflow-hidden shadow-xs group-hover:shadow-md`}
                        style={{
                          width: `${drawW}px`,
                          height: `${drawH}px`,
                        }}
                      >
                        {drawW >= 44 && drawH >= 28 && (
                          <span className="text-[10px] font-mono font-bold text-black/80 px-1 text-center leading-tight">
                            {fmt.ratioLabel}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="max-w-[140px] text-center">
                      <div className="text-[10px] font-bold text-black/60 truncate">
                        {fmt.publisher}
                      </div>
                      <div className="text-[11px] font-bold text-black group-hover:underline truncate">
                        {fmt.formatName}
                      </div>
                      <div className="text-[10px] font-mono text-black/75">
                        {fmt.dimensions}
                        {fmt.bleedMm > 0 ? ` · +${fmt.bleedMm}mm` : ""}
                        {isClamped ? " (min)" : ""}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* ARENA 2: Digital Social, Display & DOOH (px) */}
      {digitalFormats.length > 0 && (
        <section className="w-full bg-[#520037] text-[#FFADEB] p-5 sm:p-7 flex flex-col gap-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#FFADEB]/20 pb-3">
            <div>
              <h3 className="text-[22px] sm:text-[26px] font-bold text-[#FFADEB] leading-none">
                Digital Scale · Social, Display &amp; DOOH (px)
              </h3>
              <p className="text-[12px] text-[#FFADEB]/80 mt-1">
                {scaleMode === "true"
                  ? `Shared pixel ratio: 100 px = ${(100 * digitalScale).toFixed(1)} px on screen`
                  : "Normalized bounding box mode — inspect aspect ratios evenly"}
              </p>
            </div>
            <span className="text-[11px] font-bold text-[#FFADEB]/90">
              {digitalFormats.length} digital formats
            </span>
          </div>

          <div className="w-full bg-white text-black p-5 sm:p-7 overflow-x-auto">
            <div className="flex flex-wrap items-end gap-6 sm:gap-8 min-h-[180px]">
              {digitalFormats.map((fmt) => {
                const style = CATEGORY_COLORS[fmt.sectionCategory] || CATEGORY_COLORS["Other Formats"];
                const rawW =
                  scaleMode === "true"
                    ? Math.round(fmt.width * digitalScale)
                    : computeCompareBox(fmt.width, fmt.height).drawW;
                const rawH =
                  scaleMode === "true"
                    ? Math.round(fmt.height * digitalScale)
                    : computeCompareBox(fmt.width, fmt.height).drawH;

                const drawW = Math.max(16, rawW);
                const drawH = Math.max(12, rawH);

                return (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => onSelectFormat(fmt.id)}
                    className="group flex flex-col items-center gap-2.5 text-left cursor-pointer shrink-0 focus:outline-none"
                    title={`${fmt.publisher} · ${fmt.formatName} (${fmt.dimensions})`}
                  >
                    <div
                      className={`border ${style.border} ${style.fill} relative flex items-center justify-center overflow-hidden shadow-xs group-hover:shadow-md transition-transform duration-200 group-hover:-translate-y-1`}
                      style={{
                        width: `${drawW}px`,
                        height: `${drawH}px`,
                      }}
                    >
                      {drawW >= 42 && drawH >= 24 && (
                        <span className="text-[10px] font-mono font-bold text-black/80 px-1 text-center leading-tight">
                          {fmt.ratioLabel}
                        </span>
                      )}
                    </div>

                    <div className="max-w-[140px] text-center">
                      <div className="text-[10px] font-bold text-black/60 truncate">
                        {fmt.publisher}
                      </div>
                      <div className="text-[11px] font-bold text-black group-hover:underline truncate">
                        {fmt.formatName}
                      </div>
                      <div className="text-[10px] font-mono text-black/75">
                        {fmt.dimensions}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Formats Missing Dimensions */}
      {missingDimensionFormats.length > 0 && (
        <div className="w-full bg-amber-50 border border-amber-300 p-4 flex flex-col gap-2">
          <div className="flex items-center gap-2 text-[12px] font-bold text-amber-950">
            <AlertTriangle className="w-4 h-4" />
            <span>
              {missingDimensionFormats.length} format(s) could not be scaled because dimensions are
              missing
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {missingDimensionFormats.map((fmt) => (
              <button
                key={fmt.id}
                type="button"
                onClick={() => onSelectFormat(fmt.id)}
                className="px-3 py-1.5 bg-white border border-amber-400 text-[11px] font-bold text-black hover:bg-amber-100 cursor-pointer"
              >
                {fmt.publisher} — {fmt.formatName} (Enter size →)
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
