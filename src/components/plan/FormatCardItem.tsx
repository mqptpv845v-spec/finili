"use client";

import React, { useState } from "react";
import { AlertTriangle, Check, FileDown, Film, Volume2 } from "lucide-react";
import { MediaFormatItem } from "@/types/mediaPlan";
import { isDigitalArtboardEligible, isIdmlEligible } from "@/lib/plan/idmlGenerator";
import {
  PRODUCTION_STATUS_META,
  formatNeedsAttention,
  idmlTemplateSpec,
  idmlTemplateSummary,
  showsAspectRatio,
} from "@/lib/plan/formatHelpers";
import { getSectionStyle, getTagBadgeStyle } from "@/lib/plan/categoryStyles";

interface FormatCardItemProps {
  format: MediaFormatItem;
  /** Formats in the same channel, so previews share one scale. */
  sectionFormats?: MediaFormatItem[];
  groupCount?: number;
  groupSubtitle?: string;
  canEdit?: boolean;
  onSelect?: (id: string) => void;
  onDownloadIdml?: (format: MediaFormatItem) => void;
  onDownloadDigital?: (format: MediaFormatItem) => void;
  onCycleStatus?: (id: string) => void;
}

const PREVIEW_MAX_W = 160;
const PREVIEW_MAX_H = 112;

function previewPixelsPerUnit(format: MediaFormatItem, sectionFormats: MediaFormatItem[]): number {
  const peers = sectionFormats.filter(
    (item) => item.unit === format.unit && item.width > 0 && item.height > 0
  );
  const maxW = Math.max(format.width, ...peers.map((item) => item.width));
  const maxH = Math.max(format.height, ...peers.map((item) => item.height));
  if (maxW <= 0 || maxH <= 0) return 0;
  return Math.min(PREVIEW_MAX_W / maxW, PREVIEW_MAX_H / maxH);
}

function sectionMixesUnits(sectionFormats: MediaFormatItem[]): boolean {
  const units = new Set(
    sectionFormats.filter((item) => item.width > 0 && item.height > 0).map((item) => item.unit)
  );
  return units.size > 1;
}

