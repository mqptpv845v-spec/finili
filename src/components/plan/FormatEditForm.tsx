"use client";

import React, { useState } from "react";
import { Trash2 } from "lucide-react";
import {
  CategoryTag,
  DimensionUnit,
  MediaFormatItem,
  ProductionStatus,
  SectionCategory,
  computeAspectRatio,
  formatDimensionsLabel,
} from "@/types/mediaPlan";
import { CATEGORY_SECTIONS } from "@/lib/plan/categoryStyles";
import { STANDARD_SOME_PRESETS } from "@/lib/plan/somePresets";
import {
  PRODUCTION_STATUS_META,
  PRODUCTION_STATUS_ORDER,
} from "@/lib/plan/formatHelpers";

const SECTION_OPTIONS: SectionCategory[] = CATEGORY_SECTIONS.map((s) => s.category);

const CATEGORY_OPTIONS: CategoryTag[] = [
  "SoMe",
  "Display",
  "High-Impact",
  "OOH",
  "DOOH",
  "Print",
  "Audio",
  "Video",
  "Other",
];

const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function formatIsoToShortLabel(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return "";
  const monthIdx = Number(m[2]) - 1;
  const day = Number(m[3]);
  if (monthIdx < 0 || monthIdx > 11 || day < 1 || day > 31) return "";
  return `${day} ${MONTH_SHORT[monthIdx]}`;
}

interface FormatEditFormProps {
  format: MediaFormatItem;
  onSave: (updated: MediaFormatItem) => void;
  onCancel: () => void;
  onDelete: (id: string) => void;
}

