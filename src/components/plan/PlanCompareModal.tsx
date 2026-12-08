"use client";

import React, { useMemo } from "react";
import { X } from "lucide-react";
import { useDialogBehavior } from "@/lib/useDialogBehavior";
import type { MediaFormatItem, MediaPlanDocument } from "@/types/mediaPlan";
import { Dash } from "@/components/Dash";

interface PlanCompareModalProps {
  remotePlan: MediaPlanDocument;
  localPlan: MediaPlanDocument;
  onClose: () => void;
  onLoadRemote: () => void;
  onKeepLocal: () => void;
  isSaving: boolean;
  title?: string;
  subtitle?: string;
  remoteLabel?: string;
  localLabel?: string;
  addedHeading?: string;
  removedHeading?: string;
  changedHeading?: string;
  loadRemoteLabel?: string;
  keepLocalLabel?: string;
}

function formatKey(format: MediaFormatItem): string {
  return [
    format.formatName.trim().toLowerCase(),
    format.publisher?.trim().toLowerCase() ?? "",
    format.width,
    format.height,
    format.unit,
  ].join("|");
}

function formatNamePublisherKey(format: MediaFormatItem): string {
  return [
    format.formatName.trim().toLowerCase(),
    format.publisher?.trim().toLowerCase() ?? "",
  ].join("|");
}

function formatLabel(format: MediaFormatItem): string {
  return format.publisher ? `${format.formatName} · ${format.publisher}` : format.formatName;
}

function formatsAreIdentical(a: MediaFormatItem, b: MediaFormatItem): boolean {
  return (
    a.width === b.width &&
    a.height === b.height &&
    a.unit === b.unit &&
    a.bleedMm === b.bleedMm &&
    (a.deadlineIso || "") === (b.deadlineIso || "") &&
    (a.deadline || "") === (b.deadline || "") &&
    (a.fileType || "") === (b.fileType || "") &&
    (a.bookingNumber || "") === (b.bookingNumber || "") &&
    (a.deliveryCode || "") === (b.deliveryCode || "")
  );
}

function describeFieldDiffs(mine: MediaFormatItem, theirs: MediaFormatItem): string {
  const parts: string[] = [];
  if (mine.width !== theirs.width || mine.height !== theirs.height || mine.unit !== theirs.unit) {
    parts.push(
      `size ${mine.width}×${mine.height} ${mine.unit} → ${theirs.width}×${theirs.height} ${theirs.unit}`
    );
  }
  if (mine.bleedMm !== theirs.bleedMm) {
    parts.push(`bleed ${mine.bleedMm} mm → ${theirs.bleedMm} mm`);
  }
  if ((mine.deadlineIso || "") !== (theirs.deadlineIso || "") || mine.deadline !== theirs.deadline) {
    parts.push(`deadline ${mine.deadline || "TBD"} → ${theirs.deadline || "TBD"}`);
  }
  if ((mine.bookingNumber || "") !== (theirs.bookingNumber || "")) {
    parts.push(`booking ${mine.bookingNumber || "--"} → ${theirs.bookingNumber || "--"}`);
  }
  if ((mine.deliveryCode || "") !== (theirs.deliveryCode || "")) {
    parts.push(`delivery code updated`);
  }
  if ((mine.fileType || "") !== (theirs.fileType || "") && parts.length === 0) {
    parts.push(`file spec updated`);
  }
  return parts.join(" · ") || "details updated";
}

interface Diff {
  added: MediaFormatItem[];
  removed: MediaFormatItem[];
  changed: Array<{ theirs: MediaFormatItem; mine: MediaFormatItem }>;
  same: number;
}

