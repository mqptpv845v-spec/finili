"use client";

import React from "react";
import { AlertTriangle, ExternalLink } from "lucide-react";
import { MediaFormatItem } from "@/types/mediaPlan";

export type FormatData = MediaFormatItem;

interface FormatCardItemProps {
  format: MediaFormatItem;
  isEarliestDeadline?: boolean;
  onSelect?: (id: string) => void;
}

const SECTION_STRIPES: Record<string, string> = {
  "Social Media (SoMe)": "bg-[#FFFFA8]",
  "Digital Display & High-Impact": "bg-[#FFADEB]",
  "Out of Home (OOH & DOOH)": "bg-[#84CCEF]",
  "Newsprint & Magazines (Print)": "bg-[#F5F5F5] border-b border-black/10",
  "Other Formats": "bg-black/10",
};

const SECTION_TINTS: Record<string, string> = {
  "Social Media (SoMe)": "bg-[#FFFFA8]/45 border-[#7C705A]/45",
  "Digital Display & High-Impact": "bg-[#FFADEB]/25 border-[#520037]/40",
  "Out of Home (OOH & DOOH)": "bg-[#84CCEF]/30 border-[#173537]/45",
  "Newsprint & Magazines (Print)": "bg-black/[0.04] border-black/40",
  "Other Formats": "bg-black/[0.04] border-black/30",
};

function CardSpatialPreview({ format }: { format: MediaFormatItem }) {
  const hasDims = format.width > 0 && format.height > 0;
  if (!hasDims) {
    return (
      <div className="w-full h-24 bg-[#FAFAFA] border border-black/[0.06] flex flex-col items-center justify-center gap-1 text-black/50">
        <div className="w-10 h-10 border border-dashed border-black/35 flex items-center justify-center text-[11px] font-mono font-bold">
          ?
        </div>
        <span className="text-[9.5px] font-medium">Enter dimensions</span>
      </div>
    );
  }

  const maxBoxW = 148;
  const maxBoxH = 74;
  const ratio = format.width / format.height;

  let drawW = maxBoxW;
  let drawH = drawW / ratio;
  if (drawH > maxBoxH) {
    drawH = maxBoxH;
    drawW = drawH * ratio;
  }

  // Clamp ultra-skinny banners so they remain clearly legible inside the card preview
  drawW = Math.max(18, Math.round(drawW));
  drawH = Math.max(14, Math.round(drawH));

  const tintClass = SECTION_TINTS[format.sectionCategory] || "bg-black/[0.04] border-black/40";
  const hasBleed = format.unit === "mm" && format.bleedMm > 0;

  return (
    <div className="w-full h-24 bg-[#FAFAFA] border border-black/[0.06] relative flex items-center justify-center p-2 overflow-hidden">
      <div
        className={`relative flex items-center justify-center transition-transform duration-300 group-hover:scale-[1.03] ${
          hasBleed ? "p-[3px] border border-dashed border-[#520037]/45 bg-[#FFADEB]/20" : ""
        }`}
        style={{
          width: `${drawW + (hasBleed ? 6 : 0)}px`,
          height: `${drawH + (hasBleed ? 6 : 0)}px`,
        }}
      >
        <div
          className={`w-full h-full border ${tintClass} flex items-center justify-center bg-white relative overflow-hidden`}
        >
          <span className="text-[9px] font-mono font-bold text-black/80 px-1 truncate">
            {format.ratioLabel}
          </span>
        </div>
      </div>

      {hasBleed && (
        <span className="absolute bottom-1.5 right-2 text-[9px] font-mono font-semibold text-[#520037]/80">
          +{format.bleedMm}mm bleed
        </span>
      )}
    </div>
  );
}

