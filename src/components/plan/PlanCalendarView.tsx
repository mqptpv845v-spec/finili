"use client";

import React, { useMemo, useState } from "react";
import { Calendar as CalendarIcon, CalendarPlus, ChevronLeft, ChevronRight } from "lucide-react";
import { MediaFormatItem, MediaPlanDocument } from "@/types/mediaPlan";
import { downloadPlanIcs } from "@/lib/plan/calendarExport";
import { CATEGORY_SECTIONS, getSectionStyle } from "@/lib/plan/categoryStyles";

interface PlanCalendarViewProps {
  plan?: MediaPlanDocument;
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

export function PlanCalendarView({ plan, formats, onSelectFormat }: PlanCalendarViewProps) {
  const sortedIsos = useMemo(() => {
    return formats
      .map((f) => f.deadlineIso)
      .filter((d): d is string => Boolean(d && /^\d{4}-\d{2}-\d{2}$/.test(d)))
      .sort();
  }, [formats]);

  const earliestIso = sortedIsos[0];

  const initialMonth = useMemo(() => {
    if (earliestIso) {
      const [y, m] = earliestIso.split("-").map(Number);
      return { year: y, month: m - 1 };
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  }, [earliestIso]);

  const [viewYear, setViewYear] = useState(initialMonth.year);
  const [viewMonth, setViewMonth] = useState(initialMonth.month);

  const formatsByIso = useMemo(() => {
    const map: Record<string, MediaFormatItem[]> = {};
    for (const fmt of formats) {
      if (fmt.deadlineIso && /^\d{4}-\d{2}-\d{2}$/.test(fmt.deadlineIso)) {
        if (!map[fmt.deadlineIso]) map[fmt.deadlineIso] = [];
        map[fmt.deadlineIso].push(fmt);
      }
    }
    return map;
  }, [formats]);

  const unscheduledFormats = useMemo(
    () => formats.filter((f) => !f.deadlineIso || !/^\d{4}-\d{2}-\d{2}$/.test(f.deadlineIso)),
    [formats]
  );

  const weeks = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const startOffset = (firstOfMonth.getDay() + 6) % 7; // Monday = 0
    const gridStart = new Date(viewYear, viewMonth, 1 - startOffset);

    const lastOfMonth = new Date(viewYear, viewMonth + 1, 0);
    const totalCellsNeeded = startOffset + lastOfMonth.getDate();
    const numWeeks = Math.ceil(totalCellsNeeded / 7);

    const rows: Array<{
      weekNum: number;
      days: Array<{ date: Date; iso: string; dayNumber: number; isCurrentMonth: boolean }>;
    }> = [];

    for (let w = 0; w < numWeeks; w++) {
      const days: Array<{
        date: Date;
        iso: string;
        dayNumber: number;
        isCurrentMonth: boolean;
      }> = [];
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
      rows.push({
        weekNum: getIsoWeekNumber(days[0].date),
        days,
      });
    }
    return rows;
  }, [viewYear, viewMonth]);

