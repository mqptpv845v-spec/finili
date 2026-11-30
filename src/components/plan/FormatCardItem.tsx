"use client";

import React, { useState } from "react";
import { AlertTriangle, Check, FileDown, Film, Volume2 } from "lucide-react";
import { MediaFormatItem } from "@/types/mediaPlan";
import { isIdmlEligible } from "@/lib/plan/idmlGenerator";
import { idmlTemplateSummary, idmlTemplateSpec } from "@/lib/plan/formatHelpers";
import { getSectionStyle, getTagBadgeStyle } from "@/lib/plan/categoryStyles";

interface FormatCardItemProps {
  format: MediaFormatItem;
  groupCount?: number;
  onSelect?: (id: string) => void;
  onDownloadIdml?: (format: MediaFormatItem) => void;
  /** Opens the detail drawer on the InDesign template details. */
  onOpenTemplate?: (id: string) => void;
}

function CardSpatialPreview({ format }: { format: MediaFormatItem }) {
  if (format.categoryTag === "Audio") {
    return (
      <div className="w-full h-24 bg-[#A7F3CF]/25 border border-[#149B63]/30 flex flex-col items-center justify-center gap-1.5 text-[#0E3B2A]">
        <div className="w-10 h-10 bg-white border border-[#149B63]/35 flex items-center justify-center">
          <Volume2 className="w-4 h-4" />
        </div>
        <span className="text-[10px] font-semibold text-[#0E3B2A]">
          {format.durationSec ? `Audio · ${format.durationSec}s` : "Audio deliverable"}
        </span>
      </div>
    );
  }

  const hasDims = format.width > 0 && format.height > 0;
  if (!hasDims) {
    if (format.categoryTag === "Video") {
      return (
        <div className="w-full h-24 bg-[#FFC8B4]/25 border border-[#C94420]/30 flex flex-col items-center justify-center gap-1.5 text-[#5C1C0C]">
          <div className="w-10 h-10 bg-white border border-[#C94420]/35 flex items-center justify-center">
            <Film className="w-4 h-4" />
          </div>
          <span className="text-[10px] font-semibold text-[#5C1C0C]">
            {format.durationSec ? `Video · ${format.durationSec}s` : "Video · size missing"}
          </span>
        </div>
      );
    }

    return (
      <div className="w-full h-24 bg-[#F7F7F7] border border-black/[0.06] flex flex-col items-center justify-center gap-1 text-black/45">
        <div className="w-9 h-9 border border-dashed border-black/30 flex items-center justify-center text-[11px] font-bold">
          ?
        </div>
        <span className="text-[10px] font-medium">Size missing</span>
      </div>
    );
  }

  const maxBoxW = 152;
  const maxBoxH = 72;
  const ratio = format.width / format.height;

  let drawW = maxBoxW;
  let drawH = drawW / ratio;
  if (drawH > maxBoxH) {
    drawH = maxBoxH;
    drawW = drawH * ratio;
  }

  drawW = Math.max(18, Math.round(drawW));
  drawH = Math.max(14, Math.round(drawH));

  const tintClass = getSectionStyle(format.sectionCategory).cardTint;
  const hasBleed = format.unit === "mm" && format.bleedMm > 0;

  return (
    <div className="w-full h-24 bg-[#F7F7F7] border border-black/[0.05] relative flex items-center justify-center p-2 overflow-hidden">
      <div
        className={`relative flex items-center justify-center transition-transform duration-300 group-hover:scale-[1.03] ${
          hasBleed ? "p-[3px] border border-dashed border-[#520037]/45 bg-[#FFADEB]/15" : ""
        }`}
        style={{
          width: `${drawW + (hasBleed ? 6 : 0)}px`,
          height: `${drawH + (hasBleed ? 6 : 0)}px`,
        }}
      >
        <div
          className={`w-full h-full border ${tintClass} flex items-center justify-center bg-white relative overflow-hidden`}
        >
          <span className="text-[9px] font-bold text-[#191A1C]/80 px-1 truncate">
            {format.ratioLabel}
          </span>
        </div>
      </div>
    </div>
  );
}

