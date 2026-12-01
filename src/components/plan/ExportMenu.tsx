"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";

interface ExportMenuProps {
  idmlCount: number;
  digitalCount: number;
  datedCount: number;
  onDownloadIdml: () => void;
  onDownloadDigitalZip: () => void;
  onPrintSummary: () => void;
  onCopyBrief?: () => void;
  briefCopied?: boolean;
  onDownloadCsv: () => void;
  onDownloadIcs: () => void;
}

export function ExportMenu({
  idmlCount,
  digitalCount,
  datedCount,
  onDownloadIdml,
  onDownloadDigitalZip,
  onPrintSummary,
  onCopyBrief,
  briefCopied = false,
  onDownloadCsv,
  onDownloadIcs,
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

  const items = [
    idmlCount > 0 && {
      label: "InDesign templates",
      detail: `${idmlCount} unique .idml`,
      action: onDownloadIdml,
    },
    digitalCount > 0 && {
      label: "Digital artboards",
      detail: `${digitalCount} unique .svg`,
      action: onDownloadDigitalZip,
    },
    { label: "Plan summary", detail: "PDF", action: onPrintSummary },
    onCopyBrief && {
      label: briefCopied ? "Brief copied" : "Campaign brief",
      detail: "Copy text",
      action: onCopyBrief,
    },
    { label: "Spreadsheet", detail: "CSV", action: onDownloadCsv },
    datedCount > 0 && { label: "Deadlines", detail: "Calendar", action: onDownloadIcs },
  ].filter((item): item is { label: string; detail: string; action: () => void } => Boolean(item));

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
        <span>{briefCopied ? "Brief copied" : "Export"}</span>
        <ChevronDown className={`w-3.5 h-3.5 ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label="Export plan"
          className="absolute left-0 lg:left-auto lg:right-0 top-full z-40 mt-1 w-60 max-w-[calc(100vw-2.5rem)] bg-white border border-black/15 py-1 shadow-lg"
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              onClick={() => choose(item.action)}
              className="w-full px-3 py-2 text-left hover:bg-[#F7F7F7] cursor-pointer flex items-center justify-between gap-3 text-[12px]"
            >
              <span className="font-semibold text-[#191A1C]">{item.label}</span>
              <span className="text-[#191A1C]/55">{item.detail}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