  const deliverablesThisMonth = useMemo(() => {
    const prefix = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-`;
    return formats.filter((f) => f.deadlineIso?.startsWith(prefix)).length;
  }, [formats, viewYear, viewMonth]);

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

  return (
    <div className="w-full bg-white flex flex-col gap-6">
      {/* Calendar Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
        <div className="flex items-center gap-4">
          <h2 className="text-[28px] sm:text-[30px] font-bold text-black tracking-tight leading-none">
            {MONTH_NAMES[viewMonth]} {viewYear}
          </h2>

          <div className="flex items-center gap-1.5 text-black/60 pl-2">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="p-1.5 hover:text-black transition-colors cursor-pointer"
              title="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleJumpFirstDeadline}
              className="text-[11px] font-bold text-black px-2.5 py-1 bg-black/5 hover:bg-black/10 rounded-xs cursor-pointer"
            >
              {earliestIso ? "1st Deadline" : "Today"}
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              className="p-1.5 hover:text-black transition-colors cursor-pointer"
              title="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-[11px] font-normal text-black">
          {CATEGORY_SECTIONS.map((sec) => {
            const hasItems = formats.some((f) => f.sectionCategory === sec.category);
            if (!hasItems) return null;
            return (
              <div key={sec.id} className="flex items-center gap-1.5">
                <span className={`w-2.5 h-2.5 rounded-full ${sec.dot}`} />
                <span>{sec.calendarLabel}</span>
              </div>
            );
          })}

          {sortedIsos.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const doc: MediaPlanDocument = plan || {
                  id: "plan",
                  version: 1,
                  clientName: "Campaign",
                  campaignName: "Deadlines",
                  createdAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString(),
                  formats,
                };
                downloadPlanIcs(doc);
              }}
              className="btn-morph px-3 py-1.5 bg-[#191A1C] text-white text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              <span>Export .ics</span>
            </button>
          )}
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="w-full border-t border-l border-black/[0.08] bg-white shadow-xs overflow-x-auto">
        <div className="min-w-[680px]">
          <div className="grid grid-cols-[34px_repeat(7,1fr)] border-b border-black/[0.08] bg-white text-[11px] font-normal text-black">
            <div className="py-2.5 text-center text-black/50">W</div>
            {WEEKDAYS.map((day) => (
              <div key={day} className="py-2.5 px-3 text-right border-r border-black/[0.08]">
                {day}
              </div>
            ))}
          </div>

          {weeks.map((week) => (
            <div
              key={`${viewYear}-${viewMonth}-${week.weekNum}-${week.days[0].iso}`}
              className="grid grid-cols-[34px_repeat(7,1fr)] border-b border-black/[0.08] min-h-[125px] sm:min-h-[140px]"
            >
              <div className="text-[11px] text-black/60 font-normal pt-3 text-center select-none border-r border-black/[0.04]">
                {week.weekNum}
              </div>

              {week.days.map((day, dIdx) => {
                const dayFormats = formatsByIso[day.iso] || [];
                const isWeekend = dIdx >= 5;
                const isFirstDeadline = earliestIso === day.iso;

                return (
                  <div
                    key={day.iso}
                    className={`p-2 sm:p-2.5 border-r border-black/[0.08] flex flex-col justify-between transition-colors overflow-hidden ${
                      !day.isCurrentMonth
                        ? "bg-black/[0.02] text-black/40"
                        : isWeekend
                        ? "bg-black/[0.008]"
                        : "bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-end mb-1">
                      {isFirstDeadline ? (
                        <span
                          className="w-5 h-5 rounded-full bg-[#7C705A] text-[#FFFFA8] flex items-center justify-center text-[11px] font-bold"
                          title="First deliverable"
                        >
                          {day.dayNumber}
                        </span>
                      ) : (
                        <span className="text-[12px] font-normal leading-none">
                          {day.dayNumber}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-col gap-1 flex-1 justify-start overflow-hidden pt-1">
                      {dayFormats.map((f) => {
                        const theme = getSectionStyle(f.sectionCategory);
                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => onSelectFormat(f.id)}
                            className="w-full text-left px-1.5 py-1 rounded-[3px] hover:bg-black/[0.05] transition-colors flex items-center gap-1.5 group cursor-pointer"
                            title={`${f.formatName} · ${f.publisher} (${f.dimensions})`}
                          >
                            <span className={`w-[3px] h-3.5 rounded-full ${theme.calendarBar} shrink-0`} />
                            <span className="text-[11px] font-normal text-black truncate leading-tight group-hover:underline">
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

      {/* Unscheduled / TBD Deliverables */}
      {unscheduledFormats.length > 0 && (
        <div className="w-full bg-[#FAFAFA] border border-black/[0.08] p-4 flex flex-col gap-2.5">
          <div className="flex items-center gap-2 text-[11px] font-bold text-black">
            <CalendarIcon className="w-3.5 h-3.5" />
            <span>Unscheduled or week-based deadlines ({unscheduledFormats.length})</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {unscheduledFormats.map((fmt) => (
              <button
                key={fmt.id}
                type="button"
                onClick={() => onSelectFormat(fmt.id)}
                className="px-3 py-1.5 bg-white border border-black/15 hover:border-black text-[11px] font-medium text-black cursor-pointer"
              >
                <span className="font-bold">{fmt.formatName}</span> · {fmt.publisher} (
                {fmt.deadline})
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Footer Note */}
      <div className="flex items-center justify-between text-[11px] text-black pt-1">
        <span>Click any format in the calendar to open technical specifications</span>
        <span className="font-normal text-black">
          {deliverablesThisMonth} deliverables in {MONTH_NAMES[viewMonth]}
        </span>
      </div>
    </div>
  );
}
