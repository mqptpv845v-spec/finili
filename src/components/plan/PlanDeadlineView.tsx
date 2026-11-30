"use client";

import React, { useMemo } from "react";
import { CalendarDays, GanttChart } from "lucide-react";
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

const MODES: Array<{ id: DeadlineMode; label: string; hint: string; icon: React.ReactNode }> = [
  {
    id: "calendar",
    label: "Calendar",
    hint: "Month grid: how the deadlines spread across weeks",
    icon: <CalendarDays className="w-3.5 h-3.5" />,
  },
  {
    id: "timeline",
    label: "Timeline",
    hint: "Each deadline day as a bar, with the busiest day called out",
    icon: <GanttChart className="w-3.5 h-3.5" />,
  },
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
    <div className="w-full flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-[12px] text-[#191A1C]/60">
          {MODES.find((m) => m.id === mode)?.hint}
        </p>

        <div className="flex p-0.5 bg-[#F7F7F7] border border-black/[0.06] self-start sm:self-auto">
          {MODES.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => onModeChange(option.id)}
              aria-pressed={mode === option.id}
              title={option.hint}
              className={`px-3 py-1.5 text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                mode === option.id
                  ? "bg-white text-[#191A1C]"
                  : "text-[#191A1C]/60 hover:text-[#191A1C]"
              }`}
            >
              {option.icon}
              <span>{option.label}</span>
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