function CardSpatialPreview({
  format,
  sectionFormats,
}: {
  format: MediaFormatItem;
  sectionFormats: MediaFormatItem[];
}) {
  if (format.categoryTag === "Audio") {
    return (
      <div className="w-full h-36 bg-[#A7F3CF]/25 border border-[#149B63]/30 flex flex-col items-center justify-center gap-1.5 text-[#0E3B2A]">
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
        <div className="w-full h-36 bg-[#FFC8B4]/25 border border-[#C94420]/30 flex flex-col items-center justify-center gap-1.5 text-[#5C1C0C]">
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
      <div className="w-full h-36 bg-[#F7F7F7] border border-black/[0.06] flex flex-col items-center justify-center gap-1 text-black/45">
        <div className="w-9 h-9 border border-dashed border-black/30 flex items-center justify-center text-[11px] font-bold">
          ?
        </div>
        <span className="text-[10px] font-medium">Size missing</span>
      </div>
    );
  }

  const scale = previewPixelsPerUnit(format, sectionFormats);
  // Tiny formats grow evenly to a 4 px short side so their shape stays true.
  const fitScale = Math.min(PREVIEW_MAX_W / format.width, PREVIEW_MAX_H / format.height);
  const minScale = Math.min(4 / Math.min(format.width, format.height), fitScale);
  const shapeScale = Math.max(scale, minScale);
  const drawW = Math.round(format.width * shapeScale);
  const drawH = Math.round(format.height * shapeScale);
  const showRatio = showsAspectRatio(format) && drawW >= 44 && drawH >= 28;
  const showUnit = sectionMixesUnits(sectionFormats);

  const tintClass = getSectionStyle(format.sectionCategory).cardTint;
  const hasBleed = format.unit === "mm" && format.bleedMm > 0;

  return (
    <div className="w-full h-36 bg-[#F7F7F7] border border-black/[0.05] relative flex items-center justify-center p-3 overflow-hidden">
      {showUnit && (
        <span className="absolute top-2 left-2 text-[11px] font-medium text-[#191A1C]/45">
          {format.unit}
        </span>
      )}
      <div
        className={`relative flex items-center justify-center ${
          hasBleed ? "p-[3px] border border-dashed border-[#520037]/45 bg-[#FFADEB]/15" : ""
        }`}
        style={{
          width: `${drawW + (hasBleed ? 8 : 0)}px`,
          height: `${drawH + (hasBleed ? 8 : 0)}px`,
        }}
      >
        <div
          className={`border flex items-center justify-center overflow-hidden ${tintClass}`}
          style={{ width: `${drawW}px`, height: `${drawH}px` }}
        >
          {showRatio && (
            <span className="text-[10px] font-bold text-[#191A1C]/80 select-none px-1">
              {format.ratioLabel}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export function FormatCardItem({
  format,
  sectionFormats,
  groupCount = 1,
  groupSubtitle,
  canEdit = false,
  onSelect,
  onDownloadIdml,
  onDownloadDigital,
  onCycleStatus,
}: FormatCardItemProps) {
  const [downloaded, setDownloaded] = useState(false);
  const peers = sectionFormats && sectionFormats.length > 0 ? sectionFormats : [format];
  const tagStyle = getTagBadgeStyle(format.categoryTag);
  const needsAttention = formatNeedsAttention(format);
  const canDownloadIdml = isIdmlEligible(format);
  const canDownloadDigital = isDigitalArtboardEligible(format);
  const templateSpec = canDownloadIdml ? idmlTemplateSpec(format) : null;
  const templateSummary = canDownloadIdml ? idmlTemplateSummary(format) : null;
  const statusMeta = PRODUCTION_STATUS_META[format.status || "todo"];

  const handleDownloadIdml = (e: React.MouseEvent) => {
    e.stopPropagation();
    onDownloadIdml?.(format);
    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 1800);
  };

  const handleDownloadDigital = (e: React.MouseEvent) => {
    e.stopPropagation();
    onDownloadDigital?.(format);
    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 1800);
  };

  const refSummary = [format.bookingNumber, format.deliveryCode].filter(Boolean).join(" · ");

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect?.(format.id)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect?.(format.id);
        }
      }}
      className="w-full bg-white border border-black/[0.09] hover:border-black/35 text-[#191A1C] flex flex-col justify-between cursor-pointer group transition-colors relative overflow-hidden scroll-mt-24 text-left"
    >
      <div className="p-4 flex flex-col justify-between gap-3 flex-1">
        {/* 1. Proportional Visual Preview */}
        <div className="relative">
          <CardSpatialPreview format={format} sectionFormats={peers} />
          {format.changeFlag && (
            <span
              className={`absolute top-2 right-2 px-1.5 py-0.5 text-[9.5px] font-bold ${
                format.changeFlag === "added"
                  ? "bg-[#84CCEF] text-[#173537]"
                  : "bg-[#FFFFA8] text-[#4A4232] border border-[#7C705A]/30"
              }`}
            >
              {format.changeFlag === "added" ? "New" : "Updated"}
            </span>
          )}
        </div>

        {/* 2. Format Title & Publisher + Category Badge */}
        <div className="flex flex-col gap-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-[#191A1C] font-bold text-[15px] tracking-tight leading-snug group-hover:underline underline-offset-2 truncate">
              {format.formatName}
            </h3>
            {groupCount > 1 && (
              <span
                className="text-[10px] font-bold px-1.5 py-0.5 bg-[#F7F7F7] border border-black/15 text-[#191A1C] shrink-0"
                title={`${groupCount} placements share this size`}
              >
                ×{groupCount}
              </span>
            )}
          </div>
          <div className="flex items-center justify-between gap-2 min-w-0">
            <p className="text-[12px] text-[#191A1C]/65 truncate">
              {groupSubtitle || format.publisher}
            </p>
            <span
              className={`px-1.5 py-0.5 text-[10px] font-bold rounded-[2px] shrink-0 ${tagStyle.badgeClass}`}
            >
              {format.categoryTag}
            </span>
          </div>
          {refSummary && (
            <p className="text-[10.5px] text-[#191A1C]/50 truncate tabular-nums">
              {refSummary}
            </p>
          )}
        </div>

        {/* 3. Dimensions + Check & Status */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12px] font-medium text-[#191A1C] truncate tabular-nums">
            {format.dimensions}
            {format.unit === "mm" && format.bleedMm > 0 ? ` · +${format.bleedMm}mm` : ""}
            {showsAspectRatio(format) ? ` · ${format.ratioLabel}` : ""}
          </span>

          <div className="flex items-center gap-1.5 shrink-0">
            {needsAttention && (
              <span
                className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#FFFFA8] text-[#7C705A] text-[10px] font-bold shrink-0"
                title={format.parseWarning || format.anomaly?.message}
              >
                <AlertTriangle className="w-3 h-3" />
                <span>Check</span>
              </span>
            )}
            {canEdit && onCycleStatus ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onCycleStatus(format.id);
                }}
                title="Click to update production status"
                className={`px-1.5 py-0.5 text-[10px] font-semibold cursor-pointer transition-opacity hover:opacity-80 ${statusMeta.pillClass}`}
              >
                {statusMeta.label}
              </button>
            ) : (
              format.status &&
              format.status !== "todo" && (
                <span className={`px-1.5 py-0.5 text-[10px] font-semibold ${statusMeta.pillClass}`}>
                  {statusMeta.label}
                </span>
              )
            )}
          </div>
        </div>

        {/* 4. Bottom Row: Material Deadline + Quick template download */}
        <div className="pt-2.5 border-t border-black/[0.06] flex items-center justify-between gap-2">
          <span className="text-[11px] text-[#191A1C]/75 truncate min-w-0">
            {format.deadline}
            {format.deadlineTime ? ` · ${format.deadlineTime}` : ""}
            {templateSpec && (templateSpec.bleedMm > 0 || templateSpec.scaleDenominator > 1) && (
              <span
                className="block text-[10px] text-[#191A1C]/45 tabular-nums truncate"
                title="Page size + bleed inside the .idml"
              >
                {templateSpec.scaleDenominator > 1
                  ? `1:${templateSpec.scaleDenominator} (${templateSpec.docWidthMm}×${templateSpec.docHeightMm} mm)`
                  : `${templateSpec.widthMm}×${templateSpec.heightMm} +${templateSpec.bleedMm} mm`}
              </span>
            )}
          </span>

          {canDownloadIdml && templateSpec ? (
            <button
              type="button"
              onClick={handleDownloadIdml}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-[10.5px] font-bold border transition-colors cursor-pointer shrink-0 ${
                downloaded
                  ? "bg-[#A7F3CF]/40 border-[#149B63]/40 text-[#0E3B2A]"
                  : "bg-[#F7F7F7] hover:bg-[#191A1C] hover:text-white border-black/10 text-[#191A1C]"
              }`}
              title={`InDesign template: ${templateSummary} · ${templateSpec.safeMm} mm safe area`}
              aria-label={`Download InDesign template: ${templateSummary}`}
            >
              {downloaded ? <Check className="w-3 h-3" /> : <FileDown className="w-3 h-3" />}
              <span>{downloaded ? "Saved" : ".idml"}</span>
            </button>
          ) : canDownloadDigital && onDownloadDigital ? (
            <button
              type="button"
              onClick={handleDownloadDigital}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-[10.5px] font-bold border transition-colors cursor-pointer shrink-0 ${
                downloaded
                  ? "bg-[#A7F3CF]/40 border-[#149B63]/40 text-[#0E3B2A]"
                  : "bg-[#F7F7F7] hover:bg-[#191A1C] hover:text-white border-black/10 text-[#191A1C]"
              }`}
              title={`Download SVG artboard (${format.dimensions}) with safe zone guides`}
            >
              {downloaded ? <Check className="w-3 h-3" /> : <FileDown className="w-3 h-3" />}
              <span>{downloaded ? "Saved" : "Artboard"}</span>
            </button>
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
