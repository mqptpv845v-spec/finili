"use client";

import React, { useState } from "react";
import { X } from "lucide-react";
import { MediaPlanDocument } from "@/types/mediaPlan";
import { Dash } from "@/components/Dash";

interface ImportFeedbackProps {
  plan: MediaPlanDocument;
  onDismiss: () => void;
  onInspectSanitized?: () => void;
}

export function ImportFeedback({ plan, onDismiss, onInspectSanitized }: ImportFeedbackProps) {
  const [dismissed, setDismissed] = useState(false);
  const report = plan.parseReport;
  if (!report || dismissed) return null;

  const privacy = report.privacyReport;
  const strippedColumns = privacy?.strippedColumns ?? [];
  const droppedRows = privacy?.droppedFinancialRows ?? 0;
  const redactedCells = privacy?.redactedCellsCount ?? 0;
  const notices = (report.notices ?? []).filter((notice) => notice.trim().length > 0);
  const removedSomething = strippedColumns.length > 0 || droppedRows > 0 || redactedCells > 0;
  const isLocalOnly = report.parseMethod === "local";

  if (!removedSomething && notices.length === 0 && !isLocalOnly && !onInspectSanitized) return null;

  const handleDismiss = () => {
    setDismissed(true);
    onDismiss();
  };

  return (
    <section
      className="w-full bg-[#F7F7F7] border border-black/10 px-4 sm:px-5 py-3 flex items-start gap-3"
      aria-live="polite"
    >
      <div className="flex-1 min-w-0 flex flex-col gap-1 text-[13px] text-[#191A1C]/80 leading-relaxed">
        {strippedColumns.length > 0 && (
          <p>
            <strong className="font-semibold text-[#191A1C]">Prices stayed in the browser.</strong>{" "}
            Removed: {strippedColumns.join(", ")}.
          </p>
        )}
        {strippedColumns.length === 0 && redactedCells > 0 && (
          <p>
            <strong className="font-semibold text-[#191A1C]">Prices stayed in the browser.</strong>{" "}
            Removed {redactedCells} {redactedCells === 1 ? "cell" : "cells"} with prices or contact
            details.
          </p>
        )}
        {droppedRows > 0 && (
          <p>
            Skipped {droppedRows} budget {droppedRows === 1 ? "row" : "rows"}.
          </p>
        )}
        {isLocalOnly && (
          <p>
            <strong className="font-semibold text-[#191A1C]">
              Parsed locally in your browser
            </strong>{" "}
            <Dash /> no data was sent to AI.
          </p>
        )}
        {notices.map((notice) => (
          <p key={notice}>{notice}</p>
        ))}
        {onInspectSanitized && privacy && (
          <p>
            <button
              type="button"
              onClick={onInspectSanitized}
              className="text-[12px] font-semibold text-[#173537] hover:underline underline-offset-2 cursor-pointer"
            >
              Inspect sanitized data
            </button>
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={handleDismiss}
        className="p-1 text-[#191A1C]/45 hover:text-[#191A1C] cursor-pointer shrink-0"
        aria-label="Dismiss note"
      >
        <X className="w-4 h-4" />
      </button>
    </section>
  );
}
