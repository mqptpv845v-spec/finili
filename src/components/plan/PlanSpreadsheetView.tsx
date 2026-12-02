"use client";

import React, { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import {
  CreativeFormatGroup,
  GroupedFormatEntry,
  MediaFormatItem,
  ProductionStatus,
  getFormatVariantLabel,
} from "@/types/mediaPlan";
import { CATEGORY_GROUPS, getSectionStyle } from "@/lib/plan/categoryStyles";
import { isDigitalArtboardEligible, isIdmlEligible } from "@/lib/plan/idmlGenerator";
import {
  PRODUCTION_STATUS_META,
  PRODUCTION_STATUS_ORDER,
  formatDeadlineLabel,
  formatNeedsAttention,
  showsAspectRatio,
} from "@/lib/plan/formatHelpers";
import { FormatThumbnail } from "@/components/plan/FormatThumbnail";

export type PlanListMode = "all" | "creative" | "unique";

type SortField = "deadline" | "formatName" | "publisher" | "size";

interface PlanSpreadsheetViewProps {
  formats: MediaFormatItem[];
  sizeGroups: GroupedFormatEntry[];
  creativeGrouping: {
    creativeGroups: CreativeFormatGroup[];
    standalone: MediaFormatItem[];
  };
  mode: PlanListMode;
  canEdit: boolean;
  onSelectFormat: (formatId: string) => void;
  onDownloadTemplate: (format: MediaFormatItem) => void;
  onDownloadDigital: (format: MediaFormatItem) => void;
  onCycleStatus?: (formatId: string) => void;
  onBulkUpdate?: (
    ids: string[],
    patch: { deadlineIso?: string; deadline?: string; status?: ProductionStatus }
  ) => void;
  onBulkDelete?: (ids: string[]) => void;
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

function DeadlineCell({ label, time }: { label?: string; time?: string }) {
  if (!label || label === "TBD") return <span className="text-[#191A1C]/35">TBD</span>;
  return (
    <span className="whitespace-nowrap">
      {label}
      {time ? <span className="text-[#191A1C]/45"> {time}</span> : null}
    </span>
  );
}

export function PlanSpreadsheetView({
  formats,
  sizeGroups,
  creativeGrouping,
  mode,
  canEdit,
  onSelectFormat,
  onDownloadTemplate,
  onDownloadDigital,
  onCycleStatus,
  onBulkUpdate,
  onBulkDelete,
  onAddFormat,
}: PlanSpreadsheetViewProps) {
  const [sortField, setSortField] = useState<SortField>("deadline");
  const [sortAsc, setSortAsc] = useState(true);
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const [downloadedId, setDownloadedId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [bulkDateIso, setBulkDateIso] = useState("");
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);

  const visibleIdSet = useMemo(() => new Set(formats.map((f) => f.id)), [formats]);
  const activeSelectedIds = useMemo(
    () => Array.from(selectedIds).filter((id) => visibleIdSet.has(id)),
    [selectedIds, visibleIdSet]
  );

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
      return {
        group,
        sections: sections.filter((entry) => entry.rows.length > 0),
        count,
        order,
        firstDeadline,
      };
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

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allSelected =
    formats.length > 0 && activeSelectedIds.length === formats.length;

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(formats.map((f) => f.id)));
    }
  };

  const downloadTemplate = (event: React.MouseEvent, format: MediaFormatItem) => {
    event.stopPropagation();
    onDownloadTemplate(format);
    setDownloadedId(format.id);
    window.setTimeout(() => setDownloadedId((id) => (id === format.id ? null : id)), 2000);
  };

  const downloadDigital = (event: React.MouseEvent, format: MediaFormatItem) => {
    event.stopPropagation();
    onDownloadDigital(format);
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

  const templateCell = (format: MediaFormatItem) => {
    if (isIdmlEligible(format)) {
      return (
        <button
          type="button"
          onClick={(event) => downloadTemplate(event, format)}
          className="font-semibold text-[#191A1C] underline-offset-2 hover:underline cursor-pointer whitespace-nowrap"
          title="Download the blank InDesign template (.idml)"
        >
          {downloadedId === format.id ? "Downloaded" : "Template"}
        </button>
      );
    }
    if (isDigitalArtboardEligible(format)) {
      return (
        <button
          type="button"
          onClick={(event) => downloadDigital(event, format)}
          className="font-semibold text-[#191A1C]/75 hover:text-[#191A1C] underline-offset-2 hover:underline cursor-pointer whitespace-nowrap"
          title="Download SVG artboard with safe-zone guides"
        >
          {downloadedId === format.id ? "Downloaded" : "Artboard"}
        </button>
      );
    }
    return null;
  };

  const statusCell = (format: MediaFormatItem) => {
    const meta = PRODUCTION_STATUS_META[format.status || "todo"];
    if (canEdit && onCycleStatus) {
      return (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onCycleStatus(format.id);
          }}
          title="Click to cycle production status"
          className={`px-1.5 py-0.5 text-[11px] font-semibold cursor-pointer whitespace-nowrap hover:opacity-80 ${meta.pillClass}`}
        >
          {meta.label}
        </button>
      );
    }
    return (
      <span className={`px-1.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${meta.pillClass}`}>
        {meta.label}
      </span>
    );
  };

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
  const allColCount = (canEdit ? 1 : 0) + (showSourceRow ? 1 : 0) + 8;

  const renderTableHead = () => (
    <thead>
      <tr className="text-[#191A1C]/55">
        {canEdit && (
          <th className="py-2 pl-3 pr-1 w-8">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={toggleSelectAll}
              aria-label="Select all formats"
              className="cursor-pointer accent-[#191A1C]"
            />
          </th>
        )}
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
        {sortHeader("deadline", "Deadline", "w-28")}
        <th className="py-2 px-3 font-medium w-24">Status</th>
        <th className="w-24" aria-label="Template" />
      </tr>
    </thead>
  );

  const renderFormatRow = (format: MediaFormatItem, displayLabel?: string) => {
    const refLine = [format.bookingNumber, format.deliveryCode].filter(Boolean).join(" · ");
    return (
      <tr key={format.id} {...rowProps(format)}>
        {canEdit && (
          <td className="py-2 pl-3 pr-1 align-middle" onClick={(e) => e.stopPropagation()}>
            <input
              type="checkbox"
              checked={selectedIds.has(format.id)}
              onChange={() => toggleSelect(format.id)}
              aria-label={`Select ${format.formatName}`}
              className="cursor-pointer accent-[#191A1C]"
            />
          </td>
        )}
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
        <td className={`${cell} font-medium`}>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span title={format.formatName}>{displayLabel || format.formatName}</span>
            {format.changeFlag && (
              <span
                className={`px-1 py-0.5 text-[10px] font-bold ${
                  format.changeFlag === "added"
                    ? "bg-[#84CCEF]/40 text-[#173537]"
                    : "bg-[#FFFFA8] text-[#4A4232]"
                }`}
              >
                {format.changeFlag === "added" ? "New" : "Updated"}
              </span>
            )}
          </div>
          {refLine && (
            <div className="text-[11px] font-normal text-[#191A1C]/50 tabular-nums">{refLine}</div>
          )}
        </td>
        <td className={`${cell} text-[#191A1C]/65`}>{format.publisher}</td>
        <td className={cell}>
          <SizeCell format={format} note={attentionNote(format)} />
        </td>
        <td className={`${cell} text-[#191A1C]/65 whitespace-nowrap`}>
          {format.unit === "mm" && hasSize(format) ? `${format.bleedMm} mm` : ""}
        </td>
        <td className={cell}>
          <DeadlineCell label={format.deadline} time={format.deadlineTime} />
        </td>
        <td className={cell}>{statusCell(format)}</td>
        <td className={`${cell} text-right`}>{templateCell(format)}</td>
      </tr>
    );
  };

  const direction = sortAsc ? 1 : -1;

  return (
    <div className="w-full flex flex-col gap-2">
      {/* Bulk Action Bar */}
      {(mode === "all" || mode === "creative") && canEdit && activeSelectedIds.length > 0 && (
        <div className="flex flex-wrap items-center gap-2.5 bg-[#173537] text-white px-3.5 py-2.5 text-[12px]">
          <span className="font-bold text-[#84CCEF] mr-1">
            {activeSelectedIds.length} selected
          </span>

          {onBulkUpdate && (
            <>
              <div className="flex items-center gap-1.5">
                <input
                  type="date"
                  value={bulkDateIso}
                  onChange={(e) => setBulkDateIso(e.target.value)}
                  className="px-2 py-1 text-[11px] bg-white text-[#191A1C] border border-black/15"
                  aria-label="Bulk deadline date"
                />
                <button
                  type="button"
                  disabled={!bulkDateIso}
                  onClick={() => {
                    if (!bulkDateIso) return;
                    onBulkUpdate(activeSelectedIds, {
                      deadlineIso: bulkDateIso,
                      deadline: formatDeadlineLabel(bulkDateIso) || bulkDateIso,
                    });
                    setSelectedIds(new Set());
                    setBulkDateIso("");
                  }}
                  className="px-2.5 py-1 bg-[#84CCEF] text-[#173537] text-[11px] font-bold disabled:opacity-40 cursor-pointer"
                >
                  Set deadline
                </button>
              </div>

              <select
                value=""
                onChange={(e) => {
                  const val = e.target.value as ProductionStatus;
                  if (!val) return;
                  onBulkUpdate(activeSelectedIds, { status: val });
                  setSelectedIds(new Set());
                }}
                className="px-2 py-1 text-[11px] bg-white text-[#191A1C] border border-black/15 cursor-pointer"
                aria-label="Set production status"
              >
                <option value="">Set status…</option>
                {PRODUCTION_STATUS_ORDER.map((s) => (
                  <option key={s} value={s}>
                    {PRODUCTION_STATUS_META[s].label}
                  </option>
                ))}
              </select>
            </>
          )}

          {onBulkDelete &&
            (confirmBulkDelete ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onBulkDelete(activeSelectedIds);
                    setSelectedIds(new Set());
                    setConfirmBulkDelete(false);
                  }}
                  className="px-2.5 py-1 bg-[#FFADEB] text-[#520037] text-[11px] font-bold cursor-pointer"
                >
                  Confirm delete ({activeSelectedIds.length})
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmBulkDelete(false)}
                  className="px-2 py-1 text-[11px] text-white/75 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmBulkDelete(true)}
                className="px-2.5 py-1 border border-white/25 hover:border-white text-[11px] font-semibold cursor-pointer"
              >
                Delete
              </button>
            ))}

          <button
            type="button"
            onClick={() => {
              setSelectedIds(new Set());
              setConfirmBulkDelete(false);
            }}
            className="ml-auto text-[11px] text-white/75 hover:text-white underline cursor-pointer"
          >
            Clear
          </button>
        </div>
      )}

      <div className="w-full border border-black/[0.08] overflow-x-auto">
        {mode === "all" ? (
          <table className="w-full min-w-[820px] text-left border-collapse text-[12px] text-[#191A1C]">
            {renderTableHead()}
            {groups.map(({ group, sections, count }) => {
              const isCollapsed = collapsed.has(group.id);
              const lead = group.sections[0];
              return (
                <tbody key={group.id}>
                  <tr className="border-t border-black/[0.08]">
                    <td colSpan={allColCount} className="px-3 pt-4 pb-1.5">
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
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-semibold text-[#191A1C]/60 bg-black/[0.035]"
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
                              colSpan={allColCount}
                              className="pl-8 pr-3 pt-2.5 pb-1 text-[11px] font-semibold text-[#191A1C]/70"
                            >
                              <span className="inline-flex items-center gap-2">
                                <span className={`w-2 h-2 rounded-full ${section.dot}`} />
                                {section.title}
                                <span className="text-[#191A1C]/40">{rows.length}</span>
                                {section.id === "dooh" && (
                                  <span className="text-[11px] font-normal text-[#191A1C]/45">
                                    screens · pixel files
                                  </span>
                                )}
                                {section.id === "ooh" && (
                                  <span className="text-[11px] font-normal text-[#191A1C]/45">
                                    printed · bleed + safe area
                                  </span>
                                )}
                              </span>
                            </td>
                          </tr>
                        )}
                        {rows.map((format) => renderFormatRow(format))}
                      </React.Fragment>
                    ))}
                </tbody>
              );
            })}
          </table>
        ) : mode === "creative" ? (
          <table className="w-full min-w-[820px] text-left border-collapse text-[12px] text-[#191A1C]">
            {renderTableHead()}
            {creativeGrouping.creativeGroups.map((cg) => {
              const groupKey = `creative:${cg.key}`;
              const isCollapsed = collapsed.has(groupKey);
              const sortedRows = [...cg.items].sort(
                (a, b) => direction * compareFormats(a, b, sortField)
              );
              const cats = Array.from(new Set(cg.items.map((item) => item.sectionCategory)));
              const pubs = Array.from(new Set(cg.items.map((item) => item.publisher)));
              return (
                <tbody key={groupKey}>
                  <tr className="border-t border-black/[0.08]">
                    <td colSpan={allColCount} className="px-3 pt-4 pb-1.5">
                      <button
                        type="button"
                        onClick={() => toggleGroup(groupKey)}
                        aria-expanded={!isCollapsed}
                        className="w-full inline-flex flex-wrap items-center justify-between gap-2 cursor-pointer text-left"
                      >
                        <span className="inline-flex items-center gap-2 min-w-0">
                          <ChevronDown
                            className={`w-3.5 h-3.5 text-[#191A1C]/45 shrink-0 transition-transform ${
                              isCollapsed ? "-rotate-90" : ""
                            }`}
                          />
                          <span className="inline-flex items-center gap-1 shrink-0" aria-hidden="true">
                            {cats.map((cat) => (
                              <span
                                key={cat}
                                className={`w-2 h-2 rounded-full ${getSectionStyle(cat).dot}`}
                              />
                            ))}
                          </span>
                          <span className="font-semibold text-[#191A1C]">{cg.creativeName}</span>
                          <span className="text-[#191A1C]/45">{cg.items.length}</span>
                          <span className="text-[11px] font-normal text-[#191A1C]/55 truncate">
                            {pubs.slice(0, 4).join(" · ")}
                            {pubs.length > 4 ? ` +${pubs.length - 4}` : ""}
                          </span>
                        </span>
                        <span className="text-[11px] font-normal text-[#191A1C]/55 tabular-nums shrink-0">
                          {cg.earliestDeadline}
                        </span>
                      </button>
                    </td>
                  </tr>
                  {!isCollapsed &&
                    sortedRows.map((format) =>
                      renderFormatRow(format, getFormatVariantLabel(format, cg.creativeName))
                    )}
                </tbody>
              );
            })}
            {creativeGrouping.standalone.length > 0 && (
              <tbody>
                <tr className="border-t border-black/[0.08]">
                  <td colSpan={allColCount} className="px-3 pt-4 pb-1.5">
                    <button
                      type="button"
                      onClick={() => toggleGroup("creative:standalone")}
                      aria-expanded={!collapsed.has("creative:standalone")}
                      className="inline-flex items-center gap-2 cursor-pointer"
                    >
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-[#191A1C]/45 transition-transform ${
                          collapsed.has("creative:standalone") ? "-rotate-90" : ""
                        }`}
                      />
                      <span className="font-semibold text-[#191A1C]">Standalone formats</span>
                      <span className="text-[#191A1C]/45">
                        {creativeGrouping.standalone.length}
                      </span>
                    </button>
                  </td>
                </tr>
                {!collapsed.has("creative:standalone") &&
                  [...creativeGrouping.standalone]
                    .sort((a, b) => direction * compareFormats(a, b, sortField))
                    .map((format) => renderFormatRow(format))}
              </tbody>
            )}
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
                <th className="w-24" aria-label="Template" />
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
