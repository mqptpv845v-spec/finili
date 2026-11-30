"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { MediaPlanDocument } from "@/types/mediaPlan";
import { countFormatsNeedingAttention } from "@/lib/plan/formatHelpers";

interface ImportFeedbackProps {
  plan: MediaPlanDocument;
  onReview: () => void;
  onDismiss: () => void;
}

const COLUMN_LABELS: Record<string, string> = {
  formatName: "format name",
  publisher: "publisher",
  dimensions: "dimensions",
  deadline: "deadline",
  fileType: "file type",
  colorProfile: "colour profile",
  specsUrl: "spec link",
  safeZone: "safe zone",
  engine: "reader",
};

export function ImportFeedback({ plan, onReview, onDismiss }: ImportFeedbackProps) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const report = plan.parseReport;
  if (!report || dismissed) return null;

  const attention = countFormatsNeedingAttention(plan.formats);
  const total = plan.formats.length;
  const rawConfidence =
    report.confidence || (attention === 0 ? "high" : attention < total / 4 ? "medium" : "low");
  const confidence =
    attention > 0 && rawConfidence === "high" ? "medium" : rawConfidence;
  const privacy = report.privacyReport;
  const matched = report.enrichedCount;
  const notes = plan.deliveryNotes?.length ?? 0;
  const columnEntries = Object.entries(report.detectedColumns || {});
  const mappedColumns = columnEntries.filter(
    ([key, value]) => key !== "engine" && key !== "workbook" && Boolean(value)
  );
  const detected: { key: string; value: string }[] =
    mappedColumns.length > 0
      ? mappedColumns.map(([key, value]) => ({ key, value }))
      : columnEntries.filter(([, value]) => Boolean(value)).map(([key, value]) => ({ key, value }));

  const isAI = report.parseMethod === "ai-multi-agent";
  const reader = isAI
    ? `AI reader${report.aiProvider ? ` (${report.aiProvider})` : ""}`
    : report.parseMethod === "ai-hybrid"
    ? "AI reader"
    : "Fast local reader";

  const tone =
    confidence === "high"
      ? { bg: "bg-[#A7F3CF]/25", border: "border-[#149B63]/30", icon: CheckCircle2, iconColor: "text-[#149B63]" }
      : confidence === "medium"
      ? { bg: "bg-[#FFFFA8]/50", border: "border-[#7C705A]/30", icon: AlertTriangle, iconColor: "text-[#7C705A]" }
      : { bg: "bg-[#FFADEB]/30", border: "border-[#520037]/25", icon: AlertTriangle, iconColor: "text-[#520037]" };

  const headline =
    confidence === "high"
      ? `Read ${plan.sourceFileName ? "the spreadsheet" : "the plan"} cleanly`
      : confidence === "medium"
      ? "Most of the plan came through — a few things need a look"
      : "Only part of the plan could be read";

  const handleDismiss = () => {
    setDismissed(true);
    onDismiss();
  };

  return (
    <section
      className={`w-full ${tone.bg} border ${tone.border} flex flex-col`}
      aria-live="polite"
    >
      <div className="px-4 sm:px-5 py-3.5 flex items-start gap-3">
        <tone.icon className={`shrink-0 mt-0.5 ${tone.iconColor}`} style={{ width: 18, height: 18 }} />

        <div className="flex-1 min-w-0 flex flex-col gap-2">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <h2 className="text-[14px] font-bold text-[#191A1C] leading-snug">{headline}</h2>
            <span className="text-[11.5px] text-[#191A1C]/60">
              {plan.sourceFileName ? `“${plan.sourceFileName}”` : ""} · {reader}
            </span>
          </div>

          {/* Key numbers */}
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[12px]">
            <Fact value={total} label={total === 1 ? "format" : "formats"} strong />
            {report.sheetsUsed.length > 0 && (
              <Fact
                value={report.sheetsUsed.length}
                label={report.sheetsUsed.length === 1 ? "sheet" : "sheets"}
              />
            )}
            {matched > 0 && <Fact value={matched} label="matched to publisher specs" accent />}
            {notes > 0 && <Fact value={notes} label={notes === 1 ? "delivery note" : "delivery notes"} />}
            {attention > 0 && <Fact value={attention} label="need a check" warn />}
          </div>

          {/* Privacy proof */}
          {privacy && (
            <p className="text-[11.5px] text-[#191A1C]/75 leading-relaxed inline-flex items-start gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#149B63]" />
              <span>
                {privacy.strippedColumns.length > 0 ? (
                  <>
                    <strong className="font-semibold text-[#191A1C]">
                      {privacy.strippedColumns.length} commercial column
                      {privacy.strippedColumns.length === 1 ? "" : "s"}
                    </strong>{" "}
                    and {privacy.redactedCellsCount} cell
                    {privacy.redactedCellsCount === 1 ? "" : "s"} removed in your browser before
                    anything left this device
                    {privacy.droppedFinancialRows > 0
                      ? ` · ${privacy.droppedFinancialRows} budget rows skipped`
                      : ""}
                    .
                  </>
                ) : (
                  <>No prices or contact details were found — nothing to remove.</>
                )}
              </span>
            </p>
          )}

          {report.notices && report.notices.length > 0 && (
            <ul className="flex flex-col gap-1">
              {report.notices.map((notice) => (
                <li key={notice} className="text-[11.5px] text-[#520037] inline-flex items-start gap-1.5">
                  <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{notice}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          className="p-1 text-[#191A1C]/45 hover:text-[#191A1C] cursor-pointer shrink-0"
          aria-label="Dismiss import summary"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="px-4 sm:px-5 pb-3 flex flex-wrap items-center gap-2">
        {attention > 0 && (
          <button
            type="button"
            onClick={onReview}
            className="btn-morph px-4 py-1.5 bg-[#191A1C] text-white text-[11.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>Review {attention} flagged format{attention === 1 ? "" : "s"}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={() => setDetailsOpen((v) => !v)}
          className="px-3 py-1.5 bg-white/70 border border-black/15 hover:border-black text-[11.5px] font-semibold text-[#191A1C] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <span>{detailsOpen ? "Hide details" : "What we read"}</span>
          {detailsOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
        {attention === 0 && (
          <span className="text-[11.5px] font-semibold text-[#0E3B2A] inline-flex items-center gap-1">
            <Check className="w-3.5 h-3.5" /> All sizes look good
          </span>
        )}
      </div>

      {detailsOpen && (
        <div className="border-t border-black/[0.08] px-4 sm:px-5 py-3.5 bg-white/60 flex flex-col gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11.5px]">
            <div className="flex flex-col gap-1.5">
              <h3 className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#191A1C]/55">
                Sheets
              </h3>
              <p className="text-[#191A1C]/80">
                Scanned {report.sheetsScanned.length}
                {report.sheetsScanned.length ? `: ${report.sheetsScanned.join(", ")}` : ""}
              </p>
              {report.sheetsUsed.length > 0 && (
                <p className="text-[#191A1C]/80">
                  Used {report.sheetsUsed.length}
                  {report.sheetsUsed.length ? `: ${report.sheetsUsed.join(", ")}` : ""}
                </p>
              )}
              <p className="text-[#191A1C]/55">
                Inspected {report.totalRowsInspected} rows
                {report.aiFallbackReason ? ` · fell back: ${report.aiFallbackReason}` : ""}
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              <h3 className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#191A1C]/55">
                Columns we recognised
              </h3>
              {detected.length > 0 ? (
                <div className="flex flex-wrap gap-1">
                  {detected.map(({ key, value }) => (
                    <span
                      key={key}
                      className="px-1.5 py-0.5 bg-white border border-black/10 text-[10.5px] text-[#191A1C]/80"
                    >
                      {COLUMN_LABELS[key] || key}:{" "}
                      <strong className="font-semibold text-[#191A1C]">{value}</strong>
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-[#191A1C]/55">No column mapping was reported.</p>
              )}
            </div>
          </div>

          {privacy && privacy.strippedColumns.length > 0 && (
            <div className="flex items-start gap-1.5 text-[11.5px] text-[#191A1C]/75">
              <Sparkles className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#7C705A]" />
              <span>
                Removed before upload:{" "}
                <strong className="font-semibold text-[#191A1C]">
                  {privacy.strippedColumns.join(", ")}
                </strong>
              </span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function Fact({
  value,
  label,
  strong,
  accent,
  warn,
}: {
  value: number;
  label: string;
  strong?: boolean;
  accent?: boolean;
  warn?: boolean;
}) {
  const valueClass = warn
    ? "text-[#7C705A]"
    : accent
    ? "text-[#0E3B2A]"
    : "text-[#191A1C]";
  return (
    <span className="inline-flex items-baseline gap-1">
      <strong className={`font-bold tabular-nums ${valueClass} ${strong ? "text-[13.5px]" : "text-[12.5px]"}`}>
        {value}
      </strong>
      <span className="text-[#191A1C]/65">{label}</span>
    </span>
  );
}
