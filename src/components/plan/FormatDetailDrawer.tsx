"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  Copy,
  Edit3,
  ExternalLink,
  FileDown,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import {
  CategoryTag,
  DimensionUnit,
  MediaFormatItem,
  SectionCategory,
  computeAspectRatio,
  formatDimensionsLabel,
} from "@/types/mediaPlan";
import {
  downloadDigitalSvgArtboard,
  downloadFormatIdml,
  isIdmlEligible,
} from "@/lib/plan/idmlGenerator";
import {
  CATEGORY_SECTIONS,
  getSectionStyle,
  getTagBadgeStyle,
} from "@/lib/plan/categoryStyles";
import {
  STANDARD_SOME_PRESETS,
  buildSoMeFormatVariantsFromTemplate,
} from "@/lib/plan/somePresets";
import { IdmlTemplatePanel } from "@/components/plan/IdmlTemplatePanel";

interface FormatDetailDrawerProps {
  format: MediaFormatItem | null;
  groupedItems?: MediaFormatItem[];
  clientName?: string;
  campaignName?: string;
  canEdit: boolean;
  initialEditing?: boolean;
  onClose: () => void;
  onUpdateFormat: (updated: MediaFormatItem) => void;
  onDeleteFormat: (id: string) => void;
  onReplaceWithFormats?: (id: string, replacements: MediaFormatItem[]) => void;
}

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

