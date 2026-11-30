"use client";

import React, { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import { GroupedFormatEntry, MediaFormatItem } from "@/types/mediaPlan";
import { CATEGORY_GROUPS, getSectionStyle } from "@/lib/plan/categoryStyles";
import { isIdmlEligible } from "@/lib/plan/idmlGenerator";
import { formatNeedsAttention, showsAspectRatio } from "@/lib/plan/formatHelpers";
import { FormatThumbnail } from "@/components/plan/FormatThumbnail";

export type PlanListMode = "all" | "unique" | "creatives";

type SortField = "deadline" | "formatName" | "publisher" | "size";

interface PlanSpreadsheetViewProps {
  formats: MediaFormatItem[];
  sizeGroups: GroupedFormatEntry[];
  creativeGroups: GroupedFormatEntry[];
  mode: PlanListMode;
  canEdit: boolean;
  onSelectFormat: (formatId: string) => void;
  onDownloadTemplate: (format: MediaFormatItem) => void;
  onAddFormat?: () => void;
}

const NO_DATE = "9999-12-31";

/** Left edge marker so a row always says which medium it belongs to. */
const ROW_CATEGORY_MARKER = "border-l-[3px]";

function rowClass(format: MediaFormatItem, base: string): string {
  return `${ROW_CATEGORY_MARKER} ${getSectionStyle(format.sectionCategory).leftBorder} ${base}`;
}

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

function CategoryMarker({ format }: { format: MediaFormatItem }) {
  const section = getSectionStyle(format.sectionCategory);
  return (
    <span className="inline-flex items-center gap-1 shrink-0" title={section.title}>
      <span className={`w-2 h-2 rounded-full ${section.dot}`} aria-hidden="true" />
      <span className="sr-only">{section.title}</span>
    </span>
  );
}

function DeadlineCell({ label }: { label?: string }) {
  if (!label || label === "TBD") return <span className="text-[#191A1C]/35">TBD</span>;
  return <span className="whitespace-nowrap">{label}</span>;
}

export function PlanSpreadsheetView({
  formats,
  sizeGroups,
  creativeGroups,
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
  // Creative sets open on demand: the row is the set, the variants are details.
  const [openSets, setOpenSets] = useState<Set<string>>(() => new Set());

  const showSourceRow = formats.some((f) => typeof f.sourceRow === "number");

  // OOH and DOOH are separate lists (print vs pixels) but one group, so the
  // plan reads as one medium while the production difference stays obvious.
  const groups = useMemo(() => {
    const direction = sortAsc ? 1 : -1;
    return CATEGORY_GROUPS.map((group, order) => {
      const sections = group.sections.map((section) => ({
        section,
        rows: formats
          .filter((f) => f.sectionCategory === section.category)
          .sort((a, b) => direction * compareFormats(a, b, sortField)),
      }));
      const allRows = sections.flatMap((entry) => entry.rows);
      const firstDeadline = allRows.reduce(
        (min, f) => ((f.deadlineIso || NO_DATE) < min ? f.deadlineIso || NO_DATE : min),
        NO_DATE
      );
      const count = allRows.length;
      return { group, sections: sections.filter((entry) => entry.rows.length > 0), count, order, firstDeadline };
    })
      .filter((entry) => entry.count > 0)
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

  const toggleSet = (id: string) => {
    setOpenSets((prev) => {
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

  const ROW_BASE =
    "border-t border-black/[0.05] hover:bg-black/[0.025] focus:bg-black/[0.04] focus:outline-none cursor-pointer";

  const rowProps = (format: MediaFormatItem) => ({
    onClick: () => onSelectFormat(format.id),
    onKeyDown: (event: React.KeyboardEvent) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        onSelectFormat(format.id);
      }
    },
    tabIndex: 0,
    className: rowClass(format, ROW_BASE),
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
            {groups.map(({ group, sections, count }) => {
              const isCollapsed = collapsed.has(group.id);
              const lead = group.sections[0];
              return (
                <tbody key={group.id}>
                  <tr className="border-t border-black/[0.08]">
                    <td colSpan={showSourceRow ? 8 : 7} className="px-3 pt-4 pb-1.5">
                      <button
                        type="button"
                        onClick={() => toggleGroup(group.id)}
                        aria-expanded={!isCollapsed}
                        className="inline-flex items-center gap-2 cursor-pointer"
                      >
                        <ChevronDown
                          className={`w-3.5 h-3.5 text-[#191A1C]/45 transition-transform ${
                            isCollapsed ? "-rotate-90" : ""
                          }`}
                        />
                        <span className={`w-[3px] h-3 ${lead.stripe}`} aria-hidden="true" />
                        <span className="font-semibold">{group.title}</span>
                        <span className="text-[#191A1C]/45">{count}</span>
                        {sections.length > 1 && (
                          <span className="ml-1 flex items-center gap-1" aria-hidden="true">
                            {sections.map(({ section, rows }) => (
                              <span
                                key={section.id}
                                title={`${section.title}: ${rows.length}`}
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10.5px] font-semibold text-[#191A1C]/60 bg-black/[0.035]"
                              >
                                <span className={`w-2 h-2 rounded-full ${section.dot}`} />
                                {section.shortLabel} {rows.length}
                              </span>
                            ))}
                          </span>
                        )}
                      </button>
                    </td>
                  </tr>
                  {!isCollapsed &&
                    sections.map(({ section, rows }) => (
                      <React.Fragment key={section.id}>
                        {sections.length > 1 && (
                          <tr className="border-t border-black/[0.04]">
                            <td
                              colSpan={showSourceRow ? 8 : 7}
                              className={`pl-8 pr-3 pt-2.5 pb-1 text-[11px] font-semibold text-[#191A1C]/70`}
                            >
                              <span className="inline-flex items-center gap-2">
                                <span className={`w-2 h-2 rounded-full ${section.dot}`} />
                                {section.title}
                                <span className="text-[#191A1C]/40">{rows.length}</span>
                                {section.id === "dooh" && (
                                  <span className="text-[10.5px] font-normal text-[#191A1C]/45">
                                    screens · pixel files
                                  </span>
                                )}
                                {section.id === "ooh" && (
                                  <span className="text-[10.5px] font-normal text-[#191A1C]/45">
                                    printed · bleed + safe area
                                  </span>
                                )}
                              </span>
                            </td>
                          </tr>
                        )}
                        {rows.map((format) => (
                          <tr key={format.id} {...rowProps(format)}>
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
                              <div className="flex items-center gap-2">
                                <CategoryMarker format={format} />
                                <FormatThumbnail format={format} boxWidth={28} boxHeight={20} />
                              </div>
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
                      </React.Fragment>
                    ))}
                </tbody>
              );
            })}
          </table>
        ) : mode === "unique" ? (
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
                  <tr key={format.id} {...rowProps(format)}>
                    <td className={cell}>
                      <div className="flex items-center gap-2">
                        <CategoryMarker format={format} />
                        <FormatThumbnail format={format} boxWidth={28} boxHeight={20} />
                      </div>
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
        ) : (
          <table className="w-full min-w-[760px] text-left border-collapse text-[12px] text-[#191A1C]">
            <thead>
              <tr className="text-[#191A1C]/55">
                <th className="w-12" aria-label="Shape" />
                <th className="py-2 px-3 font-medium">Creative set</th>
                <th className="py-2 px-3 font-medium w-52">Publisher</th>
                <th className="py-2 px-3 font-medium">Sizes</th>
                <th className="py-2 px-3 font-medium w-16 text-right">Formats</th>
                <th className="py-2 px-3 font-medium w-24">Deadline</th>
                <th className="w-28" aria-label="Template" />
              </tr>
            </thead>
            <tbody>
              {creativeGroups.map((entry) => {
                const master = entry.master;
                const isSet = entry.items.length > 1;
                const isOpen = openSets.has(master.id);
                const variants = Array.from(
                  new Map(
                    entry.items.map((item) => [
                      `${item.width}x${item.height}${item.unit}`,
                      item,
                    ])
                  ).values()
                );
                const flagged = entry.items.find(formatNeedsAttention);

                if (!isSet) {
                  return (
                    <tr key={master.id} {...rowProps(master)}>
                      <td className={cell}>
                        <div className="flex items-center gap-2">
                          <CategoryMarker format={master} />
                          <FormatThumbnail format={master} boxWidth={28} boxHeight={20} />
                        </div>
                      </td>
                      <td className={`${cell} font-medium`}>{master.formatName}</td>
                      <td className={`${cell} text-[#191A1C]/65`}>{master.publisher}</td>
                      <td className={cell}>
                        <SizeCell format={master} note={flagged ? attentionNote(flagged) : null} />
                      </td>
                      <td className={`${cell} text-right tabular-nums text-[#191A1C]/45`}>1</td>
                      <td className={cell}>
                        <DeadlineCell label={entry.earliestDeadline} />
                      </td>
                      <td className={`${cell} text-right`}>{templateCell(master)}</td>
                    </tr>
                  );
                }

                return (
                  <React.Fragment key={master.id}>
                    <tr
                      {...rowProps(master)}
                      onClick={() => toggleSet(master.id)}
                      onKeyDown={(event: React.KeyboardEvent) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          toggleSet(master.id);
                        }
                      }}
                      className={rowClass(master, ROW_BASE)}
                    >
                      <td className={cell}>
                        <div className="flex items-center gap-2">
                          <ChevronDown
                            className={`w-3.5 h-3.5 shrink-0 text-[#191A1C]/45 transition-transform ${
                              isOpen ? "" : "-rotate-90"
                            }`}
                          />
                          <FormatThumbnail format={master} boxWidth={22} boxHeight={16} />
                          <CategoryMarker format={master} />
                        </div>
                      </td>
                      <td className={`${cell} font-medium`}>
                        {master.formatName.replace(/\s+[-\u2013\u2014]\s+[^|]{1,60}$/, "").trim() ||
                          master.formatName}
                      </td>
                      <td className={`${cell} text-[#191A1C]/65`}>{master.publisher}</td>
                      <td className={`${cell} text-[#191A1C]/70`}>
                        <div className="flex flex-wrap gap-1">
                          {variants.map((v) => (
                            <span
                              key={v.id}
                              className="px-1.5 py-0.5 bg-black/[0.04] tabular-nums whitespace-nowrap"
                            >
                              {v.dimensions}
                            </span>
                          ))}
                        </div>
                        {flagged && (
                          <div className="text-[#7C705A] font-medium mt-0.5 truncate">
                            {attentionNote(flagged)}
                          </div>
                        )}
                      </td>
                      <td className={`${cell} text-right tabular-nums text-[#191A1C]/60`}>
                        {entry.items.length}
                      </td>
                      <td className={cell}>
                        <DeadlineCell label={entry.earliestDeadline} />
                      </td>
                      <td className={`${cell} text-right text-[#191A1C]/35`}>
                        {isOpen ? "" : "Open set"}
                      </td>
                    </tr>

                    {isOpen &&
                      entry.items.map((variant) => (
                        <tr
                          key={variant.id}
                          {...rowProps(variant)}
                          className={rowClass(
                            variant,
                            "bg-black/[0.015] border-t border-black/[0.04] hover:bg-black/[0.04] focus:bg-black/[0.04] focus:outline-none cursor-pointer"
                          )}
                        >
                          <td className={cell}>
                            <span className="pl-[22px] flex items-center gap-2">
                              <FormatThumbnail format={variant} boxWidth={22} boxHeight={16} />
                              <CategoryMarker format={variant} />
                            </span>
                          </td>
                          <td className={`${cell} pl-10 text-[#191A1C]/70`}>{variant.formatName}</td>
                          <td className={`${cell} text-[#191A1C]/45`}>{variant.publisher}</td>
                          <td className={cell}>
                            <SizeCell format={variant} note={attentionNote(variant)} />
                          </td>
                          <td className={`${cell} text-right tabular-nums text-[#191A1C]/30`}>·</td>
                          <td className={cell}>
                            <DeadlineCell label={variant.deadline} />
                          </td>
                          <td className={`${cell} text-right`}>{templateCell(variant)}</td>
                        </tr>
                      ))}
                  </React.Fragment>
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
