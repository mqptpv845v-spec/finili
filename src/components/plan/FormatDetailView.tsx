"use client";

import React, { useState } from "react";
import {
  ArrowLeft,
  Check,
  Copy,
  Edit3,
  ExternalLink,
  Trash2,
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

interface FormatDetailViewProps {
  format: MediaFormatItem;
  initialEditing?: boolean;
  onBack: () => void;
  onUpdateFormat: (updated: MediaFormatItem) => void;
  onDeleteFormat: (id: string) => void;
}

const SECTION_STRIPES: Record<string, string> = {
  "Social Media (SoMe)": "bg-[#FFFFA8]",
  "Digital Display & High-Impact": "bg-[#FFADEB]",
  "Out of Home (OOH)": "bg-[#84CCEF]",
  "Digital Out of Home (DOOH)": "bg-[#173537]",
  "Newsprint & Magazines (Print)": "bg-[#F5F5F5]",
  "Other Formats": "bg-black/10",
};

const SECTION_OPTIONS: SectionCategory[] = [
  "Social Media (SoMe)",
  "Digital Display & High-Impact",
  "Out of Home (OOH)",
  "Digital Out of Home (DOOH)",
  "Newsprint & Magazines (Print)",
  "Other Formats",
];

const CATEGORY_OPTIONS: CategoryTag[] = [
  "SoMe",
  "Display",
  "High-Impact",
  "OOH",
  "DOOH",
  "Print",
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

export function FormatDetailView({
  format,
  initialEditing = false,
  onBack,
  onUpdateFormat,
  onDeleteFormat,
}: FormatDetailViewProps) {
  const [canvasMode, setCanvasMode] = useState<"technical" | "context">("technical");
  const [copiedDims, setCopiedDims] = useState(false);
  const [isEditing, setIsEditing] = useState(initialEditing);

  // Inline editor draft state
  const [draftFormatName, setDraftFormatName] = useState(format.formatName);
  const [draftPublisher, setDraftPublisher] = useState(format.publisher);
  const [draftSection, setDraftSection] = useState<SectionCategory>(format.sectionCategory);
  const [draftCategory, setDraftCategory] = useState<CategoryTag>(format.categoryTag);
  const [draftWidth, setDraftWidth] = useState(String(format.width || ""));
  const [draftHeight, setDraftHeight] = useState(String(format.height || ""));
  const [draftUnit, setDraftUnit] = useState<DimensionUnit>(format.unit);
  const [draftBleedMm, setDraftBleedMm] = useState(String(format.bleedMm ?? 0));
  const [draftSafeMarginMm, setDraftSafeMarginMm] = useState(
    String(format.safeMarginMm ?? 0)
  );
  const [draftDeadline, setDraftDeadline] = useState(format.deadline);
  const [draftDeadlineIso, setDraftDeadlineIso] = useState(format.deadlineIso || "");
  const [draftSafeZone, setDraftSafeZone] = useState(format.safeZone);
  const [draftFileType, setDraftFileType] = useState(format.fileType);
  const [draftSpecsUrl, setDraftSpecsUrl] = useState(format.specsUrl);
  const [draftNotes, setDraftNotes] = useState(format.notes || "");

  const syncDraftsFromFormat = () => {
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

  const stripeColor = SECTION_STRIPES[format.sectionCategory] || "bg-[#F5F5F5]";
  const hasDims = format.width > 0 && format.height > 0;
  const hasValidUrl = /^https?:\/\//i.test(format.specsUrl || "");

  const isVertical916 = format.ratioLabel === "9:16";
  const isSocial = format.sectionCategory === "Social Media (SoMe)";
  const isPrint = format.sectionCategory === "Newsprint & Magazines (Print)";
  const isOOH =
    format.sectionCategory === "Out of Home (OOH)" ||
    format.sectionCategory === "Digital Out of Home (DOOH)";
  const isDisplay = format.sectionCategory === "Digital Display & High-Impact";
  const isPanorama =
    format.formatName.toLowerCase().includes("panorama") || format.widthRatio > 3;

  const handleCopyDimensions = () => {
    navigator.clipboard?.writeText?.(format.dimensions);
    setCopiedDims(true);
    setTimeout(() => setCopiedDims(false), 1800);
  };

  const handleSnapToStandard = () => {
    if (!format.anomaly) return;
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
    if (!format.anomaly) return;
    onUpdateFormat({
      ...format,
      anomaly: { ...format.anomaly, resolved: true },
    });
  };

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
    const maxH = 420;
    const maxW = 760;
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
    w = Math.max(220, w);
    h = Math.max(120, h);

    return { widthPx: w, heightPx: h };
  };

  const { widthPx, heightPx } = getArtboardDimensions();
  const widthLabel = `${format.width} ${format.unit}`;
  const heightLabel = `${format.height} ${format.unit}`;

  const renderContextIllustration = () => {
    if (isPrint) {
      const isHalfPageH =
        format.formatName.toLowerCase().includes("half") &&
        (format.formatName.toLowerCase().includes("horizontal") ||
          format.formatName.toLowerCase().includes("landscape") ||
          format.width > format.height);
      const isHalfPageV =
        format.formatName.toLowerCase().includes("half") &&
        (format.formatName.toLowerCase().includes("vertical") ||
          format.height > format.width * 2);

      return (
        <div className="w-full flex items-center justify-center p-2 sm:p-4">
          <svg
            viewBox="0 0 340 470"
            className="w-full max-w-[400px] max-h-[68vh] h-auto drop-shadow-md"
          >
            <rect
              x="0"
              y="0"
              width="340"
              height="470"
              fill="#F8F8F7"
              stroke="#191A1C"
              strokeWidth="1.2"
            />
            <rect x="16" y="16" width="308" height="28" fill="#191A1C" />
            <text
              x="170"
              y="34"
              fill="#FFFFFF"
              fontSize="12"
              fontWeight="bold"
              textAnchor="middle"
              letterSpacing="4"
            >
              NEWSPAPER
            </text>
            <line x1="16" y1="48" x2="324" y2="48" stroke="#191A1C" strokeWidth="0.6" />
            <rect x="16" y="52" width="60" height="4" fill="#191A1C" opacity="0.3" rx="1" />
            <rect x="274" y="52" width="50" height="4" fill="#191A1C" opacity="0.3" rx="1" />
            <line x1="16" y1="60" x2="324" y2="60" stroke="#191A1C" strokeWidth="0.6" />

            {isHalfPageH ? (
              <>
                <rect x="16" y="68" width="180" height="8" fill="#191A1C" rx="1.5" />
                <rect x="16" y="80" width="240" height="5" fill="#191A1C" opacity="0.4" rx="1" />
                <rect
                  x="16"
                  y="92"
                  width="140"
                  height="92"
                  fill="#EAEAEA"
                  stroke="#191A1C"
                  strokeWidth="0.5"
                />
                {[...Array(9)].map((_, i) => (
                  <line
                    key={`c1-${i}`}
                    x1="168"
                    y1={96 + i * 10}
                    x2="324"
                    y2={96 + i * 10}
                    stroke="#191A1C"
                    strokeWidth="0.6"
                    opacity="0.4"
                  />
                ))}
                <rect
                  x="16"
                  y="196"
                  width="308"
                  height="258"
                  fill="#FFFFA8"
                  stroke="#191A1C"
                  strokeWidth="1.8"
                />
                <rect
                  x="24"
                  y="204"
                  width="292"
                  height="242"
                  fill="#FFFFFF"
                  stroke="#191A1C"
                  strokeWidth="0.8"
                  strokeDasharray="4 3"
                />
                <rect
                  x="90"
                  y="300"
                  width="160"
                  height="50"
                  fill="#FFFFA8"
                  stroke="#191A1C"
                  strokeWidth="0.8"
                  rx="2"
                />
                <text
                  x="170"
                  y="330"
                  fill="#191A1C"
                  fontSize="11"
                  fontWeight="bold"
                  textAnchor="middle"
                >
                  {format.dimensions}
                </text>
              </>
            ) : isHalfPageV ? (
              <>
                <rect x="16" y="68" width="120" height="7" fill="#191A1C" rx="1" />
                <rect x="16" y="78" width="90" height="7" fill="#191A1C" rx="1" />
                <rect
                  x="16"
                  y="92"
                  width="138"
                  height="110"
                  fill="#EAEAEA"
                  stroke="#191A1C"
                  strokeWidth="0.5"
                />
                {[...Array(24)].map((_, i) => (
                  <line
                    key={`cv-${i}`}
                    x1="16"
                    y1={212 + i * 10}
                    x2="154"
                    y2={212 + i * 10}
                    stroke="#191A1C"
                    strokeWidth="0.6"
                    opacity="0.4"
                  />
                ))}
                <rect
                  x="166"
                  y="68"
                  width="158"
                  height="386"
                  fill="#FFFFA8"
                  stroke="#191A1C"
                  strokeWidth="1.8"
                />
                <rect
                  x="174"
                  y="76"
                  width="142"
                  height="370"
                  fill="#FFFFFF"
                  stroke="#191A1C"
                  strokeWidth="0.8"
                  strokeDasharray="4 3"
                />
                <rect
                  x="195"
                  y="235"
                  width="100"
                  height="50"
                  fill="#FFFFA8"
                  stroke="#191A1C"
                  strokeWidth="0.8"
                  rx="2"
                />
                <text
                  x="245"
                  y="265"
                  fill="#191A1C"
                  fontSize="10"
                  fontWeight="bold"
                  textAnchor="middle"
                >
                  {format.dimensions}
                </text>
              </>
            ) : (
              <>
                <rect
                  x="16"
                  y="68"
                  width="308"
                  height="386"
                  fill="#FFFFA8"
                  stroke="#191A1C"
                  strokeWidth="1.8"
                />
                <rect
                  x="24"
                  y="76"
                  width="292"
                  height="370"
                  fill="#FFFFFF"
                  stroke="#191A1C"
                  strokeWidth="0.8"
                  strokeDasharray="4 3"
                />
                <rect
                  x="90"
                  y="235"
                  width="160"
                  height="50"
                  fill="#FFFFA8"
                  stroke="#191A1C"
                  strokeWidth="0.8"
                  rx="2"
                />
                <text
                  x="170"
                  y="265"
                  fill="#191A1C"
                  fontSize="12"
                  fontWeight="bold"
                  textAnchor="middle"
                >
                  {format.dimensions}
                </text>
              </>
            )}
          </svg>
        </div>
      );
    }

    if (isDisplay) {
      const isMobileDisplay =
        format.formatName.toLowerCase().includes("mobile") ||
        format.dimensions.startsWith("320");
      const isTopBanner =
        isPanorama ||
        format.formatName.toLowerCase().includes("panorama") ||
        format.formatName.toLowerCase().includes("top");

      if (isMobileDisplay) {
        return (
          <div className="w-full flex items-center justify-center p-2 sm:p-4">
            <svg
              viewBox="0 0 260 440"
              className="w-full max-w-[300px] max-h-[68vh] h-auto drop-shadow-md"
            >
              <rect x="0" y="0" width="260" height="440" rx="24" fill="#191A1C" />
              <rect x="4" y="4" width="252" height="432" rx="20" fill="#FFFFFF" />
              <rect x="4" y="4" width="252" height="34" rx="20" fill="#F0F0F0" />
              <rect
                x="22"
                y="12"
                width="170"
                height="18"
                rx="4"
                fill="#FFFFFF"
                stroke="#191A1C"
                strokeWidth="0.5"
                opacity="0.4"
              />
              <text x="30" y="24" fill="#191A1C" fontSize="7.5" opacity="0.7">
                https://m.newssite.com
              </text>
              <rect x="18" y="46" width="70" height="13" fill="#191A1C" />
              <text x="53" y="55" fill="#FFFFFF" fontSize="7.5" fontWeight="bold" textAnchor="middle">
                NEWSSITE
              </text>
              <line x1="18" y1="64" x2="242" y2="64" stroke="#191A1C" strokeWidth="0.5" opacity="0.2" />
              <rect x="18" y="74" width="160" height="7" fill="#191A1C" rx="1.5" />
              <rect x="18" y="85" width="210" height="4" fill="#191A1C" opacity="0.4" rx="1" />
              {format.formatName.toLowerCase().includes("square") ||
              format.width === format.height ? (
                <>
                  <rect
                    x="18"
                    y="100"
                    width="224"
                    height="200"
                    fill="#FFADEB"
                    stroke="#520037"
                    strokeWidth="1.6"
                  />
                  <rect
                    x="24"
                    y="106"
                    width="212"
                    height="188"
                    fill="#FFFFFF"
                    stroke="#520037"
                    strokeWidth="0.6"
                    strokeDasharray="4 3"
                  />
                  <rect
                    x="62"
                    y="180"
                    width="136"
                    height="40"
                    fill="#FFADEB"
                    stroke="#520037"
                    strokeWidth="0.8"
                    rx="2"
                  />
                  <text
                    x="130"
                    y="205"
                    fill="#520037"
                    fontSize="10"
                    fontWeight="bold"
                    textAnchor="middle"
                  >
                    {format.dimensions}
                  </text>
                </>
              ) : (
                <>
                  <rect
                    x="18"
                    y="100"
                    width="224"
                    height="110"
                    fill="#FFADEB"
                    stroke="#520037"
                    strokeWidth="1.6"
                  />
                  <rect
                    x="24"
                    y="106"
                    width="212"
                    height="98"
                    fill="#FFFFFF"
                    stroke="#520037"
                    strokeWidth="0.6"
                    strokeDasharray="4 3"
                  />
                  <rect
                    x="62"
                    y="138"
                    width="136"
                    height="34"
                    fill="#FFADEB"
                    stroke="#520037"
                    strokeWidth="0.8"
                    rx="2"
                  />
                  <text
                    x="130"
                    y="160"
                    fill="#520037"
                    fontSize="10"
                    fontWeight="bold"
                    textAnchor="middle"
                  >
                    {format.dimensions}
                  </text>
                </>
              )}
              {[...Array(6)].map((_, i) => (
                <line
                  key={`mob-art-${i}`}
                  x1="18"
                  y1={316 + i * 14}
                  x2="242"
                  y2={316 + i * 14}
                  stroke="#191A1C"
                  strokeWidth="0.6"
                  opacity="0.3"
                />
              ))}
              <rect x="90" y="426" width="80" height="3" rx="1.5" fill="#191A1C" opacity="0.4" />
            </svg>
          </div>
        );
      }

      return (
        <div className="w-full flex items-center justify-center p-2 sm:p-4">
          <svg
            viewBox="0 0 460 300"
            className="w-full max-w-[560px] max-h-[68vh] h-auto drop-shadow-md"
          >
            <rect
              x="0"
              y="0"
              width="460"
              height="300"
              rx="6"
              fill="#FFFFFF"
              stroke="#191A1C"
              strokeWidth="1.2"
            />
            <rect x="0" y="0" width="460" height="26" rx="6" fill="#EAEAEA" />
            <circle cx="14" cy="13" r="3.5" fill="#191A1C" opacity="0.3" />
            <circle cx="24" cy="13" r="3.5" fill="#191A1C" opacity="0.3" />
            <circle cx="34" cy="13" r="3.5" fill="#191A1C" opacity="0.3" />
            <rect
              x="55"
              y="5"
              width="260"
              height="16"
              rx="3"
              fill="#FFFFFF"
              stroke="#191A1C"
              strokeWidth="0.5"
              opacity="0.4"
            />
            <text x="64" y="16" fill="#191A1C" fontSize="7" opacity="0.7">
              https://newssite.com/article
            </text>
            <rect x="18" y="34" width="70" height="14" fill="#191A1C" />
            <text x="53" y="44" fill="#FFFFFF" fontSize="7.5" fontWeight="bold" textAnchor="middle">
              NEWSSITE
            </text>
            <line x1="100" y1="41" x2="442" y2="41" stroke="#191A1C" strokeWidth="0.5" opacity="0.3" />
            {isTopBanner ? (
              <>
                <rect
                  x="18"
                  y="54"
                  width="424"
                  height="68"
                  fill="#FFADEB"
                  stroke="#520037"
                  strokeWidth="1.8"
                />
                <rect
                  x="22"
                  y="58"
                  width="416"
                  height="60"
                  fill="#FFFFFF"
                  stroke="#520037"
                  strokeWidth="0.6"
                  strokeDasharray="4 3"
                />
                <rect
                  x="155"
                  y="73"
                  width="150"
                  height="30"
                  fill="#FFADEB"
                  stroke="#520037"
                  strokeWidth="0.8"
                  rx="2"
                />
                <text
                  x="230"
                  y="92"
                  fill="#520037"
                  fontSize="9.5"
                  fontWeight="bold"
                  textAnchor="middle"
                >
                  {format.dimensions}
                </text>
                <rect x="18" y="132" width="190" height="98" fill="#EAEAEA" />
                <rect x="220" y="134" width="160" height="8" fill="#191A1C" rx="1.5" />
                {[...Array(7)].map((_, i) => (
                  <line
                    key={`art-${i}`}
                    x1="220"
                    y1={152 + i * 11}
                    x2="442"
                    y2={152 + i * 11}
                    stroke="#191A1C"
                    strokeWidth="0.6"
                    opacity="0.3"
                  />
                ))}
                <rect x="18" y="240" width="134" height="48" fill="#F4F4F4" />
                <rect x="163" y="240" width="134" height="48" fill="#F4F4F4" />
                <rect x="308" y="240" width="134" height="48" fill="#F4F4F4" />
              </>
            ) : (
              <>
                <rect x="18" y="54" width="180" height="8" fill="#191A1C" rx="1.5" />
                <rect x="18" y="66" width="220" height="5" fill="#191A1C" opacity="0.4" rx="1" />
                <rect x="18" y="78" width="260" height="120" fill="#EAEAEA" />
                {[...Array(6)].map((_, i) => (
                  <line
                    key={`mod-art-${i}`}
                    x1="18"
                    y1={210 + i * 11}
                    x2="278"
                    y2={210 + i * 11}
                    stroke="#191A1C"
                    strokeWidth="0.6"
                    opacity="0.3"
                  />
                ))}
                <rect
                  x="294"
                  y="54"
                  width="148"
                  height="155"
                  fill="#FFADEB"
                  stroke="#520037"
                  strokeWidth="1.8"
                />
                <rect
                  x="298"
                  y="58"
                  width="140"
                  height="147"
                  fill="#FFFFFF"
                  stroke="#520037"
                  strokeWidth="0.6"
                  strokeDasharray="4 3"
                />
                <rect
                  x="318"
                  y="112"
                  width="100"
                  height="40"
                  fill="#FFADEB"
                  stroke="#520037"
                  strokeWidth="0.8"
                  rx="2"
                />
                <text
                  x="368"
                  y="137"
                  fill="#520037"
                  fontSize="10"
                  fontWeight="bold"
                  textAnchor="middle"
                >
                  {format.dimensions}
                </text>
                <rect x="294" y="218" width="148" height="70" fill="#F4F4F4" />
              </>
            )}
          </svg>
        </div>
      );
    }

    if (isSocial) {
      if (isVertical916) {
        return (
          <div className="w-full flex items-center justify-center p-2 sm:p-4">
            <svg
              viewBox="0 0 240 430"
              className="w-full max-w-[270px] max-h-[68vh] h-auto drop-shadow-md"
            >
              <rect x="0" y="0" width="240" height="430" rx="24" fill="#191A1C" />
              <rect x="4" y="4" width="232" height="422" rx="20" fill="#FFFFFF" />
              <rect x="6" y="6" width="228" height="418" rx="18" fill="#FFFFA8" />
              <rect x="16" y="16" width="46" height="2.5" rx="1" fill="#191A1C" opacity="0.9" />
              <rect x="68" y="16" width="46" height="2.5" rx="1" fill="#191A1C" opacity="0.3" />
              <rect x="120" y="16" width="46" height="2.5" rx="1" fill="#191A1C" opacity="0.3" />
              <rect x="172" y="16" width="52" height="2.5" rx="1" fill="#191A1C" opacity="0.3" />
              <circle cx="26" cy="34" r="7.5" fill="#7C705A" />
              <rect x="38" y="31" width="60" height="6" fill="#191A1C" rx="1" />
              <rect
                x="30"
                y="110"
                width="180"
                height="160"
                fill="#FFFFFF"
                stroke="#7C705A"
                strokeWidth="0.8"
                strokeDasharray="4 3"
                rx="4"
              />
              <rect
                x="55"
                y="168"
                width="130"
                height="44"
                fill="#FFFFA8"
                stroke="#7C705A"
                strokeWidth="0.8"
                rx="2"
              />
              <text
                x="120"
                y="195"
                fill="#191A1C"
                fontSize="11"
                fontWeight="bold"
                textAnchor="middle"
              >
                {format.dimensions}
              </text>
              <rect x="20" y="360" width="156" height="32" rx="16" fill="#191A1C" />
              <circle cx="198" cy="376" r="10" fill="#191A1C" opacity="0.1" />
            </svg>
          </div>
        );
      }
      return (
        <div className="w-full flex items-center justify-center p-2 sm:p-4">
          <svg
            viewBox="0 0 280 420"
            className="w-full max-w-[320px] max-h-[68vh] h-auto drop-shadow-md"
          >
            <rect x="0" y="0" width="280" height="420" rx="22" fill="#191A1C" />
            <rect x="4" y="4" width="272" height="412" rx="18" fill="#FFFFFF" />
            <rect x="24" y="20" width="70" height="10" fill="#191A1C" rx="1.5" />
            <line x1="4" y1="36" x2="276" y2="36" stroke="#191A1C" strokeWidth="0.5" opacity="0.15" />
            <circle cx="26" cy="54" r="8" fill="#7C705A" />
            <rect x="42" y="51" width="70" height="6" fill="#191A1C" rx="1" />
            <rect
              x="14"
              y="72"
              width="252"
              height="234"
              fill="#FFFFA8"
              stroke="#191A1C"
              strokeWidth="1.2"
            />
            <rect
              x="22"
              y="80"
              width="236"
              height="218"
              fill="#FFFFFF"
              stroke="#7C705A"
              strokeWidth="0.6"
              strokeDasharray="4 3"
            />
            <rect
              x="70"
              y="167"
              width="140"
              height="44"
              fill="#FFFFA8"
              stroke="#7C705A"
              strokeWidth="0.8"
              rx="2"
            />
            <text
              x="140"
              y="194"
              fill="#191A1C"
              fontSize="11"
              fontWeight="bold"
              textAnchor="middle"
            >
              {format.dimensions}
            </text>
            <line
              x1="24"
              y1="344"
              x2="160"
              y2="344"
              stroke="#191A1C"
              strokeWidth="0.8"
              opacity="0.4"
            />
            <line
              x1="24"
              y1="358"
              x2="230"
              y2="358"
              stroke="#191A1C"
              strokeWidth="0.8"
              opacity="0.4"
            />
          </svg>
        </div>
      );
    }

    // OOH Bus Shelter Context
    return (
      <div className="w-full flex items-center justify-center p-2 sm:p-4">
        <svg
          viewBox="0 0 460 320"
          className="w-full max-w-[540px] max-h-[68vh] h-auto drop-shadow-md"
        >
          <rect x="0" y="0" width="460" height="260" fill="#F4F8FA" />
          <rect x="0" y="260" width="460" height="60" fill="#E4E7E9" />
          <line x1="0" y1="260" x2="460" y2="260" stroke="#191A1C" strokeWidth="1.2" />
          <line x1="70" y1="260" x2="50" y2="320" stroke="#191A1C" strokeWidth="0.6" opacity="0.3" />
          <line
            x1="190"
            y1="260"
            x2="170"
            y2="320"
            stroke="#191A1C"
            strokeWidth="0.6"
            opacity="0.3"
          />
          <line
            x1="310"
            y1="260"
            x2="290"
            y2="320"
            stroke="#191A1C"
            strokeWidth="0.6"
            opacity="0.3"
          />
          <polygon points="50,70 410,48 422,60 62,82" fill="#191A1C" />
          <rect
            x="70"
            y="82"
            width="220"
            height="178"
            fill="#FFFFFF"
            fillOpacity="0.6"
            stroke="#191A1C"
            strokeWidth="1.2"
          />
          <line x1="180" y1="82" x2="180" y2="260" stroke="#191A1C" strokeWidth="0.8" />
          <rect x="95" y="188" width="170" height="7" fill="#191A1C" />
          <line x1="120" y1="195" x2="120" y2="260" stroke="#191A1C" strokeWidth="2.5" />
          <line x1="240" y1="195" x2="240" y2="260" stroke="#191A1C" strokeWidth="2.5" />
          <line x1="68" y1="76" x2="68" y2="260" stroke="#191A1C" strokeWidth="3.5" />
          <rect
            x="305"
            y="65"
            width="125"
            height="208"
            rx="4"
            fill="#191A1C"
            stroke="#191A1C"
            strokeWidth="1.2"
          />
          <rect
            x="311"
            y="76"
            width="113"
            height="180"
            rx="1.5"
            fill="#84CCEF"
            stroke="#173537"
            strokeWidth="1.2"
          />
          <rect
            x="315"
            y="80"
            width="105"
            height="172"
            fill="#FFFFFF"
            stroke="#173537"
            strokeWidth="0.6"
            strokeDasharray="4 3"
          />
          <rect
            x="325"
            y="145"
            width="85"
            height="42"
            fill="#84CCEF"
            stroke="#173537"
            strokeWidth="0.8"
            rx="2"
          />
          <text
            x="367"
            y="170"
            fill="#173537"
            fontSize="9"
            fontWeight="bold"
            textAnchor="middle"
          >
            {format.dimensions}
          </text>
          <rect x="299" y="269" width="137" height="5" fill="#191A1C" />
        </svg>
      </div>
    );
  };

  return (
    <div className="w-full bg-white text-black py-0 flex flex-col gap-4 transition-colors">
      {/* 1. Breadcrumb */}
      <div className="flex items-center justify-between pb-0.5">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1.5 text-[10.5px] font-bold text-black hover:opacity-70 transition-opacity cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to all campaign formats</span>
        </button>

        <span className="text-[10.5px] font-bold text-black">{format.sectionCategory}</span>
      </div>

      {/* 2. Title & Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-0.5">
        <div>
          <span className="text-[11px] font-bold text-black/60">
            {format.categoryTag} / {format.publisher}
          </span>
          <h2 className="text-[26px] sm:text-[32px] font-bold text-black tracking-tight leading-none mt-0.5">
            {format.formatName}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyDimensions}
            className="btn-morph px-3.5 py-2 text-[11px] font-bold border border-black/15 hover:border-black flex items-center gap-1.5 cursor-pointer bg-white text-black"
          >
            {copiedDims ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span>Copied dims</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy dimensions</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              if (!isEditing) syncDraftsFromFormat();
              setIsEditing((v) => !v);
            }}
            className={`btn-morph px-3.5 py-2 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer ${
              isEditing
                ? "bg-black text-white"
                : "bg-black/[0.05] text-black hover:bg-black/10"
            }`}
          >
            {isEditing ? (
              <>
                <X className="w-3.5 h-3.5" />
                <span>Close editor</span>
              </>
            ) : (
              <>
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit spec</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* 3. Inline Spec Editor */}
      {isEditing && (
        <form
          onSubmit={handleSaveEdit}
          className="bg-[#FAFAFA] border border-black/15 p-5 flex flex-col gap-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-bold text-black">Edit format specification</h3>
            <button
              type="button"
              onClick={() => onDeleteFormat(format.id)}
              className="text-[11px] font-bold text-[#520037] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete format</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-[11px]">
            <label className="flex flex-col gap-1">
              <span className="font-bold text-black/75">Format name</span>
              <input
                type="text"
                required
                value={draftFormatName}
                onChange={(e) => setDraftFormatName(e.target.value)}
                className="bg-white border border-black/15 px-2.5 py-1.5 text-[12px] text-black focus:border-black focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-bold text-black/75">Publisher</span>
              <input
                type="text"
                required
                value={draftPublisher}
                onChange={(e) => setDraftPublisher(e.target.value)}
                className="bg-white border border-black/15 px-2.5 py-1.5 text-[12px] text-black focus:border-black focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-bold text-black/75">Section</span>
              <select
                value={draftSection}
                onChange={(e) => setDraftSection(e.target.value as SectionCategory)}
                className="bg-white border border-black/15 px-2.5 py-1.5 text-[12px] text-black focus:border-black focus:outline-none"
              >
                {SECTION_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-bold text-black/75">Tag</span>
              <select
                value={draftCategory}
                onChange={(e) => setDraftCategory(e.target.value as CategoryTag)}
                className="bg-white border border-black/15 px-2.5 py-1.5 text-[12px] text-black focus:border-black focus:outline-none"
              >
                {CATEGORY_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-bold text-black/75">Width</span>
              <input
                type="number"
                step="0.1"
                min="0"
                value={draftWidth}
                onChange={(e) => setDraftWidth(e.target.value)}
                className="bg-white border border-black/15 px-2.5 py-1.5 text-[12px] text-black focus:border-black focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-bold text-black/75">Height</span>
              <input
                type="number"
                step="0.1"
                min="0"
                value={draftHeight}
                onChange={(e) => setDraftHeight(e.target.value)}
                className="bg-white border border-black/15 px-2.5 py-1.5 text-[12px] text-black focus:border-black focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-bold text-black/75">Unit</span>
              <select
                value={draftUnit}
                onChange={(e) => setDraftUnit(e.target.value as DimensionUnit)}
                className="bg-white border border-black/15 px-2.5 py-1.5 text-[12px] text-black focus:border-black focus:outline-none"
              >
                <option value="mm">Millimeters (mm)</option>
                <option value="px">Pixels (px)</option>
              </select>
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1">
                <span className="font-bold text-black/75">Bleed (mm)</span>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  disabled={draftUnit === "px"}
                  value={draftUnit === "px" ? "0" : draftBleedMm}
                  onChange={(e) => setDraftBleedMm(e.target.value)}
                  className="bg-white border border-black/15 px-2.5 py-1.5 text-[12px] text-black focus:border-black focus:outline-none disabled:opacity-40"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-bold text-black/75">Margin (mm)</span>
                <input
                  type="number"
                  step="1"
                  min="0"
                  disabled={draftUnit === "px"}
                  value={draftUnit === "px" ? "0" : draftSafeMarginMm}
                  onChange={(e) => setDraftSafeMarginMm(e.target.value)}
                  className="bg-white border border-black/15 px-2.5 py-1.5 text-[12px] text-black focus:border-black focus:outline-none disabled:opacity-40"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-bold text-black/75">Deadline label</span>
              <input
                type="text"
                value={draftDeadline}
                onChange={(e) => setDraftDeadline(e.target.value)}
                placeholder="e.g. 17 Sep"
                className="bg-white border border-black/15 px-2.5 py-1.5 text-[12px] text-black focus:border-black focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-bold text-black/75">Calendar date (YYYY-MM-DD)</span>
              <input
                type="date"
                value={draftDeadlineIso}
                onChange={(e) => {
                  const nextIso = e.target.value;
                  setDraftDeadlineIso(nextIso);
                  const formatted = formatIsoToShortLabel(nextIso);
                  if (formatted) {
                    setDraftDeadline(formatted);
                  } else if (!nextIso) {
                    setDraftDeadline("TBD");
                  }
                }}
                className="bg-white border border-black/15 px-2.5 py-1.5 text-[12px] text-black focus:border-black focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1 sm:col-span-2">
              <span className="font-bold text-black/75">Safe zone</span>
              <input
                type="text"
                value={draftSafeZone}
                onChange={(e) => setDraftSafeZone(e.target.value)}
                className="bg-white border border-black/15 px-2.5 py-1.5 text-[12px] text-black focus:border-black focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1 sm:col-span-2">
              <span className="font-bold text-black/75">File type / ICC</span>
              <input
                type="text"
                value={draftFileType}
                onChange={(e) => setDraftFileType(e.target.value)}
                className="bg-white border border-black/15 px-2.5 py-1.5 text-[12px] text-black focus:border-black focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1 sm:col-span-2">
              <span className="font-bold text-black/75">Publisher specs URL</span>
              <input
                type="url"
                value={draftSpecsUrl}
                onChange={(e) => setDraftSpecsUrl(e.target.value)}
                className="bg-white border border-black/15 px-2.5 py-1.5 text-[12px] text-black focus:border-black focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1 sm:col-span-2 lg:col-span-4">
              <span className="font-bold text-black/75">Production notes</span>
              <input
                type="text"
                value={draftNotes}
                onChange={(e) => setDraftNotes(e.target.value)}
                placeholder="Optional production notes"
                className="bg-white border border-black/15 px-2.5 py-1.5 text-[12px] text-black focus:border-black focus:outline-none"
              />
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="btn-morph px-4 py-2 text-[11px] font-bold text-black border border-black/15 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-morph px-5 py-2 text-[11px] font-bold bg-black text-white cursor-pointer"
            >
              Save changes
            </button>
          </div>
        </form>
      )}

      {/* 4. Anomaly Verification Banner */}
      {format.anomaly && !format.anomaly.resolved && (
        <div className="p-3 bg-[#FFFFA8]/70 text-black flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[11px]">
          <div>
            <strong className="block font-bold text-black text-[12px]">
              {format.anomaly.message}
            </strong>
            <span className="text-black font-normal text-[11px]">
              Media plan specified {format.dimensions}. Official publisher standard is{" "}
              {format.anomaly.standardDimensions}.
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleSnapToStandard}
              className="btn-morph px-3 py-1 bg-black text-white text-[10.5px] font-bold cursor-pointer hover:opacity-85"
            >
              Snap to standard ({format.anomaly.standardDimensions})
            </button>

            <button
              type="button"
              onClick={handleKeepCustom}
              className="btn-morph px-3 py-1 bg-black/5 text-black text-[10.5px] font-bold cursor-pointer hover:bg-black/10"
            >
              Keep custom
            </button>
          </div>
        </div>
      )}

      {/* 5. Centered Artboard Studio Canvas */}
      <div className="w-full bg-[#FAFAFA] p-5 sm:p-8 flex flex-col items-center justify-between border border-black/[0.04] min-h-[380px]">
        <div className="w-full flex items-center justify-between pb-2.5 border-b border-black/[0.06] mb-3">
          <div className="inline-flex p-0.5 bg-black/[0.05] rounded-xs">
            <button
              type="button"
              onClick={() => setCanvasMode("technical")}
              className={`px-3 py-1.5 text-[10.5px] font-bold rounded-xs transition-all cursor-pointer ${
                canvasMode === "technical"
                  ? "bg-white text-black shadow-xs"
                  : "text-black/60 hover:text-black"
              }`}
            >
              Technical spec
            </button>
            <button
              type="button"
              onClick={() => setCanvasMode("context")}
              className={`px-3 py-1.5 text-[10.5px] font-bold rounded-xs transition-all cursor-pointer ${
                canvasMode === "context"
                  ? "bg-white text-black shadow-xs"
                  : "text-black/60 hover:text-black"
              }`}
            >
              In context
            </button>
          </div>

          {hasDims && (
            <span className="text-[11px] text-black/60">
              {format.unit === "mm"
                ? `${format.bleedMm} mm bleed · ${format.safeMarginMm ?? 5} mm margin`
                : "Digital canvas (0 mm bleed)"}
            </span>
          )}
        </div>

        {!hasDims ? (
          <div className="w-full flex-1 flex flex-col items-center justify-center py-12 gap-3 text-center">
            <div className="w-24 h-24 border-2 border-dashed border-black/25 flex items-center justify-center text-[24px] font-bold text-black/40">
              ?
            </div>
            <p className="text-[13px] font-semibold text-black">
              Dimensions could not be detected automatically from the spreadsheet.
            </p>
            <button
              type="button"
              onClick={() => {
                syncDraftsFromFormat();
                setIsEditing(true);
              }}
              className="btn-morph bg-black text-white px-5 py-2 text-[11px] font-bold cursor-pointer"
            >
              Enter dimensions manually
            </button>
          </div>
        ) : canvasMode === "context" ? (
          <div className="w-full flex-1 flex items-center justify-center py-2 overflow-hidden">
            {renderContextIllustration()}
          </div>
        ) : (
          <div className="w-full flex-1 flex items-center justify-center py-4 overflow-hidden">
            <div className="flex items-start justify-center gap-4">
              <div className="flex flex-col items-center shrink-0" style={{ width: `${widthPx}px` }}>
                {/* Width Measurement */}
                <div className="w-full flex items-center justify-between pb-2 text-[11px] font-normal text-black select-none">
                  <span className="w-[1px] h-3 bg-black/40 shrink-0" />
                  <span className="h-[1px] flex-1 bg-black/25" />
                  <span className="px-2.5 text-[11px] font-normal text-black shrink-0">
                    Width: {widthLabel}
                  </span>
                  <span className="h-[1px] flex-1 bg-black/25" />
                  <span className="w-[1px] h-3 bg-black/40 shrink-0" />
                </div>

                {/* Artboard Surface */}
                <div
                  className="w-full bg-white border border-black/30 relative flex flex-col justify-between overflow-hidden shadow-sm"
                  style={{ height: `${heightPx}px` }}
                >
                  {isSocial ? (
                    isVertical916 ? (
                      <div className="w-full h-full relative flex flex-col justify-between">
                        <div className="w-full h-[14%] bg-[#FFFFA8]/50 border-b border-dashed border-[#7C705A]/50 flex items-center justify-center px-2">
                          <span className="text-[10px] text-[#7C705A] truncate">
                            Top 14% · Profile &amp; Header
                          </span>
                        </div>

                        <div className="w-full flex-1 flex items-stretch relative">
                          <div className="w-[6%] bg-[#FFFFA8]/30 border-r border-dashed border-[#7C705A]/30 flex items-center justify-center">
                            <span className="text-[8px] text-[#7C705A] -rotate-90">6%</span>
                          </div>

                          <div className="flex-1 flex flex-col items-center justify-center text-center p-3">
                            <span className="text-[24px] font-bold text-black leading-none">
                              {format.ratioLabel}
                            </span>
                            <span className="text-[13px] font-semibold text-black mt-1.5 leading-tight">
                              Primary Creative Area
                            </span>
                            <span className="text-[11px] text-[#7C705A] mt-1">
                              {format.dimensions}
                            </span>
                          </div>

                          <div className="w-[6%] bg-[#FFFFA8]/30 border-l border-dashed border-[#7C705A]/30 flex items-center justify-center">
                            <span className="text-[8px] text-[#7C705A] rotate-90">6%</span>
                          </div>
                        </div>

                        <div className="w-full h-[35%] flex items-end">
                          <div className="w-[79%] h-full bg-[#FFFFA8]/50 border-t border-r border-dashed border-[#7C705A]/50 flex flex-col justify-end p-2">
                            <span className="text-[10px] text-[#7C705A] truncate">
                              Bottom 35% · Captions &amp; CTA
                            </span>
                          </div>
                          <div className="w-[21%] h-[114%] bg-[#FFFFA8]/70 border-t border-dashed border-[#7C705A]/60 flex flex-col items-center justify-center p-1 text-center">
                            <span className="text-[8.5px] text-[#7C705A] leading-tight">UI</span>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="w-full h-full bg-[#FFFFA8]/35 p-3 sm:p-4 flex flex-col justify-between">
                        <div className="w-full h-full bg-white border border-dashed border-[#7C705A]/50 flex flex-col items-center justify-center text-center p-4">
                          <span className="text-[32px] font-bold text-black leading-none">
                            {format.ratioLabel}
                          </span>
                          <span className="text-[13px] font-semibold text-black mt-2 leading-snug">
                            {format.dimensions}
                          </span>
                          <span className="text-[11px] text-[#7C705A] mt-1">{format.safeZone}</span>
                        </div>
                      </div>
                    )
                  ) : isDisplay ? (
                    <div className="w-full h-full bg-[#FFADEB]/20 p-3 sm:p-4 flex flex-col justify-between">
                      <div className="w-full h-full bg-white border border-dashed border-[#520037]/45 flex flex-col items-center justify-center text-center p-4">
                        <span className="text-[22px] font-bold text-black leading-none">
                          {format.ratioLabel}
                        </span>
                        <span className="text-[13px] font-semibold text-black mt-1.5 leading-snug">
                          {format.dimensions}
                        </span>
                        <span className="text-[11px] text-[#520037] mt-1">{format.safeZone}</span>
                      </div>
                    </div>
                  ) : isOOH ? (
                    <div className="w-full h-full bg-[#84CCEF]/20 p-3.5 flex flex-col justify-between">
                      <div className="w-full h-full bg-white border border-dashed border-[#173537]/45 flex flex-col items-center justify-between p-3 text-center">
                        <span className="text-[10px] text-[#173537]">
                          {format.safeMarginMm
                            ? `Safe text area (${format.safeMarginMm} mm margin)`
                            : "Visible area"}
                        </span>

                        <div>
                          <span className="text-[22px] font-bold text-black block leading-none">
                            {format.ratioLabel}
                          </span>
                          <span className="text-[13px] font-semibold text-black block leading-snug mt-1.5">
                            {format.dimensions}
                          </span>
                          <span className="text-[11px] text-black mt-1 block">
                            {format.fileType}
                          </span>
                        </div>

                        <span className="text-[10px] text-[#173537]">
                          {format.unit === "mm"
                            ? format.bleedMm > 0
                              ? `+${format.bleedMm} mm Bleed`
                              : "No bleed"
                            : "Full digital canvas"}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="w-full h-full bg-black/[0.04] p-3.5 flex flex-col justify-between">
                      <div className="w-full h-full bg-white border border-dashed border-black/40 flex flex-col items-center justify-between p-3 text-center">
                        <span className="text-[10px] text-black">
                          Safe text area ({format.safeMarginMm ?? 5} mm margin)
                        </span>
                        <div>
                          <span className="text-[22px] font-bold text-black block leading-none">
                            {format.ratioLabel}
                          </span>
                          <span className="text-[13px] font-semibold text-black block mt-1.5">
                            {format.dimensions}
                          </span>
                          <span className="text-[11px] text-black mt-0.5 block">
                            {format.fileType}
                          </span>
                        </div>
                        <span className="text-[10px] text-black">
                          {format.unit === "mm"
                            ? format.bleedMm > 0
                              ? `+${format.bleedMm} mm Bleed trim`
                              : "No bleed trim"
                            : "Full canvas"}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Height Measurement */}
              <div
                className="flex flex-col items-center justify-between text-[11px] font-normal text-black select-none mt-5 shrink-0"
                style={{ height: `${heightPx}px` }}
              >
                <span className="h-[1px] w-2.5 bg-black/40 shrink-0" />
                <span className="w-[1px] flex-1 bg-black/25 min-h-[12px]" />
                <span
                  className="py-2 px-1 text-[10px] font-normal text-black bg-[#FAFAFA] whitespace-nowrap shrink-0 z-10"
                  style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
                >
                  Height: {heightLabel}
                </span>
                <span className="w-[1px] flex-1 bg-black/25 min-h-[12px]" />
                <span className="h-[1px] w-2.5 bg-black/40 shrink-0" />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 6. Specifications & Placement Panels */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-1">
        <div className="bg-white text-black flex flex-col border border-black/[0.08] overflow-hidden shadow-xs">
          <div className={`w-full h-1.5 ${stripeColor}`} />
          <div className="p-5 sm:p-6 flex flex-col gap-4">
            <h4 className="text-[16px] font-bold text-black leading-tight">
              Delivery &amp; Placement
            </h4>

            <div className="flex flex-col gap-3 text-black">
              <div>
                <span className="block text-[10px] font-bold text-black">Submission deadline</span>
                <span className="block text-[13px] font-normal text-black mt-0.5">
                  {format.deadline}
                  {format.deadlineIso ? ` (${format.deadlineIso})` : ""}
                </span>
              </div>

              <div>
                <span className="block text-[10px] font-bold text-black">
                  Media owner / Publisher
                </span>
                <span className="block text-[13px] font-normal text-black mt-0.5">
                  {format.publisher}
                </span>
              </div>

              <div>
                <span className="block text-[10px] font-bold text-black">Campaign channel</span>
                <span className="block text-[13px] font-normal text-black mt-0.5">
                  {format.sectionCategory}
                </span>
              </div>

              {format.notes && (
                <div>
                  <span className="block text-[10px] font-bold text-black">Notes</span>
                  <span className="block text-[13px] font-normal text-black mt-0.5">
                    {format.notes}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="bg-white text-black flex flex-col border border-black/[0.08] overflow-hidden shadow-xs">
          <div className={`w-full h-1.5 ${stripeColor}`} />
          <div className="p-5 sm:p-6 flex flex-col gap-4">
            <h4 className="text-[16px] font-bold text-black leading-tight">
              Technical Specifications
            </h4>

            <div className="flex flex-col gap-3 text-black">
              <div>
                <span className="block text-[10px] font-bold text-black">Exact dimensions</span>
                <span className="block text-[13px] font-normal text-black mt-0.5">
                  {format.dimensions} ({format.ratioLabel})
                </span>
              </div>

              <div>
                <span className="block text-[10px] font-bold text-black">Bleed &amp; Safe zone</span>
                <span className="block text-[13px] font-normal text-black mt-0.5">
                  {format.safeZone}
                </span>
              </div>

              <div>
                <span className="block text-[10px] font-bold text-black">File type</span>
                <span className="block text-[13px] font-normal text-black mt-0.5">
                  {format.fileType}
                </span>
              </div>

              {format.colorProfile && (
                <div>
                  <span className="block text-[10px] font-bold text-black">Color profile</span>
                  <span className="block text-[13px] font-normal text-black mt-0.5">
                    {format.colorProfile}
                  </span>
                </div>
              )}

              {hasValidUrl && (
                <div className="pt-2 border-t border-black/[0.06] mt-1">
                  <a
                    href={format.specsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[11px] font-bold text-black hover:underline cursor-pointer"
                  >
                    <span>Official publisher specifications</span>
                    <ExternalLink className="w-3.5 h-3.5 text-black" />
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
