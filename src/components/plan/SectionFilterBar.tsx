"use client";

import React from "react";
import { MediaFormatItem } from "@/types/mediaPlan";
import { CATEGORY_SECTIONS } from "@/lib/plan/categoryStyles";

export type SectionFilter = "all" | string;

interface SectionFilterBarProps {
  formats: MediaFormatItem[];
  value: SectionFilter;
  onChange: (next: SectionFilter) => void;
}

/**
 * One chip per section that is actually present in the plan, plus All. Keeps
 * the count on each chip so filtering never leaves you wondering how much
 * you are hiding.
 */
export function SectionFilterBar({ formats, value, onChange }: SectionFilterBarProps) {
  const counts = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const fmt of formats) {
      map.set(fmt.sectionCategory, (map.get(fmt.sectionCategory) ?? 0) + 1);
    }
    return map;
  }, [formats]);

  const present = CATEGORY_SECTIONS.filter((section) => (counts.get(section.category) ?? 0) > 0);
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
      {present.map((section) =>
        chip(
          section.id,
          section.shortLabel,
          counts.get(section.category) ?? 0,
          section.dot,
          value === section.category,
          () => onChange(value === section.category ? "all" : section.category),
          section.activePill
        )
      )}
    </div>
  );
}
