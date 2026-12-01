"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Copy,
  Printer,
  Upload,
} from "lucide-react";
import {
  GroupedFormatEntry,
  MediaFormatItem,
  MediaPlanDocument,
  groupFormatsBySize,
  groupIdenticalFormats,
} from "@/types/mediaPlan";
import { CATEGORY_SECTIONS, getTagBadgeStyle } from "@/lib/plan/categoryStyles";
import { isIdmlEligible } from "@/lib/plan/idmlGenerator";
import { idmlTemplateSpec } from "@/lib/plan/formatHelpers";
import {
  countFormatsNeedingAttention,
  formatDeadlineLabel,
  formatNeedsAttention,
  formatProductionMm,
  mmToPt,
} from "@/lib/plan/formatHelpers";
import { FormatThumbnail } from "@/components/plan/FormatThumbnail";

interface PlanSummaryViewProps {
  plan: MediaPlanDocument;
  onOpenFormat?: (formatId: string) => void;
  isSharedView?: boolean;
}

function uniqueCount(values: string[]): number {
  return new Set(values.filter(Boolean)).size;
}

function SummaryStat({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <div className="bg-white border border-[#191A1C]/12 px-4 py-3.5 flex flex-col gap-1 print-avoid-break">
      <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#191A1C]/55">
        {label}
      </span>
      <span className="text-[22px] font-bold text-[#191A1C] leading-none tracking-tight">
        {value}
      </span>
      {hint && <span className="text-[11px] text-[#191A1C]/60 leading-snug">{hint}</span>}
    </div>
  );
}

function ProductionCell({ format }: { format: MediaFormatItem }) {
  if (format.categoryTag === "Audio") {
    return (
      <span className="text-[12px] font-medium">
        {format.durationSec ? `Audio (${format.durationSec}s)` : "Audio deliverable"}
      </span>
    );
  }

  if (format.unit === "px") {
    if (!(format.width > 0) || !(format.height > 0)) {
      return (
        <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#7C705A] bg-[#FFFFA8] px-1.5 py-0.5">
          <AlertTriangle className="w-3 h-3" />
          Size missing
        </span>
      );
    }
    const meta = [
      format.ratioLabel !== "TBD" ? format.ratioLabel : "",
      format.durationSec ? `${format.durationSec}s` : "",
      format.maxFileSizeMb ? `max ${format.maxFileSizeMb} MB` : "",
    ]
      .filter(Boolean)
      .join(" · ");
    return (
      <div className="flex flex-col gap-0.5 leading-tight">
        <span className="text-[12px] font-medium tabular-nums">{format.dimensions}</span>
        {meta && <span className="text-[10.5px] text-[#191A1C]/55">{meta}</span>}
      </div>
    );
  }

  const prod = formatProductionMm(format);
  if (!prod) {
    return (
      <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#7C705A] bg-[#FFFFA8] px-1.5 py-0.5">
        <AlertTriangle className="w-3 h-3" />
        Size missing
      </span>
    );
  }

  return (
    <div className="flex flex-col gap-0.5 leading-tight">
      <span className="text-[12px] font-medium tabular-nums">
        {prod.trimWidth} × {prod.trimHeight} mm
      </span>
      <span className="text-[10.5px] text-[#191A1C]/55 tabular-nums">
        {prod.bleed > 0 ? `+${prod.bleed} mm bleed → ` : "No bleed → "}
        {prod.fullWidth} × {prod.fullHeight} mm · {mmToPt(prod.fullWidth)} × {mmToPt(prod.fullHeight)} pt
      </span>
    </div>
  );
}

