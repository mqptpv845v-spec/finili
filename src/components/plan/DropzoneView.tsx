"use client";

import React, { useEffect, useRef, useState } from "react";
import { AlertCircle, ArrowLeft, ArrowRight } from "lucide-react";
import { CropFrame } from "@/components/CropFrame";
import { ZipEntryInput, buildZip } from "@/lib/plan/zipBuilder";

async function readDirectoryEntriesAll(reader: FileSystemDirectoryReader): Promise<FileSystemEntry[]> {
  const all: FileSystemEntry[] = [];
  while (true) {
    const batch = await new Promise<FileSystemEntry[]>((resolve, reject) =>
      reader.readEntries(resolve, reject)
    );
    if (batch.length === 0) break;
    all.push(...batch);
  }
  return all;
}

async function collectPackageEntries(
  entry: FileSystemEntry,
  prefix: string,
  out: ZipEntryInput[]
): Promise<void> {
  if (entry.name === ".DS_Store") return;
  const relPath = prefix ? `${prefix}/${entry.name}` : entry.name;

  if (entry.isFile) {
    const fileEntry = entry as FileSystemFileEntry;
    const file = await new Promise<File>((resolve, reject) => fileEntry.file(resolve, reject));
    const buf = await file.arrayBuffer();
    out.push({ name: relPath, data: new Uint8Array(buf) });
    return;
  }

  if (entry.isDirectory) {
    const dirEntry = entry as FileSystemDirectoryEntry;
    const children = await readDirectoryEntriesAll(dirEntry.createReader());
    for (const child of children) {
      await collectPackageEntries(child, relPath, out);
    }
  }
}

async function packNumbersDirectoryEntry(dirEntry: FileSystemDirectoryEntry): Promise<File> {
  const entries: ZipEntryInput[] = [];
  const children = await readDirectoryEntriesAll(dirEntry.createReader());
  for (const child of children) {
    await collectPackageEntries(child, "", entries);
  }
  const zipBytes = buildZip(entries);
  const copy = new Uint8Array(zipBytes.byteLength);
  copy.set(zipBytes);
  return new File([copy.buffer], dirEntry.name, {
    type: "application/vnd.apple.numbers",
  });
}

interface DropzoneViewProps {
  onFileSelected: (file: File) => void;
  errorMessage?: string | null;
  hasExistingPlan?: boolean;
  onCancelToWorkspace?: () => void;
  savedDraftMeta?: { clientName: string; campaignName: string; count: number } | null;
  onResumeDraft?: () => void;
  onTrySample?: () => void;
  onDownloadSample?: () => void;
  localOnly?: boolean;
  onLocalOnlyChange?: (value: boolean) => void;
}

