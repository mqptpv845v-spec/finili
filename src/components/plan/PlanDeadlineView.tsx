"use client";

import React, { useMemo } from "react";
import { MediaFormatItem } from "@/types/mediaPlan";
import { PlanCalendarView } from "@/components/plan/PlanCalendarView";
import { PlanTimelineView } from "@/components/plan/PlanTimelineView";

export type DeadlineMode = "calendar" | "timeline";

interface PlanDeadlineViewProps {
  formats: MediaFormatItem[];
  mode: DeadlineMode;
  onModeChange: (mode: DeadlineMode) => void;
  onSelectFormat: (formatId: string) => void;
  onDownloadIcs: () => void;
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

const MODES: Array<{ id: DeadlineMode; label: string }> = [
  { id: "calendar", label: "Calendar" },
  { id: "timeline", label: "Timeline" },
];

/**
 * Deadlines, two ways: a month calendar for the shape of the schedule and a
 * timeline for the pile-ups. Both read the same formats and open the same
 * detail drawer, so the view is a lens on the plan rather than a second plan.
 */
export function PlanDeadlineView({
  formats,
  mode,
  onModeChange,
  onSelectFormat,
  onDownloadIcs,
}: PlanDeadlineViewProps) {

  // Remount the calendar when the plan or its first deadline changes, so it
  // opens on the month that matters instead of the previous plan's month.
  const calendarKey = useMemo(() => {
    const dated = formats
      .map((f) => f.deadlineIso)
      .filter((d): d is string => Boolean(d && ISO_DAY.test(d)))
      .sort();
    return `${formats.length}:${dated[0] ?? "none"}`;
  }, [formats]);

  return (
    <div className="w-full flex flex-col gap-5">
      <div className="flex justify-end">
        <div className="flex p-0.5 bg-[#F7F7F7] border border-black/10">
          {MODES.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => onModeChange(option.id)}
              aria-pressed={mode === option.id}
              className={`px-3 py-1.5 text-[12px] font-semibold cursor-pointer transition-colors ${
                mode === option.id
                  ? "bg-white text-[#191A1C]"
                  : "text-[#191A1C]/60 hover:text-[#191A1C]"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {mode === "calendar" ? (
        <PlanCalendarView key={calendarKey} formats={formats} onSelectFormat={onSelectFormat} />
      ) : (
        <PlanTimelineView
          formats={formats}
          onSelectFormat={onSelectFormat}
          onDownloadIcs={onDownloadIcs}
        />
      )}
    </div>
  );
}