export function PlanSummaryView({ plan, onOpenFormat, isSharedView = false }: PlanSummaryViewProps) {
  const [copied, setCopied] = useState(false);

  const grouped = useMemo(() => groupIdenticalFormats(plan.formats), [plan.formats]);
  const idmlTemplates = useMemo(
    () =>
      groupFormatsBySize(plan.formats.filter(isIdmlEligible))
        .map((entry) => ({
          format: entry.master,
          spec: idmlTemplateSpec(entry.master),
          count: entry.items.length,
        }))
        .filter(
          (row): row is { format: typeof row.format; spec: NonNullable<typeof row.spec>; count: number } =>
            Boolean(row.spec)
        ),
    [plan.formats]
  );
  const sections = useMemo(
    () =>
      CATEGORY_SECTIONS.map((style) => ({
        style,
        entries: grouped
          .filter((e) => e.master.sectionCategory === style.category)
          .sort((a, b) => {
            const isoA = a.earliestDeadlineIso || "9999-12-31";
            const isoB = b.earliestDeadlineIso || "9999-12-31";
            return isoA.localeCompare(isoB);
          }),
      })).filter((s) => s.entries.length > 0),
    [grouped]
  );

  const stats = useMemo(() => {
    const attention = countFormatsNeedingAttention(plan.formats);
    const dated = plan.formats
      .map((f) => f.deadlineIso)
      .filter((iso): iso is string => Boolean(iso && /^\d{4}-\d{2}-\d{2}$/.test(iso)))
      .sort();
    return {
      total: plan.formats.length,
      uniqueFormats: grouped.length,
      publishers: uniqueCount(plan.formats.map((f) => f.publisher)),
      channels: sections.length,
      ready: plan.formats.length - attention,
      attention,
      idmlEligible: idmlTemplates.length,
      firstDeadline: dated[0] ? formatDeadlineLabel(dated[0]) : "—",
      lastDeadline: dated[dated.length - 1] ? formatDeadlineLabel(dated[dated.length - 1]) : "—",
      notes: plan.deliveryNotes?.length ?? 0,
    };
  }, [plan.formats, plan.deliveryNotes, grouped.length, sections.length, idmlTemplates.length]);

  const handlePrint = () => {
    if (typeof window === "undefined") return;
    const previousTitle = document.title;
    document.title = `${plan.clientName} — ${plan.campaignName} — Plan Summary`;
    let restored = false;
    const restore = () => {
      if (restored) return;
      restored = true;
      document.title = previousTitle;
      window.removeEventListener("afterprint", restore);
    };
    window.addEventListener("afterprint", restore);
    window.print();
    // Safari/Firefox may not fire afterprint reliably; restore after a beat.
    setTimeout(restore, 1500);
  };

  const handleCopySummary = async () => {
    const lines: string[] = [
      `${plan.clientName} — ${plan.campaignName}`,
      `${stats.total} formats across ${stats.channels} channels · ${stats.publishers} publishers`,
      "",
    ];
    for (const section of sections) {
      lines.push(section.style.title.toUpperCase());
      for (const entry of section.entries) {
        const f = entry.master;
        const prod = formatProductionMm(f);
        const size = prod
          ? f.unit === "px"
            ? f.dimensions
            : `${prod.fullWidth} × ${prod.fullHeight} mm (incl. ${prod.bleed} mm bleed)`
          : "size missing";
        const placed = entry.items.length > 1 ? ` ×${entry.items.length}` : "";
        lines.push(
          `- ${f.formatName}${placed} · ${f.publisher} · ${size} · ${entry.earliestDeadline || "deadline TBD"}`
        );
      }
      lines.push("");
    }
    if (plan.deliveryNotes?.length) {
      lines.push("DELIVERY NOTES");
      for (const note of plan.deliveryNotes) {
        lines.push(`- ${note.title}: ${note.body}`);
      }
    }
    try {
      await navigator.clipboard.writeText(lines.join("\n").trim());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable — nothing else to do.
    }
  };

  const attentionEntries = useMemo(
    () => grouped.filter((e) => e.items.some(formatNeedsAttention)),
    [grouped]
  );

  return (
    <div className="w-full flex flex-col gap-7 print-summary-root">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex flex-col gap-1">
          <h2 className="text-[22px] sm:text-[26px] font-bold text-[#191A1C] tracking-tight leading-none">
            Plan summary
          </h2>
          <p className="text-[12.5px] text-[#191A1C]/65 max-w-xl">
            Everything on one page: sizes including bleed, deadlines and publisher specs. Print or
            save as PDF to share with a printer, a client or the production team.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopySummary}
            className="btn-morph px-4 py-2 bg-white border border-black/20 hover:border-black text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? "Copied" : "Copy as text"}</span>
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="btn-morph px-5 py-2 bg-[#191A1C] text-white text-[12px] font-semibold hover:bg-black inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print / Save as PDF</span>
          </button>
        </div>
      </div>

      {/* Print letterhead */}
      <div className="hidden print-only block border-b-2 border-[#191A1C] pb-4">
        <div className="flex items-end justify-between gap-6">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#191A1C]/60">
              Finali Plan · Plan summary
            </span>
            <h1 className="text-[30px] font-bold tracking-tight leading-none mt-1">
              {plan.clientName}
            </h1>
            <p className="text-[14px] text-[#191A1C]/70 mt-1">{plan.campaignName}</p>
          </div>
          <div className="text-right text-[10.5px] text-[#191A1C]/60 leading-snug">
            <p>{plan.sourceFileName ? `Source: ${plan.sourceFileName}` : "Created in Finali Plan"}</p>
            <p>Printed {new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</p>
            {isSharedView && <p>Shared plan · v{plan.version}</p>}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5">
        <SummaryStat label="Formats" value={stats.total} hint={`${stats.uniqueFormats} unique`} />
        <SummaryStat label="Channels" value={stats.channels} hint={`${stats.publishers} publishers`} />
        <SummaryStat
          label="Ready"
          value={stats.ready}
          hint={stats.attention > 0 ? `${stats.attention} need a check` : "All checks passed"}
        />
        <SummaryStat label="InDesign" value={stats.idmlEligible} hint="blank .idml templates" />
        <SummaryStat label="First deadline" value={stats.firstDeadline} />
        <SummaryStat label="Last deadline" value={stats.lastDeadline} />
      </div>

      {attentionEntries.length > 0 && (
        <section className="bg-[#FFFFA8]/60 border border-[#7C705A]/30 print-avoid-break">
          <div className="px-4 py-3 border-b border-[#7C705A]/20 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#7C705A]" />
            <h3 className="text-[13px] font-bold text-[#191A1C]">
              Needs a quick check ({attentionEntries.length})
            </h3>
          </div>
          <ul className="px-4 py-2 flex flex-col divide-y divide-[#7C705A]/15">
            {attentionEntries.map((entry) => {
              const f = entry.master;
              const issue =
                entry.items.find(formatNeedsAttention)?.parseWarning ||
                f.anomaly?.message ||
                "Missing size";
              return (
                <li key={f.id} className="py-2 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-bold text-[#191A1C] truncate">
                      {f.formatName}
                      <span className="font-normal text-[#191A1C]/60"> · {f.publisher}</span>
                    </p>
                    <p className="text-[11.5px] text-[#191A1C]/75 leading-snug">{issue}</p>
                  </div>
                  {onOpenFormat && (
                    <button
                      type="button"
                      onClick={() => onOpenFormat(f.id)}
                      className="no-print shrink-0 inline-flex items-center gap-1 px-2 py-1 text-[10.5px] font-bold bg-white border border-black/15 hover:border-black cursor-pointer"
                    >
                      Fix <ArrowUpRight className="w-3 h-3" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {sections.length === 0 ? (
        <div className="w-full bg-[#F7F7F7] border border-black/10 p-10 flex flex-col items-center text-center gap-2">
          <Upload className="w-5 h-5 text-black/40" />
          <p className="text-[13px] text-[#191A1C]/70">
            Add or import formats to build a plan summary.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-7">
          {sections.map(({ style, entries }) => (
            <section key={style.id} id={`summary-${style.id}`} className="w-full">
              <div className={`w-full h-1 ${style.stripe}`} />
              <div className="bg-[#F7F7F7] border border-t-0 border-black/[0.08]">
                <div className="px-4 py-3 flex items-baseline justify-between gap-3 border-b border-black/[0.08] print-avoid-break">
                  <h3 className="text-[15px] font-bold text-[#191A1C] tracking-tight">
                    {style.title}
                  </h3>
                  <span className="text-[11px] font-semibold text-[#191A1C]/55">
                    {entries.length} {entries.length === 1 ? "format" : "formats"}
                  </span>
                </div>

                <table className="w-full text-left border-collapse summary-table">
                  <thead className="hidden sm:table-header-group">
                    <tr className="text-[9.5px] font-bold uppercase tracking-[0.1em] text-[#191A1C]/50">
                      <th className="px-4 py-2 font-bold w-[72px]">Size</th>
                      <th className="px-2 py-2 font-bold">Format &amp; publisher</th>
                      <th className="px-2 py-2 font-bold">Production size</th>
                      <th className="px-2 py-2 font-bold">File &amp; colour</th>
                      <th className="px-2 py-2 font-bold">Deadline</th>
                      <th className="px-4 py-2 font-bold text-right">Specs</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entries.map((entry: GroupedFormatEntry) => {
                      const f = entry.master;
                      const badge = getTagBadgeStyle(f.categoryTag);
                      const needsCheck = entry.items.some(formatNeedsAttention);
                      const hasSpecs = /^https?:\/\//i.test(f.specsUrl || "");
                      return (
                        <tr
                          key={f.id}
                          className="border-t border-black/[0.07] align-top print-avoid-break"
                        >
                          <td className="px-4 py-3">
                            <FormatThumbnail format={f} boxWidth={56} boxHeight={36} />
                          </td>
                          <td className="px-2 py-3">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-[13px] font-bold text-[#191A1C] leading-tight">
                                {f.formatName}
                              </span>
                              {entry.items.length > 1 && (
                                <span className="text-[9.5px] font-bold px-1 bg-white border border-black/15">
                                  ×{entry.items.length}
                                </span>
                              )}
                              <span className={`px-1 py-0.5 text-[9px] font-bold rounded-[2px] ${badge.badgeClass}`}>
                                {f.categoryTag}
                              </span>
                              {needsCheck && (
                                <span className="inline-flex items-center gap-0.5 text-[9.5px] font-bold text-[#7C705A] bg-[#FFFFA8] px-1">
                                  <AlertTriangle className="w-2.5 h-2.5" /> Check
                                </span>
                              )}
                            </div>
                            <p className="text-[11.5px] text-[#191A1C]/65 mt-0.5">{f.publisher}</p>
                            {(f.bookingNumber || f.deliveryCode) && (
                              <p className="text-[10.5px] text-[#191A1C]/55 mt-0.5 tabular-nums">
                                {[f.bookingNumber, f.deliveryCode].filter(Boolean).join(" · ")}
                              </p>
                            )}
                            {f.safeZone && (
                              <p className="text-[10.5px] text-[#191A1C]/55 mt-0.5 leading-snug">
                                Safe zone: {f.safeZone}
                              </p>
                            )}
                          </td>
                          <td className="px-2 py-3">
                            <ProductionCell format={f} />
                          </td>
                          <td className="px-2 py-3 leading-tight">
                            <span className="text-[12px] text-[#191A1C] block">{f.fileType || "—"}</span>
                            <span className="text-[10.5px] text-[#191A1C]/60 block">
                              {f.colorProfile || "Colour profile TBD"}
                            </span>
                          </td>
                          <td className="px-2 py-3 align-top">
                            <span className="text-[12px] font-medium text-[#191A1C] block">
                              {formatDeadlineLabel(entry.earliestDeadlineIso) ||
                                entry.earliestDeadline ||
                                "TBD"}
                            </span>
                            {f.maxFileSizeMb ? (
                              <span className="text-[10.5px] text-[#191A1C]/55">
                                max {f.maxFileSizeMb} MB
                              </span>
                            ) : null}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {hasSpecs ? (
                              <a
                                href={f.specsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#191A1C] hover:underline underline-offset-2"
                              >
                                <span className="truncate max-w-[110px]">{f.specsLabel || "Specs"}</span>
                                <ArrowUpRight className="w-3 h-3 shrink-0" />
                              </a>
                            ) : (
                              <span className="text-[11px] text-[#191A1C]/45">No link</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>
      )}

      {plan.deliveryNotes && plan.deliveryNotes.length > 0 && (
        <section className="w-full border border-black/[0.1] print-avoid-break">
          <div className="px-4 py-3 border-b border-black/[0.08] flex items-center justify-between">
            <h3 className="text-[14px] font-bold text-[#191A1C]">Delivery notes &amp; instructions</h3>
            <span className="text-[11px] font-semibold text-[#191A1C]/55">{plan.deliveryNotes.length}</span>
          </div>
          <ol className="px-4 py-3 grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {plan.deliveryNotes.map((note) => (
              <li key={note.id} className="bg-white border border-black/[0.08] p-3">
                <p className="text-[12px] font-bold text-[#191A1C]">{note.title}</p>
                <p className="text-[11.5px] text-[#191A1C]/75 leading-relaxed mt-0.5">{note.body}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {idmlTemplates.length > 0 && (
        <section className="border border-black/[0.12] print-avoid-break">
          <div className="px-4 py-2 bg-[#F7F7F7] border-b border-black/[0.08] flex items-baseline justify-between gap-2">
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-[#191A1C]">
              InDesign templates included
            </h2>
            <span className="text-[11px] font-semibold text-[#191A1C]/55">
              {stats.idmlEligible} .idml · trim, bleed &amp; locked safe-area guide
            </span>
          </div>
          <table className="summary-table w-full text-left border-collapse">
            <thead>
              <tr className="bg-black/[0.03] text-[10px] uppercase tracking-wider text-[#191A1C]/55">
                <th className="px-4 py-1.5 font-bold">Format</th>
                <th className="px-3 py-1.5 font-bold">Page (full)</th>
                <th className="px-3 py-1.5 font-bold">With bleed</th>
                <th className="px-3 py-1.5 font-bold">Safe area</th>
                <th className="px-3 py-1.5 font-bold">Scale</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06]">
              {idmlTemplates.map(({ format, spec, count }) => (
                <tr key={`idml-${format.id}`}>
                  <td className="px-4 py-1.5 text-[11.5px] text-[#191A1C]">
                    <span className="font-semibold">{format.formatName}</span>
                    <span className="text-[#191A1C]/55"> · {format.publisher}</span>
                    {count > 1 && <span className="text-[#191A1C]/45"> (×{count})</span>}
                  </td>
                  <td className="px-3 py-1.5 text-[11.5px] tabular-nums whitespace-nowrap">
                    {spec.widthMm} × {spec.heightMm} mm
                  </td>
                  <td className="px-3 py-1.5 text-[11.5px] tabular-nums whitespace-nowrap">
                    {spec.bleedMm > 0
                      ? `${spec.widthMm + spec.bleedMm * 2} × ${spec.heightMm + spec.bleedMm * 2} mm`
                      : "—"}
                  </td>
                  <td className="px-3 py-1.5 text-[11.5px] tabular-nums whitespace-nowrap">
                    {spec.safeMm} mm
                  </td>
                  <td className="px-3 py-1.5 text-[11.5px] tabular-nums whitespace-nowrap">
                    {spec.scaleDenominator > 1
                      ? `1:${spec.scaleDenominator} (${spec.docWidthMm} × ${spec.docHeightMm} mm)`
                      : "1:1"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {(plan.parseReport?.privacyReport?.strippedColumns.length ?? 0) > 0 && (
        <p className="text-[12px] text-[#191A1C]/75 leading-relaxed print-avoid-break">
          <strong className="font-semibold text-[#191A1C]">Prices stayed in the browser.</strong>{" "}
          Removed: {plan.parseReport?.privacyReport?.strippedColumns.join(", ")}.
        </p>
      )}

      <p className="text-[10.5px] text-[#191A1C]/45 no-print">
        Tip: In the print dialog choose “Save as PDF”, portrait, and enable “Background graphics” to
        keep the channel colours.
      </p>
    </div>
  );
}
