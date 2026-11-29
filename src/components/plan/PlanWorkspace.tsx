"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Calendar as CalendarIcon,
  Ruler,
  ShieldCheck,
  Sparkles,
  Table as TableIcon,
  Upload,
  X,
} from "lucide-react";
import { CropFrame } from "@/components/CropFrame";
import {
  MediaFormatItem,
  MediaPlanDocument,
  SanitizedWorkbookPayload,
} from "@/types/mediaPlan";
import {
  parseMediaPlanHybrid,
  runAISmartParseOnSanitized,
} from "@/lib/plan/excelParser";
import {
  SAMPLE_CAMPAIGN_PLAN,
  downloadSampleExcelFile,
} from "@/lib/plan/sampleCampaign";
import { DropzoneView } from "@/components/plan/DropzoneView";
import { PreflightLoader } from "@/components/plan/PreflightLoader";
import { PlanSidebar } from "@/components/plan/PlanSidebar";
import { FormatCardItem } from "@/components/plan/FormatCardItem";
import { SpatialScaleView } from "@/components/plan/SpatialScaleView";
import { FormatDetailView } from "@/components/plan/FormatDetailView";
import { PlanCalendarView } from "@/components/plan/PlanCalendarView";
import { PlanSpreadsheetView } from "@/components/plan/PlanSpreadsheetView";

const SECTION_DEFINITIONS = [
  {
    number: "01",
    id: "some",
    title: "Social Media (SoMe)",
    category: "Social Media (SoMe)",
    description: "Meta, TikTok, Snapchat & LinkedIn stories, feed and video formats",
    sectionBg: "bg-[#7C705A]",
    titleColor: "text-[#FFFFA8]",
    descColor: "text-[#FFFFA8]/80",
  },
  {
    number: "02",
    id: "display",
    title: "Digital Banners",
    category: "Digital Display & High-Impact",
    description: "Programmatic, desktop panorama and mobile high-impact formats",
    sectionBg: "bg-[#520037]",
    titleColor: "text-[#FFADEB]",
    descColor: "text-[#FFADEB]/80",
  },
  {
    number: "03",
    id: "ooh",
    title: "Out of Home (OOH)",
    category: "Out of Home (OOH & DOOH)",
    description: "Classic printed outdoor placements and digital OOH screens",
    sectionBg: "bg-[#173537]",
    titleColor: "text-[#84CCEF]",
    descColor: "text-[#84CCEF]/80",
  },
  {
    number: "04",
    id: "print",
    title: "Printed Media",
    category: "Newsprint & Magazines (Print)",
    description: "Newspaper tabloid, half page and coated magazine specs",
    sectionBg: "bg-[#191A1C]",
    titleColor: "text-white",
    descColor: "text-white/70",
  },
  {
    number: "05",
    id: "other",
    title: "Other Formats",
    category: "Other Formats",
    description: "Custom placements and uncategorized deliverables",
    sectionBg: "bg-[#2C2D30]",
    titleColor: "text-white",
    descColor: "text-white/70",
  },
] as const;

