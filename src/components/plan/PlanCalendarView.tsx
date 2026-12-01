"use client";

import React, { useMemo, useState } from "react";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react";
import { MediaFormatItem } from "@/types/mediaPlan";
import { getSectionStyle } from "@/lib/plan/categoryStyles";
import { formatDeadlineLabel } from "@/lib/plan/formatHelpers";
import {
  SectionFilterBar,
  matchesSectionFilter,
  type SectionFilter,
} from "@/components/plan/SectionFilterBar";

interface PlanCalendarViewProps {
  formats: MediaFormatItem[];
  onSelectFormat: (formatId: string) => void;
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

function formatIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getIsoWeekNumber(date: Date): number {
  const tmp = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  return Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

export function PlanCalendarView({ formats, onSelectFormat }: PlanCalendarViewProps) {
  const [filter, setFilter] = useState<SectionFilter>("all");

  // Everything below works on the filtered set, so the counts always describe
  // what is on screen rather than the whole plan.
  const visibleFormats = useMemo(
    () => (filter === "all" ? formats : formats.filter((f) => matchesSectionFilter(f, filter))),
    [formats, filter]
  );

  const sortedIsos = useMemo(
    () =>
      visibleFormats
        .map((f) => f.deadlineIso)
        .filter((d): d is string => Boolean(d && ISO_DAY.test(d)))
        .sort(),
    [visibleFormats]
  );

  const earliestIso = sortedIsos[0];

  const initialMonth = useMemo(() => {
    if (earliestIso) {
      const [y, m] = earliestIso.split("-").map(Number);
      return { year: y, month: m - 1 };
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  }, [earliestIso]);

  // The parent keys this component on the plan and the earliest deadline, so
  // loading another plan mounts it fresh on that plan's first deadline month.
  const [viewYear, setViewYear] = useState(initialMonth.year);
  const [viewMonth, setViewMonth] = useState(initialMonth.month);

  const formatsByIso = useMemo(() => {
    const map = new Map<string, MediaFormatItem[]>();
    for (const fmt of visibleFormats) {
      if (fmt.deadlineIso && ISO_DAY.test(fmt.deadlineIso)) {
        const bucket = map.get(fmt.deadlineIso);
        if (bucket) bucket.push(fmt);
        else map.set(fmt.deadlineIso, [fmt]);
      }
    }
    return map;
  }, [visibleFormats]);

  const unscheduledFormats = useMemo(
    () => visibleFormats.filter((f) => !f.deadlineIso || !ISO_DAY.test(f.deadlineIso)),
    [visibleFormats]
  );

  const weeks = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const startOffset = (firstOfMonth.getDay() + 6) % 7; // Monday = 0
    const gridStart = new Date(viewYear, viewMonth, 1 - startOffset);

    const lastOfMonth = new Date(viewYear, viewMonth + 1, 0);
    const totalCellsNeeded = startOffset + lastOfMonth.getDate();
    const numWeeks = Math.ceil(totalCellsNeeded / 7);

    const out: Array<{
      weekNum: number;
      days: Array<{ date: Date; iso: string; dayNumber: number; isCurrentMonth: boolean }>;
    }> = [];

    for (let w = 0; w < numWeeks; w++) {
      const days: Array<{ date: Date; iso: string; dayNumber: number; isCurrentMonth: boolean }> = [];
      for (let d = 0; d < 7; d++) {
        const cellDate = new Date(
          gridStart.getFullYear(),
          gridStart.getMonth(),
          gridStart.getDate() + w * 7 + d
        );
        days.push({
          date: cellDate,
          iso: formatIsoDate(cellDate),
          dayNumber: cellDate.getDate(),
          isCurrentMonth: cellDate.getMonth() === viewMonth,
        });
      }
      out.push({ weekNum: getIsoWeekNumber(days[0].date), days });
    }
    return out;
  }, [viewYear, viewMonth]);

  const deliverablesThisMonth = useMemo(() => {
    const prefix = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-`;
    return visibleFormats.filter((f) => f.deadlineIso?.startsWith(prefix)).length;
  }, [visibleFormats, viewYear, viewMonth]);

  const monthAgendaDays = useMemo(() => {
    const prefix = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-`;
    return Array.from(formatsByIso.entries())
      .filter(([iso]) => iso.startsWith(prefix))
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([iso, items]) => {
        const [y, m, d] = iso.split("-").map(Number);
        const dt = new Date(y, m - 1, d);
        const weekdayLabel = WEEKDAYS[(dt.getDay() + 6) % 7];
        return {
          iso,
          dayNumber: d,
          weekdayLabel,
          weekNum: getIsoWeekNumber(dt),
          items,
        };
      });
  }, [formatsByIso, viewYear, viewMonth]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleJumpFirstDeadline = () => {
    setViewYear(initialMonth.year);
    setViewMonth(initialMonth.month);
  };

  const busiestDay = useMemo(() => {
    let peak: { iso: string; count: number } | null = null;
    for (const [iso, items] of formatsByIso) {
      if (!peak || items.length > peak.count) peak = { iso, count: items.length };
    }
    return peak;
  }, [formatsByIso]);

  return (
    <div className="w-full flex flex-col gap-6">
      {/* Month header and navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-4">
          <h2 className="text-[24px] sm:text-[26px] font-bold text-[#191A1C] tracking-tight leading-none">
            {MONTH_NAMES[viewMonth]} {viewYear}
          </h2>
          <div className="flex items-center gap-1.5 text-[#191A1C]/60">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="p-1.5 hover:text-[#191A1C] transition-colors cursor-pointer"
              title="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleJumpFirstDeadline}
              className="text-[11px] font-bold text-[#191A1C] px-2.5 py-1 bg-black/5 hover:bg-black/10 cursor-pointer"
            >
              {earliestIso ? "1st Deadline" : "Today"}
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              className="p-1.5 hover:text-[#191A1C] transition-colors cursor-pointer"
              title="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <SectionFilterBar formats={formats} value={filter} onChange={setFilter} />
      </div>

      {/* The busiest day, so the grid's pile-up is stated rather than counted */}
      {busiestDay && busiestDay.count > 1 && (
        <p className="text-[12px] text-[#191A1C]/70">
          Busiest day:{" "}
          <span className="font-semibold text-[#191A1C]">{busiestDay.count} placements</span> on{" "}
          {formatDeadlineLabel(busiestDay.iso)}
        </p>
      )}

      {/* Mobile chronological agenda (hidden on md+ where full month grid fits) */}
      <div className="md:hidden flex flex-col gap-2.5">
        {monthAgendaDays.length === 0 ? (
          <div className="w-full bg-[#F7F7F7] border border-black/[0.08] p-5 flex flex-col items-start gap-2.5 text-[12.5px] text-[#191A1C]/70">
            <span>
              No deadlines in {MONTH_NAMES[viewMonth]} {viewYear}.
            </span>
            {earliestIso && (
              <button
                type="button"
                onClick={handleJumpFirstDeadline}
                className="px-3 py-1.5 bg-[#191A1C] text-white text-[11.5px] font-semibold cursor-pointer"
              >
                Jump to first deadline
              </button>
            )}
          </div>
        ) : (
          monthAgendaDays.map((day) => {
            const isFirst = earliestIso === day.iso;
            return (
              <div
                key={day.iso}
                className="w-full bg-white border border-black/[0.08] flex flex-col"
              >
                <div className="px-3.5 py-2.5 bg-[#F7F7F7] border-b border-black/[0.06] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[12.5px] font-bold text-[#191A1C]">
                      {day.weekdayLabel} {day.dayNumber} {MONTH_NAMES[viewMonth].slice(0, 3)}
                    </span>
                    <span className="text-[10.5px] font-semibold text-[#191A1C]/50">
                      W{day.weekNum}
                    </span>
                  </div>
                  {isFirst && (
                    <span className="text-[10px] font-bold px-2 py-0.5 bg-[#FFFFA8] text-[#4A4232] border border-[#7C705A]/30">
                      First deadline
                    </span>
                  )}
                </div>
                <div className="divide-y divide-black/[0.06]">
                  {day.items.map((f) => {
                    const theme = getSectionStyle(f.sectionCategory);
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => onSelectFormat(f.id)}
                        className="w-full px-3.5 py-2.5 text-left hover:bg-[#F7F7F7] flex items-center gap-2.5 cursor-pointer"
                      >
                        <span
                          className={`w-[3px] h-7 rounded-full ${theme.calendarBar} shrink-0`}
                        />
                        <div className="min-w-0 flex-1">
                          <span className="text-[12.5px] font-semibold text-[#191A1C] block truncate">
                            {f.formatName}
                          </span>
                          <span className="text-[11px] text-[#191A1C]/60 block truncate">
                            {f.publisher} · {f.dimensions}
                            {f.deadlineTime ? ` · kl ${f.deadlineTime}` : ""}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Month grid (desktop / tablet) */}
      <div className="hidden md:block w-full border border-black/[0.08] bg-white overflow-x-auto">
        <div className="min-w-[680px]">
          <div className="grid grid-cols-[34px_repeat(7,1fr)] border-b border-black/[0.08] bg-white text-[11px] text-[#191A1C]">
            <div className="py-2.5 text-center text-[#191A1C]/50">W</div>
            {WEEKDAYS.map((day) => (
              <div key={day} className="py-2.5 px-3 text-right border-l border-black/[0.06]">
                {day}
              </div>
            ))}
          </div>

          {weeks.map((week) => (
            <div
              key={`${viewYear}-${viewMonth}-${week.weekNum}-${week.days[0].iso}`}
              className="grid grid-cols-[34px_repeat(7,1fr)] border-b border-black/[0.08] min-h-[118px] sm:min-h-[132px]"
            >
              <div className="text-[11px] text-[#191A1C]/55 pt-3 text-center select-none border-r border-black/[0.04]">
                {week.weekNum}
              </div>

              {week.days.map((day, dIdx) => {
                const dayFormats = formatsByIso.get(day.iso) ?? [];
                const isWeekend = dIdx >= 5;
                const isFirstDeadline = earliestIso === day.iso;

                return (
                  <div
                    key={day.iso}
                    className={`p-2 sm:p-2.5 border-l border-black/[0.06] flex flex-col transition-colors overflow-hidden ${
                      !day.isCurrentMonth
                        ? "bg-black/[0.02] text-[#191A1C]/40"
                        : isWeekend
                          ? "bg-black/[0.008]"
                          : "bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-end mb-1 shrink-0">
                      {isFirstDeadline ? (
                        <span
                          className="w-5 h-5 rounded-full bg-[#7C705A] text-[#FFFFA8] flex items-center justify-center text-[11px] font-bold"
                          title="First deliverable"
                        >
                          {day.dayNumber}
                        </span>
                      ) : (
                        <span className="text-[12px] leading-none">{day.dayNumber}</span>
                      )}
                    </div>

                    <div className="flex flex-col gap-1 flex-1 justify-start overflow-hidden">
                      {dayFormats.map((f) => {
                        const theme = getSectionStyle(f.sectionCategory);
                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => onSelectFormat(f.id)}
                            className="w-full text-left px-1.5 py-1 hover:bg-black/[0.05] transition-colors flex items-center gap-1.5 cursor-pointer"
                            title={`${f.formatName} · ${f.publisher}`}
                          >
                            <span
                              className={`w-[3px] h-3.5 rounded-full ${theme.calendarBar} shrink-0`}
                            />
                            <span className="text-[11px] text-[#191A1C] truncate leading-tight">
                              {f.deadlinePrecision === "week" ? `[${f.deadline}] ` : ""}
                              {f.formatName}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Week-based and undated deliveries */}
      {unscheduledFormats.length > 0 && (
        <div className="w-full bg-[#FAFAFA] border border-black/[0.08] p-4 flex flex-col gap-2.5">
          <div className="flex items-center gap-2 text-[11px] font-bold text-[#191A1C]">
            <CalendarIcon className="w-3.5 h-3.5" />
            <span>No deadline set ({unscheduledFormats.length})</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {unscheduledFormats.map((fmt) => (
              <button
                key={fmt.id}
                type="button"
                onClick={() => onSelectFormat(fmt.id)}
                className="px-3 py-1.5 bg-white border border-black/15 hover:border-black text-[11px] text-[#191A1C] cursor-pointer max-w-[320px] truncate"
              >
                <span className="font-bold">{fmt.formatName}</span> · {fmt.publisher}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#191A1C]/60">
        <span>Click any format to open its specifications</span>
        <span className="font-semibold text-[#191A1C]">
          {deliverablesThisMonth} in {MONTH_NAMES[viewMonth]}
        </span>
      </div>
    </div>
  );
}
