"use client";

import React, { useMemo, useState } from "react";
import { ChevronDown, Plus } from "lucide-react";
import { GroupedFormatEntry, MediaFormatItem } from "@/types/mediaPlan";
import { CATEGORY_GROUPS } from "@/lib/plan/categoryStyles";
import { FormatCardItem } from "@/components/plan/FormatCardItem";

interface PlanCardsViewProps {
  formats: MediaFormatItem[];
  sizeGroups: GroupedFormatEntry[];
  mode: "all" | "unique";
  canEdit: boolean;
  onSelectFormat: (formatId: string) => void;
  onDownloadIdml: (format: MediaFormatItem) => void;
  onDownloadDigital: (format: MediaFormatItem) => void;
  onCycleStatus?: (formatId: string) => void;
  onAddFormat?: () => void;
}

const NO_DATE = "9999-12-31";

export function PlanCardsView({
  formats,
  sizeGroups,
  mode,
  canEdit,
  onSelectFormat,
  onDownloadIdml,
  onDownloadDigital,
  onCycleStatus,
  onAddFormat,
}: PlanCardsViewProps) {
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());

  const groups = useMemo(() => {
    return CATEGORY_GROUPS.map((group, order) => {
      const sections = group.sections
        .map((section) => ({
          section,
          rows: formats
            .filter((f) => f.sectionCategory === section.category)
            .sort((a, b) => (a.deadlineIso || NO_DATE).localeCompare(b.deadlineIso || NO_DATE)),
        }))
        .filter((entry) => entry.rows.length > 0);
      const allRows = sections.flatMap((entry) => entry.rows);
      const firstDeadline = allRows.reduce(
        (min, f) => ((f.deadlineIso || NO_DATE) < min ? f.deadlineIso || NO_DATE : min),
        NO_DATE
      );
      return { group, sections, count: allRows.length, order, firstDeadline };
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
        groups.map(({ group, sections, count }) => {
          const isCollapsed = collapsed.has(group.id);
          const lead = group.sections[0];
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
              </div>

              {!isCollapsed &&
                sections.map(({ section, rows }) => (
                  <div key={section.id} className="flex flex-col gap-2.5">
                    {sections.length > 1 && (
                      <div className="flex items-center gap-2 text-[11.5px] font-semibold text-[#191A1C]/70 pt-1">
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
                  </div>
                ))}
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
