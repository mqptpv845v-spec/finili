"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, FileText, Maximize2, Ruler, User } from "lucide-react";
import { MediaFormatItem, SectionCategory } from "@/types/mediaPlan";
import { getSectionStyle } from "@/lib/plan/categoryStyles";

interface SpatialScaleViewProps {
  formats: MediaFormatItem[];
  onSelectFormat: (formatId: string) => void;
}

type ScaleFilter = "all" | "ooh" | "print" | "some" | "display" | "video";

const SCALE_FILTER_TABS: Array<{
  id: ScaleFilter;
  label: string;
  section?: SectionCategory;
}> = [
  { id: "all", label: "All" },
  { id: "ooh", label: "OOH & DOOH", section: "Out of Home (OOH & DOOH)" },
  { id: "print", label: "Print", section: "Newsprint & Magazines (Print)" },
  { id: "some", label: "SoMe", section: "Social Media (SoMe)" },
  { id: "display", label: "Display", section: "Digital Display & High-Impact" },
  { id: "video", label: "Video", section: "Video" },
];

export function SpatialScaleView({ formats, onSelectFormat }: SpatialScaleViewProps) {
  const [scaleMode, setScaleMode] = useState<"true" | "compare">("true");
  const [filter, setFilter] = useState<ScaleFilter>("all");
  const [showHumanRef, setShowHumanRef] = useState(true);
  const [showA4Ref, setShowA4Ref] = useState(false);
  const [zoomFactor, setZoomFactor] = useState<1 | 1.5 | 2>(1);

  const filteredFormats = useMemo(() => {
    if (filter === "all") return formats;
    if (filter === "ooh") {
      return formats.filter((f) => f.sectionCategory === "Out of Home (OOH & DOOH)");
    }
    if (filter === "print") {
      return formats.filter((f) => f.sectionCategory === "Newsprint & Magazines (Print)");
    }
    if (filter === "some") {
      return formats.filter((f) => f.sectionCategory === "Social Media (SoMe)");
    }
    if (filter === "video") {
      return formats.filter((f) => f.sectionCategory === "Video");
    }
    return formats.filter((f) => f.sectionCategory === "Digital Display & High-Impact");
  }, [formats, filter]);

  const physicalFormats = useMemo(
    () =>
      filteredFormats
        .filter((f) => f.unit === "mm" && f.width > 0 && f.height > 0)
        .sort((a, b) => b.width * b.height - a.width * a.height),
    [filteredFormats]
  );

  const digitalFormats = useMemo(
    () =>
      filteredFormats
        .filter((f) => f.unit === "px" && f.width > 0 && f.height > 0)
        .sort((a, b) => b.width * b.height - a.width * a.height),
    [filteredFormats]
  );

  const missingDimensionFormats = useMemo(
    () =>
      filteredFormats.filter(
        (f) => f.categoryTag !== "Audio" && (f.width <= 0 || f.height <= 0)
      ),
    [filteredFormats]
  );

  const basePxPerMm = useMemo(() => {
    if (physicalFormats.length === 0) return 0.15;
    const maxW = Math.max(...physicalFormats.map((f) => f.width), showA4Ref ? 210 : 0);
    const maxH = Math.max(
      ...physicalFormats.map((f) => f.height),
      showHumanRef ? 1750 : 0,
      showA4Ref ? 297 : 0
    );
    const maxTargetH = 300;
    const maxTargetW = 360;
    return Math.min(maxTargetH / maxH, maxTargetW / maxW);
  }, [physicalFormats, showHumanRef, showA4Ref]);

  const pxPerMm = basePxPerMm * (scaleMode === "true" ? zoomFactor : 1);

  const baseDigitalScale = useMemo(() => {
    if (digitalFormats.length === 0) return 0.15;
    const maxW = Math.max(...digitalFormats.map((f) => f.width));
    const maxH = Math.max(...digitalFormats.map((f) => f.height));
    const maxTargetH = 260;
    const maxTargetW = 320;
    return Math.min(maxTargetH / maxH, maxTargetW / maxW);
  }, [digitalFormats]);

  const digitalScale = baseDigitalScale * (scaleMode === "true" ? zoomFactor : 1);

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
  const a4W = Math.max(10, Math.round(210 * pxPerMm));
  const a4H = Math.max(14, Math.round(297 * pxPerMm));

  return (
    <div className="w-full flex flex-col gap-6">
      {/* Calm Control Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {SCALE_FILTER_TABS.filter(
            (item) =>
              item.id === "all" ||
              formats.some((f) => f.sectionCategory === item.section)
          ).map((item) => {
            const secStyle = item.section ? getSectionStyle(item.section) : null;
            const active = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`px-3 py-1.5 text-[11.5px] font-semibold cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                  active
                    ? secStyle
                      ? secStyle.activePill
                      : "bg-[#191A1C] text-white"
                    : "bg-[#F7F7F7] text-[#191A1C]/75 hover:text-[#191A1C]"
                }`}
              >
                {secStyle && (
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      active ? "bg-current" : secStyle.dot
                    }`}
                  />
                )}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-0.5 bg-[#F7F7F7] border border-black/[0.06]">
            <button
              type="button"
              onClick={() => setScaleMode("true")}
              className={`px-3 py-1.5 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                scaleMode === "true"
                  ? "bg-white text-[#191A1C] shadow-xs"
                  : "text-black/55 hover:text-black"
              }`}
            >
              <Ruler className="w-3.5 h-3.5" />
              <span>True scale</span>
            </button>
            <button
              type="button"
              onClick={() => setScaleMode("compare")}
              className={`px-3 py-1.5 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                scaleMode === "compare"
                  ? "bg-white text-[#191A1C] shadow-xs"
                  : "text-black/55 hover:text-black"
              }`}
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Compare ratios</span>
            </button>
          </div>

          {scaleMode === "true" && (
            <div className="inline-flex p-0.5 bg-[#F7F7F7] border border-black/[0.06]">
              {([1, 1.5, 2] as const).map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() => setZoomFactor(z)}
                  className={`px-2.5 py-1.5 text-[11px] font-bold cursor-pointer ${
                    zoomFactor === z
                      ? "bg-white text-[#191A1C] shadow-xs"
                      : "text-black/55 hover:text-black"
                  }`}
                >
                  {z === 1 ? "Fit" : `${z}×`}
                </button>
              ))}
            </div>
          )}

          {physicalFormats.length > 0 && scaleMode === "true" && (
            <>
              <button
                type="button"
                onClick={() => setShowHumanRef((v) => !v)}
                className={`px-3 py-1.5 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer border transition-colors ${
                  showHumanRef
                    ? "bg-[#173537] text-[#84CCEF] border-[#173537]"
                    : "bg-white text-[#191A1C] border-black/15 hover:border-black"
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>175 cm</span>
              </button>

              <button
                type="button"
                onClick={() => setShowA4Ref((v) => !v)}
                className={`px-3 py-1.5 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer border transition-colors ${
                  showA4Ref
                    ? "bg-[#191A1C] text-white border-[#191A1C]"
                    : "bg-white text-[#191A1C] border-black/15 hover:border-black"
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>A4 ref</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Physical Arena */}
      {physicalFormats.length > 0 && (
        <section className="w-full bg-[#F7F7F7] border border-black/[0.08] overflow-hidden">
          <div className="w-full h-1 bg-[#84CCEF]" />
          <div className="p-5 sm:p-7 flex flex-col gap-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 className="text-[18px] sm:text-[20px] font-bold text-[#191A1C] tracking-tight">
                  Physical Scale · Print &amp; OOH (mm)
                </h3>
                <p className="text-[12px] text-[#191A1C]/65 mt-0.5">
                  {scaleMode === "true"
                    ? `100 mm = ${(100 * pxPerMm).toFixed(1)} px on screen`
                    : "Normalized aspect-ratio comparison"}
                  {" · "}
                  <span className="text-[#520037]">Dashed border = print bleed</span>
                </p>
              </div>
              <span className="text-[11px] font-semibold text-[#191A1C]/65">
                {physicalFormats.length} formats
              </span>
            </div>

            <div className="w-full bg-white border border-black/[0.06] p-5 sm:p-7 overflow-x-auto">
              <div className="flex flex-wrap items-end gap-6 sm:gap-8 min-h-[200px]">
                {scaleMode === "true" && showHumanRef && (
                  <div className="flex flex-col items-center gap-2 shrink-0 select-none">
                    <div
                      className="flex flex-col items-center justify-end"
                      style={{ height: `${Math.max(48, humanHeightPx)}px` }}
                      title="175 cm (1750 mm) human reference"
                    >
                      <svg
                        viewBox="0 0 60 175"
                        className="h-full w-auto text-[#173537]/75"
                        fill="currentColor"
                        aria-label="175 cm human scale reference"
                      >
                        <circle cx="30" cy="14" r="10" />
                        <path d="M18 30 C14 30 11 34 11 40 L11 86 L18 86 L18 52 L21 52 L21 168 L28 168 L28 102 L32 102 L32 168 L39 168 L39 52 L42 52 L42 86 L49 86 L49 40 C49 34 46 30 42 30 Z" />
                      </svg>
                    </div>
                    <div className="text-center">
                      <div className="text-[10px] font-bold text-[#173537]">Human</div>
                      <div className="text-[10px] text-black/55">175 cm</div>
                    </div>
                  </div>
                )}

                {scaleMode === "true" && showA4Ref && (
                  <div className="flex flex-col items-center gap-2 shrink-0 select-none">
                    <div
                      className="border border-dashed border-black/45 bg-black/[0.03] flex items-center justify-center"
                      style={{ width: `${a4W}px`, height: `${a4H}px` }}
                    >
                      {a4W >= 24 && (
                        <span className="text-[9px] text-black/60">A4</span>
                      )}
                    </div>
                    <div className="text-center">
                      <div className="text-[10px] font-bold text-black/70">A4 Sheet</div>
                      <div className="text-[10px] text-black/55">210 × 297 mm</div>
                    </div>
                  </div>
                )}

                {physicalFormats.map((fmt) => {
                  const style = getSectionStyle(fmt.sectionCategory);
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
                  const bleedPadPx =
                    fmt.bleedMm > 0
                      ? Math.min(8, Math.max(2, Math.round(fmt.bleedMm * pxPerMm)))
                      : 0;

                  return (
                    <button
                      key={fmt.id}
                      type="button"
                      onClick={() => onSelectFormat(fmt.id)}
                      className="group flex flex-col items-center gap-2.5 text-left cursor-pointer shrink-0 focus:outline-none"
                    >
                      <div
                        className={`relative transition-transform duration-200 group-hover:-translate-y-1 ${
                          bleedPadPx > 0
                            ? "border border-dashed border-[#520037]/50 bg-[#FFADEB]/20"
                            : ""
                        }`}
                        style={bleedPadPx > 0 ? { padding: `${bleedPadPx}px` } : undefined}
                      >
                        <div
                          className={`border ${style.scaleBorder} ${style.scaleFill} relative flex items-center justify-center overflow-hidden shadow-xs group-hover:shadow-md`}
                          style={{ width: `${drawW}px`, height: `${drawH}px` }}
                        >
                          {drawW >= 42 && drawH >= 24 && (
                            <span className="text-[10px] font-bold text-[#191A1C]/80 px-1 text-center">
                              {fmt.ratioLabel}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="max-w-[140px] text-center">
                        <div className="text-[10px] font-semibold text-black/55 truncate">
                          {fmt.publisher}
                        </div>
                        <div className="text-[11px] font-bold text-[#191A1C] group-hover:underline truncate">
                          {fmt.formatName}
                        </div>
                        <div className="text-[10px] text-black/70">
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
          </div>
        </section>
      )}

      {/* Digital Arena */}
      {digitalFormats.length > 0 && (
        <section className="w-full bg-[#F7F7F7] border border-black/[0.08] overflow-hidden">
          <div className="w-full h-1 bg-[#FFADEB]" />
          <div className="p-5 sm:p-7 flex flex-col gap-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 className="text-[18px] sm:text-[20px] font-bold text-[#191A1C] tracking-tight">
                  Digital Scale · Social, Display, Video &amp; DOOH (px)
                </h3>
                <p className="text-[12px] text-[#191A1C]/65 mt-0.5">
                  {scaleMode === "true"
                    ? `100 px = ${(100 * digitalScale).toFixed(1)} px on screen`
                    : "Normalized aspect-ratio comparison"}
                </p>
              </div>
              <span className="text-[11px] font-semibold text-[#191A1C]/65">
                {digitalFormats.length} formats
              </span>
            </div>

            <div className="w-full bg-white border border-black/[0.06] p-5 sm:p-7 overflow-x-auto">
              <div className="flex flex-wrap items-end gap-6 sm:gap-8 min-h-[170px]">
                {digitalFormats.map((fmt) => {
                  const style = getSectionStyle(fmt.sectionCategory);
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
                    >
                      <div
                        className={`border ${style.scaleBorder} ${style.scaleFill} relative flex items-center justify-center overflow-hidden shadow-xs group-hover:shadow-md transition-transform duration-200 group-hover:-translate-y-1`}
                        style={{ width: `${drawW}px`, height: `${drawH}px` }}
                      >
                        {drawW >= 42 && drawH >= 24 && (
                          <span className="text-[10px] font-bold text-[#191A1C]/80 px-1 text-center">
                            {fmt.ratioLabel}
                          </span>
                        )}
                      </div>

                      <div className="max-w-[140px] text-center">
                        <div className="text-[10px] font-semibold text-black/55 truncate">
                          {fmt.publisher}
                        </div>
                        <div className="text-[11px] font-bold text-[#191A1C] group-hover:underline truncate">
                          {fmt.formatName}
                        </div>
                        <div className="text-[10px] text-black/70">
                          {fmt.dimensions}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Missing Dimensions */}
      {missingDimensionFormats.length > 0 && (
        <div className="w-full bg-[#FFFFA8]/60 border border-[#7C705A]/30 p-4 flex flex-col gap-2">
          <div className="flex items-center gap-2 text-[12px] font-bold text-[#191A1C]">
            <AlertTriangle className="w-4 h-4 text-[#7C705A]" />
            <span>
              {missingDimensionFormats.length} format(s) missing dimensions
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {missingDimensionFormats.map((fmt) => (
              <button
                key={fmt.id}
                type="button"
                onClick={() => onSelectFormat(fmt.id)}
                className="px-3 py-1.5 bg-white border border-black/15 text-[11px] font-bold text-[#191A1C] hover:border-black cursor-pointer"
              >
                {fmt.publisher} — {fmt.formatName} →
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
