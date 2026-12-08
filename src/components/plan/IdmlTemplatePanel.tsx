"use client";

import React, { useState } from "react";
import { Check, Copy, FileDown, Ruler, ShieldCheck } from "lucide-react";
import type { MediaFormatItem } from "@/types/mediaPlan";
import { idmlTemplateClipboardText, idmlTemplateSpec } from "@/lib/plan/formatHelpers";
import { withDashes } from "@/components/Dash";

interface IdmlTemplatePanelProps {
  format: MediaFormatItem;
  clientName?: string;
  campaignName?: string;
  onDownload?: () => void;
}

function Row({ label, value, muted }: { label: string; value: React.ReactNode; muted?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5 border-b border-black/[0.06] last:border-b-0">
      <span className="text-[11px] text-[#191A1C]/55 shrink-0">{label}</span>
      <span className="text-[12px] font-medium text-[#191A1C] text-right tabular-nums">
        {value}
        {muted && <span className="block text-[11px] font-normal text-[#191A1C]/50">{withDashes(muted)}</span>}
      </span>
    </div>
  );
}

/**
 * Shows exactly what the generated .idml contains (page size, bleed, safe area,
 * layers) so a designer knows what they are opening before they download it.
 * Values come from the same helper the generator uses, so they cannot drift.
 */
export function IdmlTemplatePanel({
  format,
  clientName,
  campaignName,
  onDownload,
}: IdmlTemplatePanelProps) {
  const [copied, setCopied] = useState(false);
  const spec = idmlTemplateSpec(format);
  if (!spec) return null;

  const fullWidth = Math.round((spec.widthMm + spec.bleedMm * 2) * 10) / 10;
  const fullHeight = Math.round((spec.heightMm + spec.bleedMm * 2) * 10) / 10;
  const isScaled = spec.scaleDenominator > 1;

  const handleCopy = async () => {
    const text = idmlTemplateClipboardText(format, { clientName, campaignName });
    if (!text) return;
    try {
      await navigator.clipboard?.writeText?.(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable (permissions / http) -- silently ignore.
    }
  };

  return (
    <div className="border border-black/[0.08] p-4 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-[11px] font-bold text-[#191A1C]/55 flex items-center gap-1.5">
              <Ruler className="w-3.5 h-3.5" />
              <span>InDesign template</span>
            </h3>
            {isScaled && (
              <span className="px-1.5 py-0.5 text-[10px] font-bold bg-[#84CCEF]/35 text-[#173537]">
                Scale 1:{spec.scaleDenominator}
              </span>
            )}
          </div>
          <p className="text-[11px] text-[#191A1C]/55 leading-snug">
            What opens when you download the .idml.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#191A1C]/70 hover:text-[#191A1C] underline cursor-pointer"
            title="Copy template specs to paste in an email or brief"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-700" /> : <Copy className="w-3 h-3" />}
            <span>{copied ? "Copied" : "Copy specs"}</span>
          </button>
          {onDownload && (
            <button
              type="button"
              onClick={onDownload}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold bg-[#F7F7F7] hover:bg-[#191A1C] hover:text-white border border-black/10 text-[#191A1C] transition-colors cursor-pointer"
            >
              <FileDown className="w-3 h-3" />
              <span>.idml</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-col">
        {isScaled ? (
          <>
            <Row
              label="InDesign document"
              value={`${spec.docWidthMm} × ${spec.docHeightMm} mm`}
              muted={`1:${spec.scaleDenominator} scale · ${spec.widthPt} × ${spec.heightPt} pt`}
            />
            <Row
              label="Full print size"
              value={`${spec.widthMm} × ${spec.heightMm} mm`}
              muted="keep images ≥ 1000--1500 ppi at 1:10"
            />
          </>
        ) : (
          <Row
            label="Page size"
            value={`${spec.widthMm} × ${spec.heightMm} mm`}
            muted={`${spec.widthPt} × ${spec.heightPt} pt`}
          />
        )}
        <Row
          label="Bleed"
          value={spec.bleedMm > 0 ? `${spec.bleedMm} mm all edges` : "None"}
          muted={
            spec.bleedMm > 0
              ? isScaled
                ? `${spec.docBleedMm} mm in doc · full ${fullWidth} × ${fullHeight} mm`
                : `document ${fullWidth} × ${fullHeight} mm · ${spec.bleedPt} pt`
              : undefined
          }
        />
        <Row
          label="Safe area"
          value={`${spec.safeMm} mm margin`}
          muted={
            isScaled
              ? `${spec.docSafeMm} mm in doc · ${spec.safePt} pt`
              : `${spec.safePt} pt${spec.safeIsDefault ? " · Finali default" : ""}`
          }
        />
      </div>

      <div className="flex items-start gap-2 text-[11px] text-[#191A1C]/65 leading-snug">
        <ShieldCheck className="w-3.5 h-3.5 text-[#173537] shrink-0 mt-0.5" />
        <span>
          The safe area is drawn as a <strong className="font-semibold">locked, non-printing</strong>{" "}
          guide on layer &ldquo;Finali Spec Guide&rdquo; (magenta). Artwork goes on layer
          &ldquo;Artwork&rdquo;, which is ready to fill.
        </span>
      </div>
    </div>
  );
}
