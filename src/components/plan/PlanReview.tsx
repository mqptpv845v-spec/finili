"use client";

import React, { useMemo } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Ruler,
  Scale,
  SkipForward,
} from "lucide-react";
import { GroupedFormatEntry, MediaFormatItem, MediaPlanDocument } from "@/types/mediaPlan";
import { CATEGORY_SECTIONS, getTagBadgeStyle } from "@/lib/plan/categoryStyles";
import {
  countFormatsNeedingAttention,
  formatAttentionReason,
  formatNeedsAttention,
  formatProductionMm,
} from "@/lib/plan/formatHelpers";
import { FormatThumbnail } from "@/components/plan/FormatThumbnail";

interface PlanReviewProps {
  plan: MediaPlanDocument;
  entries: GroupedFormatEntry[];
  canEdit: boolean;
  onOpenFormat: (id: string) => void;
  onSnapToStandard: (format: MediaFormatItem) => void;
  onKeepCustom: (format: MediaFormatItem) => void;
  onSnapAllToStandard: () => void;
  onKeepAllCustom: () => void;
  onBackToCards: () => void;
}

export function PlanReview({
  plan,
  entries,
  canEdit,
  onOpenFormat,
  onSnapToStandard,
  onKeepCustom,
  onSnapAllToStandard,
  onKeepAllCustom,
  onBackToCards,
}: PlanReviewProps) {
  const flaggedFormats = useMemo(
    () => plan.formats.filter(formatNeedsAttention),
    [plan.formats]
  );

  const total = plan.formats.length;
  const remaining = countFormatsNeedingAttention(plan.formats);
  const reviewed = total - remaining;
  const progress = total > 0 ? Math.round((reviewed / total) * 100) : 100;

  const withStandardSuggestion = flaggedFormats.filter((f) => f.anomaly);
  const missingSize = flaggedFormats.filter((f) => !(f.width > 0) || !(f.height > 0));

  return (
    <div className="w-full flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <button
            type="button"
            onClick={onBackToCards}
            className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[#191A1C]/70 hover:text-[#191A1C] cursor-pointer w-fit"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to all formats</span>
          </button>
          <h2 className="text-[24px] sm:text-[28px] font-bold text-[#191A1C] tracking-tight leading-none">
            {remaining === 0
              ? "Everything looks good."
              : `${remaining} of ${total} ${total === 1 ? "format" : "formats"} ${remaining === 1 ? "needs" : "need"} a check`}
          </h2>
          <p className="text-[12.5px] text-[#191A1C]/65 max-w-2xl">
            {remaining === 0
              ? "Every size matches a known publisher spec or has been confirmed by you. Download the .idml templates or share the plan with your team."
              : "We flagged these while reading your spreadsheet — usually a size that differs from the publisher’s standard. Confirm the standard, keep your custom size, or open the format to edit it."}
          </p>
        </div>

        <div className="flex items-center gap-3 bg-[#F7F7F7] border border-black/[0.08] px-4 py-3 min-w-[220px]">
          <div className="flex flex-col gap-1 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#191A1C]/55">
                Reviewed
              </span>
              <span className="text-[12px] font-bold tabular-nums text-[#191A1C]">
                {reviewed}/{total}
              </span>
            </div>
            <div className="w-full h-1.5 bg-black/10 overflow-hidden">
              <div
                className="h-full bg-[#149B63] transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {remaining === 0 ? (
        <div className="w-full bg-[#A7F3CF]/25 border border-[#149B63]/30 p-10 flex flex-col items-center text-center gap-3">
          <CheckCircle2 className="w-7 h-7 text-[#149B63]" />
          <h3 className="text-[17px] font-bold text-[#0E3B2A]">Your plan is production-ready</h3>
          <p className="text-[12.5px] text-[#0E3B2A]/80 max-w-md">
            No flagged sizes, no missing dimensions. Share it or download the InDesign templates.
          </p>
          <button
            type="button"
            onClick={onBackToCards}
            className="btn-morph mt-1 px-5 py-2 bg-[#149B63] text-white text-[12px] font-semibold cursor-pointer"
          >
            View the plan
          </button>
        </div>
      ) : (
        <>
          {canEdit && remaining > 1 && (
            <div className="flex flex-wrap items-center gap-2 bg-[#FFFFA8]/50 border border-[#7C705A]/25 px-4 py-3">
              <span className="text-[12px] font-semibold text-[#191A1C] mr-auto">
                Fix them all at once?
              </span>
              {withStandardSuggestion.length > 0 && (
                <button
                  type="button"
                  onClick={onSnapAllToStandard}
                  className="btn-morph px-3.5 py-1.5 bg-[#191A1C] text-white text-[11.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Scale className="w-3.5 h-3.5" />
                  <span>
                    Use standard size ({withStandardSuggestion.length}
                    {missingSize.length ? ` · ${missingSize.length} need a manual size` : ""})
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={onKeepAllCustom}
                className="btn-morph px-3.5 py-1.5 bg-white border border-black/20 hover:border-black text-[#191A1C] text-[11.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" />
                <span>Keep all as custom</span>
              </button>
            </div>
          )}

          <div className="flex flex-col gap-3">
            {entries.map((entry) => {
              const flagged = entry.items.filter(formatNeedsAttention);
              if (flagged.length === 0) return null;
              const f = flagged[0];
              const reason = formatAttentionReason(f);
              const section =
                CATEGORY_SECTIONS.find((s) => s.category === f.sectionCategory) ??
                CATEGORY_SECTIONS[CATEGORY_SECTIONS.length - 1];
              const badge = getTagBadgeStyle(f.categoryTag);
              const prod = formatProductionMm(f);
              const standard = f.anomaly;

              return (
                <article
                  key={entry.master.id}
                  className="w-full bg-white border border-black/[0.1] flex flex-col md:flex-row"
                >
                  <div className={`w-full md:w-1.5 h-1.5 md:h-auto shrink-0 ${section.stripe}`} />
                  <div className="flex-1 p-4 sm:p-5 flex flex-col gap-3.5">
                    <div className="flex items-start gap-3.5">
                      <FormatThumbnail format={f} boxWidth={64} boxHeight={48} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h3 className="text-[15px] font-bold text-[#191A1C] leading-tight">
                            {f.formatName}
                          </h3>
                          {entry.items.length > 1 && (
                            <span className="text-[9.5px] font-bold px-1 py-0.5 bg-[#F7F7F7] border border-black/15">
                              ×{entry.items.length}
                            </span>
                          )}
                          <span
                            className={`px-1 py-0.5 text-[9px] font-bold rounded-[2px] ${badge.badgeClass}`}
                          >
                            {f.categoryTag}
                          </span>
                        </div>
                        <p className="text-[11.5px] text-[#191A1C]/65 mt-0.5">
                          {f.publisher}
                          {section ? ` · ${section.shortLabel}` : ""}
                          {entry.earliestDeadline ? ` · ${entry.earliestDeadline}` : ""}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#FFFFA8] text-[#7C705A] text-[10px] font-bold shrink-0">
                        <AlertTriangle className="w-3 h-3" />
                        <span>Check</span>
                      </span>
                    </div>

                    <p className="text-[12.5px] text-[#191A1C]/80 leading-relaxed">{reason}</p>

                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="px-2 py-1 bg-[#F7F7F7] border border-black/[0.08] text-[#191A1C]/75">
                        In the sheet:{" "}
                        <strong className="text-[#191A1C] font-bold tabular-nums">
                          {prod ? f.dimensions : "no size"}
                        </strong>
                      </span>
                      {standard && (
                        <span className="px-2 py-1 bg-[#A7F3CF]/30 border border-[#149B63]/30 text-[#0E3B2A]">
                          Standard:{" "}
                          <strong className="font-bold tabular-nums">
                            {standard.standardDimensions}
                            {standard.standardBleedMm
                              ? ` · +${standard.standardBleedMm} mm bleed`
                              : ""}
                          </strong>
                        </span>
                      )}
                    </div>

                    {canEdit && (
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        {standard && (
                          <button
                            type="button"
                            onClick={() => onSnapToStandard(f)}
                            className="btn-morph px-3.5 py-1.5 bg-[#191A1C] text-white text-[11.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Scale className="w-3.5 h-3.5" />
                            <span>Use standard size</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onKeepCustom(f)}
                          className="btn-morph px-3.5 py-1.5 bg-white border border-black/20 hover:border-black text-[#191A1C] text-[11.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <SkipForward className="w-3.5 h-3.5" />
                          <span>Keep as custom</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenFormat(f.id)}
                          className="px-3 py-1.5 text-[11.5px] font-semibold text-[#191A1C]/75 hover:text-[#191A1C] inline-flex items-center gap-1 cursor-pointer underline-offset-2 hover:underline"
                        >
                          <Ruler className="w-3.5 h-3.5" />
                          <span>Edit details</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
