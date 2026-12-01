"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Copy,
  Edit3,
  ExternalLink,
  FileDown,
  Volume2,
  X,
} from "lucide-react";
import {
  MediaFormatItem,
  ProductionStatus,
  computeAspectRatio,
  formatDimensionsLabel,
} from "@/types/mediaPlan";
import {
  downloadDigitalSvgArtboard,
  downloadFormatIdml,
  isDigitalArtboardEligible,
  isIdmlEligible,
} from "@/lib/plan/idmlGenerator";
import {
  getSectionStyle,
  getTagBadgeStyle,
} from "@/lib/plan/categoryStyles";
import { buildSoMeFormatVariantsFromTemplate } from "@/lib/plan/somePresets";
import {
  PRODUCTION_STATUS_META,
  PRODUCTION_STATUS_ORDER,
  buildDeliverableFilename,
  buildFinaliCheckHref,
  showsAspectRatio,
} from "@/lib/plan/formatHelpers";
import { IdmlTemplatePanel } from "@/components/plan/IdmlTemplatePanel";
import { FormatContextMockup } from "@/components/plan/FormatContextMockup";
import { FormatEditForm } from "@/components/plan/FormatEditForm";

interface FormatDetailDrawerProps {
  format: MediaFormatItem | null;
  groupedItems?: MediaFormatItem[];
  clientName?: string;
  campaignName?: string;
  canEdit: boolean;
  initialEditing?: boolean;
  onClose: () => void;
  onUpdateFormat: (updated: MediaFormatItem) => void;
  onDeleteFormat: (id: string) => void;
  onReplaceWithFormats?: (id: string, replacements: MediaFormatItem[]) => void;
}

