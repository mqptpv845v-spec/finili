"use client";

import React, { useRef, useState } from "react";
import {
  FileSpreadsheet,
  ShieldCheck,
  Sparkles,
  Cpu,
  Download,
  ClipboardPaste,
  AlertCircle,
  ArrowLeft,
} from "lucide-react";

interface DropzoneViewProps {
  parseMode: "hybrid" | "local";
  onChangeParseMode: (mode: "hybrid" | "local") => void;
  onFileSelected: (file: File) => void;
  onTextSubmitted: (text: string) => void;
  onLoadSample: () => void;
  onDownloadSampleExcel: () => void;
  errorMessage?: string | null;
  hasExistingPlan?: boolean;
  onCancelToWorkspace?: () => void;
}

export function DropzoneView({
  parseMode,
  onChangeParseMode,
  onFileSelected,
  onTextSubmitted,
  onLoadSample,
  onDownloadSampleExcel,
  errorMessage,
  hasExistingPlan = false,
  onCancelToWorkspace,
}: DropzoneViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pastedText, setPastedText] = useState("");

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onFileSelected(file);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelected(file);
    }
    e.target.value = "";
  };

  const handlePasteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pastedText.trim()) return;
    onTextSubmitted(pastedText);
  };

  return (
    <div className="w-full max-w-4xl mx-auto py-8 sm:py-12 flex flex-col items-center justify-center text-center gap-7">
      {hasExistingPlan && onCancelToWorkspace && (
        <div className="w-full flex items-center justify-start">
          <button
            type="button"
            onClick={onCancelToWorkspace}
            className="flex items-center gap-1.5 text-[11px] font-bold text-black hover:underline cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to current plan</span>
          </button>
        </div>
      )}

      <div className="flex flex-col gap-3 max-w-2xl">
        <h1 className="text-[42px] sm:text-[68px] font-bold text-black tracking-tight leading-[1.02]">
          Drop your spreadsheet.
          <br />
          See your campaign.
        </h1>
        <p className="text-[16px] sm:text-[18px] font-medium text-black/80 mt-1 leading-relaxed">
          Translate messy media plans into scale-accurate format cards and technical specs for
          creative teams.
        </p>
      </div>

      {/* Zero-Leak Privacy Shield Callout */}
      <div className="w-full max-w-2xl bg-[#173537] text-[#84CCEF] px-4 py-3 flex items-center justify-between gap-3 text-left">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-4 h-4 shrink-0 text-[#84CCEF]" />
          <p className="text-[11.5px] font-medium leading-snug">
            <strong className="font-bold">Zero-leak local scrubber:</strong> prices, budgets,
            discounts &amp; contacts are stripped in your browser before any parsing.
          </p>
        </div>
      </div>

      {/* Parse Engine Selector */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <span className="text-[11px] font-bold text-black/60 mr-1">Parser engine:</span>
        <div className="inline-flex p-0.5 bg-black/[0.05] rounded-xs">
          <button
            type="button"
            onClick={() => onChangeParseMode("hybrid")}
            className={`px-3 py-1.5 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer rounded-xs transition-all ${
              parseMode === "hybrid"
                ? "bg-white text-black shadow-xs"
                : "text-black/60 hover:text-black"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Hybrid Smart Parse (Local + AI)</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeParseMode("local")}
            className={`px-3 py-1.5 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer rounded-xs transition-all ${
              parseMode === "local"
                ? "bg-white text-black shadow-xs"
                : "text-black/60 hover:text-black"
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            <span>Local Only (Offline)</span>
          </button>
        </div>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="w-full max-w-2xl bg-[#FFADEB]/35 border border-[#520037]/30 text-[#520037] px-4 py-3 text-left flex items-start gap-2.5 text-[12px]">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Drag & Drop File Box */}
      <div
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        className={`w-full max-w-2xl p-10 sm:p-14 border-2 border-dashed transition-all cursor-pointer flex flex-col items-center justify-center gap-4 ${
          isDragging
            ? "border-[#173537] bg-[#84CCEF]/20 scale-[1.01]"
            : "border-black/20 bg-[#FAFAFA] hover:border-black hover:bg-black/[0.02]"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls,.xlsm,.ods,.csv"
          onChange={handleFileChange}
          className="hidden"
          aria-label="Upload media plan spreadsheet"
        />

        <div className="w-14 h-14 bg-white border border-black/10 flex items-center justify-center">
          <FileSpreadsheet className="w-8 h-8 text-black" />
        </div>

        <div className="flex flex-col gap-1">
          <h3 className="text-[22px] sm:text-[26px] font-bold text-black leading-tight">
            {isDragging
              ? "Release to scrub & parse media plan"
              : "Drop your media plan here (.xlsx, .xls, .csv)"}
          </h3>
          <p className="text-[13px] font-medium text-black/65">
            Click to browse files — works with Swedish, English &amp; German agency templates
          </p>
        </div>

        <span className="btn-morph mt-1 bg-black text-white px-7 py-3 text-[13px] font-bold">
          Choose spreadsheet
        </span>
      </div>

      {/* Paste or Sample Actions */}
      <div className="w-full max-w-2xl flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onLoadSample}
            className="btn-morph bg-[#FFFFA8] text-[#7C705A] border border-[#7C705A]/30 px-5 py-2.5 text-[12px] font-bold cursor-pointer hover:bg-[#FFFE7D]"
          >
            Load sample campaign: Bevero Black Friday 2026
          </button>

          <button
            type="button"
            onClick={onDownloadSampleExcel}
            className="btn-morph bg-white text-black border border-black/20 px-4 py-2.5 text-[12px] font-bold flex items-center gap-1.5 cursor-pointer hover:border-black"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download messy sample .xlsx</span>
          </button>

          <button
            type="button"
            onClick={() => setShowPasteBox((v) => !v)}
            className="btn-morph bg-black/[0.04] text-black px-4 py-2.5 text-[12px] font-bold flex items-center gap-1.5 cursor-pointer hover:bg-black/[0.08]"
          >
            <ClipboardPaste className="w-3.5 h-3.5" />
            <span>{showPasteBox ? "Hide paste area" : "Paste from Excel / Sheets"}</span>
          </button>
        </div>

        {showPasteBox && (
          <form
            onSubmit={handlePasteSubmit}
            className="w-full bg-white border border-black/15 p-4 flex flex-col gap-3 text-left"
          >
            <label htmlFor="paste-plan-textarea" className="text-[11px] font-bold text-black">
              Paste copied cells directly from Excel, Numbers, or Google Sheets
            </label>
            <textarea
              id="paste-plan-textarea"
              rows={6}
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              placeholder={"Publisher\tFormat\tDimensions\tNetto SEK\tDeadline\nJCDecaux\tEurosize\t1185 x 1750 mm\t87 000 kr\t2026-09-17\nDagens Nyheter\tFull Page\t252 x 365 mm\t59 800 kr\t2026-09-11"}
              className="w-full p-3 text-[12px] font-mono bg-[#FAFAFA] border border-black/15 focus:border-black focus:outline-none text-black"
            />
            <div className="flex items-center justify-between gap-3">
              <span className="text-[11px] text-black/60">
                Prices &amp; contact details are scrubbed locally before parsing.
              </span>
              <button
                type="submit"
                disabled={!pastedText.trim()}
                className="btn-morph bg-black text-white px-5 py-2 text-[12px] font-bold cursor-pointer disabled:opacity-40"
              >
                Parse pasted table
              </button>
            </div>
          </form>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-6 text-[11px] font-bold text-black/75">
        <span>Zero template lock-in</span>
        <span>·</span>
        <span>Automatic budget stripping</span>
        <span>·</span>
        <span>100% free utility</span>
      </div>
    </div>
  );
}
