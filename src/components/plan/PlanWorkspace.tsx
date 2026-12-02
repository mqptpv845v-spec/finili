"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { LayoutGrid, Ruler, Table2, X } from "lucide-react";
import { CropFrame } from "@/components/CropFrame";
import {
  DeliveryNote,
  GroupedFormatEntry,
  MediaFormatItem,
  MediaPlanDocument,
  PlanEditInfo,
  ProductionStatus,
  groupFormatsByCreative,
  groupFormatsBySize,
  normalizePlanDocument,
} from "@/types/mediaPlan";
import { parseMediaPlanHybrid } from "@/lib/plan/excelParser";
import { SAMPLE_CAMPAIGN_PLAN } from "@/lib/plan/sampleCampaign";
import {
  downloadAllDigitalSvgZip,
  downloadAllIdmlZip,
  downloadDigitalSvgArtboard,
  downloadFormatIdml,
  isDigitalArtboardEligible,
  isIdmlEligible,
} from "@/lib/plan/idmlGenerator";
import { downloadPlanIcs } from "@/lib/plan/calendarExport";
import { DropzoneView } from "@/components/plan/DropzoneView";
import { WorkspaceTopBar } from "@/components/plan/WorkspaceTopBar";
import { PreflightLoader } from "@/components/plan/PreflightLoader";
import { FormatDetailDrawer } from "@/components/plan/FormatDetailDrawer";
import { SpatialScaleView } from "@/components/plan/SpatialScaleView";
import { PlanCardsView } from "@/components/plan/PlanCardsView";
import { PlanSpreadsheetView, type PlanListMode } from "@/components/plan/PlanSpreadsheetView";
import { SharePlanModal } from "@/components/plan/SharePlanModal";
import { PlanSummaryView } from "@/components/plan/PlanSummaryView";
import { PlanDeadlineView, type DeadlineMode } from "@/components/plan/PlanDeadlineView";
import {
  SectionFilterBar,
  matchesSectionFilter,
  type SectionFilter,
} from "@/components/plan/SectionFilterBar";
import { PlanNotesView } from "@/components/plan/PlanNotesView";
import { PlanReview } from "@/components/plan/PlanReview";
import { PlanConflictBanner } from "@/components/plan/PlanConflictBanner";
import { PlanCompareModal, annotatePlanChanges } from "@/components/plan/PlanCompareModal";
import { usePlanSharing } from "@/lib/plan/usePlanSharing";
import {
  formatNeedsAttention,
  keepFormatAsCustom,
  nextProductionStatus,
  planDocumentTitle,
  resolveFormatToStandard,
} from "@/lib/plan/formatHelpers";
import { copyPlanBrief, downloadPlanCsv } from "@/lib/plan/planExport";

const DRAFT_STORAGE_KEY = "finali:draft:v2";
const MIN_LOADER_MS = 5000;

interface PlanWorkspaceProps {
  initialPlan?: MediaPlanDocument;
  sharedPlanId?: string;
  initialEdits?: PlanEditInfo[];
}

function findMatchingFormatId(
  previousFormat: MediaFormatItem | undefined,
  nextFormats: MediaFormatItem[]
): string | null {
  if (!previousFormat) return null;
  const byRowAndName = nextFormats.find(
    (f) =>
      f.sourceRow === previousFormat.sourceRow &&
      f.formatName.trim().toLowerCase() === previousFormat.formatName.trim().toLowerCase()
  );
  if (byRowAndName) return byRowAndName.id;
  const byNameAndPub = nextFormats.find(
    (f) =>
      f.formatName.trim().toLowerCase() === previousFormat.formatName.trim().toLowerCase() &&
      f.publisher.trim().toLowerCase() === previousFormat.publisher.trim().toLowerCase()
  );
  return byNameAndPub?.id ?? null;
}