export function PlanWorkspace() {
  const [plan, setPlan] = useState<MediaPlanDocument>(SAMPLE_CAMPAIGN_PLAN);
  const [hasLoadedPlan, setHasLoadedPlan] = useState(false);
  const [viewState, setViewState] = useState<"dropzone" | "loading" | "workspace">("dropzone");
  const [parseMode, setParseMode] = useState<"hybrid" | "local">("hybrid");
  const [activeTab, setActiveTab] = useState<"formats" | "scale" | "calendar" | "table">(
    "formats"
  );
  const [selectedFormatId, setSelectedFormatId] = useState<string | null>(null);
  const [editingNewId, setEditingNewId] = useState<string | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [showParseReport, setShowParseReport] = useState(true);
  const [lastSanitized, setLastSanitized] = useState<SanitizedWorkbookPayload | null>(null);
  const [isRunningAI, setIsRunningAI] = useState(false);
  const [loaderTitle, setLoaderTitle] = useState(
    "Scrubbing budgets locally & parsing media plan..."
  );
  const sampleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearSampleTimer = () => {
    if (sampleTimerRef.current) {
      clearTimeout(sampleTimerRef.current);
      sampleTimerRef.current = null;
    }
  };

  const clearFormatQueryParam = () => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (url.searchParams.has("format")) {
      url.searchParams.delete("format");
      window.history.replaceState({}, "", url.pathname + (url.search ? url.search : ""));
    }
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("demo") === "1" || params.get("campaign") === "bevero-bf2026") {
      setPlan(SAMPLE_CAMPAIGN_PLAN);
      setHasLoadedPlan(true);
      setViewState("workspace");
    }
    const fmtParam = params.get("format");
    if (fmtParam) {
      setSelectedFormatId(fmtParam);
    }

    const handlePopState = () => {
      const p = new URLSearchParams(window.location.search);
      setSelectedFormatId(p.get("format") || null);
    };
    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
      clearSampleTimer();
    };
  }, []);

  const handleSelectFormat = (id: string | null) => {
    setEditingNewId(null);
    if (id !== null) {
      setSelectedFormatId(id);
      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        url.searchParams.set("format", id);
        window.history.pushState({ formatId: id }, "", url.toString());
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    } else {
      const prevId = selectedFormatId;
      setSelectedFormatId(null);
      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        url.searchParams.delete("format");
        window.history.pushState({}, "", url.pathname + (url.search ? url.search : ""));
        if (prevId) {
          setTimeout(() => {
            const el = document.getElementById(prevId);
            if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
          }, 80);
        }
      }
    }
  };

  const scrollToCategory = (categoryId: string) => {
    handleSelectFormat(null);
    setActiveTab("formats");
    setTimeout(() => {
      const el = document.getElementById(categoryId);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  };

  const handleFileSelected = async (file: File) => {
    clearSampleTimer();
    clearFormatQueryParam();
    setParseError(null);
    setLoaderTitle(`Scrubbing & parsing ${file.name}...`);
    setViewState("loading");
    setSelectedFormatId(null);

    try {
      const { plan: nextPlan, sanitized } = await parseMediaPlanHybrid({
        file,
        mode: parseMode,
      });

      if (nextPlan.formats.length === 0) {
        setViewState("dropzone");
        setParseError(
          `Could not detect any media formats in "${file.name}". Try enabling Hybrid Smart Parse (with GEMINI_API_KEY) or download our sample .xlsx to check expected structure.`
        );
        return;
      }

      setPlan(nextPlan);
      setLastSanitized(sanitized);
      setHasLoadedPlan(true);
      setShowParseReport(true);
      setActiveTab("formats");
      setViewState("workspace");
    } catch (err) {
      setViewState("dropzone");
      setParseError(
        err instanceof Error ? err.message : "Failed to parse spreadsheet file."
      );
    }
  };

  const handleTextSubmitted = async (text: string) => {
    clearSampleTimer();
    clearFormatQueryParam();
    setParseError(null);
    setLoaderTitle("Scrubbing & parsing pasted table...");
    setViewState("loading");
    setSelectedFormatId(null);

    try {
      const { plan: nextPlan, sanitized } = await parseMediaPlanHybrid({
        text,
        sourceName: "Pasted Media Plan",
        mode: parseMode,
      });

      if (nextPlan.formats.length === 0) {
        setViewState("dropzone");
        setParseError(
          "Could not detect media formats from the pasted rows. Make sure there is a format/dimensions column."
        );
        return;
      }

      setPlan(nextPlan);
      setLastSanitized(sanitized);
      setHasLoadedPlan(true);
      setShowParseReport(true);
      setActiveTab("formats");
      setViewState("workspace");
    } catch (err) {
      setViewState("dropzone");
      setParseError(
        err instanceof Error ? err.message : "Failed to parse pasted media plan."
      );
    }
  };

  const handleLoadSample = () => {
    clearSampleTimer();
    clearFormatQueryParam();
    setParseError(null);
    setLastSanitized(null);
    setLoaderTitle("Loading sample campaign: Bevero Black Friday 2026...");
    setViewState("loading");
    sampleTimerRef.current = setTimeout(() => {
      sampleTimerRef.current = null;
      setPlan(SAMPLE_CAMPAIGN_PLAN);
      setHasLoadedPlan(true);
      setShowParseReport(false);
      setActiveTab("formats");
      setSelectedFormatId(null);
      setViewState("workspace");
    }, 900);
  };

  const handleRunManualAISmartParse = async () => {
    if (!lastSanitized || isRunningAI) return;
    setIsRunningAI(true);
    try {
      const enhanced = await runAISmartParseOnSanitized(lastSanitized, plan);
      setPlan(enhanced);
    } finally {
      setIsRunningAI(false);
    }
  };

  const handleUpdatePlanMeta = (clientName: string, campaignName: string) => {
    setPlan((prev) => ({
      ...prev,
      clientName: clientName.trim() || prev.clientName,
      campaignName: campaignName.trim() || prev.campaignName,
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleUpdateFormat = (updated: MediaFormatItem) => {
    setPlan((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      formats: prev.formats.map((f) => (f.id === updated.id ? updated : f)),
    }));
  };

  const handleDeleteFormat = (id: string) => {
    setPlan((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      formats: prev.formats.filter((f) => f.id !== id),
    }));
    handleSelectFormat(null);
  };

  const handleAddFormat = () => {
    const newId = `custom-${Date.now().toString(36)}`;
    const newFormat: MediaFormatItem = {
      id: newId,
      publisher: "Custom Publisher",
      formatName: "New Format",
      categoryTag: "Print",
      sectionCategory: "Newsprint & Magazines (Print)",
      width: 210,
      height: 297,
      unit: "mm",
      bleedMm: 3,
      safeMarginMm: 10,
      dimensions: "210 × 297 mm",
      widthRatio: 1,
      heightRatio: 1.41,
      ratioLabel: "1:1.41",
      deadline: "TBD",
      safeZone: "+3 mm bleed / 10 mm text margin",
      fileType: "PDF/X-4 (CMYK 300 dpi)",
      colorProfile: "CoatedFOGRA39.icc",
      specsLabel: "",
      specsUrl: "",
    };

    setPlan((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      formats: [...prev.formats, newFormat],
    }));
    setEditingNewId(newId);
    setSelectedFormatId(newId);
  };

  const earliestDeadlineIso = useMemo(() => {
    const sorted = plan.formats
      .map((f) => f.deadlineIso)
      .filter((d): d is string => Boolean(d && /^\d{4}-\d{2}-\d{2}$/.test(d)))
      .sort();
    return sorted[0];
  }, [plan.formats]);

  const selectedFormat = plan.formats.find((f) => f.id === selectedFormatId) || null;

  const visibleSections = useMemo(
    () =>
      SECTION_DEFINITIONS.map((sec) => ({
        ...sec,
        formats: plan.formats.filter((f) => f.sectionCategory === sec.category),
      })).filter((sec) => sec.formats.length > 0),
    [plan.formats]
  );

  const privacy = plan.parseReport?.privacyReport;
  const strippedCount = privacy?.strippedColumns.length || 0;
  const redactedCount = privacy?.redactedCellsCount || 0;
  const droppedRowsCount = privacy?.droppedFinancialRows || 0;

  return (
    <div className="w-full min-h-screen bg-white text-black font-sans flex flex-col justify-between selection:bg-[#FFADEB] selection:text-[#520037]">
      {/* 1. Header */}
      <div className="w-full px-5 sm:px-[30px] pt-5">
        <CropFrame className="w-full" hideBottom={true}>
          <header className="w-full flex items-center justify-between px-0 py-3 sm:py-4 bg-white">
            <Link
              href="/plan"
              onClick={() => {
                if (hasLoadedPlan) {
                  setSelectedFormatId(null);
                  setViewState("workspace");
                }
              }}
              className="flex items-center gap-2 hover:opacity-80 transition-opacity text-black"
            >
              <span className="text-[28px] sm:text-[30px] font-bold text-black tracking-tight leading-none">
                Finali Plan
              </span>
            </Link>

            <nav className="flex items-center gap-4 text-[11px] font-semibold text-black">
              <Link href="/" className="hover:underline transition-opacity hidden sm:inline">
                Home
              </Link>
              <span className="px-2.5 py-1 bg-[#FFFFA8] text-[#7C705A] font-bold hidden sm:inline">
                Step 1 · Plan
              </span>
              {viewState === "workspace" && (
                <button
                  type="button"
                  onClick={() => {
                    setParseError(null);
                    setViewState("dropzone");
                  }}
                  className="btn-morph flex items-center gap-1.5 px-3.5 py-1.5 text-[11px] font-bold text-black border border-black/[0.15] hover:border-black cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload spreadsheet</span>
                </button>
              )}
            </nav>
          </header>
        </CropFrame>
      </div>

      {/* 2. Main Stage */}
      <main className="w-full px-5 sm:px-[30px] pt-3 pb-6 flex-1 flex flex-col">
        {viewState === "dropzone" && (
          <DropzoneView
            parseMode={parseMode}
            onChangeParseMode={setParseMode}
            onFileSelected={handleFileSelected}
            onTextSubmitted={handleTextSubmitted}
            onLoadSample={handleLoadSample}
            onDownloadSampleExcel={downloadSampleExcelFile}
            errorMessage={parseError}
            hasExistingPlan={hasLoadedPlan}
            onCancelToWorkspace={() => {
              clearSampleTimer();
              setViewState("workspace");
            }}
          />
        )}

        {viewState === "loading" && (
          <div className="w-full py-16 flex items-center justify-center">
            <PreflightLoader title={loaderTitle} />
          </div>
        )}

        {viewState === "workspace" && (
          <div className="w-full flex flex-col lg:flex-row items-start gap-8">
            <PlanSidebar
              clientName={plan.clientName}
              campaignName={plan.campaignName}
              formats={plan.formats}
              selectedFormatId={selectedFormatId}
              onSelectTab={setActiveTab}
              onSelectFormat={handleSelectFormat}
              onSelectCategory={scrollToCategory}
              onAddFormat={handleAddFormat}
              onUpdatePlanMeta={handleUpdatePlanMeta}
              onResetPlan={() => {
                setParseError(null);
                setViewState("dropzone");
              }}
            />

            <div className="flex-1 w-full flex flex-col gap-6 min-w-0">
              {/* Privacy & Parse Report Banner */}
              {plan.parseReport && showParseReport && selectedFormat === null && (
                <div className="w-full bg-[#173537] text-[#84CCEF] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[11px]">
                  <div className="flex items-start gap-2.5">
                    <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#84CCEF]" />
                    <div className="flex flex-col gap-0.5">
                      <span className="font-bold text-white">
                        Parsed {plan.parseReport.parsedCount} formats from{" "}
                        {plan.parseReport.sheetsUsed.length || 1} sheet(s) · Engine:{" "}
                        {plan.parseReport.parseMethod === "ai-hybrid"
                          ? `Hybrid AI (${plan.parseReport.aiModel || "gemini"})`
                          : "Local Parser"}
                      </span>
                      <span className="text-[#84CCEF]/90">
                        Privacy scrubber active: {strippedCount} commercial/cost column(s)
                        {strippedCount > 0
                          ? ` (${privacy?.strippedColumns.slice(0, 4).join(", ")}${
                              strippedCount > 4 ? ", …" : ""
                            })`
                          : ""}
                        , {redactedCount} cell match(es), and {droppedRowsCount} financial summary
                        row(s) stripped locally.
                      </span>
                      {plan.parseReport.aiFallbackReason === "missing_api_key" ? (
                        <span className="text-[#FFFFA8]">
                          Tip: Set GEMINI_API_KEY in .env.local to enable Hybrid AI Smart Parse on
                          unstructured agency spreadsheets.
                        </span>
                      ) : plan.parseReport.aiFallbackReason ? (
                        <span className="text-[#FFFFA8]">
                          AI Smart Parse fallback ({plan.parseReport.aiFallbackReason}) — showing
                          local parser results.
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {lastSanitized && plan.parseReport.parseMethod !== "ai-hybrid" && (
                      <button
                        type="button"
                        onClick={handleRunManualAISmartParse}
                        disabled={isRunningAI}
                        className="px-3 py-1.5 bg-[#84CCEF] text-[#173537] font-bold flex items-center gap-1.5 cursor-pointer hover:bg-white disabled:opacity-50"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{isRunningAI ? "Running AI…" : "Run AI Smart Parse"}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setShowParseReport(false)}
                      className="p-1 text-[#84CCEF]/70 hover:text-white cursor-pointer"
                      aria-label="Dismiss parse report"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* Primary View Switcher Top Bar */}
              {selectedFormat === null && (
                <div className="w-full flex flex-wrap items-center justify-between gap-3 pb-1">
                  <div className="inline-flex flex-wrap p-0.5 bg-black/[0.04] rounded-xs">
                    <button
                      type="button"
                      onClick={() => setActiveTab("formats")}
                      className={`px-3 py-1.5 text-[11px] font-bold transition-all flex items-center gap-1.5 cursor-pointer rounded-xs ${
                        activeTab === "formats"
                          ? "bg-white text-black shadow-xs"
                          : "text-black/60 hover:text-black"
                      }`}
                    >
                      <span>All formats ({plan.formats.length})</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab("scale")}
                      className={`px-3 py-1.5 text-[11px] font-bold transition-all flex items-center gap-1.5 cursor-pointer rounded-xs ${
                        activeTab === "scale"
                          ? "bg-white text-black shadow-xs"
                          : "text-black/60 hover:text-black"
                      }`}
                    >
                      <Ruler className="w-3.5 h-3.5" />
                      <span>Scale view</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab("calendar")}
                      className={`px-3 py-1.5 text-[11px] font-bold transition-all flex items-center gap-1.5 cursor-pointer rounded-xs ${
                        activeTab === "calendar"
                          ? "bg-white text-black shadow-xs"
                          : "text-black/60 hover:text-black"
                      }`}
                    >
                      <CalendarIcon className="w-3.5 h-3.5" />
                      <span>Calendar</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab("table")}
                      className={`px-3 py-1.5 text-[11px] font-bold transition-all flex items-center gap-1.5 cursor-pointer rounded-xs ${
                        activeTab === "table"
                          ? "bg-white text-black shadow-xs"
                          : "text-black/60 hover:text-black"
                      }`}
                    >
                      <TableIcon className="w-3.5 h-3.5" />
                      <span>Spreadsheet</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Active View */}
              {selectedFormat !== null ? (
                <FormatDetailView
                  key={selectedFormat.id}
                  format={selectedFormat}
                  initialEditing={editingNewId === selectedFormat.id}
                  onBack={() => handleSelectFormat(null)}
                  onUpdateFormat={handleUpdateFormat}
                  onDeleteFormat={handleDeleteFormat}
                />
              ) : activeTab === "scale" ? (
                <SpatialScaleView
                  formats={plan.formats}
                  onSelectFormat={handleSelectFormat}
                />
              ) : activeTab === "calendar" ? (
                <PlanCalendarView
                  key={plan.id}
                  formats={plan.formats}
                  onSelectFormat={handleSelectFormat}
                />
              ) : activeTab === "table" ? (
                <PlanSpreadsheetView
                  plan={plan}
                  formats={plan.formats}
                  onSelectFormat={handleSelectFormat}
                />
              ) : visibleSections.length === 0 ? (
                <div className="w-full bg-[#FAFAFA] border border-black/10 p-10 flex flex-col items-center justify-center text-center gap-3">
                  <h3 className="text-[18px] font-bold text-black">No formats in this plan</h3>
                  <p className="text-[12px] text-black/65 max-w-md">
                    Add a custom format card manually or upload a new media spreadsheet.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
                    <button
                      type="button"
                      onClick={handleAddFormat}
                      className="btn-morph bg-black text-white px-4 py-2 text-[11px] font-bold cursor-pointer"
                    >
                      Add format
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setParseError(null);
                        setViewState("dropzone");
                      }}
                      className="btn-morph bg-white text-black border border-black/20 px-4 py-2 text-[11px] font-bold cursor-pointer hover:border-black"
                    >
                      Upload spreadsheet
                    </button>
                  </div>
                </div>
              ) : (
                <div className="w-full flex flex-col gap-8">
                  {visibleSections.map((sec) => (
                    <div
                      key={sec.id}
                      id={sec.id}
                      className={`w-full flex flex-col gap-6 p-5 sm:p-7 md:p-8 ${sec.sectionBg} scroll-mt-6`}
                    >
                      <div className="flex flex-col gap-1 pb-1">
                        <div className="flex items-baseline justify-between gap-4">
                          <h2
                            className={`text-[30px] sm:text-[38px] font-bold ${sec.titleColor} tracking-tight leading-none`}
                          >
                            {sec.title}
                          </h2>
                          <span className={`text-[11px] font-bold ${sec.descColor} shrink-0`}>
                            {sec.formats.length} formats
                          </span>
                        </div>
                        <p className={`text-[12px] font-medium ${sec.descColor}`}>
                          {sec.description}
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3.5 sm:gap-4 items-stretch">
                        {sec.formats.map((format) => (
                          <FormatCardItem
                            key={format.id}
                            format={format}
                            isEarliestDeadline={
                              Boolean(earliestDeadlineIso) &&
                              format.deadlineIso === earliestDeadlineIso
                            }
                            onSelect={handleSelectFormat}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* 3. Footer */}
      <div className="w-full px-5 sm:px-[30px] pb-5">
        <CropFrame className="w-full" hideTop={true}>
          <footer
            id="footer"
            className="w-full bg-[#7C705A] text-[#FFFFA8] px-6 sm:px-10 py-6 flex flex-col sm:flex-row items-center justify-between gap-6 text-[11px] font-semibold"
          >
            <div className="flex items-center gap-3">
              <span className="font-bold text-[11px]">Finali Plan</span>
              <span>(by Aronsson Group AB)</span>
              <span>·</span>
              <span>Stockholm, Sweden</span>
            </div>

            <div className="flex items-center gap-6 text-[#FFFFA8] text-[11px]">
              <Link href="/" className="hover:underline">
                Home
              </Link>
              <button
                type="button"
                onClick={handleLoadSample}
                className="hover:underline cursor-pointer"
              >
                Sample Campaign
              </button>
              <a href="mailto:hello@finali.ai" className="hover:underline">
                Contact
              </a>
            </div>
          </footer>
        </CropFrame>
      </div>
    </div>
  );
}
