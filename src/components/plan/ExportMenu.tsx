"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, Download, FileDown, Printer } from "lucide-react";

interface ExportMenuProps {
  idmlCount: number;
  onDownloadIdml: () => void;
  onDownloadPdf: () => void;
  onDownloadCsv: () => void;
}

export function ExportMenu({
  idmlCount,
  onDownloadIdml,
  onDownloadPdf,
  onDownloadCsv,
}: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const choose = (action: () => void) => {
    setOpen(false);
    action();
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
        className="btn-morph px-4 py-2 bg-white border border-black/20 hover:border-black text-[#191A1C] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
      >
        <span>Export</span>
        <ChevronDown className={`w-3.5 h-3.5 ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label="Export plan"
          className="absolute right-0 top-full z-40 mt-1 w-64 bg-white border border-black/15 py-1"
        >
          {idmlCount > 0 && (
            <button
              type="button"
              role="menuitem"
              onClick={() => choose(onDownloadIdml)}
              className="w-full px-3 py-2 text-left hover:bg-[#F7F7F7] cursor-pointer flex items-start gap-2"
            >
              <FileDown className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              <span className="min-w-0">
                <span className="block text-[12px] font-semibold text-[#191A1C]">
                  InDesign templates
                </span>
                <span className="block text-[11px] text-[#191A1C]/60">
                  {idmlCount} blank .idml {idmlCount === 1 ? "file" : "files"}
                </span>
              </span>
            </button>
          )}
          <button
            type="button"
            role="menuitem"
            onClick={() => choose(onDownloadPdf)}
            className="w-full px-3 py-2 text-left hover:bg-[#F7F7F7] cursor-pointer flex items-start gap-2"
          >
            <Printer className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            <span className="min-w-0">
              <span className="block text-[12px] font-semibold text-[#191A1C]">
                Plan summary
              </span>
              <span className="block text-[11px] text-[#191A1C]/60">
                Opens the print dialog, save as PDF
              </span>
            </span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => choose(onDownloadCsv)}
            className="w-full px-3 py-2 text-left hover:bg-[#F7F7F7] cursor-pointer flex items-start gap-2"
          >
            <Download className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            <span className="min-w-0">
              <span className="block text-[12px] font-semibold text-[#191A1C]">
                Spreadsheet
              </span>
              <span className="block text-[11px] text-[#191A1C]/60">.csv of every format</span>
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
