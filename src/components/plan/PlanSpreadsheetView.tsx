"use client";

import React, { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import { GroupedFormatEntry, MediaFormatItem } from "@/types/mediaPlan";
import { CATEGORY_SECTIONS } from "@/lib/plan/categoryStyles";
import { isIdmlEligible } from "@/lib/plan/idmlGenerator";
import { formatNeedsAttention, showsAspectRatio } from "@/lib/plan/formatHelpers";
import { FormatThumbnail } from "@/components/plan/FormatThumbnail";

export type PlanListMode = "all" | "unique";

type SortField = "deadline" | "formatName" | "publisher" | "size";

interface PlanSpreadsheetViewProps {
  formats: MediaFormatItem[];
  sizeGroups: GroupedFormatEntry[];
  mode: PlanListMode;
  canEdit: boolean;
  onSelectFormat: (formatId: string) => void;
  onDownloadTemplate: (format: MediaFormatItem) => void;
  onAddFormat?: () => void;
}

const NO_DATE = "9999-12-31";

function hasSize(format: MediaFormatItem): boolean {
  return format.width > 0 && format.height > 0;
}

function compareFormats(a: MediaFormatItem, b: MediaFormatItem, field: SortField): number {
  if (field === "formatName") return a.formatName.localeCompare(b.formatName);
  if (field === "publisher") return a.publisher.localeCompare(b.publisher);
  if (field === "size") {
    if (a.unit !== b.unit) return a.unit === "mm" ? -1 : 1;
    return b.width * b.height - a.width * a.height;
  }
  return (a.deadlineIso || NO_DATE).localeCompare(b.deadlineIso || NO_DATE);
}

/** Short note under the size when a format needs a human decision. */
function attentionNote(format: MediaFormatItem): string | null {
  if (format.anomaly && !format.anomaly.resolved) {
    return `Spec: ${format.anomaly.standardDimensions}`;
  }
  if (!hasSize(format) && format.categoryTag !== "Audio") return "Size missing";
  if (format.parseWarning) return format.parseWarning;
  return null;
}

function SizeCell({ format, note }: { format: MediaFormatItem; note: string | null }) {
  let size: React.ReactNode = null;
  if (hasSize(format)) {
    size = (
      <>
        {format.dimensions}
        {showsAspectRatio(format) && (
          <span className="text-[#191A1C]/45"> {format.ratioLabel}</span>
        )}
      </>
    );
  } else if (format.categoryTag === "Audio") {
    size = format.durationSec ? `Audio · ${format.durationSec} s` : "Audio";
  }

  return (
    <div className="min-w-0">
      {size && <div className="whitespace-nowrap">{size}</div>}
      {note && (
        <div className="text-[#7C705A] font-medium truncate" title={note}>
          {note}
        </div>
      )}
    </div>
  );
}

function DeadlineCell({ label }: { label?: string }) {
  if (!label || label === "TBD") return <span className="text-[#191A1C]/35">TBD</span>;
  return <span className="whitespace-nowrap">{label}</span>;
}

export function PlanSpreadsheetView({
  formats,
  sizeGroups,
  mode,
  canEdit,
  onSelectFormat,
  onDownloadTemplate,
  onAddFormat,
}: PlanSpreadsheetViewProps) {
  const [sortField, setSortField] = useState<SortField>("deadline");
  const [sortAsc, setSortAsc] = useState(true);
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const [downloadedId, setDownloadedId] = useState<string | null>(null);

  const showSourceRow = formats.some((f) => typeof f.sourceRow === "number");

  const groups = useMemo(() => {
    const direction = sortAsc ? 1 : -1;
    return CATEGORY_SECTIONS.map((section, order) => {
      const rows = formats
        .filter((f) => f.sectionCategory === section.category)
        .sort((a, b) => direction * compareFormats(a, b, sortField));
      const firstDeadline = rows.reduce(
        (min, f) => ((f.deadlineIso || NO_DATE) < min ? f.deadlineIso || NO_DATE : min),
        NO_DATE
      );
      return { section, order, rows, firstDeadline };
    })
      .filter((group) => group.rows.length > 0)
      .sort((a, b) => a.firstDeadline.localeCompare(b.firstDeadline) || a.order - b.order);
  }, [formats, sortField, sortAsc]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc((asc) => !asc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const toggleGroup = (id: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const downloadTemplate = (event: React.MouseEvent, format: MediaFormatItem) => {
    event.stopPropagation();
    onDownloadTemplate(format);
    setDownloadedId(format.id);
    window.setTimeout(() => setDownloadedId((id) => (id === format.id ? null : id)), 2000);
  };

  const rowProps = (formatId: string) => ({
    onClick: () => onSelectFormat(formatId),
    onKeyDown: (event: React.KeyboardEvent) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        onSelectFormat(formatId);
      }
    },
    tabIndex: 0,
    className:
      "border-t border-black/[0.05] hover:bg-black/[0.025] focus:bg-black/[0.04] focus:outline-none cursor-pointer",
  });

  const templateCell = (format: MediaFormatItem) =>
    isIdmlEligible(format) ? (
      <button
        type="button"
        onClick={(event) => downloadTemplate(event, format)}
        className="font-semibold text-[#191A1C] underline-offset-2 hover:underline cursor-pointer whitespace-nowrap"
        title="Download the blank InDesign template (.idml)"
      >
        {downloadedId === format.id ? "Downloaded" : "Template"}
      </button>
    ) : null;

  const sortHeader = (field: SortField, label: string, className = "") => (
    <th className={`py-2 px-3 font-medium ${className}`}>
      <button
        type="button"
        onClick={() => handleSort(field)}
        className="hover:text-[#191A1C] cursor-pointer"
      >
        {label}
        {sortField === field && <span aria-hidden="true"> {sortAsc ? "↑" : "↓"}</span>}
      </button>
    </th>
  );

  const cell = "py-2 px-3 align-middle";

  return (
    <div className="w-full flex flex-col gap-2">
      <div className="w-full border border-black/[0.08] overflow-x-auto">
        {mode === "all" ? (
          <table className="w-full min-w-[760px] text-left border-collapse text-[12px] text-[#191A1C]">
            <thead>
              <tr className="text-[#191A1C]/55">
                {showSourceRow && (
                  <th className="py-2 px-3 font-medium w-12" title="Row in the uploaded spreadsheet">
                    Row
                  </th>
                )}
                <th className="w-12" aria-label="Shape" />
                {sortHeader("formatName", "Format")}
                {sortHeader("publisher", "Publisher")}
                {sortHeader("size", "Size", "w-44")}
                <th className="py-2 px-3 font-medium w-16">Bleed</th>
                {sortHeader("deadline", "Deadline", "w-24")}
                <th className="w-28" aria-label="Template" />
              </tr>
            </thead>
            {groups.map(({ section, rows }) => {
              const isCollapsed = collapsed.has(section.id);
              return (
                <tbody key={section.id}>
                  <tr className="border-t border-black/[0.08]">
                    <td colSpan={showSourceRow ? 8 : 7} className="px-3 pt-4 pb-1.5">
                      <button
                        type="button"
                        onClick={() => toggleGroup(section.id)}
                        aria-expanded={!isCollapsed}
                        className="inline-flex items-center gap-2 cursor-pointer"
                      >
                        <ChevronDown
                          className={`w-3.5 h-3.5 text-[#191A1C]/45 transition-transform ${
                            isCollapsed ? "-rotate-90" : ""
                          }`}
                        />
                        <span className={`w-[3px] h-3 ${section.stripe}`} aria-hidden="true" />
                        <span className="font-semibold">{section.title}</span>
                        <span className="text-[#191A1C]/45">{rows.length}</span>
                      </button>
                    </td>
                  </tr>
                  {!isCollapsed &&
                    rows.map((format) => (
                      <tr key={format.id} {...rowProps(format.id)}>
                        {showSourceRow && (
                          <td
                            className={`${cell} text-[#191A1C]/45 tabular-nums`}
                            title={
                              format.sourceRow
                                ? `${format.sourceSheet ? `${format.sourceSheet}, ` : ""}row ${format.sourceRow}`
                                : undefined
                            }
                          >
                            {format.sourceRow ?? ""}
                          </td>
                        )}
                        <td className={cell}>
                          <FormatThumbnail format={format} boxWidth={28} boxHeight={20} />
                        </td>
                        <td className={`${cell} font-medium`}>{format.formatName}</td>
                        <td className={`${cell} text-[#191A1C]/65`}>{format.publisher}</td>
                        <td className={cell}>
                          <SizeCell format={format} note={attentionNote(format)} />
                        </td>
                        <td className={`${cell} text-[#191A1C]/65 whitespace-nowrap`}>
                          {format.unit === "mm" && hasSize(format) ? `${format.bleedMm} mm` : ""}
                        </td>
                        <td className={cell}>
                          <DeadlineCell label={format.deadline} />
                        </td>
                        <td className={`${cell} text-right`}>{templateCell(format)}</td>
                      </tr>
                    ))}
                </tbody>
              );
            })}
          </table>
        ) : (
          <table className="w-full min-w-[760px] text-left border-collapse text-[12px] text-[#191A1C]">
            <thead>
              <tr className="text-[#191A1C]/55">
                <th className="w-12" aria-label="Shape" />
                <th className="py-2 px-3 font-medium w-44">Size</th>
                <th className="py-2 px-3 font-medium w-16">Bleed</th>
                <th className="py-2 px-3 font-medium">Used for</th>
                <th className="py-2 px-3 font-medium w-16 text-right">Count</th>
                <th className="py-2 px-3 font-medium w-28">First deadline</th>
                <th className="w-28" aria-label="Template" />
              </tr>
            </thead>
            <tbody>
              {sizeGroups.map((entry) => {
                const format = entry.master;
                const flagged = entry.items.find(formatNeedsAttention);
                const names = Array.from(new Set(entry.items.map((item) => item.formatName)));
                return (
                  <tr key={format.id} {...rowProps(format.id)}>
                    <td className={cell}>
                      <FormatThumbnail format={format} boxWidth={28} boxHeight={20} />
                    </td>
                    <td className={cell}>
                      <SizeCell
                        format={format}
                        note={flagged ? attentionNote(flagged) : attentionNote(format)}
                      />
                    </td>
                    <td className={`${cell} text-[#191A1C]/65 whitespace-nowrap`}>
                      {format.unit === "mm" && hasSize(format) ? `${format.bleedMm} mm` : ""}
                    </td>
                    <td className={`${cell} text-[#191A1C]/65 max-w-0`}>
                      <div className="truncate" title={names.join(", ")}>
                        {names.join(", ")}
                      </div>
                    </td>
                    <td className={`${cell} text-right tabular-nums`}>{entry.items.length}</td>
                    <td className={cell}>
                      <DeadlineCell label={entry.earliestDeadline} />
                    </td>
                    <td className={`${cell} text-right`}>{templateCell(format)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {canEdit && onAddFormat && (
        <button
          type="button"
          onClick={onAddFormat}
          className="self-start px-3 py-1.5 text-[12px] font-medium text-[#191A1C]/65 hover:text-[#191A1C] cursor-pointer"
        >
          + Add format
        </button>
      )}
    </div>
  );
}