function diffFormats(mine: MediaFormatItem[], theirs: MediaFormatItem[]): Diff {
  const mineByKey = new Map<string, MediaFormatItem>();
  const mineByNamePub = new Map<string, MediaFormatItem>();
  for (const format of mine) {
    mineByKey.set(formatKey(format), format);
    const np = formatNamePublisherKey(format);
    if (!mineByNamePub.has(np)) mineByNamePub.set(np, format);
  }

  const added: MediaFormatItem[] = [];
  const changed: Diff["changed"] = [];
  let same = 0;
  const matchedIds = new Set<string>();

  for (const format of theirs) {
    const key = formatKey(format);
    const np = formatNamePublisherKey(format);
    const counterpart =
      mineByKey.get(key) ||
      mine.find((f) => f.id === format.id) ||
      mineByNamePub.get(np);
    if (!counterpart || matchedIds.has(counterpart.id)) {
      added.push(format);
      continue;
    }
    matchedIds.add(counterpart.id);
    if (formatsAreIdentical(counterpart, format)) {
      same += 1;
    } else {
      changed.push({ theirs: format, mine: counterpart });
    }
  }

  const removed = mine.filter((format) => !matchedIds.has(format.id));
  return { added, removed, changed, same };
}

/**
 * Marks added & updated formats on a newly imported Excel revision while
 * preserving existing production status from matching formats.
 */
export function annotatePlanChanges(
  previous: MediaPlanDocument,
  next: MediaPlanDocument
): MediaPlanDocument {
  const prevByKey = new Map<string, MediaFormatItem>();
  const prevByNamePub = new Map<string, MediaFormatItem>();
  for (const fmt of previous.formats) {
    prevByKey.set(formatKey(fmt), fmt);
    const np = formatNamePublisherKey(fmt);
    if (!prevByNamePub.has(np)) prevByNamePub.set(np, fmt);
  }

  const usedPrevIds = new Set<string>();
  const annotatedFormats = next.formats.map((fmt) => {
    const exact = prevByKey.get(formatKey(fmt));
    const byName = prevByNamePub.get(formatNamePublisherKey(fmt));
    const prevMatch =
      (exact && !usedPrevIds.has(exact.id) ? exact : undefined) ||
      (byName && !usedPrevIds.has(byName.id) ? byName : undefined);

    if (!prevMatch) {
      return { ...fmt, changeFlag: "added" as const };
    }
    usedPrevIds.add(prevMatch.id);
    const changed = !formatsAreIdentical(prevMatch, fmt);
    return {
      ...fmt,
      status: prevMatch.status,
      changeFlag: changed ? ("updated" as const) : undefined,
    };
  });

  return {
    ...next,
    formats: annotatedFormats,
  };
}

function Row({ children }: { children: React.ReactNode }) {
  return (
    <li className="px-3 py-2 border-b border-black/[0.06] last:border-b-0 text-[12px] text-[#191A1C] leading-snug">
      {children}
    </li>
  );
}

