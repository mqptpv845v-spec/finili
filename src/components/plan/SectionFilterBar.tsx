"use client";

import React from "react";
import { MediaFormatItem } from "@/types/mediaPlan";
import { CATEGORY_GROUPS } from "@/lib/plan/categoryStyles";

export type SectionFilter = "all" | string;

interface SectionFilterBarProps {
  formats: MediaFormatItem[];
  value: SectionFilter;
  onChange: (next: SectionFilter) => void;
}

/** True when the format belongs to the section group `groupId`. */
export function matchesSectionFilter(format: MediaFormatItem, groupId: SectionFilter): boolean {
  if (groupId === "all") return true;
  const group = CATEGORY_GROUPS.find((g) => g.id === groupId);
  if (!group) return true;
  return group.sections.some((section) => section.category === format.sectionCategory);
}

/**
 * One chip per medium that is actually in the plan, plus All. OOH and DOOH
 * count as one medium here; the list still separates them inside the group.
 */
export function SectionFilterBar({ formats, value, onChange }: SectionFilterBarProps) {
  const present = React.useMemo(
    () =>
      CATEGORY_GROUPS.map((group) => ({
        group,
        count: group.sections.reduce(
          (sum, section) =>
            sum + formats.filter((f) => f.sectionCategory === section.category).length,
          0
        ),
      })).filter((entry) => entry.count > 0),
    [formats]
  );

  if (present.length === 0) return null;

  const chip = (
    key: string,
    label: string,
    count: number,
    dot: string | null,
    active: boolean,
    onClick: () => void,
    activeClass: string
  ) => (
    <button
      key={key}
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`px-3 py-1.5 text-[11.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
        active ? activeClass : "bg-[#F7F7F7] text-[#191A1C]/70 hover:text-[#191A1C]"
      }`}
    >
      {dot && <span className={`w-2 h-2 rounded-full shrink-0 ${active ? "bg-current" : dot}`} />}
      <span>{label}</span>
      <span className={active ? "opacity-70" : "text-[#191A1C]/40"}>{count}</span>
    </button>
  );

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {chip(
        "all",
        "All",
        formats.length,
        null,
        value === "all",
        () => onChange("all"),
        "bg-[#191A1C] text-white"
      )}
      {present.map(({ group, count }) => {
        const lead = group.sections[0];
        return chip(
          group.id,
          lead.shortLabel,
          count,
          lead.dot,
          value === group.id,
          () => onChange(value === group.id ? "all" : group.id),
          lead.activePill
        );
      })}
    </div>
  );
}
