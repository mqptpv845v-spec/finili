"use client";

import React from "react";
import { ShieldCheck, X } from "lucide-react";
import { useDialogBehavior } from "@/lib/useDialogBehavior";
import { SanitizedWorkbookPayload } from "@/types/mediaPlan";

interface SanitizedPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  sanitized: SanitizedWorkbookPayload | null;
}

export function SanitizedPreviewModal({
  isOpen,
  onClose,
  sanitized,
}: SanitizedPreviewModalProps) {
  const dialogRef = useDialogBehavior(onClose, isOpen && Boolean(sanitized));

  if (!isOpen || !sanitized) return null;

  const { privacyReport, sheets } = sanitized;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="w-full max-w-3xl max-h-[85vh] bg-white border border-[#191A1C] flex flex-col overflow-hidden focus:outline-none"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="privacy-modal-title"
      >
        <div className="p-5 sm:p-6 border-b border-black/10 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 bg-[#173537] text-[#84CCEF] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 id="privacy-modal-title" className="text-[18px] font-bold text-[#191A1C]">
                Local privacy scrubber report
              </h2>
              <p className="text-[13px] text-[#191A1C]/70 mt-0.5">
                This is the exact sanitized data extracted in your browser from{" "}
                <span >{sanitized.fileName}</span>.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#191A1C]/60 hover:text-[#191A1C] cursor-pointer"
            aria-label="Close privacy report"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto flex flex-col gap-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[12px]">
            <div className="bg-[#F7F7F7] p-3.5 border border-black/[0.06]">
              <span className="block text-[11px] text-[#191A1C]/60">
                Removed columns
              </span>
              <span className="block text-[20px] font-bold text-[#191A1C] mt-0.5">
                {privacyReport.strippedColumns.length}
              </span>
              {privacyReport.strippedColumns.length > 0 && (
                <span className="block text-[11px] text-[#191A1C]/70 mt-1 truncate">
                  {privacyReport.strippedColumns.join(", ")}
                </span>
              )}
            </div>

            <div className="bg-[#F7F7F7] p-3.5 border border-black/[0.06]">
              <span className="block text-[11px] text-[#191A1C]/60">
                Redacted cell values
              </span>
              <span className="block text-[20px] font-bold text-[#191A1C] mt-0.5">
                {privacyReport.redactedCellsCount}
              </span>
              <span className="block text-[11px] text-[#191A1C]/60 mt-1">
                Inline prices, emails &amp; phones
              </span>
            </div>

            <div className="bg-[#F7F7F7] p-3.5 border border-black/[0.06]">
              <span className="block text-[11px] text-[#191A1C]/60">
                Dropped total rows
              </span>
              <span className="block text-[20px] font-bold text-[#191A1C] mt-0.5">
                {privacyReport.droppedFinancialRows}
              </span>
              <span className="block text-[11px] text-[#191A1C]/60 mt-1">
                Summary &amp; budget lines
              </span>
            </div>
          </div>

          {sheets.map((sheet) => (
            <div key={sheet.name} className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-bold text-[#191A1C]">{sheet.name}</span>
                <span className="text-[11px] text-[#191A1C]/55">
                  Showing up to 25 of {sheet.rows.length} sanitized rows
                </span>
              </div>
              <div className="border border-black/10 overflow-x-auto bg-[#FAFAFA]">
                <table className="w-full text-left border-collapse text-[11px]">
                  <tbody className="divide-y divide-black/[0.06]">
                    {sheet.rows.slice(0, 25).map((row, rIdx) => (
                      <tr key={rIdx} className={rIdx === 0 ? "bg-black/[0.03] font-bold" : ""}>
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className="px-2.5 py-1.5 whitespace-nowrap max-w-[200px] truncate text-[#191A1C]/85"
                          >
                            {cell || "--"}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