export function FormatDetailDrawer({
  format,
  groupedItems,
  clientName,
  campaignName,
  canEdit,
  initialEditing = false,
  onClose,
  onUpdateFormat,
  onDeleteFormat,
  onReplaceWithFormats,
}: FormatDetailDrawerProps) {
  const [canvasMode, setCanvasMode] = useState<"technical" | "context">("technical");
  const [copiedDims, setCopiedDims] = useState(false);
  const [isEditing, setIsEditing] = useState(initialEditing && canEdit);

  const [draftFormatName, setDraftFormatName] = useState(format?.formatName || "");
  const [draftPublisher, setDraftPublisher] = useState(format?.publisher || "");
  const [draftSection, setDraftSection] = useState<SectionCategory>(
    format?.sectionCategory || "Newsprint & Magazines (Print)"
  );
  const [draftCategory, setDraftCategory] = useState<CategoryTag>(format?.categoryTag || "Print");
  const [draftWidth, setDraftWidth] = useState(String(format?.width || ""));
  const [draftHeight, setDraftHeight] = useState(String(format?.height || ""));
  const [draftUnit, setDraftUnit] = useState<DimensionUnit>(format?.unit || "mm");
  const [draftBleedMm, setDraftBleedMm] = useState(String(format?.bleedMm ?? 0));
  const [draftSafeMarginMm, setDraftSafeMarginMm] = useState(String(format?.safeMarginMm ?? 0));
  const [draftDeadline, setDraftDeadline] = useState(format?.deadline || "TBD");
  const [draftDeadlineIso, setDraftDeadlineIso] = useState(format?.deadlineIso || "");
  const [draftSafeZone, setDraftSafeZone] = useState(format?.safeZone || "");
  const [draftFileType, setDraftFileType] = useState(format?.fileType || "");
  const [draftSpecsUrl, setDraftSpecsUrl] = useState(format?.specsUrl || "");
  const [draftNotes, setDraftNotes] = useState(format?.notes || "");

  const syncDraftsFromFormat = () => {
    if (!format) return;
    setDraftFormatName(format.formatName);
    setDraftPublisher(format.publisher);
    setDraftSection(format.sectionCategory);
    setDraftCategory(format.categoryTag);
    setDraftWidth(String(format.width || ""));
    setDraftHeight(String(format.height || ""));
    setDraftUnit(format.unit);
    setDraftBleedMm(String(format.bleedMm ?? 0));
    setDraftSafeMarginMm(String(format.safeMarginMm ?? 0));
    setDraftDeadline(format.deadline);
    setDraftDeadlineIso(format.deadlineIso || "");
    setDraftSafeZone(format.safeZone);
    setDraftFileType(format.fileType);
    setDraftSpecsUrl(format.specsUrl);
    setDraftNotes(format.notes || "");
  };

  useEffect(() => {
    if (!format) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [format, onClose]);

  if (!format) return null;

  const sectionStyle = getSectionStyle(format.sectionCategory);
  const tagStyle = getTagBadgeStyle(format.categoryTag);
  const stripeColor = sectionStyle.stripe;
  const hasDims = format.width > 0 && format.height > 0;
  const hasValidUrl = /^https?:\/\//i.test(format.specsUrl || "");
  const canDownloadIdml = isIdmlEligible(format);
  const canDownloadSvg = format.unit === "px" && hasDims;

  const isVertical916 = format.ratioLabel === "9:16";
  const isSocial = format.sectionCategory === "Social Media (SoMe)";
  const isPrint = format.sectionCategory === "Newsprint & Magazines (Print)";
  const isOOH = format.sectionCategory === "Out of Home (OOH & DOOH)";
  const isDisplay = format.sectionCategory === "Digital Display & High-Impact";
  const isVideo = format.sectionCategory === "Video" || format.categoryTag === "Video";
  const isAudio = format.sectionCategory === "Audio" || format.categoryTag === "Audio";
  const isPanorama =
    format.formatName.toLowerCase().includes("panorama") || format.widthRatio > 3;

  const handleCopyDimensions = () => {
    navigator.clipboard?.writeText?.(
      `${format.dimensions}${format.unit === "mm" && format.bleedMm > 0 ? ` (+${format.bleedMm} mm bleed)` : ""}`
    );
    setCopiedDims(true);
    setTimeout(() => setCopiedDims(false), 1800);
  };

  const handleSnapToStandard = () => {
    if (!format.anomaly || !canEdit) return;
    const w = format.anomaly.standardWidth;
    const h = format.anomaly.standardHeight;
    const u = format.anomaly.standardUnit;
    const bleed =
      format.anomaly.standardBleedMm !== undefined
        ? format.anomaly.standardBleedMm
        : format.bleedMm;
    const { widthRatio, heightRatio, ratioLabel } = computeAspectRatio(w, h);
    onUpdateFormat({
      ...format,
      width: w,
      height: h,
      unit: u,
      bleedMm: bleed,
      dimensions: formatDimensionsLabel(w, h, u),
      widthRatio,
      heightRatio,
      ratioLabel,
      parseWarning: undefined,
      anomaly: { ...format.anomaly, resolved: true },
    });
  };

  const handleKeepCustom = () => {
    if (!format.anomaly || !canEdit) return;
    onUpdateFormat({
      ...format,
      anomaly: { ...format.anomaly, resolved: true },
    });
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    const w = Math.max(0, Number(draftWidth) || 0);
    const h = Math.max(0, Number(draftHeight) || 0);
    const bleed = Math.max(0, Number(draftBleedMm) || 0);
    const margin = Math.max(0, Number(draftSafeMarginMm) || 0);
    const { widthRatio, heightRatio, ratioLabel } = computeAspectRatio(w, h);
    const cleanUrl = draftSpecsUrl.trim();
    const specsLabel = /^https?:\/\//i.test(cleanUrl)
      ? cleanUrl.replace(/^https?:\/\/(www\.)?/i, "").split("/")[0] || "Publisher specs"
      : "";

    onUpdateFormat({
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
      safeZone: draftSafeZone.trim() || "Full canvas",
      fileType: draftFileType.trim() || format.fileType,
      specsUrl: cleanUrl,
      specsLabel,
      notes: draftNotes.trim() || undefined,
      parseWarning: w <= 0 || h <= 0 ? "Dimensions not detected — enter size" : undefined,
    });
    setIsEditing(false);
  };

  const getArtboardDimensions = () => {
    const maxH = 290;
    const maxW = 460;
    const ratio = (format.widthRatio || 1) / (format.heightRatio || 1);

    let h = Math.min(maxH, Math.round(maxW / ratio));
    let w = Math.round(h * ratio);

    if (w > maxW) {
      w = maxW;
      h = Math.round(w / ratio);
    }
    if (h > maxH) {
      h = maxH;
      w = Math.round(h * ratio);
    }
    w = Math.max(150, w);
    h = Math.max(96, h);

    return { widthPx: w, heightPx: h };
  };

  const { widthPx, heightPx } = getArtboardDimensions();
  const pubLower = format.publisher.toLowerCase();
  const nameLower = format.formatName.toLowerCase();

  const renderSocialSafeZones = () => {
    if (!isVertical916) {
      return (
        <div className="w-full h-full bg-[#FFFFA8]/35 p-3 flex flex-col justify-between">
          <div className="w-full h-full bg-white border border-dashed border-[#7C705A]/50 flex flex-col items-center justify-center text-center p-3">
            <span className="text-[24px] font-bold text-[#191A1C] leading-none">
              {format.ratioLabel}
            </span>
            <span className="text-[12px] font-semibold text-[#191A1C] mt-1.5">
              {format.dimensions}
            </span>
            <span className="text-[10.5px] text-[#7C705A] mt-1">{format.safeZone}</span>
          </div>
        </div>
      );
    }

    const isTikTok = pubLower.includes("tiktok");
    const isSnap = pubLower.includes("snap");
    const topPct = isTikTok || isSnap ? "8%" : "13%";
    const bottomPct = isTikTok ? "22%" : isSnap ? "15%" : "21%";
    const rightPct = isTikTok ? "11%" : "5%";
    const topLabel = isTikTok ? "Top 150px" : isSnap ? "Top 150px" : "Top 250px";
    const bottomLabel = isTikTok ? "Bottom 420px · UI" : isSnap ? "Bottom 280px" : "Bottom 400px · CTA";

    return (
      <div className="w-full h-full relative flex flex-col justify-between">
        <div
          className="w-full bg-[#FFFFA8]/55 border-b border-dashed border-[#7C705A]/50 flex items-center justify-center px-2"
          style={{ height: topPct }}
        >
          <span className="text-[9px] text-[#7C705A] truncate">{topLabel}</span>
        </div>

        <div className="w-full flex-1 flex items-stretch relative min-h-0">
          <div className="w-[5%] bg-[#FFFFA8]/30 border-r border-dashed border-[#7C705A]/30" />
          <div className="flex-1 flex flex-col items-center justify-center text-center p-2">
            <span className="text-[20px] font-bold text-[#191A1C] leading-none">
              {format.ratioLabel}
            </span>
            <span className="text-[11px] font-semibold text-[#191A1C] mt-1">Safe Area</span>
            <span className="text-[10px] text-[#7C705A] mt-0.5">
              {format.dimensions}
            </span>
          </div>
          <div
            className="bg-[#FFFFA8]/45 border-l border-dashed border-[#7C705A]/40 flex items-center justify-center"
            style={{ width: rightPct }}
          >
            {isTikTok && (
              <span className="text-[8px] text-[#7C705A] -rotate-90">UI</span>
            )}
          </div>
        </div>

        <div
          className="w-full bg-[#FFFFA8]/55 border-t border-dashed border-[#7C705A]/50 flex items-center justify-center px-2"
          style={{ height: bottomPct }}
        >
          <span className="text-[9px] text-[#7C705A] truncate">{bottomLabel}</span>
        </div>
      </div>
    );
  };

  const renderContextIllustration = () => {
    if (isPrint) {
      const isMagazine =
        nameLower.includes("magazine") ||
        nameLower.includes("magasin") ||
        nameLower.includes("weekend") ||
        nameLower.includes("a4") ||
        format.bleedMm > 0;
      const isHalfPageH =
        (nameLower.includes("half") || nameLower.includes("halv")) &&
        format.width > format.height;

      if (isMagazine) {
        return (
          <svg viewBox="0 0 320 380" className="w-full max-w-[260px] h-auto drop-shadow-sm">
            <rect x="20" y="16" width="280" height="348" fill="#FFFFFF" stroke="#191A1C" strokeWidth="1.4" />
            <rect x="20" y="16" width="12" height="348" fill="#F0F0F0" stroke="#191A1C" strokeWidth="0.6" />
            <rect x="38" y="28" width="250" height="324" fill="#FFFFA8" stroke="#191A1C" strokeWidth="1.4" />
            <rect x="48" y="38" width="230" height="304" fill="#FFFFFF" stroke="#191A1C" strokeWidth="0.8" strokeDasharray="4 3" />
            <text x="163" y="185" fill="#191A1C" fontSize="11" fontWeight="bold" textAnchor="middle">
              MAGAZINE PAGE
            </text>
            <text x="163" y="203" fill="#191A1C" fontSize="10" textAnchor="middle">
              {format.dimensions}
            </text>
          </svg>
        );
      }

      return (
        <svg viewBox="0 0 320 400" className="w-full max-w-[260px] h-auto drop-shadow-sm">
          <rect x="10" y="10" width="300" height="380" fill="#F8F8F7" stroke="#191A1C" strokeWidth="1.2" />
          <rect x="24" y="24" width="272" height="24" fill="#191A1C" />
          <text x="160" y="40" fill="#FFFFFF" fontSize="10" fontWeight="bold" textAnchor="middle" letterSpacing="3">
            NEWSPAPER
          </text>
          {isHalfPageH ? (
            <>
              <rect x="24" y="60" width="140" height="8" fill="#191A1C" rx="1" />
              <rect x="24" y="76" width="120" height="80" fill="#EAEAEA" />
              {[...Array(7)].map((_, i) => (
                <line key={i} x1="156" y1={80 + i * 11} x2="296" y2={80 + i * 11} stroke="#191A1C" strokeWidth="0.6" opacity="0.35" />
              ))}
              <rect x="24" y="176" width="272" height="198" fill="#FFFFA8" stroke="#191A1C" strokeWidth="1.5" />
              <rect x="32" y="184" width="256" height="182" fill="#FFFFFF" stroke="#191A1C" strokeWidth="0.7" strokeDasharray="4 3" />
              <text x="160" y="280" fill="#191A1C" fontSize="11" fontWeight="bold" textAnchor="middle">
                {format.dimensions}
              </text>
            </>
          ) : (
            <>
              <rect x="24" y="60" width="272" height="314" fill="#FFFFA8" stroke="#191A1C" strokeWidth="1.5" />
              <rect x="32" y="68" width="256" height="298" fill="#FFFFFF" stroke="#191A1C" strokeWidth="0.7" strokeDasharray="4 3" />
              <text x="160" y="220" fill="#191A1C" fontSize="12" fontWeight="bold" textAnchor="middle">
                {format.dimensions}
              </text>
            </>
          )}
        </svg>
      );
    }

    if (isDisplay) {
      const isMobileDisplay = nameLower.includes("mobile") || format.dimensions.startsWith("320");
      if (isMobileDisplay) {
        return (
          <svg viewBox="0 0 240 380" className="w-full max-w-[220px] h-auto drop-shadow-sm">
            <rect x="10" y="6" width="220" height="368" rx="20" fill="#191A1C" />
            <rect x="15" y="11" width="210" height="358" rx="16" fill="#FFFFFF" />
            <rect x="28" y="34" width="60" height="10" fill="#191A1C" />
            <rect x="28" y="54" width="184" height="6" fill="#191A1C" opacity="0.25" />
            <rect x="28" y="76" width="184" height="120" fill="#FFADEB" stroke="#520037" strokeWidth="1.5" />
            <rect x="34" y="82" width="172" height="108" fill="#FFFFFF" stroke="#520037" strokeWidth="0.7" strokeDasharray="4 3" />
            <text x="120" y="140" fill="#520037" fontSize="10" fontWeight="bold" textAnchor="middle">
              {format.dimensions}
            </text>
            {[...Array(7)].map((_, i) => (
              <line key={i} x1="28" y1={216 + i * 16} x2="212" y2={216 + i * 16} stroke="#191A1C" strokeWidth="0.7" opacity="0.25" />
            ))}
          </svg>
        );
      }
      return (
        <svg viewBox="0 0 420 260" className="w-full max-w-[380px] h-auto drop-shadow-sm">
          <rect x="4" y="4" width="412" height="252" rx="6" fill="#FFFFFF" stroke="#191A1C" strokeWidth="1.2" />
          <rect x="4" y="4" width="412" height="22" rx="6" fill="#EAEAEA" />
          {isPanorama ? (
            <>
              <rect x="20" y="40" width="380" height="68" fill="#FFADEB" stroke="#520037" strokeWidth="1.5" />
              <rect x="25" y="45" width="370" height="58" fill="#FFFFFF" stroke="#520037" strokeWidth="0.7" strokeDasharray="4 3" />
              <text x="210" y="78" fill="#520037" fontSize="10" fontWeight="bold" textAnchor="middle">
                {format.dimensions}
              </text>
              <rect x="20" y="122" width="175" height="110" fill="#EAEAEA" />
              {[...Array(6)].map((_, i) => (
                <line key={i} x1="210" y1={130 + i * 16} x2="400" y2={130 + i * 16} stroke="#191A1C" strokeWidth="0.7" opacity="0.25" />
              ))}
            </>
          ) : (
            <>
              <rect x="20" y="40" width="235" height="130" fill="#EAEAEA" />
              <rect x="270" y="40" width="130" height="150" fill="#FFADEB" stroke="#520037" strokeWidth="1.5" />
              <rect x="275" y="45" width="120" height="140" fill="#FFFFFF" stroke="#520037" strokeWidth="0.7" strokeDasharray="4 3" />
              <text x="335" y="119" fill="#520037" fontSize="9.5" fontWeight="bold" textAnchor="middle">
                {format.dimensions}
              </text>
            </>
          )}
        </svg>
      );
    }

    if (isVideo) {
      return (
        <svg viewBox="0 0 420 260" className="w-full max-w-[360px] h-auto drop-shadow-sm">
          <rect x="16" y="18" width="388" height="224" rx="8" fill="#191A1C" />
          <rect x="28" y="30" width="364" height="176" fill="#FFC8B4" stroke="#C94420" strokeWidth="1.2" />
          <rect x="44" y="44" width="332" height="148" fill="#FFFFFF" stroke="#C94420" strokeWidth="0.9" strokeDasharray="4 3" />
          <polygon points="198,96 198,132 230,114" fill="#C94420" opacity="0.2" />
          <text x="210" y="152" fill="#5C1C0C" fontSize="10.5" fontWeight="bold" textAnchor="middle">
            {format.dimensions} ({format.ratioLabel})
          </text>
          <rect x="28" y="218" width="364" height="6" rx="3" fill="#FFFFFF" opacity="0.25" />
          <rect x="28" y="218" width="136" height="6" rx="3" fill="#E0532C" />
        </svg>
      );
    }

    if (isSocial) {
      return (
        <svg viewBox="0 0 220 360" className="w-full max-w-[200px] h-auto drop-shadow-sm">
          <rect x="10" y="6" width="200" height="348" rx="22" fill="#191A1C" />
          <rect x="15" y="11" width="190" height="338" rx="18" fill={isVertical916 ? "#FFFFA8" : "#FFFFFF"} />
          <rect
            x="24"
            y={isVertical916 ? "68" : "56"}
            width="172"
            height={isVertical916 ? "180" : "180"}
            fill="#FFFFFF"
            stroke="#7C705A"
            strokeWidth="1.2"
            strokeDasharray="4 3"
          />
          <text x="110" y="160" fill="#191A1C" fontSize="10.5" fontWeight="bold" textAnchor="middle">
            {format.dimensions}
          </text>
        </svg>
      );
    }

    if (isOOH && (format.categoryTag === "DOOH" || format.unit === "px")) {
      return (
        <svg viewBox="0 0 360 280" className="w-full max-w-[320px] h-auto drop-shadow-sm">
          <rect x="0" y="230" width="360" height="50" fill="#E4E7E9" />
          <rect x="125" y="24" width="110" height="196" rx="4" fill="#191A1C" />
          <rect x="132" y="34" width="96" height="170" fill="#84CCEF" stroke="#173537" strokeWidth="1" />
          <rect x="136" y="38" width="88" height="162" fill="#FFFFFF" stroke="#173537" strokeWidth="0.6" strokeDasharray="4 3" />
          <text x="180" y="122" fill="#173537" fontSize="9" fontWeight="bold" textAnchor="middle">
            {format.dimensions}
          </text>
          <rect x="168" y="220" width="24" height="18" fill="#191A1C" />
        </svg>
      );
    }

    if (isOOH && (format.width >= 3000 || nameLower.includes("stortavla") || nameLower.includes("billboard") || nameLower.includes("48-sheet"))) {
      return (
        <svg viewBox="0 0 420 260" className="w-full max-w-[360px] h-auto drop-shadow-sm">
          <rect x="0" y="210" width="420" height="50" fill="#E4E7E9" />
          <rect x="90" y="165" width="16" height="55" fill="#191A1C" />
          <rect x="314" y="165" width="16" height="55" fill="#191A1C" />
          <rect x="36" y="28" width="348" height="145" fill="#191A1C" />
          <rect x="44" y="36" width="332" height="129" fill="#84CCEF" />
          <rect x="52" y="44" width="316" height="113" fill="#FFFFFF" stroke="#173537" strokeWidth="0.8" strokeDasharray="4 3" />
          <text x="210" y="105" fill="#173537" fontSize="11" fontWeight="bold" textAnchor="middle">
            {format.dimensions}
          </text>
        </svg>
      );
    }

    // Default OOH Bus Shelter
    return (
      <svg viewBox="0 0 420 280" className="w-full max-w-[360px] h-auto drop-shadow-sm">
        <rect x="0" y="232" width="420" height="48" fill="#E4E7E9" />
        <polygon points="40,56 380,36 390,48 50,68" fill="#191A1C" />
        <rect x="58" y="68" width="200" height="164" fill="#FFFFFF" stroke="#191A1C" strokeWidth="1" />
        <rect x="275" y="54" width="110" height="184" rx="3" fill="#191A1C" />
        <rect x="281" y="62" width="98" height="160" fill="#84CCEF" />
        <rect x="285" y="66" width="90" height="152" fill="#FFFFFF" stroke="#173537" strokeWidth="0.7" strokeDasharray="4 3" />
        <text x="330" y="145" fill="#173537" fontSize="8.5" fontWeight="bold" textAnchor="middle">
          {format.dimensions}
        </text>
      </svg>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/35 flex justify-end"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-2xl h-full bg-white text-[#191A1C] shadow-2xl border-l border-black/10 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={format.formatName}
      >
        <div className={`w-full h-1.5 ${stripeColor} shrink-0`} />

        {/* Drawer Header */}
        <div className="px-6 py-5 border-b border-black/[0.08] flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[11px] font-semibold text-[#191A1C]/65 truncate">
                {format.publisher}
              </span>
              <span
                className={`px-1.5 py-0.5 text-[10px] font-bold rounded-[2px] shrink-0 ${tagStyle.badgeClass}`}
              >
                {format.categoryTag}
              </span>
            </div>
            <h2 className="text-[24px] sm:text-[28px] font-bold text-[#191A1C] tracking-tight leading-tight mt-1 truncate">
              {format.formatName}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[#191A1C]/60 hover:text-[#191A1C] cursor-pointer shrink-0"
            aria-label="Close format details"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Scroll Body */}
        <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-6">
          {/* Action Row */}
          <div className="flex flex-wrap items-center gap-2.5">
            {canDownloadIdml && (
              <button
                type="button"
                onClick={() => downloadFormatIdml(format, { clientName, campaignName })}
                className="btn-morph px-5 py-2.5 bg-[#191A1C] text-white text-[12px] font-semibold inline-flex items-center gap-2 hover:bg-black cursor-pointer"
              >
                <FileDown className="w-4 h-4" />
                <span>Download .idml</span>
              </button>
            )}

            {canDownloadSvg && (
              <button
                type="button"
                onClick={() => downloadDigitalSvgArtboard(format)}
                className="btn-morph px-5 py-2.5 bg-[#191A1C] text-white text-[12px] font-semibold inline-flex items-center gap-2 hover:bg-black cursor-pointer"
              >
                <FileDown className="w-4 h-4" />
                <span>Download SVG artboard</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleCopyDimensions}
              className="btn-morph px-4 py-2.5 bg-white border border-black/15 hover:border-black text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedDims ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy dims</span>
                </>
              )}
            </button>

            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  if (!isEditing) syncDraftsFromFormat();
                  setIsEditing((v) => !v);
                }}
                className={`btn-morph px-4 py-2.5 text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  isEditing
                    ? "bg-[#173537] text-[#84CCEF]"
                    : "bg-[#F7F7F7] text-[#191A1C] hover:bg-black/10"
                }`}
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>{isEditing ? "Close edit" : "Edit"}</span>
              </button>
            )}
          </div>

          {/* Anomaly Alert */}
          {format.anomaly && !format.anomaly.resolved && (
            <div className="p-3.5 bg-[#FFFFA8]/70 border border-[#7C705A]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[12px]">
              <div>
                <strong className="block font-bold text-[#191A1C]">
                  {format.anomaly.message}
                </strong>
                <span className="text-[#191A1C]/80">
                  Plan specifies {format.dimensions}. Publisher standard is{" "}
                  {format.anomaly.standardDimensions}.
                </span>
              </div>
              {canEdit && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleSnapToStandard}
                    className="btn-morph px-3 py-1.5 bg-[#191A1C] text-white text-[11px] font-bold cursor-pointer"
                  >
                    Use {format.anomaly.standardDimensions}
                  </button>
                  <button
                    type="button"
                    onClick={handleKeepCustom}
                    className="px-2.5 py-1.5 bg-white border border-black/15 text-[11px] font-semibold cursor-pointer"
                  >
                    Keep
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Inline Editor */}
          {canEdit && isEditing && (
            <form
              onSubmit={handleSaveEdit}
              className="bg-[#F7F7F7] border border-black/15 p-5 flex flex-col gap-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-[14px] font-bold text-[#191A1C]">Edit format</h3>
                <button
                  type="button"
                  onClick={() => onDeleteFormat(format.id)}
                  className="text-[11px] font-bold text-[#520037] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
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
                  onClick={() => setIsEditing(false)}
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
          )}

          {/* Visual Artboard Stage */}
          <div className="bg-[#F7F7F7] border border-black/[0.06] p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex p-0.5 bg-black/[0.05]">
                <button
                  type="button"
                  onClick={() => setCanvasMode("technical")}
                  className={`px-3 py-1 text-[11px] font-bold cursor-pointer ${
                    canvasMode === "technical" ? "bg-white text-[#191A1C]" : "text-black/55"
                  }`}
                >
                  Technical
                </button>
                <button
                  type="button"
                  onClick={() => setCanvasMode("context")}
                  className={`px-3 py-1 text-[11px] font-bold cursor-pointer ${
                    canvasMode === "context" ? "bg-white text-[#191A1C]" : "text-black/55"
                  }`}
                >
                  In context
                </button>
              </div>

              {hasDims && (
                <span className="text-[11px] text-[#191A1C]/60">
                  {format.unit === "mm"
                    ? `${format.bleedMm} mm bleed · ${format.safeMarginMm ?? 5} mm margin`
                    : "Digital canvas"}
                </span>
              )}
            </div>

            {isAudio ? (
              <div className="py-10 flex flex-col items-center justify-center text-center gap-3">
                <div className="w-16 h-16 bg-[#A7F3CF]/25 border border-[#149B63]/35 flex items-center justify-center text-[#0E3B2A]">
                  <Volume2 className="w-6 h-6" />
                </div>
                <p className="text-[13px] font-medium text-[#191A1C]/75">
                  Audio deliverable — no visual artboard dimensions required.
                </p>
              </div>
            ) : !hasDims ? (
              <div className="py-10 flex flex-col items-center justify-center text-center gap-3">
                <div className="w-16 h-16 border-2 border-dashed border-black/25 flex items-center justify-center font-bold text-[20px] text-black/40">
                  ?
                </div>
                <p className="text-[13px] font-medium text-[#191A1C]/75">
                  Dimensions were not included in the spreadsheet.
                </p>
                {canEdit && (
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        syncDraftsFromFormat();
                        setIsEditing(true);
                      }}
                      className="btn-morph px-4 py-2 bg-[#191A1C] text-white text-[12px] font-semibold cursor-pointer"
                    >
                      Enter dimensions
                    </button>
                    {isSocial && onReplaceWithFormats && (
                      <button
                        type="button"
                        onClick={() =>
                          onReplaceWithFormats(
                            format.id,
                            buildSoMeFormatVariantsFromTemplate(format)
                          )
                        }
                        className="btn-morph px-4 py-2 bg-[#FFFFA8] border border-[#7C705A]/45 text-[#4A4232] text-[12px] font-semibold hover:bg-[#F5D90A] cursor-pointer"
                      >
                        Add 1:1, 4:5 &amp; 9:16
                      </button>
                    )}
                  </div>
                )}
              </div>
            ) : canvasMode === "context" ? (
              <div className="py-2 flex items-center justify-center">
                {renderContextIllustration()}
              </div>
            ) : (
              <div className="py-3 flex items-center justify-center overflow-x-auto">
                <div className="flex items-start gap-3">
                  <div className="flex flex-col items-center" style={{ width: `${widthPx}px` }}>
                    <div className="w-full flex items-center justify-between pb-1.5 text-[10.5px] text-[#191A1C]/75">
                      <span className="w-[1px] h-2.5 bg-black/40" />
                      <span className="h-[1px] flex-1 bg-black/20" />
                      <span className="px-2">
                        {format.width} {format.unit}
                      </span>
                      <span className="h-[1px] flex-1 bg-black/20" />
                      <span className="w-[1px] h-2.5 bg-black/40" />
                    </div>

                    <div
                      className="w-full bg-white border border-black/30 relative overflow-hidden"
                      style={{ height: `${heightPx}px` }}
                    >
                      {isSocial ? (
                        renderSocialSafeZones()
                      ) : isDisplay ? (
                        <div className="w-full h-full bg-[#FFADEB]/20 p-3">
                          <div className="w-full h-full bg-white border border-dashed border-[#520037]/45 flex flex-col items-center justify-center text-center p-3">
                            <span className="text-[20px] font-bold text-[#191A1C]">
                              {format.ratioLabel}
                            </span>
                            <span className="text-[11.5px] text-[#191A1C] mt-1">
                              {format.dimensions}
                            </span>
                          </div>
                        </div>
                      ) : isVideo ? (
                        <div className="w-full h-full bg-[#FFC8B4]/25 p-3">
                          <div className="w-full h-full bg-white border border-dashed border-[#C94420]/45 flex flex-col items-center justify-center text-center p-3">
                            <span className="text-[20px] font-bold text-[#5C1C0C]">
                              {format.ratioLabel}
                            </span>
                            <span className="text-[11.5px] text-[#191A1C] mt-1">
                              {format.dimensions}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div
                          className={`w-full h-full p-3 ${
                            isOOH ? "bg-[#84CCEF]/20" : "bg-black/[0.03]"
                          }`}
                        >
                          <div
                            className={`w-full h-full bg-white border border-dashed flex flex-col items-center justify-between p-2.5 text-center ${
                              isOOH ? "border-[#173537]/50" : "border-black/40"
                            }`}
                          >
                            <span className="text-[9.5px] text-[#191A1C]/65">
                              {format.safeMarginMm
                                ? `${format.safeMarginMm} mm safe margin`
                                : "Visible area"}
                            </span>
                            <div>
                              <span className="text-[20px] font-bold text-[#191A1C] block leading-none">
                                {format.ratioLabel}
                              </span>
                              <span className="text-[11.5px] text-[#191A1C] block mt-1.5">
                                {format.dimensions}
                              </span>
                            </div>
                            <span className="text-[9.5px] text-[#191A1C]/65">
                              {format.unit === "mm"
                                ? format.bleedMm > 0
                                  ? `+${format.bleedMm} mm bleed`
                                  : "No bleed"
                                : "Full canvas"}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div
                    className="flex flex-col items-center justify-between text-[10.5px] text-[#191A1C]/75 mt-5"
                    style={{ height: `${heightPx}px` }}
                  >
                    <span className="h-[1px] w-2.5 bg-black/40" />
                    <span className="w-[1px] flex-1 bg-black/20" />
                    <span
                      className="py-1.5 bg-[#F7F7F7] whitespace-nowrap"
                      style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
                    >
                      {format.height} {format.unit}
                    </span>
                    <span className="w-[1px] flex-1 bg-black/20" />
                    <span className="h-[1px] w-2.5 bg-black/40" />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* What the downloadable .idml actually contains */}
          <IdmlTemplatePanel
            format={format}
            clientName={clientName}
            campaignName={campaignName}
            onDownload={
              canDownloadIdml
                ? () => downloadFormatIdml(format, { clientName, campaignName })
                : undefined
            }
          />

          {/* Spec Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px]">
            <div className="border border-black/[0.08] p-4 flex flex-col gap-3">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#191A1C]/55">
                Technical specs
              </h3>
              <div>
                <span className="text-[11px] text-[#191A1C]/55 block">Dimensions</span>
                <span className="font-medium">
                  {format.dimensions} ({format.ratioLabel})
                </span>
              </div>
              <div>
                <span className="text-[11px] text-[#191A1C]/55 block">Bleed &amp; safe zone</span>
                <span>{format.safeZone}</span>
              </div>
              <div>
                <span className="text-[11px] text-[#191A1C]/55 block">File format</span>
                <span>{format.fileType}</span>
              </div>
              {format.colorProfile && (
                <div>
                  <span className="text-[11px] text-[#191A1C]/55 block">Color profile</span>
                  <span className="text-[12px]">{format.colorProfile}</span>
                </div>
              )}
            </div>

            <div className="border border-black/[0.08] p-4 flex flex-col gap-3">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#191A1C]/55">
                Delivery
              </h3>
              <div>
                <span className="text-[11px] text-[#191A1C]/55 block">Material deadline</span>
                <span className="font-medium">
                  {format.deadline}
                  {format.deadlineIso ? ` (${format.deadlineIso})` : ""}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-[#191A1C]/55 block">Publisher</span>
                <span>{format.publisher}</span>
              </div>
              <div>
                <span className="text-[11px] text-[#191A1C]/55 block">Channel</span>
                <span>{format.sectionCategory}</span>
              </div>
              {format.notes && (
                <div>
                  <span className="text-[11px] text-[#191A1C]/55 block">Notes</span>
                  <span>{format.notes}</span>
                </div>
              )}
              {hasValidUrl && (
                <a
                  href={format.specsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#173537] hover:underline pt-1"
                >
                  <span>Publisher guidelines</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>

          {/* Grouped Placements List */}
          {groupedItems && groupedItems.length > 1 && (
            <div className="border border-black/[0.08] p-4 flex flex-col gap-2.5">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#191A1C]/55">
                {groupedItems.length} placements sharing this size
              </h3>
              <ul className="divide-y divide-black/[0.06] text-[12.5px]">
                {groupedItems.map((item) => (
                  <li key={item.id} className="py-2 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="font-medium text-[#191A1C] block truncate">
                        {item.formatName}
                      </span>
                      {item.notes && (
                        <span className="text-[11px] text-[#191A1C]/60 block truncate">
                          {item.notes}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-[#191A1C]/75 shrink-0">
                      {item.deadline}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
