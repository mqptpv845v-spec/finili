"use client";

import React, { useMemo } from "react";
import { X } from "lucide-react";
import type { MediaFormatItem, MediaPlanDocument } from "@/types/mediaPlan";

interface PlanCompareModalProps {
  remotePlan: MediaPlanDocument;
  localPlan: MediaPlanDocument;
  onClose: () => void;
  onLoadRemote: () => void;
  onKeepLocal: () => void;
  isSaving: boolean;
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

function formatLabel(format: MediaFormatItem): string {
  return format.publisher ? `${format.formatName} · ${format.publisher}` : format.formatName;
}

interface Diff {
  added: MediaFormatItem[];
  removed: MediaFormatItem[];
  changed: Array<{ theirs: MediaFormatItem; mine: MediaFormatItem }>;
  same: number;
}

function diffFormats(mine: MediaFormatItem[], theirs: MediaFormatItem[]): Diff {
  const mineByKey = new Map<string, MediaFormatItem>();
  for (const format of mine) {
    mineByKey.set(formatKey(format), format);
  }

  const added: MediaFormatItem[] = [];
  const changed: Diff["changed"] = [];
  let same = 0;
  const matchedKeys = new Set<string>();

  for (const format of theirs) {
    const key = formatKey(format);
    // Match on name+publisher first, then fall back to id so renamed sizes still pair up.
    const counterpart = mineByKey.get(key) || mine.find((f) => f.id === format.id);
    if (!counterpart) {
      added.push(format);
      continue;
    }
    matchedKeys.add(formatKey(counterpart));
    matchedKeys.add(key);
    const identical =
      counterpart.width === format.width &&
      counterpart.height === format.height &&
      counterpart.unit === format.unit &&
      (counterpart.deadlineIso || "") === (format.deadlineIso || "") &&
      (counterpart.fileType || "") === (format.fileType || "");
    if (identical) {
      same += 1;
    } else {
      changed.push({ theirs: format, mine: counterpart });
    }
  }

  const removed = mine.filter((format) => {
    const key = formatKey(format);
    return !matchedKeys.has(key) && !theirs.some((t) => t.id === format.id);
  });

  return { added, removed, changed, same };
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
}: PlanCompareModalProps) {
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
        className="w-full max-w-2xl max-h-[85vh] overflow-y-auto bg-white border border-black/15 shadow-2xl p-6 sm:p-7 flex flex-col gap-4"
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
              Their version vs yours
            </h2>
            <p className="text-[13px] text-[#191A1C]/70">
              &ldquo;Theirs&rdquo; is v{remotePlan.version} on the shared link. &ldquo;Yours&rdquo;
              is what is open in this browser right now.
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
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#191A1C]/60">
              Theirs
            </div>
            <div className="text-[18px] font-bold text-[#191A1C]">
              {remotePlan.formats.length} formats
            </div>
          </div>
          <div className="border border-black/10 bg-[#F7F7F7] px-3 py-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#191A1C]/60">
              Yours
            </div>
            <div className="text-[18px] font-bold text-[#191A1C]">
              {localPlan.formats.length} formats
            </div>
          </div>
        </div>

        {total === 0 && !metaChanged ? (
          <div className="border border-black/10 bg-[#F7F7F7] px-4 py-3 text-[12.5px] text-[#191A1C]/75">
            Both versions have the same formats and details. Only the save timestamp differs.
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
                    Theirs: <strong>{remotePlan.clientName}</strong> —{" "}
                    {remotePlan.campaignName}
                  </Row>
                  <Row>
                    Yours: <strong>{localPlan.clientName}</strong> — {localPlan.campaignName}
                  </Row>
                </ul>
              </div>
            )}

            {diff.added.length > 0 && (
              <div className="border border-black/10">
                <div className="px-3 py-1.5 bg-[#F7F7F7] text-[11px] font-bold text-[#191A1C]">
                  Added by them ({diff.added.length})
                </div>
                <ul>
                  {diff.added.map((format) => (
                    <Row key={`added-${format.id}`}>+ {formatLabel(format)}</Row>
                  ))}
                </ul>
              </div>
            )}

            {diff.removed.length > 0 && (
              <div className="border border-black/10">
                <div className="px-3 py-1.5 bg-[#F7F7F7] text-[11px] font-bold text-[#191A1C]">
                  Removed by them ({diff.removed.length})
                </div>
                <ul>
                  {diff.removed.map((format) => (
                    <Row key={`removed-${format.id}`}>− {formatLabel(format)}</Row>
                  ))}
                </ul>
              </div>
            )}

            {diff.changed.length > 0 && (
              <div className="border border-black/10">
                <div className="px-3 py-1.5 bg-[#F7F7F7] text-[11px] font-bold text-[#191A1C]">
                  Changed by them ({diff.changed.length})
                </div>
                <ul>
                  {diff.changed.map(({ theirs, mine }) => (
                    <Row key={`changed-${theirs.id}`}>
                      <span className="font-semibold">{formatLabel(theirs)}</span>
                      <span className="ml-1.5 text-[#191A1C]/70">
                        {mine.width}×{mine.height} {mine.unit} → {theirs.width}×{theirs.height}{" "}
                        {theirs.unit}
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
            onClick={onLoadRemote}
            disabled={isSaving}
            className="px-4 py-2 bg-white border border-black/20 hover:border-black text-[12px] font-semibold text-[#191A1C] cursor-pointer disabled:opacity-50"
          >
            Load their version
          </button>
          <button
            type="button"
            onClick={onKeepLocal}
            disabled={isSaving}
            className="px-4 py-2 bg-[#191A1C] text-white text-[12px] font-semibold cursor-pointer disabled:opacity-50"
          >
            {isSaving ? "Saving..." : "Keep mine & save"}
          </button>
        </div>
      </div>
    </div>
  );
}