export function DropzoneView({
  onFileSelected,
  errorMessage,
  hasExistingPlan = false,
  onCancelToWorkspace,
  savedDraftMeta,
  onResumeDraft,
  onTrySample,
  onDownloadSample,
  localOnly = false,
  onLocalOnlyChange,
}: DropzoneViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const onFileSelectedRef = useRef(onFileSelected);

  useEffect(() => {
    onFileSelectedRef.current = onFileSelected;
  }, [onFileSelected]);

  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    let dragDepth = 0;

    const hasFiles = (e: DragEvent) =>
      Array.from(e.dataTransfer?.types || []).includes("Files");

    const handleDragEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepth += 1;
      setIsDragging(true);
    };

    const handleDragOver = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
    };

    const handleDragLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) {
        setIsDragging(false);
      }
    };

    const handleDrop = async (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepth = 0;
      setIsDragging(false);

      const firstItem = e.dataTransfer?.items?.[0];
      const fsEntry = firstItem?.webkitGetAsEntry?.();
      if (fsEntry && fsEntry.isDirectory && /\.numbers$/i.test(fsEntry.name)) {
        try {
          const packedFile = await packNumbersDirectoryEntry(
            fsEntry as FileSystemDirectoryEntry
          );
          onFileSelectedRef.current(packedFile);
          return;
        } catch {
          // Fall through to normal file fallback if directory packing fails
        }
      }

      const file = e.dataTransfer?.files?.[0];
      if (file) {
        onFileSelectedRef.current(file);
      }
    };

    window.addEventListener("dragenter", handleDragEnter);
    window.addEventListener("dragover", handleDragOver);
    window.addEventListener("dragleave", handleDragLeave);
    window.addEventListener("drop", handleDrop);

    return () => {
      window.removeEventListener("dragenter", handleDragEnter);
      window.removeEventListener("dragover", handleDragOver);
      window.removeEventListener("dragleave", handleDragLeave);
      window.removeEventListener("drop", handleDrop);
    };
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelected(file);
    }
    e.target.value = "";
  };

  return (
    <div className="w-full flex-1 flex flex-col items-center justify-center py-10 sm:py-16 relative">
      {/* Full-window WeTransfer-style drag overlay */}
      {isDragging && (
        <div className="fixed inset-0 z-50 bg-[#173537]/90 text-[#84CCEF] flex flex-col items-center justify-center p-6 pointer-events-none">
          <div className="border-2 border-dashed border-[#84CCEF] px-10 py-12 flex flex-col items-center gap-3 text-center">
            <p className="text-[28px] sm:text-[36px] font-bold tracking-tight text-white">
              Release to open media plan
            </p>
          </div>
        </div>
      )}

      <div className="w-full max-w-2xl mx-auto flex flex-col items-center gap-6">
        {(hasExistingPlan && onCancelToWorkspace) || (savedDraftMeta && onResumeDraft) ? (
          <div className="w-full flex flex-wrap items-center justify-between gap-3">
            {hasExistingPlan && onCancelToWorkspace ? (
              <button
                type="button"
                onClick={onCancelToWorkspace}
                className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#191A1C] hover:underline cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to current plan</span>
              </button>
            ) : (
              <span />
            )}

            {!hasExistingPlan && savedDraftMeta && onResumeDraft && (
              <button
                type="button"
                onClick={onResumeDraft}
                className="inline-flex items-center gap-2 px-3 py-1.5 bg-[#F7F7F7] border border-black/15 hover:border-black text-[12px] font-medium text-[#191A1C] cursor-pointer transition-colors"
              >
                <span>
                  Resume draft: <strong className="font-bold">{savedDraftMeta.clientName}</strong>{" "}
                  — {savedDraftMeta.campaignName} ({savedDraftMeta.count})
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ) : null}

        {errorMessage && (
          <div className="w-full bg-[#FFADEB]/30 border border-[#520037]/25 text-[#520037] px-4 py-3 text-left flex items-start gap-2.5 text-[12.5px]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Main CropFrame Drop Card */}
        <CropFrame className="w-full">
          <div
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className="w-full bg-[#F7F7F7] border border-black/10 hover:border-black/35 transition-colors px-7 py-12 sm:px-14 sm:py-16 flex flex-col items-center text-center gap-6 cursor-pointer"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.xlsm,.xlsb,.ods,.numbers,.csv,.tsv"
              onChange={handleFileChange}
              className="hidden"
              aria-label="Upload media plan spreadsheet"
            />

            <div className="flex flex-col gap-2.5 max-w-lg">
              <h1 className="text-[36px] sm:text-[52px] font-bold text-[#191A1C] tracking-tight leading-[1.02]">
                Drop your media plan.
              </h1>
              <p className="text-[15px] sm:text-[17px] font-normal text-[#191A1C]/75 leading-relaxed">
                Turn messy Excel sheets into visual format cards and a shareable link.
              </p>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                fileInputRef.current?.click();
              }}
              className="btn-morph bg-[#191A1C] text-white px-9 py-3.5 text-[14px] font-semibold hover:bg-black cursor-pointer"
            >
              Choose file
            </button>

            {(onTrySample || onDownloadSample) && (
              <div
                className="flex flex-wrap items-center justify-center gap-4 text-[12.5px] text-[#191A1C]/70"
                onClick={(e) => e.stopPropagation()}
              >
                {onTrySample && (
                  <button
                    type="button"
                    onClick={onTrySample}
                    className="font-semibold text-[#191A1C] hover:underline underline-offset-4 cursor-pointer"
                  >
                    Try with sample campaign →
                  </button>
                )}
                {onTrySample && onDownloadSample && <span aria-hidden="true">·</span>}
                {onDownloadSample && (
                  <button
                    type="button"
                    onClick={onDownloadSample}
                    className="hover:text-[#191A1C] hover:underline underline-offset-4 cursor-pointer"
                  >
                    Download sample .xlsx
                  </button>
                )}
              </div>
            )}
          </div>
        </CropFrame>

        {onLocalOnlyChange && (
          <label className="w-full bg-white border border-black/10 px-4 py-3 flex items-start gap-3 text-left cursor-pointer hover:border-black/25 transition-colors">
            <input
              type="checkbox"
              checked={localOnly}
              onChange={(e) => onLocalOnlyChange(e.target.checked)}
              className="mt-0.5 accent-[#173537] cursor-pointer"
            />
            <span className="flex flex-col gap-0.5">
              <span className="text-[12.5px] font-semibold text-[#191A1C]">
                Local-only mode (no AI — nothing leaves your browser)
              </span>
              <span className="text-[11.5px] text-[#191A1C]/65 leading-snug">
                By default, budgets, prices, and personal contacts are stripped locally before AI
                reads messy layouts. Enable Local-only for strict NDA files.
              </span>
            </span>
          </label>
        )}
      </div>
    </div>
  );
}
