"use client";

import React, { useMemo, useState } from "react";
import { ChevronDown, Plus } from "lucide-react";
import {
  CreativeFormatGroup,
  GroupedFormatEntry,
  MediaFormatItem,
  SectionCategory,
  getFormatVariantLabel,
  groupFormatsByCreative,
} from "@/types/mediaPlan";
import { CATEGORY_GROUPS, getSectionStyle } from "@/lib/plan/categoryStyles";
import { FormatCardItem } from "@/components/plan/FormatCardItem";
import { FormatThumbnail } from "@/components/plan/FormatThumbnail";

interface PlanCardsViewProps {
  formats: MediaFormatItem[];
  sizeGroups: GroupedFormatEntry[];
  creativeGrouping: {
    creativeGroups: CreativeFormatGroup[];
    standalone: MediaFormatItem[];
  };
  mode: "all" | "creative" | "unique";
  canEdit: boolean;
  onSelectFormat: (formatId: string) => void;
  onDownloadIdml: (format: MediaFormatItem) => void;
  onDownloadDigital: (format: MediaFormatItem) => void;
  onCycleStatus?: (formatId: string) => void;
  onAddFormat?: () => void;
}

const NO_DATE = "9999-12-31";

function uniqueSizeReps(items: MediaFormatItem[]): MediaFormatItem[] {
  const seen = new Set<string>();
  const reps: MediaFormatItem[] = [];
  for (const item of items) {
    const key =
      item.width > 0 && item.height > 0
        ? `${item.width}x${item.height}${item.unit}`
        : item.id;
    if (seen.has(key)) continue;
    seen.add(key);
    reps.push(item);
  }
  return reps;
}

function uniqueCategories(items: MediaFormatItem[]): SectionCategory[] {
  return Array.from(new Set(items.map((item) => item.sectionCategory)));
}

function publisherSummary(items: MediaFormatItem[]): string {
  const pubs = Array.from(new Set(items.map((item) => item.publisher).filter(Boolean)));
  if (pubs.length <= 4) return pubs.join(" · ");
  return `${pubs.slice(0, 4).join(" · ")} +${pubs.length - 4}`;
}