export function PlanWorkspace({ initialPlan, sharedPlanId, initialEdits }: PlanWorkspaceProps) {
  const [plan, setPlan] = useState<MediaPlanDocument>(() =>
    normalizePlanDocument(initialPlan || SAMPLE_CAMPAIGN_PLAN)
  );
  const [hasLoadedPlan, setHasLoadedPlan] = useState<boolean>(Boolean(initialPlan));
  const [viewState, setViewState] = useState<"dropzone" | "loading" | "workspace">(
    initialPlan ? "workspace" : "dropzone"
  );
  const [activeTab, setActiveTab] = useState<"plan" | "calendar" | "notes">("plan");
  const [planView, setPlanView] = useState<"table" | "cards">("table");
  const [showScale, setShowScale] = useState(false);
  const [deadlineMode, setDeadlineMode] = useState<DeadlineMode>("calendar");
  const [sectionFilter, setSectionFilter] = useState<SectionFilter>("all");
  const [listMode, setListMode] = useState<PlanListMode>("all");
  const [selectedFormatId, setSelectedFormatId] = useState<string | null>(null);
  const [editingNewId, setEditingNewId] = useState<string | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [loaderProgress, setLoaderProgress] = useState<number | undefined>(undefined);
  const [isReviewing, setIsReviewing] = useState<boolean>(false);

  // Background refinement & revision comparison state
  const [refiningFormats, setRefiningFormats] = useState<string | null>(null);
  const [pendingAiPlan, setPendingAiPlan] = useState<MediaPlanDocument | null>(null);
  const [pendingExcelRevision, setPendingExcelRevision] = useState<{
    previous: MediaPlanDocument;
    next: MediaPlanDocument;
  } | null>(null);

  const importRunIdRef = useRef(0);
  const isRefiningRef = useRef(false);
  const userEditedDuringImportRef = useRef(false);
  const selectedFormatIdRef = useRef<string | null>(selectedFormatId);

  const [briefCopied, setBriefCopied] = useState(false);

  const {
    shareId,
    setShareId,
    setEditToken,
    hasUnsavedChanges,
    setHasUnsavedChanges,
    isShareModalOpen,
    setIsShareModalOpen,
    isSavingShare,
    shareStorageMode,
    shareError,
    copiedPublicLink,
    edits,
    conflict,
    isCompareOpen,
    setIsCompareOpen,
    editorName,
    updateEditorName,
    remoteVersion,
    canEdit,
    lastEdit,
    lastEditLabel,
    lastEditFull,
    showLastEdit,
    handleCreateOrOpenShare,
    handleSaveLatestChanges,
    handleReloadRemote,
    handleKeepMine,
    handleCopyPublicLink,
    editToken,
  } = usePlanSharing({
    sharedPlanId,
    initialEdits,
    plan,
    setPlan,
  });

  // Saved local draft preview
  const [savedDraftMeta, setSavedDraftMeta] = useState<{
    clientName: string;
    campaignName: string;
    count: number;
  } | null>(null);

  useEffect(() => {
    selectedFormatIdRef.current = selectedFormatId;
  }, [selectedFormatId]);

  const clearFormatQueryParam = () => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (url.searchParams.has("format")) {
      url.searchParams.delete("format");
      window.history.replaceState({}, "", url.pathname + (url.search ? url.search : ""));
    }
  };

  // Initial URL & localStorage hydration
  useEffect(() => {
    if (typeof window === "undefined") return;
    let cancelled = false;
    const url = new URL(window.location.href);
    const params = url.searchParams;

    queueMicrotask(() => {
      if (cancelled) return;
      if (!sharedPlanId) {
        if (params.get("demo") === "1") {
          setPlan(SAMPLE_CAMPAIGN_PLAN);
          setHasLoadedPlan(true);
          setViewState("workspace");
        } else {
          try {
            const rawDraft = window.localStorage.getItem(DRAFT_STORAGE_KEY);
            if (rawDraft) {
              const parsedDraft = JSON.parse(rawDraft) as MediaPlanDocument;
              if (parsedDraft && Array.isArray(parsedDraft.formats) && parsedDraft.formats.length > 0) {
                setSavedDraftMeta({
                  clientName: parsedDraft.clientName,
                  campaignName: parsedDraft.campaignName,
                  count: parsedDraft.formats.length,
                });
              }
            }
          } catch {
            // Ignore invalid draft
          }
        }
      }

      const fmtParam = params.get("format");
      if (fmtParam) {
        setSelectedFormatId(fmtParam);
      }
    });

    const handlePopState = () => {
      const p = new URLSearchParams(window.location.search);
      setSelectedFormatId(p.get("format") || null);
    };
    window.addEventListener("popstate", handlePopState);
    return () => {
      cancelled = true;
      window.removeEventListener("popstate", handlePopState);
    };
  }, [sharedPlanId]);

  // Auto-save unsaved local draft on /plan
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (sharedPlanId || !hasLoadedPlan || plan.formats.length === 0) return;
    try {
      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(plan));
    } catch {
      // Ignore storage quota errors
    }
  }, [plan, hasLoadedPlan, sharedPlanId]);

  const handleResumeDraft = () => {
    if (typeof window === "undefined") return;
    try {
      const rawDraft = window.localStorage.getItem(DRAFT_STORAGE_KEY);
      if (!rawDraft) return;
      const parsedDraft = JSON.parse(rawDraft) as MediaPlanDocument;
      if (parsedDraft && Array.isArray(parsedDraft.formats) && parsedDraft.formats.length > 0) {
        setPlan(normalizePlanDocument(parsedDraft));
        setHasLoadedPlan(true);
        setViewState("workspace");
      }
    } catch {
      // Ignore corrupt draft
    }
  };

  const handleSelectFormat = useCallback((id: string | null) => {
    setEditingNewId(null);
    if (id !== null) {
      setSelectedFormatId(id);
      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        url.searchParams.set("format", id);
        window.history.pushState({ formatId: id }, "", url.toString());
      }
    } else {
      setSelectedFormatId(null);
      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        url.searchParams.delete("format");
        window.history.pushState({}, "", url.pathname + (url.search ? url.search : ""));
      }
    }
  }, []);

  const applyNewLoadedPlan = (nextPlan: MediaPlanDocument) => {
    if (sharedPlanId) {
      setPlan((prev) => ({
        ...nextPlan,
        id: sharedPlanId,
        version: prev.version,
      }));
      setHasUnsavedChanges(true);
    } else {
      setPlan(nextPlan);
      setShareId(null);
      setEditToken(null);
      setHasUnsavedChanges(false);
    }
    setHasLoadedPlan(true);
    setActiveTab("plan");
    setShowScale(false);
    setSectionFilter("all");
    setListMode("all");
    setIsReviewing(false);
    setViewState("workspace");
  };

  // Show a plan that is already parsed while spec matching finishes if load exceeds MIN_LOADER_MS.
  const showProvisionalPlan = (partial: MediaPlanDocument) => {
    isRefiningRef.current = true;
    setPlan(partial);
    setHasLoadedPlan(true);
    setShareId(null);
    setEditToken(null);
    setHasUnsavedChanges(false);
    setIsReviewing(false);
    setViewState("workspace");
    setRefiningFormats(`${partial.formats.length} formats found`);
  };

  const runHybridImport = async (
    input: { file: File } | { text: string; sourceName: string },
    displayLabel: string
  ) => {
    clearFormatQueryParam();
    const runId = ++importRunIdRef.current;
    const startedAt = Date.now();

    setParseError(null);
    setLoaderProgress(8);
    setViewState("loading");
    setSelectedFormatId(null);
    setRefiningFormats(null);
    setPendingAiPlan(null);
    setPendingExcelRevision(null);
    isRefiningRef.current = false;
    userEditedDuringImportRef.current = false;

    const hadExistingPlan = hasLoadedPlan;
    const isRevisingSharedPlan = Boolean(sharedPlanId);
    let provisionalShown = false;
    let latestPartialPlan: MediaPlanDocument | null = null;
    let latestReportedProgress = 8;

    const smoothTimer = window.setInterval(() => {
      if (runId !== importRunIdRef.current || provisionalShown) return;
      const ratio = Math.min(1, (Date.now() - startedAt) / MIN_LOADER_MS);
      const eased = 8 + Math.round((1 - Math.pow(1 - ratio, 2)) * 88);
      setLoaderProgress((prev) =>
        Math.max(prev ?? 0, Math.min(96, Math.max(eased, latestReportedProgress)))
      );
    }, 80);

    const provisionalTimeout = window.setTimeout(() => {
      if (runId !== importRunIdRef.current || provisionalShown || isRevisingSharedPlan) return;
      if (latestPartialPlan) {
        provisionalShown = true;
        window.clearInterval(smoothTimer);
        showProvisionalPlan(latestPartialPlan);
      }
    }, MIN_LOADER_MS);

    try {
      const { plan: nextPlan } = await parseMediaPlanHybrid({
        ...input,
        mode: "hybrid",
        onProgress: (update) => {
          if (runId !== importRunIdRef.current) return;
          if (typeof update.progress === "number") {
            latestReportedProgress = Math.min(96, update.progress);
          }
          if (update.partialPlan) {
            latestPartialPlan = update.partialPlan;
            if (
              !provisionalShown &&
              !isRevisingSharedPlan &&
              Date.now() - startedAt >= MIN_LOADER_MS
            ) {
              provisionalShown = true;
              window.clearInterval(smoothTimer);
              showProvisionalPlan(update.partialPlan);
            }
          }
        },
      });

      window.clearTimeout(provisionalTimeout);
      if (runId !== importRunIdRef.current) return;

      if (!provisionalShown) {
        const remaining = MIN_LOADER_MS - (Date.now() - startedAt);
        if (remaining > 0) {
          await new Promise((resolve) => window.setTimeout(resolve, remaining));
        }
        if (runId !== importRunIdRef.current) return;
        window.clearInterval(smoothTimer);
        setLoaderProgress(100);
        await new Promise((resolve) => window.setTimeout(resolve, 180));
        if (runId !== importRunIdRef.current) return;
      } else {
        window.clearInterval(smoothTimer);
      }

      if (nextPlan.formats.length === 0) {
        isRefiningRef.current = false;
        setRefiningFormats(null);
        setViewState(hadExistingPlan ? "workspace" : "dropzone");
        setParseError(
          `We couldn't find any media formats in ${displayLabel}. Make sure it includes format names, publishers, or dimensions.`
        );
        return;
      }

      isRefiningRef.current = false;
      setRefiningFormats(null);

      if (isRevisingSharedPlan) {
        // Only compare revisions inside shared /p/[id] links so updating a campaign preserves statuses.
        setPendingExcelRevision({ previous: plan, next: nextPlan });
        setViewState("workspace");
        return;
      }

      if (provisionalShown) {
        if (userEditedDuringImportRef.current) {
          setPendingAiPlan(nextPlan);
          setViewState("workspace");
          return;
        }

        const openId = selectedFormatIdRef.current;
        setPlan((prev) => {
          const prevOpen = openId ? prev.formats.find((f) => f.id === openId) : undefined;
          const nextOpenId = findMatchingFormatId(prevOpen, nextPlan.formats);
          if (openId && nextOpenId !== openId) {
            setSelectedFormatId(nextOpenId);
          }
          return { ...nextPlan, id: prev.id, version: prev.version };
        });
        setHasUnsavedChanges(false);
        setViewState("workspace");
      } else {
        applyNewLoadedPlan(nextPlan);
      }
    } catch (err) {
      window.clearTimeout(provisionalTimeout);
      window.clearInterval(smoothTimer);
      if (runId !== importRunIdRef.current) return;

      isRefiningRef.current = false;
      setRefiningFormats(null);
      if (provisionalShown) {
        setParseError(
          "Couldn't check publisher specs this time. Your plan is loaded and editable, so you can keep working."
        );
        return;
      }
      setViewState(hadExistingPlan ? "workspace" : "dropzone");
      setParseError(err instanceof Error ? err.message : "Failed to read spreadsheet data.");
    }
  };

  const handleFileSelected = async (file: File) => {
    await runHybridImport({ file }, `"${file.name}"`);
  };

  const handleTextPasted = async (rawText: string) => {
    await runHybridImport(
      { text: rawText, sourceName: "Pasted Media Plan" },
      "the pasted rows"
    );
  };

  const mutatePlan = (updater: (prev: MediaPlanDocument) => MediaPlanDocument) => {
    if (isRefiningRef.current) {
      userEditedDuringImportRef.current = true;
    }
    setPlan((prev) => updater(prev));
    if (shareId) setHasUnsavedChanges(true);
  };

  const handleDeliveryNotesChange = (notes: DeliveryNote[]) => {
    if (!canEdit) return;
    mutatePlan((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      deliveryNotes: notes,
    }));
  };

  const handleSaveMeta = (nextClient: string, nextCampaign: string) => {
    if (!canEdit) return;
    mutatePlan((prev) => ({
      ...prev,
      clientName: nextClient.trim() || prev.clientName,
      campaignName: nextCampaign.trim() || prev.campaignName,
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleUpdateFormat = (updated: MediaFormatItem) => {
    if (!canEdit) return;
    mutatePlan((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      formats: prev.formats.map((f) => (f.id === updated.id ? updated : f)),
    }));
  };

  const handleCycleStatus = (id: string) => {
    if (!canEdit) return;
    mutatePlan((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      formats: prev.formats.map((f) =>
        f.id === id ? { ...f, status: nextProductionStatus(f.status) } : f
      ),
    }));
  };

  const handleBulkUpdate = (
    ids: string[],
    patch: { deadlineIso?: string; deadline?: string; status?: ProductionStatus }
  ) => {
    if (!canEdit || ids.length === 0) return;
    const idSet = new Set(ids);
    mutatePlan((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      formats: prev.formats.map((f) => {
        if (!idSet.has(f.id)) return f;
        return {
          ...f,
          ...(patch.deadlineIso !== undefined
            ? {
                deadlineIso: patch.deadlineIso,
                deadline: patch.deadline || patch.deadlineIso,
                deadlinePrecision: "day" as const,
              }
            : {}),
          ...(patch.status !== undefined ? { status: patch.status } : {}),
        };
      }),
    }));
  };

  const handleBulkDelete = (ids: string[]) => {
    if (!canEdit || ids.length === 0) return;
    const idSet = new Set(ids);
    mutatePlan((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      formats: prev.formats.filter((f) => !idSet.has(f.id)),
    }));
    if (selectedFormatId && idSet.has(selectedFormatId)) {
      handleSelectFormat(null);
    }
  };

  const handleDeleteFormat = (id: string) => {
    if (!canEdit) return;
    mutatePlan((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      formats: prev.formats.filter((f) => f.id !== id),
    }));
    handleSelectFormat(null);
  };

  const handleReplaceWithFormats = (id: string, replacements: MediaFormatItem[]) => {
    if (!canEdit || replacements.length === 0) return;
    mutatePlan((prev) => {
      const idx = prev.formats.findIndex((f) => f.id === id);
      if (idx === -1) return prev;
      const nextFormats = [
        ...prev.formats.slice(0, idx),
        ...replacements,
        ...prev.formats.slice(idx + 1),
      ];
      return {
        ...prev,
        updatedAt: new Date().toISOString(),
        formats: nextFormats,
      };
    });
    handleSelectFormat(replacements[0].id);
  };

  const handleAddFormat = () => {
    if (!canEdit) return;
    const newId = `custom-${Date.now().toString(36)}`;
    const newFormat: MediaFormatItem = {
      id: newId,
      publisher: "Publisher",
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
      deadlinePrecision: "tbd",
      safeZone: "+3 mm bleed / 10 mm text margin",
      fileType: "PDF/X-4 (CMYK 300 dpi)",
      colorProfile: "CoatedFOGRA39.icc",
      specsLabel: "",
      specsUrl: "",
    };

    mutatePlan((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      formats: [...prev.formats, newFormat],
    }));
    setEditingNewId(newId);
    handleSelectFormat(newId);
  };

  const handleCopyBrief = async () => {
    const ok = await copyPlanBrief(plan);
    if (!ok) return;
    setBriefCopied(true);
    window.setTimeout(() => setBriefCopied(false), 2000);
  };

  const changedCount = useMemo(
    () => plan.formats.filter((f) => Boolean(f.changeFlag)).length,
    [plan.formats]
  );

  const handleClearChangeFlags = () => {
    if (!canEdit) return;
    mutatePlan((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      formats: prev.formats.map((f) =>
        f.changeFlag ? { ...f, changeFlag: undefined } : f
      ),
    }));
  };

  const singleEntries = useMemo<GroupedFormatEntry[]>(
    () =>
      plan.formats.map((f) => ({
        master: f,
        items: [f],
        earliestDeadlineIso: f.deadlineIso,
        earliestDeadline: f.deadline,
      })),
    [plan.formats]
  );

  const visibleFormats = useMemo(
    () =>
      sectionFilter === "all"
        ? plan.formats
        : plan.formats.filter((f) => matchesSectionFilter(f, sectionFilter)),
    [plan.formats, sectionFilter]
  );

  const visibleSizeGroups = useMemo(() => groupFormatsBySize(visibleFormats), [visibleFormats]);
  const hasCreativeGroups = useMemo(
    () => groupFormatsByCreative(plan.formats).creativeGroups.length > 0,
    [plan.formats]
  );
  const visibleCreativeGrouping = useMemo(
    () => groupFormatsByCreative(visibleFormats),
    [visibleFormats]
  );
  const effectiveListMode: PlanListMode =
    listMode === "creative" && !hasCreativeGroups ? "all" : listMode;

  const datedCount = useMemo(
    () =>
      plan.formats.filter((f) => f.deadlineIso && /^\d{4}-\d{2}-\d{2}$/.test(f.deadlineIso))
        .length,
    [plan.formats]
  );

  // In "Unique sizes" the drawer also lists every placement that shares the size.
  const selectedEntry = useMemo(() => {
    if (!selectedFormatId || listMode !== "unique") return null;
    return visibleSizeGroups.find((e) => e.items.some((i) => i.id === selectedFormatId)) ?? null;
  }, [selectedFormatId, listMode, visibleSizeGroups]);

  const selectedFormat = useMemo(() => {
    if (!selectedFormatId) return null;
    return plan.formats.find((f) => f.id === selectedFormatId) || null;
  }, [plan.formats, selectedFormatId]);

  const uniqueIdmlCount = useMemo(
    () => groupFormatsBySize(plan.formats.filter(isIdmlEligible)).length,
    [plan.formats]
  );

  const uniqueDigitalCount = useMemo(
    () => groupFormatsBySize(plan.formats.filter(isDigitalArtboardEligible)).length,
    [plan.formats]
  );

  const hasScaleEligibleFormats = useMemo(
    () => plan.formats.some((f) => f.width > 0 && f.height > 0),
    [plan.formats]
  );

  const handlePrintSummary = () => {
    const previousTitle = document.title;
    document.title = planDocumentTitle(plan.clientName, plan.campaignName);
    let restored = false;
    const restore = () => {
      if (restored) return;
      restored = true;
      document.title = previousTitle;
      window.removeEventListener("afterprint", restore);
    };
    window.addEventListener("afterprint", restore);
    window.print();
    window.setTimeout(restore, 1500);
  };

  return (
    <div className="w-full min-h-screen bg-white text-[#191A1C] font-sans flex flex-col justify-between selection:bg-[#FFFFA8] selection:text-[#191A1C]">
      {/* 1. Minimal Header */}
      <div className="w-full px-5 sm:px-8 pt-5">
        <CropFrame className="w-full" hideBottom={true}>
          <header className="w-full flex items-center justify-between py-3 sm:py-4 bg-white gap-4">
            <div className="flex items-center gap-3">
              <Link
                href="/"
                className="flex items-center gap-2 hover:opacity-80 transition-opacity"
              >
                <Image
                  src="/logotype.svg"
                  alt="Finali"
                  width={84}
                  height={30}
                  priority
                  className="h-5 sm:h-6 w-auto"
                />
              </Link>
              <span className="text-[11px] font-semibold px-2 py-0.5 bg-[#84CCEF]/35 text-[#173537]">
                Plan
              </span>
            </div>

            <div className="flex items-center gap-3">
              {sharedPlanId && !canEdit ? (
                <Link
                  href="/plan"
                  className="btn-morph px-4 py-2 bg-[#191A1C] text-white text-[12px] font-semibold hover:bg-black"
                >
                  Create your own plan →
                </Link>
              ) : (
                <>
                  {viewState === "workspace" && (
                    <button
                      type="button"
                      onClick={() => {
                        setParseError(null);
                        setViewState("dropzone");
                      }}
                      className="px-3.5 py-2 text-[12px] font-semibold text-[#191A1C] border border-black/15 hover:border-black cursor-pointer"
                    >
                      {sharedPlanId ? "Update Excel" : "New upload"}
                    </button>
                  )}
                </>
              )}
            </div>
          </header>
        </CropFrame>
      </div>

      {/* 2. Main Stage */}
      <main className="w-full px-5 sm:px-8 pt-3 pb-10 flex-1 flex flex-col max-w-[1440px] mx-auto">
        {viewState === "dropzone" && (
          <DropzoneView
            onFileSelected={handleFileSelected}
            onTextPasted={handleTextPasted}
            errorMessage={parseError}
            hasExistingPlan={hasLoadedPlan}
            onCancelToWorkspace={() => setViewState("workspace")}
            savedDraftMeta={savedDraftMeta}
            onResumeDraft={handleResumeDraft}
          />
        )}

        {viewState === "loading" && (
          <div className="w-full flex-1 flex items-center justify-center py-16">
            <PreflightLoader title="Preparing your plan" progress={loaderProgress} />
          </div>
        )}

        {viewState === "workspace" && (
          <div className="w-full flex flex-col gap-5 pt-2">
            {/* Sticky Single Workspace Top Bar */}
            <WorkspaceTopBar
              clientName={plan.clientName}
              campaignName={plan.campaignName}
              version={plan.version}
              canEdit={canEdit}
              shareId={shareId}
              hasUnsavedChanges={hasUnsavedChanges}
              conflict={conflict}
              showLastEdit={showLastEdit}
              lastEditLabel={lastEditLabel}
              lastEditFull={lastEditFull}
              activeTab={activeTab}
              isReviewing={isReviewing}
              uniqueIdmlCount={uniqueIdmlCount}
              uniqueDigitalCount={uniqueDigitalCount}
              datedCount={datedCount}
              briefCopied={briefCopied}
              copiedPublicLink={copiedPublicLink}
              onSaveMeta={handleSaveMeta}
              onOpenShareModal={() => setIsShareModalOpen(true)}
              onSelectTab={(tab) => {
                setActiveTab(tab);
                setIsReviewing(false);
              }}
              onDownloadIdml={() => downloadAllIdmlZip(plan)}
              onDownloadDigitalZip={() => downloadAllDigitalSvgZip(plan)}
              onPrintSummary={handlePrintSummary}
              onCopyBrief={handleCopyBrief}
              onDownloadCsv={() => downloadPlanCsv(plan)}
              onDownloadIcs={() => downloadPlanIcs(plan)}
              onCreateOrOpenShare={handleCreateOrOpenShare}
              onCopyPublicLink={handleCopyPublicLink}
            />

            {/* The plan is on screen while spec matching finishes */}
            {refiningFormats && viewState === "workspace" && (
              <div
                role="status"
                className="flex flex-wrap items-center gap-2.5 bg-[#F7F7F7] border border-black/[0.08] px-4 py-2.5"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#191A1C] animate-pulse" />
                <p className="text-[12px] text-[#191A1C]/75">
                  <span className="font-semibold text-[#191A1C]">{refiningFormats}</span> from your
                  file. Checking sizes against publisher specs — you can start reading now.
                </p>
              </div>
            )}

            {/* User edited locally while publisher spec check finished */}
            {pendingAiPlan && viewState === "workspace" && (
              <div className="flex flex-wrap items-center justify-between gap-3 bg-[#84CCEF]/20 border border-[#173537]/25 px-4 py-2.5 text-[12px]">
                <span className="text-[#173537]">
                  <strong className="font-semibold">Publisher spec check finished.</strong> You
                  edited the draft while it ran — replace with checked specs or keep your edits?
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPendingAiPlan(null)}
                    className="px-3 py-1 bg-white border border-black/15 font-semibold text-[#191A1C] cursor-pointer"
                  >
                    Keep my edits
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPlan((prev) => ({
                        ...pendingAiPlan,
                        id: prev.id,
                        version: prev.version,
                      }));
                      setPendingAiPlan(null);
                    }}
                    className="px-3 py-1 bg-[#173537] text-[#84CCEF] font-semibold cursor-pointer"
                  >
                    Apply checked specs
                  </button>
                </div>
              </div>
            )}

            {parseError && viewState === "workspace" && (
              <div className="bg-[#FFADEB]/25 border border-[#520037]/25 text-[#520037] px-4 py-2.5 text-[12px] flex items-center justify-between gap-3">
                <span>{parseError}</span>
                <button
                  type="button"
                  onClick={() => setParseError(null)}
                  className="p-1 cursor-pointer"
                  aria-label="Dismiss warning"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Someone else saved this plan while it was open here */}
            {conflict && viewState === "workspace" && (
              <PlanConflictBanner
                conflict={conflict}
                localFormatCount={plan.formats.length}
                isSaving={isSavingShare}
                onReloadRemote={handleReloadRemote}
                onKeepMine={handleKeepMine}
                onCompare={() => setIsCompareOpen(true)}
              />
            )}

            {/* Excel revision change highlights banner */}
            {changedCount > 0 && viewState === "workspace" && !isReviewing && (
              <div className="flex flex-wrap items-center justify-between gap-3 bg-[#FFFFA8]/45 border border-[#7C705A]/30 px-4 py-2 text-[12px]">
                <span className="text-[#4A4232]">
                  <strong className="font-semibold text-[#191A1C]">{changedCount}</strong>{" "}
                  {changedCount === 1 ? "format" : "formats"} highlighted as New or Updated from the
                  latest Excel import.
                </span>
                {canEdit && (
                  <button
                    type="button"
                    onClick={handleClearChangeFlags}
                    className="font-semibold text-[#191A1C] underline underline-offset-4 cursor-pointer"
                  >
                    Clear highlights
                  </button>
                )}
              </div>
            )}

            {/* Channel filter + View switches */}
            {activeTab === "plan" && !isReviewing && (
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                {showScale ? (
                  <p className="text-[12px] text-[#191A1C]/65">
                    Side-by-side size comparison across channels
                  </p>
                ) : (
                  <SectionFilterBar
                    formats={plan.formats}
                    value={sectionFilter}
                    onChange={setSectionFilter}
                  />
                )}

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {/* All placements vs By creative vs Unique sizes */}
                  {!showScale && (
                    <div className="flex p-0.5 bg-[#F7F7F7] border border-black/[0.06]">
                      {(
                        [
                          { id: "all", label: "All placements" },
                          ...(hasCreativeGroups
                            ? [{ id: "creative", label: "By creative" } as const]
                            : []),
                          { id: "unique", label: "Unique sizes" },
                        ] as const
                      ).map((option) => (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => setListMode(option.id)}
                          aria-pressed={effectiveListMode === option.id}
                          className={`px-3 py-1.5 text-[12px] font-semibold cursor-pointer ${
                            effectiveListMode === option.id
                              ? "bg-white text-[#191A1C]"
                              : "text-[#191A1C]/60 hover:text-[#191A1C]"
                          }`}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* List vs Cards */}
                  <div className="flex p-0.5 bg-[#F7F7F7] border border-black/[0.06]">
                    <button
                      type="button"
                      onClick={() => {
                        setShowScale(false);
                        setPlanView("table");
                      }}
                      aria-pressed={!showScale && planView === "table"}
                      className={`px-2.5 py-1.5 text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                        !showScale && planView === "table"
                          ? "bg-white text-[#191A1C]"
                          : "text-[#191A1C]/60 hover:text-[#191A1C]"
                      }`}
                    >
                      <Table2 className="w-3.5 h-3.5" />
                      <span>List</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowScale(false);
                        setPlanView("cards");
                      }}
                      aria-pressed={!showScale && planView === "cards"}
                      className={`px-2.5 py-1.5 text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                        !showScale && planView === "cards"
                          ? "bg-white text-[#191A1C]"
                          : "text-[#191A1C]/60 hover:text-[#191A1C]"
                      }`}
                    >
                      <LayoutGrid className="w-3.5 h-3.5" />
                      <span>Cards</span>
                    </button>
                  </div>

                  {/* Quiet secondary scale comparison */}
                  {hasScaleEligibleFormats && (
                    <button
                      type="button"
                      onClick={() => setShowScale((v) => !v)}
                      aria-pressed={showScale}
                      title="Compare formats side by side at physical scale"
                      className={`px-2.5 py-1.5 text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                        showScale
                          ? "bg-[#191A1C]/10 text-[#191A1C] font-semibold"
                          : "text-[#191A1C]/50 hover:text-[#191A1C]"
                      }`}
                    >
                      <Ruler className="w-3 h-3" />
                      <span>Compare scale</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Active Workspace View */}
            {isReviewing ? (
              <PlanReview
                plan={plan}
                entries={singleEntries}
                canEdit={canEdit}
                onOpenFormat={(id) => handleSelectFormat(id)}
                onSnapToStandard={(fmt) => handleUpdateFormat(resolveFormatToStandard(fmt))}
                onKeepCustom={(fmt) => handleUpdateFormat(keepFormatAsCustom(fmt))}
                onSnapAllToStandard={() => {
                  const ids = new Set(
                    plan.formats.filter((f) => f.anomaly && formatNeedsAttention(f)).map((f) => f.id)
                  );
                  mutatePlan((prev) => ({
                    ...prev,
                    updatedAt: new Date().toISOString(),
                    formats: prev.formats.map((f) =>
                      ids.has(f.id) ? resolveFormatToStandard(f) : f
                    ),
                  }));
                }}
                onKeepAllCustom={() => {
                  mutatePlan((prev) => ({
                    ...prev,
                    updatedAt: new Date().toISOString(),
                    formats: prev.formats.map((f) => keepFormatAsCustom(f)),
                  }));
                }}
                onBackToCards={() => setIsReviewing(false)}
              />
            ) : activeTab === "notes" ? (
              <PlanNotesView
                notes={plan.deliveryNotes ?? []}
                canEdit={canEdit}
                onChange={handleDeliveryNotesChange}
              />
            ) : activeTab === "calendar" ? (
              <PlanDeadlineView
                formats={plan.formats}
                mode={deadlineMode}
                onModeChange={setDeadlineMode}
                onSelectFormat={handleSelectFormat}
                onDownloadIcs={() => downloadPlanIcs(plan)}
              />
            ) : showScale ? (
              <SpatialScaleView formats={plan.formats} onSelectFormat={handleSelectFormat} />
            ) : planView === "table" ? (
              <PlanSpreadsheetView
                formats={visibleFormats}
                sizeGroups={visibleSizeGroups}
                creativeGrouping={visibleCreativeGrouping}
                mode={effectiveListMode}
                canEdit={canEdit}
                onSelectFormat={handleSelectFormat}
                onDownloadTemplate={(fmt) =>
                  downloadFormatIdml(fmt, {
                    clientName: plan.clientName,
                    campaignName: plan.campaignName,
                  })
                }
                onDownloadDigital={downloadDigitalSvgArtboard}
                onCycleStatus={handleCycleStatus}
                onBulkUpdate={handleBulkUpdate}
                onBulkDelete={handleBulkDelete}
                onAddFormat={handleAddFormat}
              />
            ) : (
              <PlanCardsView
                formats={visibleFormats}
                sizeGroups={visibleSizeGroups}
                creativeGrouping={visibleCreativeGrouping}
                mode={effectiveListMode}
                canEdit={canEdit}
                onSelectFormat={handleSelectFormat}
                onDownloadIdml={(fmt) =>
                  downloadFormatIdml(fmt, {
                    clientName: plan.clientName,
                    campaignName: plan.campaignName,
                  })
                }
                onDownloadDigital={downloadDigitalSvgArtboard}
                onCycleStatus={handleCycleStatus}
                onAddFormat={handleAddFormat}
              />
            )}

            {/* Only visible when printing: Export → Plan summary, or the browser's own print */}
            <div data-print="plan-summary" className="hidden">
              <PlanSummaryView plan={plan} isSharedView={Boolean(sharedPlanId)} />
            </div>
          </div>
        )}
      </main>

      {/* 3. Calm Footer (with viral loop on shared links) */}
      <div className="w-full px-5 sm:px-8 pb-5">
        <CropFrame className="w-full" hideTop={true}>
          <footer className="w-full bg-[#F7F7F7] text-[#191A1C]/75 px-5 sm:px-8 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-[12px]">
            {sharedPlanId ? (
              <Link
                href="/plan"
                className="font-semibold text-[#191A1C] hover:underline underline-offset-4"
              >
                Made with Finali Plan — turn messy Excel media plans into visual format cards &amp;
                ready-to-build templates for free →
              </Link>
            ) : (
              <span>
                <strong className="font-bold text-[#191A1C]">Finali Plan</strong>
              </span>
            )}

            <div className="flex items-center gap-5 text-[12px] font-medium">
              <Link href="/" className="hover:text-[#191A1C] hover:underline">
                Home
              </Link>
              <Link href="/products/plan" className="hover:text-[#191A1C] hover:underline">
                About Finali Plan
              </Link>
              <a href="mailto:hello@finali.ai" className="hover:text-[#191A1C] hover:underline">
                Contact
              </a>
            </div>
          </footer>
        </CropFrame>
      </div>

      {/* Drawers & Modals */}
      <FormatDetailDrawer
        key={selectedFormat?.id || "closed"}
        format={selectedFormat}
        groupedItems={selectedEntry && selectedEntry.items.length > 1 ? selectedEntry.items : undefined}
        clientName={plan.clientName}
        campaignName={plan.campaignName}
        canEdit={canEdit}
        initialEditing={Boolean(selectedFormat && editingNewId === selectedFormat.id)}
        onClose={() => handleSelectFormat(null)}
        onUpdateFormat={handleUpdateFormat}
        onDeleteFormat={handleDeleteFormat}
        onReplaceWithFormats={handleReplaceWithFormats}
      />

      <SharePlanModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        shareId={shareId}
        editToken={editToken}
        hasUnsavedChanges={hasUnsavedChanges}
        isSaving={isSavingShare}
        storageMode={shareStorageMode}
        errorMessage={shareError}
        onSaveLatestChanges={handleSaveLatestChanges}
        lastEdit={lastEdit}
        edits={edits}
        currentVersion={plan.version}
        remoteVersion={conflict?.remotePlan.version ?? remoteVersion}
        editorName={editorName}
        onEditorNameChange={updateEditorName}
      />

      {isCompareOpen && conflict && (
        <PlanCompareModal
          remotePlan={conflict.remotePlan}
          localPlan={plan}
          isSaving={isSavingShare}
          onClose={() => setIsCompareOpen(false)}
          onLoadRemote={handleReloadRemote}
          onKeepLocal={handleKeepMine}
        />
      )}

      {pendingExcelRevision && (
        <PlanCompareModal
          remotePlan={pendingExcelRevision.next}
          localPlan={pendingExcelRevision.previous}
          isSaving={false}
          title="New Excel vs current plan"
          subtitle="Review what changed before updating. Existing production statuses on matching formats are preserved."
          remoteLabel="New Excel"
          localLabel="Current plan"
          addedHeading="Added in new Excel"
          removedHeading="Removed from plan"
          changedHeading="Updated in new Excel"
          loadRemoteLabel="Apply new Excel & highlight changes"
          keepLocalLabel="Keep current plan"
          onClose={() => setPendingExcelRevision(null)}
          onKeepLocal={() => setPendingExcelRevision(null)}
          onLoadRemote={() => {
            const annotated = annotatePlanChanges(
              pendingExcelRevision.previous,
              pendingExcelRevision.next
            );
            setPlan((prev) => ({
              ...annotated,
              id: prev.id,
              version: prev.version,
            }));
            setHasUnsavedChanges(Boolean(shareId));
            setPendingExcelRevision(null);
            setActiveTab("plan");
            setIsReviewing(false);
          }}
        />
      )}
    </div>
  );
}