export function FormatDetailDrawer({
  format,
  groupedItems,
  clientName,
  campaignName,
  canEdit,
  initialEditing = false,
  onClose,
  onUpdateFormat,
  onDeleteFormat,
  onReplaceWithFormats,
}: FormatDetailDrawerProps) {
  const [canvasMode, setCanvasMode] = useState<"technical" | "context">("technical");
  const [copiedDims, setCopiedDims] = useState(false);
  const [copiedFilename, setCopiedFilename] = useState(false);
  const [isEditing, setIsEditing] = useState(initialEditing && canEdit);

  useEffect(() => {
    if (!format) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [format, onClose]);

  if (!format) return null;

  const sectionStyle = getSectionStyle(format.sectionCategory);
  const tagStyle = getTagBadgeStyle(format.categoryTag);
  const stripeColor = sectionStyle.stripe;
  const hasDims = format.width > 0 && format.height > 0;
  const hasValidUrl = /^https?:\/\//i.test(format.specsUrl || "");
  const canDownloadIdml = isIdmlEligible(format);
  const canDownloadSvg = isDigitalArtboardEligible(format);
  const needsSizeDecision = Boolean(canEdit && format.anomaly && !format.anomaly.resolved);
  const outlineButton =
    "btn-morph px-4 py-2.5 bg-white border border-black/15 hover:border-black text-[#191A1C] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer";
  const primaryButton =
    "btn-morph px-5 py-2.5 bg-[#191A1C] text-white text-[12px] font-semibold inline-flex items-center gap-2 hover:bg-black cursor-pointer";

  const isVertical916 = format.ratioLabel === "9:16";
  const isSocial = format.sectionCategory === "Social Media (SoMe)";
  const isOOH =
    format.sectionCategory === "Out of Home (OOH)" ||
    format.sectionCategory === "Digital Out of Home (DOOH)";
  const isDisplay = format.sectionCategory === "Digital Display & High-Impact";
  const isVideo = format.sectionCategory === "Video" || format.categoryTag === "Video";
  const isAudio = format.sectionCategory === "Audio" || format.categoryTag === "Audio";

  const handleCopyDimensions = () => {
    navigator.clipboard?.writeText?.(
      `${format.dimensions}${format.unit === "mm" && format.bleedMm > 0 ? ` (+${format.bleedMm} mm bleed)` : ""}`
    );
    setCopiedDims(true);
    setTimeout(() => setCopiedDims(false), 1800);
  };

  const handleSnapToStandard = () => {
    if (!format.anomaly || !canEdit) return;
    const w = format.anomaly.standardWidth;
    const h = format.anomaly.standardHeight;
    const u = format.anomaly.standardUnit;
    const bleed =
      format.anomaly.standardBleedMm !== undefined
        ? format.anomaly.standardBleedMm
        : format.bleedMm;
    const { widthRatio, heightRatio, ratioLabel } = computeAspectRatio(w, h);
    onUpdateFormat({
      ...format,
      width: w,
      height: h,
      unit: u,
      bleedMm: bleed,
      dimensions: formatDimensionsLabel(w, h, u),
      widthRatio,
      heightRatio,
      ratioLabel,
      parseWarning: undefined,
      anomaly: { ...format.anomaly, resolved: true },
    });
  };

  const handleKeepCustom = () => {
    if (!format.anomaly || !canEdit) return;
    onUpdateFormat({
      ...format,
      anomaly: { ...format.anomaly, resolved: true },
    });
  };

  const suggestedFilename = buildDeliverableFilename(format, { clientName, campaignName });

  const handleCopyFilename = () => {
    navigator.clipboard?.writeText?.(suggestedFilename);
    setCopiedFilename(true);
    setTimeout(() => setCopiedFilename(false), 1800);
  };

  const getArtboardDimensions = () => {
    const maxH = 290;
    const maxW = 460;
    const ratio = hasDims ? format.width / format.height : 1;
    const w = Math.min(maxW, maxH * ratio);
    return { widthPx: Math.max(2, Math.round(w)), heightPx: Math.max(2, Math.round(w / ratio)) };
  };

  const { widthPx, heightPx } = getArtboardDimensions();
  const artboardPad = Math.max(2, Math.min(12, Math.round(Math.min(widthPx, heightPx) * 0.08)));
  const showArtboardLabel = widthPx >= 110 && heightPx >= 64;
  const pubLower = format.publisher.toLowerCase();

  const renderSocialSafeZones = () => {
    if (!isVertical916) {
      return (
        <div
          className="w-full h-full bg-[#FFFFA8]/35 flex flex-col justify-between"
          style={{ padding: artboardPad }}
        >
          <div className="w-full h-full bg-white border border-dashed border-[#7C705A]/50 flex flex-col items-center justify-center text-center overflow-hidden">
            {showArtboardLabel && (
              <>
                <span className="text-[24px] font-bold text-[#191A1C] leading-none">
                  {format.ratioLabel}
                </span>
                <span className="text-[12px] font-semibold text-[#191A1C] mt-1.5">
                  {format.dimensions}
                </span>
                <span className="text-[10.5px] text-[#7C705A] mt-1 px-3">{format.safeZone}</span>
              </>
            )}
          </div>
        </div>
      );
    }

    const isTikTok = pubLower.includes("tiktok");
    const isSnap = pubLower.includes("snap");
    const topPct = isTikTok || isSnap ? "8%" : "13%";
    const bottomPct = isTikTok ? "22%" : isSnap ? "15%" : "21%";
    const rightPct = isTikTok ? "11%" : "5%";
    const topLabel = isTikTok ? "Top 150px" : isSnap ? "Top 150px" : "Top 250px";
    const bottomLabel = isTikTok ? "Bottom 420px · UI" : isSnap ? "Bottom 280px" : "Bottom 400px · CTA";

    return (
      <div className="w-full h-full relative flex flex-col justify-between">
        <div
          className="w-full bg-[#FFFFA8]/55 border-b border-dashed border-[#7C705A]/50 flex items-center justify-center px-2"
          style={{ height: topPct }}
        >
          <span className="text-[9px] text-[#7C705A] truncate">{topLabel}</span>
        </div>

        <div className="w-full flex-1 flex items-stretch relative min-h-0">
          <div className="w-[5%] bg-[#FFFFA8]/30 border-r border-dashed border-[#7C705A]/30" />
          <div className="flex-1 flex flex-col items-center justify-center text-center p-2">
            <span className="text-[20px] font-bold text-[#191A1C] leading-none">
              {format.ratioLabel}
            </span>
            <span className="text-[11px] font-semibold text-[#191A1C] mt-1">Safe Area</span>
            <span className="text-[10px] text-[#7C705A] mt-0.5">
              {format.dimensions}
            </span>
          </div>
          <div
            className="bg-[#FFFFA8]/45 border-l border-dashed border-[#7C705A]/40 flex items-center justify-center"
            style={{ width: rightPct }}
          >
            {isTikTok && (
              <span className="text-[8px] text-[#7C705A] -rotate-90">UI</span>
            )}
          </div>
        </div>

        <div
          className="w-full bg-[#FFFFA8]/55 border-t border-dashed border-[#7C705A]/50 flex items-center justify-center px-2"
          style={{ height: bottomPct }}
        >
          <span className="text-[9px] text-[#7C705A] truncate">{bottomLabel}</span>
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/35 flex justify-end"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-2xl h-full bg-white text-[#191A1C] border-l border-black/10 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={format.formatName}
      >
        <div className={`w-full h-1.5 ${stripeColor} shrink-0`} />

        {/* Drawer Header */}
        <div className="px-6 py-5 border-b border-black/[0.08] flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[11px] font-semibold text-[#191A1C]/65 truncate">
                {format.publisher}
              </span>
              <span
                className={`px-1.5 py-0.5 text-[10px] font-bold rounded-[2px] shrink-0 ${tagStyle.badgeClass}`}
              >
                {format.categoryTag}
              </span>
            </div>
            <h2 className="text-[24px] sm:text-[28px] font-bold text-[#191A1C] tracking-tight leading-tight mt-1 truncate">
              {format.formatName}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[#191A1C]/60 hover:text-[#191A1C] cursor-pointer shrink-0"
            aria-label="Close format details"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Scroll Body */}
        <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-6">
          <div className="flex flex-wrap items-center gap-2">
            {needsSizeDecision && format.anomaly && (
              <>
                <button type="button" onClick={handleSnapToStandard} className={primaryButton}>
                  <span>Use {format.anomaly.standardDimensions}</span>
                </button>
                <button type="button" onClick={handleKeepCustom} className={outlineButton}>
                  <span>Keep plan size</span>
                </button>
              </>
            )}

            {canDownloadIdml && (
              <button
                type="button"
                onClick={() => downloadFormatIdml(format, { clientName, campaignName })}
                className={needsSizeDecision ? outlineButton : primaryButton}
              >
                <FileDown className="w-4 h-4" />
                <span>Download .idml</span>
              </button>
            )}

            {canDownloadSvg && (
              <button
                type="button"
                onClick={() => downloadDigitalSvgArtboard(format)}
                className={needsSizeDecision || canDownloadIdml ? outlineButton : primaryButton}
              >
                <FileDown className="w-4 h-4" />
                <span>Download SVG artboard</span>
              </button>
            )}

            <button type="button" onClick={handleCopyDimensions} className={outlineButton}>
              {copiedDims ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy dims</span>
                </>
              )}
            </button>

            {canEdit && (
              <button
                type="button"
                onClick={() => setIsEditing((v) => !v)}
                className={`btn-morph px-4 py-2.5 text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  isEditing
                    ? "bg-[#173537] text-[#84CCEF]"
                    : "bg-[#F7F7F7] text-[#191A1C] hover:bg-black/10"
                }`}
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>{isEditing ? "Close edit" : "Edit"}</span>
              </button>
            )}
          </div>

          {format.anomaly && !format.anomaly.resolved && (
            <div className="p-4 bg-[#FFFFA8]/70 border border-[#7C705A]/30 text-[12px]">
              <strong className="block font-bold text-[#191A1C]">{format.anomaly.message}</strong>
              <span className="text-[#191A1C]/80">
                Plan specifies {format.dimensions}. Publisher standard is{" "}
                {format.anomaly.standardDimensions}.
              </span>
            </div>
          )}

          {/* Inline Editor */}
          {canEdit && isEditing && (
            <FormatEditForm
              key={format.id}
              format={format}
              onSave={(updated) => {
                onUpdateFormat(updated);
                setIsEditing(false);
              }}
              onCancel={() => setIsEditing(false)}
              onDelete={onDeleteFormat}
            />
          )}

          {/* Visual Artboard Stage */}
          <div className="bg-[#F7F7F7] border border-black/[0.06] p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex p-0.5 bg-black/[0.05]">
                <button
                  type="button"
                  onClick={() => setCanvasMode("technical")}
                  className={`px-3 py-1 text-[11px] font-bold cursor-pointer ${
                    canvasMode === "technical" ? "bg-white text-[#191A1C]" : "text-black/55"
                  }`}
                >
                  Technical
                </button>
                <button
                  type="button"
                  onClick={() => setCanvasMode("context")}
                  className={`px-3 py-1 text-[11px] font-bold cursor-pointer ${
                    canvasMode === "context" ? "bg-white text-[#191A1C]" : "text-black/55"
                  }`}
                >
                  In context
                </button>
              </div>

              {hasDims && (
                <span className="text-[11px] text-[#191A1C]/60">
                  {format.unit === "mm"
                    ? `${format.bleedMm} mm bleed · ${format.safeMarginMm ?? 5} mm margin`
                    : "Digital canvas"}
                </span>
              )}
            </div>

            {isAudio ? (
              <div className="py-10 flex flex-col items-center justify-center text-center gap-3">
                <div className="w-16 h-16 bg-[#A7F3CF]/25 border border-[#149B63]/35 flex items-center justify-center text-[#0E3B2A]">
                  <Volume2 className="w-6 h-6" />
                </div>
                <p className="text-[13px] font-medium text-[#191A1C]/75">
                  Audio deliverable — no visual artboard dimensions required.
                </p>
              </div>
            ) : !hasDims ? (
              <div className="py-10 flex flex-col items-center justify-center text-center gap-3">
                <div className="w-16 h-16 border-2 border-dashed border-black/25 flex items-center justify-center font-bold text-[20px] text-black/40">
                  ?
                </div>
                <p className="text-[13px] font-medium text-[#191A1C]/75">
                  Dimensions were not included in the spreadsheet.
                </p>
                {canEdit && (
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsEditing(true)}
                      className="btn-morph px-4 py-2 bg-[#191A1C] text-white text-[12px] font-semibold cursor-pointer"
                    >
                      Enter dimensions
                    </button>
                    {isSocial && onReplaceWithFormats && (
                      <button
                        type="button"
                        onClick={() =>
                          onReplaceWithFormats(
                            format.id,
                            buildSoMeFormatVariantsFromTemplate(format)
                          )
                        }
                        className="btn-morph px-4 py-2 bg-[#FFFFA8] border border-[#7C705A]/45 text-[#4A4232] text-[12px] font-semibold hover:bg-[#F5D90A] cursor-pointer"
                      >
                        Add 1:1, 4:5 &amp; 9:16
                      </button>
                    )}
                  </div>
                )}
              </div>
            ) : canvasMode === "context" ? (
              <div className="py-2 flex items-center justify-center">
                <FormatContextMockup format={format} />
              </div>
            ) : (
              <div className="py-3 flex items-center justify-center overflow-x-auto">
                <div className="flex items-start gap-3">
                  <div className="flex flex-col items-center" style={{ width: `${widthPx}px` }}>
                    <div className="w-full flex items-center justify-between pb-1.5 text-[10.5px] text-[#191A1C]/75">
                      <span className="w-[1px] h-2.5 bg-black/40" />
                      <span className="h-[1px] flex-1 bg-black/20" />
                      <span className="px-2">
                        {format.width} {format.unit}
                      </span>
                      <span className="h-[1px] flex-1 bg-black/20" />
                      <span className="w-[1px] h-2.5 bg-black/40" />
                    </div>

                    <div
                      className="w-full bg-white border border-black/30 relative overflow-hidden"
                      style={{ height: `${heightPx}px` }}
                    >
                      {isSocial ? (
                        renderSocialSafeZones()
                      ) : isDisplay ? (
                        <div className="w-full h-full bg-[#FFADEB]/20" style={{ padding: artboardPad }}>
                          <div className="w-full h-full bg-white border border-dashed border-[#520037]/45 flex flex-col items-center justify-center text-center overflow-hidden">
                            {showArtboardLabel && (
                              <>
                                <span className="text-[20px] font-bold text-[#191A1C]">
                                  {format.ratioLabel}
                                </span>
                                <span className="text-[11.5px] text-[#191A1C] mt-1">
                                  {format.dimensions}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      ) : isVideo ? (
                        <div className="w-full h-full bg-[#FFC8B4]/25" style={{ padding: artboardPad }}>
                          <div className="w-full h-full bg-white border border-dashed border-[#C94420]/45 flex flex-col items-center justify-center text-center overflow-hidden">
                            {showArtboardLabel && (
                              <>
                                <span className="text-[20px] font-bold text-[#5C1C0C]">
                                  {format.ratioLabel}
                                </span>
                                <span className="text-[11.5px] text-[#191A1C] mt-1">
                                  {format.dimensions}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div
                          className={`w-full h-full ${isOOH ? "bg-[#84CCEF]/20" : "bg-black/[0.03]"}`}
                          style={{ padding: artboardPad }}
                        >
                          <div
                            className={`w-full h-full bg-white border border-dashed flex flex-col items-center justify-between text-center overflow-hidden ${
                              showArtboardLabel ? "p-2.5" : ""
                            } ${isOOH ? "border-[#173537]/50" : "border-black/40"}`}
                          >
                            {showArtboardLabel && (
                              <>
                                <span className="text-[9.5px] text-[#191A1C]/65">
                                  {format.safeMarginMm
                                    ? `${format.safeMarginMm} mm safe margin`
                                    : "Visible area"}
                                </span>
                                <div>
                                  <span
                                    className={`font-bold text-[#191A1C] block leading-tight ${
                                      showsAspectRatio(format) ? "text-[20px]" : "text-[15px]"
                                    }`}
                                  >
                                    {showsAspectRatio(format) ? format.ratioLabel : format.dimensions}
                                  </span>
                                  {showsAspectRatio(format) && (
                                    <span className="text-[11.5px] text-[#191A1C] block mt-1.5">
                                      {format.dimensions}
                                    </span>
                                  )}
                                </div>
                                <span className="text-[9.5px] text-[#191A1C]/65">
                                  {format.unit === "mm"
                                    ? format.bleedMm > 0
                                      ? `+${format.bleedMm} mm bleed`
                                      : "No bleed"
                                    : "Full canvas"}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div
                    className="flex flex-col items-center justify-between text-[10.5px] text-[#191A1C]/75 mt-5"
                    style={{ height: `${heightPx}px` }}
                  >
                    <span className="h-[1px] w-2.5 bg-black/40" />
                    <span className="w-[1px] flex-1 bg-black/20" />
                    <span
                      className="py-1.5 bg-[#F7F7F7] whitespace-nowrap"
                      style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
                    >
                      {format.height} {format.unit}
                    </span>
                    <span className="w-[1px] flex-1 bg-black/20" />
                    <span className="h-[1px] w-2.5 bg-black/40" />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* What the downloadable .idml actually contains */}
          <IdmlTemplatePanel
            format={format}
            clientName={clientName}
            campaignName={campaignName}
            onDownload={
              canDownloadIdml
                ? () => downloadFormatIdml(format, { clientName, campaignName })
                : undefined
            }
          />

          {/* Spec Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px]">
            <div className="border border-black/[0.08] p-4 flex flex-col gap-3">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#191A1C]/55">
                Technical specs
              </h3>
              <div>
                <span className="text-[11px] text-[#191A1C]/55 block">Dimensions</span>
                <span className="font-medium">
                  {format.dimensions}
                  {showsAspectRatio(format) ? ` (${format.ratioLabel})` : ""}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-[#191A1C]/55 block">Bleed &amp; safe zone</span>
                <span>{format.safeZone}</span>
              </div>
              <div>
                <span className="text-[11px] text-[#191A1C]/55 block">File format</span>
                <span>{format.fileType}</span>
              </div>
              {format.colorProfile && (
                <div>
                  <span className="text-[11px] text-[#191A1C]/55 block">Color profile</span>
                  <span className="text-[12px]">{format.colorProfile}</span>
                </div>
              )}
            </div>

            <div className="border border-black/[0.08] p-4 flex flex-col gap-3">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#191A1C]/55">
                Delivery
              </h3>
              <div>
                <span className="text-[11px] text-[#191A1C]/55 block">Material deadline</span>
                <span className="font-medium">
                  {format.deadline}
                  {format.deadlineTime ? ` · ${format.deadlineTime}` : ""}
                  {format.deadlineIso ? ` (${format.deadlineIso})` : ""}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-[#191A1C]/55 block">Production status</span>
                {canEdit ? (
                  <select
                    value={format.status || "todo"}
                    onChange={(e) =>
                      onUpdateFormat({
                        ...format,
                        status: e.target.value as ProductionStatus,
                      })
                    }
                    className="mt-1 bg-[#F7F7F7] border border-black/15 px-2 py-1 text-[12px] font-semibold text-[#191A1C] cursor-pointer"
                  >
                    {PRODUCTION_STATUS_ORDER.map((s) => (
                      <option key={s} value={s}>
                        {PRODUCTION_STATUS_META[s].label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="font-medium">
                    {PRODUCTION_STATUS_META[format.status || "todo"].label}
                  </span>
                )}
              </div>
              {format.campaignPeriod && (
                <div>
                  <span className="text-[11px] text-[#191A1C]/55 block">Campaign period</span>
                  <span>{format.campaignPeriod}</span>
                </div>
              )}
              {format.proofDeadline && (
                <div>
                  <span className="text-[11px] text-[#191A1C]/55 block">Proof / sketch deadline</span>
                  <span>{format.proofDeadline}</span>
                </div>
              )}
              <div>
                <span className="text-[11px] text-[#191A1C]/55 block">Publisher</span>
                <span>{format.publisher}</span>
              </div>
              <div>
                <span className="text-[11px] text-[#191A1C]/55 block">Channel</span>
                <span>{format.sectionCategory}</span>
              </div>
              {format.bookingNumber && (
                <div>
                  <span className="text-[11px] text-[#191A1C]/55 block">Booking / Order #</span>
                  <span className="font-medium tabular-nums">{format.bookingNumber}</span>
                </div>
              )}
              {format.deliveryCode && (
                <div>
                  <span className="text-[11px] text-[#191A1C]/55 block">Delivery code</span>
                  <span className="font-medium tabular-nums">{format.deliveryCode}</span>
                </div>
              )}
              {format.deliveryDestination && (
                <div>
                  <span className="text-[11px] text-[#191A1C]/55 block">Delivery destination</span>
                  <span>{format.deliveryDestination}</span>
                </div>
              )}
              <div>
                <span className="text-[11px] text-[#191A1C]/55 block">Suggested delivery filename</span>
                <div className="mt-1 flex items-center justify-between gap-2 bg-[#F7F7F7] border border-black/[0.08] px-2.5 py-1.5">
                  <code className="text-[11px] font-mono text-[#191A1C] truncate">
                    {suggestedFilename}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyFilename}
                    className="text-[11px] font-semibold text-[#173537] hover:underline shrink-0 cursor-pointer"
                  >
                    {copiedFilename ? "Copied" : "Copy"}
                  </button>
                </div>
              </div>
              {format.notes && (
                <div>
                  <span className="text-[11px] text-[#191A1C]/55 block">Notes</span>
                  <span>{format.notes}</span>
                </div>
              )}
              {hasValidUrl && (
                <a
                  href={format.specsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#173537] hover:underline pt-1"
                >
                  <span>Publisher guidelines</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>

          {/* Grouped Placements List */}
          {groupedItems && groupedItems.length > 1 && (
            <div className="border border-black/[0.08] p-4 flex flex-col gap-2.5">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#191A1C]/55">
                {groupedItems.length} placements sharing this size
              </h3>
              <ul className="divide-y divide-black/[0.06] text-[12.5px]">
                {groupedItems.map((item) => (
                  <li key={item.id} className="py-2 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="font-medium text-[#191A1C] block truncate">
                        {item.formatName}
                      </span>
                      {item.notes && (
                        <span className="text-[11px] text-[#191A1C]/60 block truncate">
                          {item.notes}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-[#191A1C]/75 shrink-0">
                      {item.deadline}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {(format.unit === "mm" || format.unit === "px") && hasDims && (
            <div className="border border-[#520037]/15 bg-[#FFADEB]/15 px-4 py-3 flex items-center justify-between gap-3 text-[12px]">
              <span className="text-[#191A1C]/80">
                {format.unit === "mm"
                  ? "Have a finished PDF? Check trim size & bleed against this spec."
                  : "Have a finished image? Check pixel size & ratio against this spec."}
              </span>
              <Link
                href={buildFinaliCheckHref(format, { clientName, campaignName })}
                className="inline-flex items-center gap-1 font-bold text-[#520037] hover:underline shrink-0"
              >
                <span>Finali Check</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
