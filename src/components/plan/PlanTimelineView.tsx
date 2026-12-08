"use client";

import React, { useMemo, useState } from "react";
import { CalendarPlus, ChevronDown, AlertTriangle } from "lucide-react";
import { MediaFormatItem } from "@/types/mediaPlan";
import { CATEGORY_SECTIONS, getSectionStyle } from "@/lib/plan/categoryStyles";
import { formatDeadlineLabel } from "@/lib/plan/formatHelpers";
import { Dash } from "@/components/Dash";
import {
  SectionFilterBar,
  matchesSectionFilter,
  type SectionFilter,
} from "@/components/plan/SectionFilterBar";

interface PlanTimelineViewProps {
  formats: MediaFormatItem[];
  onSelectFormat: (formatId: string) => void;
  onDownloadIcs: () => void;
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function daysBetweenIso(fromIso: string, toIso: string): number {
  const [fy, fm, fd] = fromIso.split("-").map(Number);
  const [ty, tm, td] = toIso.split("-").map(Number);
  const from = Date.UTC(fy, fm - 1, fd);
  const to = Date.UTC(ty, tm - 1, td);
  return Math.round((to - from) / 86_400_000);
}

function weekdayShort(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

/** "Today", "Tomorrow", "in 4 days", "yesterday", "12 days ago". */
function relativeDayLabel(iso: string, today: string): string {
  const diff = daysBetweenIso(today, iso);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  if (diff > 1) return `in ${diff} days`;
  return `${Math.abs(diff)} days ago`;
}

interface DeadlineBucket {
  iso: string;
  formats: MediaFormatItem[];
  sectionIds: string[];
}

/**
 * Groups the plan by deadline day, with the busiest day first-class: the
 * campaign usually lands most of its deliveries on one date, and that pile-up
 * is the thing worth seeing.
 */
function bucketByDeadline(formats: MediaFormatItem[]): DeadlineBucket[] {
  const byDay = new Map<string, MediaFormatItem[]>();
  for (const fmt of formats) {
    if (!fmt.deadlineIso || !ISO_DAY.test(fmt.deadlineIso)) continue;
    const bucket = byDay.get(fmt.deadlineIso);
    if (bucket) bucket.push(fmt);
    else byDay.set(fmt.deadlineIso, [fmt]);
  }
  return [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([iso, items]) => {
      const sectionIds: string[] = [];
      for (const fmt of items) {
        const style = getSectionStyle(fmt.sectionCategory);
        if (!sectionIds.includes(style.id)) sectionIds.push(style.id);
      }
      return {
        iso,
        formats: items.slice().sort((a, b) => {
          const sec = a.sectionCategory.localeCompare(b.sectionCategory);
          return sec !== 0 ? sec : a.publisher.localeCompare(b.publisher);
        }),
        sectionIds,
      };
    });
}

export function PlanTimelineView({ formats, onSelectFormat, onDownloadIcs }: PlanTimelineViewProps) {
  const [showUndated, setShowUndated] = useState(false);
  const [filter, setFilter] = useState<SectionFilter>("all");
  const today = useMemo(() => todayIso(), []);

  const visibleFormats = useMemo(
    () => (filter === "all" ? formats : formats.filter((f) => matchesSectionFilter(f, filter))),
    [formats, filter]
  );

  const buckets = useMemo(() => bucketByDeadline(visibleFormats), [visibleFormats]);

  const undated = useMemo(
    () => visibleFormats.filter((f) => !f.deadlineIso || !ISO_DAY.test(f.deadlineIso)),
    [visibleFormats]
  );

  const busiestCount = useMemo(
    () => buckets.reduce((max, b) => Math.max(max, b.formats.length), 0),
    [buckets]
  );

  const peakDay = useMemo(
    () => (busiestCount > 0 ? buckets.find((b) => b.formats.length === busiestCount) ?? null : null),
    [buckets, busiestCount]
  );

  const sectionTotals = useMemo(() => {
    const totals = new Map<string, number>();
    for (const fmt of visibleFormats) {
      const id = getSectionStyle(fmt.sectionCategory).id;
      totals.set(id, (totals.get(id) ?? 0) + 1);
    }
    return totals;
  }, [visibleFormats]);

  if (formats.length === 0) {
    return (
      <div className="w-full bg-white border border-black/[0.08] p-8 text-center">
        <p className="text-[13px] text-[#191A1C]/65">This plan has no formats yet.</p>
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col gap-6">
      {/* Control bar: filter chips + .ics export */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <SectionFilterBar formats={formats} value={filter} onChange={setFilter} />

        <div className="flex items-center gap-4 flex-wrap">
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[12px] text-[#191A1C]/75">
            {CATEGORY_SECTIONS.map((section) => {
              const count = sectionTotals.get(section.id) ?? 0;
              if (count === 0) return null;
              return (
                <div key={section.id} className="flex items-center gap-1.5">
                  <span className={`inline-block w-2.5 h-2.5 rounded-full ${section.calendarBar}`} />
                  <span className="font-semibold text-[#191A1C]">{section.calendarLabel}</span>
                  <span className="text-[#191A1C]/50">{count}</span>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onDownloadIcs}
            disabled={buckets.length === 0}
            className={`btn-morph px-3.5 py-2 text-[12px] font-semibold inline-flex items-center gap-1.5 ${
              buckets.length === 0
                ? "bg-black/5 text-black/35 cursor-not-allowed"
                : "bg-[#191A1C] text-white hover:bg-black cursor-pointer"
            }`}
          >
            <CalendarPlus className="w-3.5 h-3.5" />
            <span>Export .ics</span>
          </button>
        </div>
      </div>

      {/* The pile-up, stated plainly */}
      {peakDay && busiestCount > 1 && (
        <div className="flex items-start gap-3 border border-[#520037]/20 bg-[#FFADEB]/15 px-4 py-3">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#520037]" />
          <p className="text-[13px] leading-snug text-[#191A1C]/85">
            <span className="font-semibold text-[#191A1C]">
              {busiestCount} of {buckets.reduce((n, b) => n + b.formats.length, 0)} dated placements
            </span>{" "}
            are due on the same day, {formatDeadlineLabel(peakDay.iso)}
            {" "}
            <span className="text-[#191A1C]/55">
              ({relativeDayLabel(peakDay.iso, today)})
            </span>
            . That is the bottleneck to plan around.
          </p>
        </div>
      )}

      {/* Timeline: one bar per deadline day, sized against the busiest day */}
      <div className="w-full bg-white border border-black/[0.08]">
        <div className="divide-y divide-black/[0.06]">
          {buckets.map((bucket) => {
            const isPast = daysBetweenIso(today, bucket.iso) < 0;
            const isToday = daysBetweenIso(today, bucket.iso) === 0;
            const isPeak = busiestCount > 0 && bucket.formats.length === busiestCount;
            const widthPct = Math.max(4, Math.round((bucket.formats.length / Math.max(busiestCount, 1)) * 100));
            return (
              <section key={bucket.iso} className="px-4 sm:px-5 py-4">
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  {/* Date rail */}
                  <div className="w-full sm:w-[188px] shrink-0 flex sm:flex-col sm:items-start gap-2 sm:gap-0.5">
                    <span
                      className={`text-[13px] font-bold tracking-tight leading-none ${
                        isPast ? "text-[#191A1C]/45" : "text-[#191A1C]"
                      }`}
                    >
                      {formatDeadlineLabel(bucket.iso)}
                    </span>
                    <span className="text-[11px] leading-none mt-0 sm:mt-1 text-[#191A1C]/55">
                      {weekdayShort(bucket.iso)} · {relativeDayLabel(bucket.iso, today)}
                      {isToday && (
                        <span className="ml-1.5 font-bold text-[#520037]">now</span>
                      )}
                    </span>
                  </div>

                  {/* Bar */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2.5">
                      <div className="flex-1 h-6 bg-[#F7F7F7] relative overflow-hidden">
                        <div
                          className={`h-full flex items-center transition-[width] duration-300 ${
                            isPast ? "opacity-45" : ""
                          }`}
                          style={{ width: `${widthPct}%` }}
                        >
                          {bucket.sectionIds.map((id) => {
                            const style = CATEGORY_SECTIONS.find((s) => s.id === id);
                            const count = bucket.formats.filter(
                              (f) => getSectionStyle(f.sectionCategory).id === id
                            ).length;
                            if (!style || count === 0) return null;
                            return (
                              <span
                                key={id}
                                title={`${style.calendarLabel}: ${count}`}
                                className={style.calendarBar}
                                style={{
                                  flexGrow: count,
                                  flexBasis: 0,
                                  height: "100%",
                                  minWidth: 3,
                                }}
                              />
                            );
                          })}
                        </div>
                      </div>
                      <span
                        className={`text-[12px] font-bold tabular-nums shrink-0 w-16 text-right ${
                          isPeak ? "text-[#520037]" : "text-[#191A1C]"
                        }`}
                      >
                        {bucket.formats.length}
                      </span>
                    </div>

                    {/* The placements due that day */}
                    <div className="mt-2 flex flex-wrap gap-x-1.5 gap-y-1">
                      {bucket.formats.map((fmt) => {
                        const style = getSectionStyle(fmt.sectionCategory);
                        return (
                          <button
                            key={fmt.id}
                            type="button"
                            onClick={() => onSelectFormat(fmt.id)}
                            title={`${fmt.publisher} · ${fmt.formatName}`}
                            className="inline-flex items-center gap-1.5 px-2 py-1 bg-[#F7F7F7] hover:bg-black/[0.06] text-[11px] text-[#191A1C]/85 cursor-pointer transition-colors max-w-[280px]"
                          >
                            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${style.calendarBar}`} />
                            <span className="truncate">
                              <span className="font-semibold text-[#191A1C]">{fmt.publisher}</span>
                              <span className="text-[#191A1C]/45"> · </span>
                              {fmt.formatName}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      </div>

      {/* The other half of the problem: deliveries with no date at all */}
      {undated.length > 0 && (
        <div className="w-full border border-dashed border-black/15">
          <button
            type="button"
            onClick={() => setShowUndated((v) => !v)}
            aria-expanded={showUndated}
            className="w-full flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 cursor-pointer hover:bg-black/[0.02]"
          >
            <span className="text-[13px] text-[#191A1C]/80">
              <span className="font-semibold text-[#191A1C]">
                {undated.length} {undated.length === 1 ? "placement has" : "placements have"} no deadline
              </span>
              <span className="text-[#191A1C]/55"> <Dash /> they cannot be scheduled until a date is set.</span>
            </span>
            <ChevronDown
              className={`w-4 h-4 shrink-0 text-[#191A1C]/50 transition-transform ${
                showUndated ? "rotate-180" : ""
              }`}
            />
          </button>
          {showUndated && (
            <div className="px-4 sm:px-5 pb-4 flex flex-wrap gap-x-1.5 gap-y-1">
              {undated.map((fmt) => {
                const style = getSectionStyle(fmt.sectionCategory);
                return (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => onSelectFormat(fmt.id)}
                    title={`${fmt.publisher} · ${fmt.formatName}`}
                    className="inline-flex items-center gap-1.5 px-2 py-1 bg-[#F7F7F7] hover:bg-black/[0.06] text-[11px] text-[#191A1C]/85 cursor-pointer transition-colors max-w-[280px]"
                  >
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${style.calendarBar}`} />
                    <span className="truncate">
                      <span className="font-semibold text-[#191A1C]">{fmt.publisher}</span>
                      <span className="text-[#191A1C]/45"> · </span>
                      {fmt.formatName}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