export function FormatCardItem({
  format,
  isEarliestDeadline = false,
  onSelect,
}: FormatCardItemProps) {
  const stripeColor = SECTION_STRIPES[format.sectionCategory] || "bg-[#F5F5F5]";
  const hasValidUrl = /^https?:\/\//i.test(format.specsUrl || "");

  return (
    <div
      id={format.id}
      onClick={() => onSelect?.(format.id)}
      className="w-full bg-white text-black flex flex-col justify-between cursor-pointer group transition-all hover:shadow-md relative overflow-hidden scroll-mt-24"
    >
      {/* 6px Top Category Stripe */}
      <div className={`w-full h-1.5 ${stripeColor} shrink-0`} />

      <div className="p-4 sm:p-5 flex flex-col justify-between gap-3.5 flex-1">
        {/* 1. Header Row */}
        <div className="flex items-center justify-between gap-2 text-[10px] font-bold text-black tracking-normal">
          <span className="truncate">{format.publisher}</span>
          <span className="shrink-0">{format.categoryTag}</span>
        </div>

        {/* 2. Format Title */}
        <h3 className="text-black font-bold text-[17px] sm:text-[18px] tracking-tight leading-tight">
          {format.formatName}
        </h3>

        {/* 3. Proportional Spatial Preview Stage */}
        <CardSpatialPreview format={format} />

        {/* 4. Structured Field Stack */}
        <div className="flex flex-col gap-2.5 text-black">
          <div className="flex flex-col gap-0.5">
            <span className="font-bold text-black text-[10px]">Dimensions</span>
            <span className="text-black font-normal text-[13px] leading-snug">
              {format.dimensions} ({format.ratioLabel})
            </span>
          </div>

          {format.parseWarning && (
            <div className="p-2 bg-amber-100 text-amber-950 flex items-center gap-1.5 text-[10px] font-semibold rounded-xs">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{format.parseWarning}</span>
            </div>
          )}

          {format.anomaly && !format.anomaly.resolved && (
            <div
              onClick={(e) => {
                e.stopPropagation();
                onSelect?.(format.id);
              }}
              className="p-2 bg-[#FFFFA8]/70 text-black flex items-center justify-between gap-2 text-[10px] rounded-xs hover:bg-[#FFFFA8] transition-colors"
              title="Click to inspect and verify dimension anomaly"
            >
              <span className="font-semibold text-black truncate">{format.anomaly.message}</span>
              <span className="font-bold text-[#7C705A] underline shrink-0">Verify</span>
            </div>
          )}

          {hasValidUrl && (
            <div className="flex flex-col gap-0.5">
              <span className="font-bold text-black text-[10px]">Specs</span>
              <a
                href={format.specsUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="text-[#0066CC] hover:text-[#004499] underline text-[13px] font-normal truncate flex items-center gap-1"
              >
                <span className="truncate">{format.specsLabel || "Publisher specs"}</span>
                <ExternalLink className="w-3.5 h-3.5 text-[#0066CC] inline shrink-0" />
              </a>
            </div>
          )}

          <div className="flex flex-col gap-0.5">
            <span className="font-bold text-black text-[10px]">Safe zone</span>
            <span className="text-black text-[13px] leading-snug font-normal">
              {format.safeZone}
            </span>
          </div>

          <div className="flex flex-col gap-0.5">
            <span className="font-bold text-black text-[10px]">File type</span>
            <span className="text-black text-[13px] font-normal leading-snug">
              {format.fileType}
            </span>
          </div>

          <div className="flex flex-col gap-0.5">
            <span className="font-bold text-black text-[10px]">Delivery</span>
            <div className="flex items-center gap-2">
              <span className="text-black text-[13px] font-normal leading-snug">
                {format.deadline}
              </span>
              {isEarliestDeadline && (
                <span className="text-[9.5px] font-bold px-1.5 py-0.5 bg-[#7C705A] text-[#FFFFA8] tracking-tight">
                  1st deliverable
                </span>
              )}
            </div>
          </div>
        </div>

        {/* 5. Footer Action */}
        <div className="pt-2 flex items-center justify-end">
          <span className="text-[10.5px] font-bold text-black group-hover:underline transition-colors">
            View details →
          </span>
        </div>
      </div>
    </div>
  );
}