export function PlanCardsView({
  formats,
  sizeGroups,
  creativeGrouping,
  mode,
  canEdit,
  onSelectFormat,
  onDownloadIdml,
  onDownloadDigital,
  onCycleStatus,
  onAddFormat,
}: PlanCardsViewProps) {
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const [collapsedSubgroups, setCollapsedSubgroups] = useState<Set<string>>(() => new Set());
  const [expandedCreatives, setExpandedCreatives] = useState<Set<string>>(() => new Set());

  const groups = useMemo(() => {
    return CATEGORY_GROUPS.map((group, order) => {
      const sections = group.sections
        .map((section) => {
          const rows = formats
            .filter((f) => f.sectionCategory === section.category)
            .sort((a, b) => (a.deadlineIso || NO_DATE).localeCompare(b.deadlineIso || NO_DATE));
          return {
            section,
            rows,
            creative: groupFormatsByCreative(rows),
          };
        })
        .filter((entry) => entry.rows.length > 0);
      const allRows = sections.flatMap((entry) => entry.rows);
      const firstDeadline = allRows.reduce(
        (min, f) => ((f.deadlineIso || NO_DATE) < min ? f.deadlineIso || NO_DATE : min),
        NO_DATE
      );
      const subGroupKeys = sections.flatMap((s) =>
        s.creative.creativeGroups.map((cg) => `${s.section.id}:${cg.key}`)
      );
      return { group, sections, count: allRows.length, order, firstDeadline, subGroupKeys };
    })
      .filter((entry) => entry.count > 0)
      .sort((a, b) => a.firstDeadline.localeCompare(b.firstDeadline) || a.order - b.order);
  }, [formats]);

  const toggleGroup = (id: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSubgroup = (subKey: string) => {
    setCollapsedSubgroups((prev) => {
      const next = new Set(prev);
      if (next.has(subKey)) next.delete(subKey);
      else next.add(subKey);
      return next;
    });
  };

  const toggleCreativeOverview = (key: string) => {
    setExpandedCreatives((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  if (mode === "creative") {
    const { creativeGroups, standalone } = creativeGrouping;
    const allExpanded =
      creativeGroups.length > 0 &&
      creativeGroups.every((cg) => expandedCreatives.has(cg.key));

    return (
      <div className="w-full flex flex-col gap-4">
        {creativeGroups.length === 0 && standalone.length === 0 ? (
          <div className="w-full border border-dashed border-black/15 p-8 text-center text-[13px] text-[#191A1C]/60">
            No formats match the current filter.
          </div>
        ) : (
          <>
            {creativeGroups.length > 0 && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-[12px] font-semibold text-[#191A1C]/60">
                  {creativeGroups.length} creative {creativeGroups.length === 1 ? "set" : "sets"}
                  {standalone.length > 0 ? ` · ${standalone.length} standalone` : ""}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (allExpanded) {
                      setExpandedCreatives(new Set());
                    } else {
                      setExpandedCreatives(new Set(creativeGroups.map((cg) => cg.key)));
                    }
                  }}
                  className="text-[12px] font-semibold text-[#191A1C]/70 hover:text-[#191A1C] cursor-pointer"
                >
                  {allExpanded ? "Collapse all" : "Expand all"}
                </button>
              </div>
            )}

            <div className="flex flex-col gap-3">
              {creativeGroups.map((cg) => {
                const isOpen = expandedCreatives.has(cg.key);
                const reps = uniqueSizeReps(cg.items);
                const visibleReps = reps.slice(0, 5);
                const extraReps = Math.max(0, reps.length - visibleReps.length);
                const cats = uniqueCategories(cg.items);
                const pubs = publisherSummary(cg.items);

                return (
                  <section
                    key={cg.key}
                    className="w-full border border-black/[0.09] bg-white"
                  >
                    <button
                      type="button"
                      onClick={() => toggleCreativeOverview(cg.key)}
                      aria-expanded={isOpen}
                      className="w-full px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-left cursor-pointer hover:bg-[#F7F7F7]/60 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <ChevronDown
                          className={`w-4 h-4 text-[#191A1C]/45 shrink-0 transition-transform ${
                            isOpen ? "" : "-rotate-90"
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-[16px] font-bold text-[#191A1C] tracking-tight">
                              {cg.creativeName}
                            </h3>
                            <span className="text-[12px] font-semibold text-[#191A1C]/50">
                              {cg.items.length} {cg.items.length === 1 ? "format" : "formats"}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 mt-0.5 text-[12px] text-[#191A1C]/65 truncate">
                            <span className="inline-flex items-center gap-1 shrink-0">
                              {cats.map((cat) => (
                                <span
                                  key={cat}
                                  className={`w-2 h-2 rounded-full ${getSectionStyle(cat).dot}`}
                                  title={getSectionStyle(cat).title}
                                />
                              ))}
                            </span>
                            <span className="truncate">{pubs}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="hidden sm:flex items-center gap-1.5" aria-hidden="true">
                          {visibleReps.map((rep) => (
                            <FormatThumbnail
                              key={rep.id}
                              format={rep}
                              boxWidth={24}
                              boxHeight={18}
                            />
                          ))}
                          {extraReps > 0 && (
                            <span className="text-[11px] font-semibold text-[#191A1C]/45 pl-0.5">
                              +{extraReps}
                            </span>
                          )}
                        </div>
                        <span className="text-[12px] font-medium text-[#191A1C]/70 tabular-nums">
                          {cg.earliestDeadline}
                        </span>
                      </div>
                    </button>

                    {isOpen && (
                      <div className="border-t border-black/[0.07] p-4 bg-[#F7F7F7]/45">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                          {cg.items.map((format) => (
                            <FormatCardItem
                              key={format.id}
                              format={format}
                              displayTitle={getFormatVariantLabel(format, cg.creativeName)}
                              sectionFormats={cg.items}
                              canEdit={canEdit}
                              onSelect={onSelectFormat}
                              onDownloadIdml={onDownloadIdml}
                              onDownloadDigital={onDownloadDigital}
                              onCycleStatus={onCycleStatus}
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </section>
                );
              })}
            </div>

            {standalone.length > 0 && (
              <section className="w-full flex flex-col gap-3 pt-2">
                {creativeGroups.length > 0 && (
                  <div className="flex items-center gap-2 border-b border-black/[0.08] pb-2">
                    <h3 className="text-[14px] font-bold text-[#191A1C] tracking-tight">
                      Standalone formats
                    </h3>
                    <span className="text-[12px] font-semibold text-[#191A1C]/45">
                      {standalone.length}
                    </span>
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                  {standalone.map((format) => (
                    <FormatCardItem
                      key={format.id}
                      format={format}
                      sectionFormats={standalone}
                      canEdit={canEdit}
                      onSelect={onSelectFormat}
                      onDownloadIdml={onDownloadIdml}
                      onDownloadDigital={onDownloadDigital}
                      onCycleStatus={onCycleStatus}
                    />
                  ))}
                </div>
              </section>
            )}
          </>
        )}

        {canEdit && onAddFormat && (
          <button
            type="button"
            onClick={onAddFormat}
            className="self-start px-3 py-1.5 text-[12px] font-medium text-[#191A1C]/65 hover:text-[#191A1C] inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add format</span>
          </button>
        )}
      </div>
    );
  }

  if (mode === "unique") {
    return (
      <div className="w-full flex flex-col gap-4">
        {sizeGroups.length === 0 ? (
          <div className="w-full border border-dashed border-black/15 p-8 text-center text-[13px] text-[#191A1C]/60">
            No formats match the current filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {sizeGroups.map((entry) => {
              const publishers = Array.from(new Set(entry.items.map((i) => i.publisher)));
              const subtitle =
                publishers.length > 1
                  ? publishers.slice(0, 3).join(", ") + (publishers.length > 3 ? "…" : "")
                  : entry.master.publisher;
              return (
                <FormatCardItem
                  key={entry.master.id}
                  format={entry.master}
                  sectionFormats={sizeGroups.map((e) => e.master)}
                  groupCount={entry.items.length}
                  groupSubtitle={subtitle}
                  canEdit={canEdit}
                  onSelect={onSelectFormat}
                  onDownloadIdml={onDownloadIdml}
                  onDownloadDigital={onDownloadDigital}
                  onCycleStatus={onCycleStatus}
                />
              );
            })}
          </div>
        )}

        {canEdit && onAddFormat && (
          <button
            type="button"
            onClick={onAddFormat}
            className="self-start px-3 py-1.5 text-[12px] font-medium text-[#191A1C]/65 hover:text-[#191A1C] inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add format</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col gap-6">
      {groups.length === 0 ? (
        <div className="w-full border border-dashed border-black/15 p-8 text-center text-[13px] text-[#191A1C]/60">
          No formats match the current filter.
        </div>
      ) : (
        groups.map(({ group, sections, count, subGroupKeys }) => {
          const isCollapsed = collapsed.has(group.id);
          const lead = group.sections[0];
          const allSubCollapsed =
            subGroupKeys.length > 0 &&
            subGroupKeys.every((key) => collapsedSubgroups.has(key));

          return (
            <section key={group.id} className="w-full flex flex-col gap-3">
              <div className="flex items-center justify-between border-b border-black/[0.08] pb-2">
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
                  <span className={`w-[3px] h-3.5 ${lead.stripe}`} aria-hidden="true" />
                  <h3 className="text-[14px] font-bold text-[#191A1C] tracking-tight">
                    {group.title}
                  </h3>
                  <span className="text-[12px] font-semibold text-[#191A1C]/45">{count}</span>
                </button>

                {!isCollapsed && subGroupKeys.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setCollapsedSubgroups((prev) => {
                        const next = new Set(prev);
                        if (allSubCollapsed) {
                          for (const key of subGroupKeys) next.delete(key);
                        } else {
                          for (const key of subGroupKeys) next.add(key);
                        }
                        return next;
                      });
                    }}
                    className="text-[11px] font-semibold text-[#191A1C]/55 hover:text-[#191A1C] cursor-pointer"
                  >
                    {allSubCollapsed ? "Expand creatives" : "Collapse creatives"}
                  </button>
                )}
              </div>

              {!isCollapsed &&
                sections.map(({ section, rows, creative }) => {
                  const hasSubgroups = creative.creativeGroups.length > 0;
                  return (
                    <div key={section.id} className="flex flex-col gap-3">
                      {sections.length > 1 && (
                        <div className="flex items-center gap-2 text-[12px] font-semibold text-[#191A1C]/70 pt-1">
                          <span className={`w-2 h-2 rounded-full ${section.dot}`} />
                          <span>{section.title}</span>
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
                        </div>
                      )}

                      {hasSubgroups ? (
                        <div className="flex flex-col gap-3.5">
                          {creative.creativeGroups.map((cg) => {
                            const subKey = `${section.id}:${cg.key}`;
                            const isSubCollapsed = collapsedSubgroups.has(subKey);
                            const reps = uniqueSizeReps(cg.items).slice(0, 5);
                            const pubs = publisherSummary(cg.items);

                            return (
                              <div key={subKey} className="flex flex-col gap-2.5">
                                <button
                                  type="button"
                                  onClick={() => toggleSubgroup(subKey)}
                                  aria-expanded={!isSubCollapsed}
                                  className="w-full px-3 py-2 bg-[#F7F7F7] border border-black/[0.06] hover:border-black/20 flex flex-wrap items-center justify-between gap-2 text-left cursor-pointer transition-colors"
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <ChevronDown
                                      className={`w-3.5 h-3.5 text-[#191A1C]/45 shrink-0 transition-transform ${
                                        isSubCollapsed ? "-rotate-90" : ""
                                      }`}
                                    />
                                    <span className="text-[13px] font-bold text-[#191A1C] tracking-tight">
                                      {cg.creativeName}
                                    </span>
                                    <span className="text-[11px] font-semibold text-[#191A1C]/45">
                                      {cg.items.length}
                                    </span>
                                    <span className="text-[11px] text-[#191A1C]/55 truncate">
                                      · {pubs}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-2 shrink-0">
                                    {isSubCollapsed && (
                                      <div className="hidden sm:flex items-center gap-1" aria-hidden="true">
                                        {reps.map((rep) => (
                                          <FormatThumbnail
                                            key={rep.id}
                                            format={rep}
                                            boxWidth={20}
                                            boxHeight={15}
                                          />
                                        ))}
                                      </div>
                                    )}
                                    <span className="text-[11px] font-medium text-[#191A1C]/60 tabular-nums">
                                      {cg.earliestDeadline}
                                    </span>
                                  </div>
                                </button>

                                {!isSubCollapsed && (
                                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                                    {cg.items.map((format) => (
                                      <FormatCardItem
                                        key={format.id}
                                        format={format}
                                        displayTitle={getFormatVariantLabel(format, cg.creativeName)}
                                        sectionFormats={rows}
                                        canEdit={canEdit}
                                        onSelect={onSelectFormat}
                                        onDownloadIdml={onDownloadIdml}
                                        onDownloadDigital={onDownloadDigital}
                                        onCycleStatus={onCycleStatus}
                                      />
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          })}

                          {creative.standalone.length > 0 && (
                            <div className="flex flex-col gap-2">
                              <span className="text-[11px] font-semibold text-[#191A1C]/50">
                                Other placements ({creative.standalone.length})
                              </span>
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                                {creative.standalone.map((format) => (
                                  <FormatCardItem
                                    key={format.id}
                                    format={format}
                                    sectionFormats={rows}
                                    canEdit={canEdit}
                                    onSelect={onSelectFormat}
                                    onDownloadIdml={onDownloadIdml}
                                    onDownloadDigital={onDownloadDigital}
                                    onCycleStatus={onCycleStatus}
                                  />
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                          {rows.map((format) => (
                            <FormatCardItem
                              key={format.id}
                              format={format}
                              sectionFormats={rows}
                              canEdit={canEdit}
                              onSelect={onSelectFormat}
                              onDownloadIdml={onDownloadIdml}
                              onDownloadDigital={onDownloadDigital}
                              onCycleStatus={onCycleStatus}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
            </section>
          );
        })
      )}

      {canEdit && onAddFormat && (
        <button
          type="button"
          onClick={onAddFormat}
          className="self-start px-3 py-1.5 text-[12px] font-medium text-[#191A1C]/65 hover:text-[#191A1C] inline-flex items-center gap-1 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add format</span>
        </button>
      )}
    </div>
  );
}