export function FormatEditForm({
  format,
  onSave,
  onCancel,
  onDelete,
}: FormatEditFormProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [draftFormatName, setDraftFormatName] = useState(format.formatName);
  const [draftPublisher, setDraftPublisher] = useState(format.publisher);
  const [draftSection, setDraftSection] = useState<SectionCategory>(format.sectionCategory);
  const [draftCategory, setDraftCategory] = useState<CategoryTag>(format.categoryTag);
  const [draftWidth, setDraftWidth] = useState(String(format.width || ""));
  const [draftHeight, setDraftHeight] = useState(String(format.height || ""));
  const [draftUnit, setDraftUnit] = useState<DimensionUnit>(format.unit);
  const [draftBleedMm, setDraftBleedMm] = useState(String(format.bleedMm ?? 0));
  const [draftSafeMarginMm, setDraftSafeMarginMm] = useState(String(format.safeMarginMm ?? 0));
  const [draftDeadline, setDraftDeadline] = useState(format.deadline);
  const [draftDeadlineIso, setDraftDeadlineIso] = useState(format.deadlineIso || "");
  const [draftDeadlineTime, setDraftDeadlineTime] = useState(format.deadlineTime || "");
  const [draftCampaignPeriod, setDraftCampaignPeriod] = useState(format.campaignPeriod || "");
  const [draftProofDeadline, setDraftProofDeadline] = useState(format.proofDeadline || "");
  const [draftBookingNumber, setDraftBookingNumber] = useState(format.bookingNumber || "");
  const [draftDeliveryCode, setDraftDeliveryCode] = useState(format.deliveryCode || "");
  const [draftDeliveryDestination, setDraftDeliveryDestination] = useState(
    format.deliveryDestination || ""
  );
  const [draftStatus, setDraftStatus] = useState<ProductionStatus>(format.status || "todo");
  const [draftSafeZone, setDraftSafeZone] = useState(format.safeZone);
  const [draftFileType, setDraftFileType] = useState(format.fileType);
  const [draftSpecsUrl, setDraftSpecsUrl] = useState(format.specsUrl);
  const [draftNotes, setDraftNotes] = useState(format.notes || "");

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    const w = Math.max(0, Number(draftWidth) || 0);
    const h = Math.max(0, Number(draftHeight) || 0);
    const bleed = Math.max(0, Number(draftBleedMm) || 0);
    const margin = Math.max(0, Number(draftSafeMarginMm) || 0);
    const { widthRatio, heightRatio, ratioLabel } = computeAspectRatio(w, h);
    const cleanUrl = draftSpecsUrl.trim();
    const specsLabel = /^https?:\/\//i.test(cleanUrl)
      ? cleanUrl.replace(/^https?:\/\/(www\.)?/i, "").split("/")[0] || "Publisher specs"
      : "";

    onSave({
      ...format,
      formatName: draftFormatName.trim() || format.formatName,
      publisher: draftPublisher.trim() || format.publisher,
      sectionCategory: draftSection,
      categoryTag: draftCategory,
      width: w,
      height: h,
      unit: draftUnit,
      bleedMm: draftUnit === "mm" ? bleed : 0,
      safeMarginMm: draftUnit === "mm" ? margin : 0,
      dimensions: formatDimensionsLabel(w, h, draftUnit),
      widthRatio,
      heightRatio,
      ratioLabel,
      deadline: draftDeadline.trim() || "TBD",
      deadlineIso: draftDeadlineIso.trim() || undefined,
      deadlinePrecision: draftDeadlineIso.trim() ? "day" : "tbd",
      deadlineTime: draftDeadlineTime.trim() || undefined,
      campaignPeriod: draftCampaignPeriod.trim() || undefined,
      proofDeadline: draftProofDeadline.trim() || undefined,
      bookingNumber: draftBookingNumber.trim() || undefined,
      deliveryCode: draftDeliveryCode.trim() || undefined,
      deliveryDestination: draftDeliveryDestination.trim() || undefined,
      status: draftStatus,
      safeZone: draftSafeZone.trim() || "Full canvas",
      fileType: draftFileType.trim() || format.fileType,
      specsUrl: cleanUrl,
      specsLabel,
      notes: draftNotes.trim() || undefined,
      parseWarning: w <= 0 || h <= 0 ? "Dimensions not detected — enter size" : undefined,
    });
  };

  return (
    <form
      onSubmit={handleSaveEdit}
      className="bg-[#F7F7F7] border border-black/15 p-5 flex flex-col gap-4"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h3 className="text-[14px] font-bold text-[#191A1C]">Edit format</h3>
        {confirmDelete ? (
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold text-[#520037]">Delete format?</span>
            <button
              type="button"
              onClick={() => onDelete(format.id)}
              className="px-2.5 py-1 bg-[#520037] text-[#FFADEB] text-[11px] font-bold cursor-pointer"
            >
              Delete
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="px-2 py-1 text-[11px] font-semibold text-[#191A1C]/70 hover:text-[#191A1C] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="text-[11px] font-bold text-[#520037] hover:underline flex items-center gap-1 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11.5px]">
        <label className="flex flex-col gap-1">
          <span className="font-bold text-[#191A1C]/75">Format name</span>
          <input
            type="text"
            required
            value={draftFormatName}
            onChange={(e) => setDraftFormatName(e.target.value)}
            className="bg-white border border-black/15 px-2.5 py-1.5 text-[12px] focus:border-black focus:outline-none"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-bold text-[#191A1C]/75">Publisher</span>
          <input
            type="text"
            required
            value={draftPublisher}
            onChange={(e) => setDraftPublisher(e.target.value)}
            className="bg-white border border-black/15 px-2.5 py-1.5 text-[12px] focus:border-black focus:outline-none"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-bold text-[#191A1C]/75">Section</span>
          <select
            value={draftSection}
            onChange={(e) => {
              const nextSec = e.target.value as SectionCategory;
              setDraftSection(nextSec);
              if (nextSec === "Audio") {
                setDraftCategory("Audio");
                setDraftUnit("px");
                setDraftBleedMm("0");
                setDraftSafeMarginMm("0");
              } else if (nextSec === "Video") {
                setDraftCategory("Video");
                setDraftUnit("px");
                setDraftBleedMm("0");
                setDraftSafeMarginMm("0");
              } else if (nextSec === "Social Media (SoMe)") {
                setDraftCategory("SoMe");
                setDraftUnit("px");
                setDraftBleedMm("0");
                setDraftSafeMarginMm("0");
              }
            }}
            className="bg-white border border-black/15 px-2.5 py-1.5 text-[12px] focus:border-black focus:outline-none"
          >
            {SECTION_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-bold text-[#191A1C]/75">Tag</span>
          <select
            value={draftCategory}
            onChange={(e) => setDraftCategory(e.target.value as CategoryTag)}
            className="bg-white border border-black/15 px-2.5 py-1.5 text-[12px] focus:border-black focus:outline-none"
          >
            {CATEGORY_OPTIONS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>

        {(draftSection === "Social Media (SoMe)" || draftCategory === "SoMe") && (
          <div className="sm:col-span-2 flex flex-wrap items-center gap-2">
            <span className="font-bold text-[#191A1C]/75">SoMe presets:</span>
            {STANDARD_SOME_PRESETS.map((preset) => (
              <button
                key={preset.ratioLabel}
                type="button"
                onClick={() => {
                  setDraftWidth(String(preset.width));
                  setDraftHeight(String(preset.height));
                  setDraftUnit("px");
                  setDraftBleedMm("0");
                  setDraftSafeMarginMm("0");
                  if (!draftSafeZone.trim() || draftSafeZone.trim() === "Full canvas") {
                    setDraftSafeZone(preset.defaultSafeZone);
                  }
                }}
                className="px-2.5 py-1 bg-[#FFFFA8] border border-[#7C705A]/45 text-[#4A4232] text-[11px] font-bold hover:bg-[#F5D90A] cursor-pointer transition-colors"
              >
                {preset.ratioLabel} · {preset.width}×{preset.height}
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-3 gap-2">
          <label className="flex flex-col gap-1">
            <span className="font-bold text-[#191A1C]/75">Width</span>
            <input
              type="number"
              step="0.1"
              min="0"
              value={draftWidth}
              onChange={(e) => setDraftWidth(e.target.value)}
              className="bg-white border border-black/15 px-2 py-1.5 text-[12px] focus:border-black focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-bold text-[#191A1C]/75">Height</span>
            <input
              type="number"
              step="0.1"
              min="0"
              value={draftHeight}
              onChange={(e) => setDraftHeight(e.target.value)}
              className="bg-white border border-black/15 px-2 py-1.5 text-[12px] focus:border-black focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-bold text-[#191A1C]/75">Unit</span>
            <select
              value={draftUnit}
              onChange={(e) => setDraftUnit(e.target.value as DimensionUnit)}
              className="bg-white border border-black/15 px-2 py-1.5 text-[12px] focus:border-black focus:outline-none"
            >
              <option value="mm">mm</option>
              <option value="px">px</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1">
            <span className="font-bold text-[#191A1C]/75">Bleed (mm)</span>
            <input
              type="number"
              step="0.5"
              min="0"
              disabled={draftUnit === "px"}
              value={draftUnit === "px" ? "0" : draftBleedMm}
              onChange={(e) => setDraftBleedMm(e.target.value)}
              className="bg-white border border-black/15 px-2.5 py-1.5 text-[12px] disabled:opacity-40"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-bold text-[#191A1C]/75">Margin (mm)</span>
            <input
              type="number"
              step="1"
              min="0"
              disabled={draftUnit === "px"}
              value={draftUnit === "px" ? "0" : draftSafeMarginMm}
              onChange={(e) => setDraftSafeMarginMm(e.target.value)}
              className="bg-white border border-black/15 px-2.5 py-1.5 text-[12px] disabled:opacity-40"
            />
          </label>
        </div>

        <label className="flex flex-col gap-1">
          <span className="font-bold text-[#191A1C]/75">Deadline label</span>
          <input
            type="text"
            value={draftDeadline}
            onChange={(e) => setDraftDeadline(e.target.value)}
            className="bg-white border border-black/15 px-2.5 py-1.5 text-[12px]"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-bold text-[#191A1C]/75">Calendar date</span>
          <input
            type="date"
            value={draftDeadlineIso}
            onChange={(e) => {
              const nextIso = e.target.value;
              setDraftDeadlineIso(nextIso);
              const formatted = formatIsoToShortLabel(nextIso);
              if (formatted) setDraftDeadline(formatted);
              else if (!nextIso) setDraftDeadline("TBD");
            }}
            className="bg-white border border-black/15 px-2.5 py-1.5 text-[12px]"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-bold text-[#191A1C]/75">Deadline time</span>
          <input
            type="text"
            placeholder="e.g. 08:00"
            value={draftDeadlineTime}
            onChange={(e) => setDraftDeadlineTime(e.target.value)}
            className="bg-white border border-black/15 px-2.5 py-1.5 text-[12px]"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-bold text-[#191A1C]/75">Production status</span>
          <select
            value={draftStatus}
            onChange={(e) => setDraftStatus(e.target.value as ProductionStatus)}
            className="bg-white border border-black/15 px-2.5 py-1.5 text-[12px]"
          >
            {PRODUCTION_STATUS_ORDER.map((s) => (
              <option key={s} value={s}>
                {PRODUCTION_STATUS_META[s].label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-bold text-[#191A1C]/75">Booking / Order #</span>
          <input
            type="text"
            value={draftBookingNumber}
            onChange={(e) => setDraftBookingNumber(e.target.value)}
            className="bg-white border border-black/15 px-2.5 py-1.5 text-[12px]"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-bold text-[#191A1C]/75">Delivery code</span>
          <input
            type="text"
            value={draftDeliveryCode}
            onChange={(e) => setDraftDeliveryCode(e.target.value)}
            className="bg-white border border-black/15 px-2.5 py-1.5 text-[12px]"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-bold text-[#191A1C]/75">Campaign period</span>
          <input
            type="text"
            placeholder="e.g. v.39–40"
            value={draftCampaignPeriod}
            onChange={(e) => setDraftCampaignPeriod(e.target.value)}
            className="bg-white border border-black/15 px-2.5 py-1.5 text-[12px]"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-bold text-[#191A1C]/75">Proof / sketch deadline</span>
          <input
            type="text"
            value={draftProofDeadline}
            onChange={(e) => setDraftProofDeadline(e.target.value)}
            className="bg-white border border-black/15 px-2.5 py-1.5 text-[12px]"
          />
        </label>

        <label className="flex flex-col gap-1 sm:col-span-2">
          <span className="font-bold text-[#191A1C]/75">Delivery destination / portal</span>
          <input
            type="text"
            value={draftDeliveryDestination}
            onChange={(e) => setDraftDeliveryDestination(e.target.value)}
            className="bg-white border border-black/15 px-2.5 py-1.5 text-[12px]"
          />
        </label>

        <label className="flex flex-col gap-1 sm:col-span-2">
          <span className="font-bold text-[#191A1C]/75">Safe zone</span>
          <input
            type="text"
            value={draftSafeZone}
            onChange={(e) => setDraftSafeZone(e.target.value)}
            className="bg-white border border-black/15 px-2.5 py-1.5 text-[12px]"
          />
        </label>

        <label className="flex flex-col gap-1 sm:col-span-2">
          <span className="font-bold text-[#191A1C]/75">File type / ICC</span>
          <input
            type="text"
            value={draftFileType}
            onChange={(e) => setDraftFileType(e.target.value)}
            className="bg-white border border-black/15 px-2.5 py-1.5 text-[12px]"
          />
        </label>

        <label className="flex flex-col gap-1 sm:col-span-2">
          <span className="font-bold text-[#191A1C]/75">Publisher specs URL</span>
          <input
            type="url"
            value={draftSpecsUrl}
            onChange={(e) => setDraftSpecsUrl(e.target.value)}
            className="bg-white border border-black/15 px-2.5 py-1.5 text-[12px]"
          />
        </label>

        <label className="flex flex-col gap-1 sm:col-span-2">
          <span className="font-bold text-[#191A1C]/75">Notes</span>
          <input
            type="text"
            value={draftNotes}
            onChange={(e) => setDraftNotes(e.target.value)}
            className="bg-white border border-black/15 px-2.5 py-1.5 text-[12px]"
          />
        </label>
      </div>

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-[11.5px] font-semibold border border-black/15 bg-white cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="btn-morph px-5 py-2 text-[11.5px] font-semibold bg-[#191A1C] text-white cursor-pointer"
        >
          Save changes
        </button>
      </div>
    </form>
  );
}