export function FormatCardItem({
  format,
  groupCount = 1,
  onSelect,
  onDownloadIdml,
  onOpenTemplate,
}: FormatCardItemProps) {
  const [downloaded, setDownloaded] = useState(false);
  const tagStyle = getTagBadgeStyle(format.categoryTag);
  const needsAttention =
    Boolean(format.parseWarning) || Boolean(format.anomaly && !format.anomaly.resolved);
  const canDownloadIdml = isIdmlEligible(format) && Boolean(onDownloadIdml);
  const templateSpec = canDownloadIdml ? idmlTemplateSpec(format) : null;
  const templateSummary = templateSpec ? idmlTemplateSummary(format) : null;

  const handleDownload = (e: React.MouseEvent) => {
    e.stopPropagation();
    onDownloadIdml?.(format);
    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 2500);
  };

  return (
    <div
      id={format.id}
      onClick={() => onSelect?.(format.id)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect?.(format.id);
        }
      }}
      className="w-full bg-white border border-black/[0.09] hover:border-black/35 text-[#191A1C] flex flex-col justify-between cursor-pointer group transition-all hover:shadow-sm relative overflow-hidden scroll-mt-24 text-left"
    >
      <div className="p-4 flex flex-col justify-between gap-3.5 flex-1">
        {/* 1. Proportional Visual Preview */}
        <CardSpatialPreview format={format} />

        {/* 2. Format Title & Publisher + Category Badge */}
        <div className="flex flex-col gap-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-[#191A1C] font-bold text-[15px] tracking-tight leading-snug group-hover:underline underline-offset-2 truncate">
              {format.formatName}
            </h3>
            {groupCount > 1 && (
              <span
                className="text-[10px] font-bold px-1.5 py-0.5 bg-[#F7F7F7] border border-black/15 text-[#191A1C] shrink-0"
                title={`${groupCount} placements share this exact format`}
              >
                ×{groupCount}
              </span>
            )}
          </div>
          <div className="flex items-center justify-between gap-2 min-w-0">
            <p className="text-[12px] text-[#191A1C]/65 truncate">{format.publisher}</p>
            <span
              className={`px-1.5 py-0.5 text-[10px] font-bold rounded-[2px] shrink-0 ${tagStyle.badgeClass}`}
            >
              {format.categoryTag}
            </span>
          </div>
        </div>

        {/* 3. Dimensions (mono) + Subtle Check Indicator */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12px] font-medium text-[#191A1C] truncate">
            {format.dimensions}
            {format.unit === "mm" && format.bleedMm > 0 ? ` · +${format.bleedMm}mm` : ""}
          </span>

          {needsAttention && (
            <span
              className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#FFFFA8] text-[#7C705A] text-[10px] font-bold shrink-0"
              title={format.parseWarning || format.anomaly?.message}
            >
              <AlertTriangle className="w-3 h-3" />
              <span>Check</span>
            </span>
          )}
        </div>

        {/* 4. Bottom Row: Material Deadline + Quick .idml download */}
        <div className="pt-2.5 border-t border-black/[0.06] flex items-center justify-between gap-2">
          <span className="text-[11px] text-[#191A1C]/75 truncate min-w-0">
            {format.deadline}
            {templateSpec && templateSpec.bleedMm > 0 && (
              <span
                className="block text-[10px] text-[#191A1C]/45 tabular-nums truncate"
                title="Page size + bleed inside the .idml"
              >
                {templateSpec.widthMm}×{templateSpec.heightMm} +{templateSpec.bleedMm} mm
              </span>
            )}
          </span>

          {canDownloadIdml && templateSpec ? (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleDownload}
                className={`inline-flex items-center gap-1 px-2 py-1 text-[10.5px] font-bold border transition-colors cursor-pointer ${
                  downloaded
                    ? "bg-[#A7F3CF]/40 border-[#149B63]/40 text-[#0E3B2A]"
                    : "bg-[#F7F7F7] hover:bg-[#191A1C] hover:text-white border-black/10 text-[#191A1C]"
                }`}
                title={`InDesign template: ${templateSummary} · ${templateSpec.safeMm} mm safe area. Click to download.`}
                aria-label={`Download InDesign template: ${templateSummary}`}
              >
                {downloaded ? <Check className="w-3 h-3" /> : <FileDown className="w-3 h-3" />}
                <span>{downloaded ? "Saved" : ".idml"}</span>
              </button>
              {onOpenTemplate && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenTemplate(format.id);
                  }}
                  className="text-[10px] font-semibold text-[#191A1C]/55 hover:text-[#191A1C] underline-offset-2 hover:underline cursor-pointer whitespace-nowrap"
                  title={`Template: ${templateSummary} · ${templateSpec.safeMm} mm safe area — open details`}
                >
                  Template
                </button>
              )}
            </div>
          ) : (
            <span className="text-[11px] font-semibold text-[#191A1C]/45 group-hover:text-[#191A1C] transition-colors shrink-0">
              Specs →
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
