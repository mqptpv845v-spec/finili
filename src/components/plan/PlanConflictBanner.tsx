"use client";

import React from "react";
import { Dash, withDashes } from "@/components/Dash";
import { AlertTriangle, RefreshCw } from "lucide-react";
import type { MediaPlanDocument, PlanEditInfo } from "@/types/mediaPlan";
import {
  describeLastEdit,
  editSourceLabel,
  formatAbsoluteWhen,
} from "@/lib/plan/changeTracking";

export interface PlanConflict {
  /** The version currently stored on the server. */
  remotePlan: MediaPlanDocument;
  /** Their most recent save, if known. */
  remoteEdit?: PlanEditInfo | null;
  /** What the editor loaded when they started. */
  localVersion: number;
}

interface PlanConflictBannerProps {
  conflict: PlanConflict;
  localFormatCount: number;
  isSaving: boolean;
  onReloadRemote: () => void;
  onKeepMine: () => void;
  onCompare?: () => void;
}

export function PlanConflictBanner({
  conflict,
  localFormatCount,
  isSaving,
  onReloadRemote,
  onKeepMine,
  onCompare,
}: PlanConflictBannerProps) {
  const { remotePlan, remoteEdit } = conflict;
  const remoteFormatCount = remotePlan.formats.length;
  const countDiffers = remoteFormatCount !== localFormatCount;

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="border border-[#C2410C]/40 bg-[#FFF1E8] px-4 py-3.5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"
    >
      <div className="flex items-start gap-3 min-w-0">
        <AlertTriangle className="w-4 h-4 text-[#C2410C] shrink-0 mt-0.5" />
        <div className="min-w-0 flex flex-col gap-1">
          <p className="text-[13px] font-bold text-[#191A1C] leading-snug">
            This plan was updated by someone else <Dash /> your changes are not saved yet.
          </p>
          <p className="text-[12px] text-[#191A1C]/75 leading-snug">
            {remoteEdit ? (
              <>
                {describeLastEdit(remoteEdit)} <Dash /> version v{remotePlan.version}.{" "}
              </>
            ) : (
              <>The plan is now at version v{remotePlan.version}. </>
            )}
            {countDiffers ? (
              <>
                They have {remoteFormatCount} formats, you have {localFormatCount}
                {remoteFormatCount > localFormatCount ? withDashes(" -- keeping yours removes theirs") : ""}.
              </>
            ) : (
              <>Same {remoteFormatCount} formats <Dash /> the details may still differ.</>
            )}
            {remoteEdit?.source && remoteEdit.source !== "unknown" && (
              <> Saved from a {editSourceLabel(remoteEdit.source)}.</>
            )}
          </p>
          {remoteEdit?.at && (
            <p className="text-[11px] text-[#191A1C]/50">
              Their save: {formatAbsoluteWhen(remoteEdit.at)}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {onCompare && (
          <button
            type="button"
            onClick={onCompare}
            className="px-3 py-1.5 bg-white border border-black/20 hover:border-black text-[12px] font-semibold text-[#191A1C] cursor-pointer"
          >
            Compare
          </button>
        )}
        <button
          type="button"
          onClick={onReloadRemote}
          disabled={isSaving}
          className="px-3 py-1.5 bg-white border border-black/20 hover:border-black text-[12px] font-semibold text-[#191A1C] cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
          title="Discard your unsaved edits and show the latest saved version"
        >
          <RefreshCw className="w-3 h-3" />
          Load their version
        </button>
        <button
          type="button"
          onClick={onKeepMine}
          disabled={isSaving}
          className="px-3 py-1.5 bg-[#191A1C] text-white text-[12px] font-semibold cursor-pointer disabled:opacity-50"
          title={
            remoteFormatCount > localFormatCount
              ? `Replace their version with yours -- the ${remoteFormatCount - localFormatCount} extra format${remoteFormatCount - localFormatCount === 1 ? "" : "s"} they added will be removed.`
              : "Save anyway and replace their version with yours"
          }
        >
          {isSaving ? "Saving…" : "Keep mine"}
        </button>
      </div>
    </div>
  );
}