export function PlanCompareModal({
  remotePlan,
  localPlan,
  onClose,
  onLoadRemote,
  onKeepLocal,
  isSaving,
  title = "Their version vs yours",
  subtitle,
  remoteLabel = "Theirs",
  localLabel = "Yours",
  addedHeading = "Added by them",
  removedHeading = "Removed by them",
  changedHeading = "Changed by them",
  loadRemoteLabel = "Load their version",
  keepLocalLabel = "Keep mine & save",
}: PlanCompareModalProps) {
  const dialogRef = useDialogBehavior(onClose);

  const diff = useMemo(
    () => diffFormats(localPlan.formats, remotePlan.formats),
    [localPlan.formats, remotePlan.formats]
  );

  const metaChanged =
    remotePlan.clientName !== localPlan.clientName ||
    remotePlan.campaignName !== localPlan.campaignName;

  const total = diff.added.length + diff.removed.length + diff.changed.length;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="w-full max-w-2xl max-h-[85vh] overflow-y-auto bg-white border border-[#191A1C] p-6 sm:p-7 flex flex-col gap-4 focus:outline-none"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="compare-modal-title"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2
              id="compare-modal-title"
              className="text-[20px] font-bold text-[#191A1C] tracking-tight"
            >
              {title}
            </h2>
            <p className="text-[13px] text-[#191A1C]/70">
              {subtitle ??
                `“${remoteLabel}” is v${remotePlan.version} on the shared link. “${localLabel}” is what is open in this browser right now.`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#191A1C]/60 hover:text-[#191A1C] cursor-pointer"
            aria-label="Close compare dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 text-center">
          <div className="border border-black/10 bg-[#F7F7F7] px-3 py-2.5">
            <div className="text-[11px] font-bold text-[#191A1C]/60">
              {remoteLabel}
            </div>
            <div className="text-[18px] font-bold text-[#191A1C]">
              {remotePlan.formats.length} formats
            </div>
          </div>
          <div className="border border-black/10 bg-[#F7F7F7] px-3 py-2.5">
            <div className="text-[11px] font-bold text-[#191A1C]/60">
              {localLabel}
            </div>
            <div className="text-[18px] font-bold text-[#191A1C]">
              {localPlan.formats.length} formats
            </div>
          </div>
        </div>

        {total === 0 && !metaChanged ? (
          <div className="border border-black/10 bg-[#F7F7F7] px-4 py-3 text-[13px] text-[#191A1C]/75">
            Both versions have the same formats and details.
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {metaChanged && (
              <div className="border border-black/10">
                <div className="px-3 py-1.5 bg-[#F7F7F7] text-[11px] font-bold text-[#191A1C]">
                  Plan name
                </div>
                <ul>
                  <Row>
                    {remoteLabel}: <strong>{remotePlan.clientName}</strong> <Dash />{" "}
                    {remotePlan.campaignName}
                  </Row>
                  <Row>
                    {localLabel}: <strong>{localPlan.clientName}</strong> <Dash />{" "}
                    {localPlan.campaignName}
                  </Row>
                </ul>
              </div>
            )}

            {diff.added.length > 0 && (
              <div className="border border-black/10">
                <div className="px-3 py-1.5 bg-[#F7F7F7] text-[11px] font-bold text-[#191A1C]">
                  {addedHeading} ({diff.added.length})
                </div>
                <ul>
                  {diff.added.map((format, idx) => (
                    <Row key={`added-${format.id}-${idx}`}>
                      + {formatLabel(format)} ({format.dimensions} · {format.deadline})
                    </Row>
                  ))}
                </ul>
              </div>
            )}

            {diff.removed.length > 0 && (
              <div className="border border-black/10">
                <div className="px-3 py-1.5 bg-[#F7F7F7] text-[11px] font-bold text-[#191A1C]">
                  {removedHeading} ({diff.removed.length})
                </div>
                <ul>
                  {diff.removed.map((format, idx) => (
                    <Row key={`removed-${format.id}-${idx}`}>− {formatLabel(format)}</Row>
                  ))}
                </ul>
              </div>
            )}

            {diff.changed.length > 0 && (
              <div className="border border-black/10">
                <div className="px-3 py-1.5 bg-[#F7F7F7] text-[11px] font-bold text-[#191A1C]">
                  {changedHeading} ({diff.changed.length})
                </div>
                <ul>
                  {diff.changed.map(({ theirs, mine }, idx) => (
                    <Row key={`changed-${theirs.id}-${idx}`}>
                      <span className="font-semibold">{formatLabel(theirs)}</span>
                      <span className="ml-1.5 text-[#191A1C]/70">
                        {describeFieldDiffs(mine, theirs)}
                      </span>
                    </Row>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onKeepLocal}
            disabled={isSaving}
            className="px-4 py-2 bg-white border border-black/20 hover:border-black text-[12px] font-semibold text-[#191A1C] cursor-pointer disabled:opacity-50"
          >
            {keepLocalLabel}
          </button>
          <button
            type="button"
            onClick={onLoadRemote}
            disabled={isSaving}
            className="px-4 py-2 bg-[#191A1C] text-white text-[12px] font-semibold cursor-pointer disabled:opacity-50"
          >
            {isSaving ? "Saving…" : loadRemoteLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
