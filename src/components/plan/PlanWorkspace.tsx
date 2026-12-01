"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { LayoutGrid, Ruler, Search, Table2, X } from "lucide-react";
import { CropFrame } from "@/components/CropFrame";
import {
  DeliveryNote,
  GroupedFormatEntry,
  MediaFormatItem,
  MediaPlanDocument,
  PlanEditInfo,
  ProductionStatus,
  SanitizedWorkbookPayload,
  groupFormatsBySize,
  normalizePlanDocument,
} from "@/types/mediaPlan";
import { parseMediaPlanHybrid } from "@/lib/plan/excelParser";
import {
  SAMPLE_CAMPAIGN_PLAN,
  downloadSampleExcelFile,
} from "@/lib/plan/sampleCampaign";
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
import { ExportMenu } from "@/components/plan/ExportMenu";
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
import { ImportFeedback } from "@/components/plan/ImportFeedback";
import { SanitizedPreviewModal } from "@/components/plan/SanitizedPreviewModal";
import { PlanConflictBanner, type PlanConflict } from "@/components/plan/PlanConflictBanner";
import { PlanCompareModal, annotatePlanChanges } from "@/components/plan/PlanCompareModal";
import {
  describeLastEdit,
  detectEditSource,
  formatAbsoluteWhen,
  latestEdit,
  readEditorName,
  saveEditorName,
} from "@/lib/plan/changeTracking";
import {
  formatNeedsAttention,
  keepFormatAsCustom,
  nextProductionStatus,
  planDocumentTitle,
  resolveFormatToStandard,
} from "@/lib/plan/formatHelpers";
import { copyPlanBrief, downloadPlanCsv } from "@/lib/plan/planExport";

const DRAFT_STORAGE_KEY = "finali:draft:v2";
const editKeyStorageKey = (id: string) => `finali:editKey:${id}`;

interface PlanWorkspaceProps {
  initialPlan?: MediaPlanDocument;
  sharedPlanId?: string;
  initialEdits?: PlanEditInfo[];
}

type QuickFilter = "none" | "attention" | "undated" | "todo";

/** How often an open shared editor link checks whether someone else saved. */
const REMOTE_REFRESH_MS = 20_000;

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
  const [planView, setPlanView] = useState<"cards" | "table">("cards");
  const [showScale, setShowScale] = useState(false);
  const [deadlineMode, setDeadlineMode] = useState<DeadlineMode>("calendar");
  const [sectionFilter, setSectionFilter] = useState<SectionFilter>("all");
  const [listMode, setListMode] = useState<PlanListMode>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [quickFilter, setQuickFilter] = useState<QuickFilter>("none");
  const [selectedFormatId, setSelectedFormatId] = useState<string | null>(null);
  const [editingNewId, setEditingNewId] = useState<string | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [loaderProgress, setLoaderProgress] = useState<number | undefined>(undefined);
  const [isReviewing, setIsReviewing] = useState<boolean>(false);
  const [showImportFeedback, setShowImportFeedback] = useState<boolean>(false);

  // Privacy & import states
  const [localOnlyMode, setLocalOnlyMode] = useState<boolean>(false);
  const [lastSanitized, setLastSanitized] = useState<SanitizedWorkbookPayload | null>(null);
  const [isPrivacyModalOpen, setIsPrivacyModalOpen] = useState<boolean>(false);
  const [refiningFormats, setRefiningFormats] = useState<string | null>(null);
  const [pendingAiPlan, setPendingAiPlan] = useState<MediaPlanDocument | null>(null);
  const [pendingExcelRevision, setPendingExcelRevision] = useState<{
    previous: MediaPlanDocument;
    next: MediaPlanDocument;
  } | null>(null);

  const isRefiningRef = useRef(false);
  const userEditedDuringImportRef = useRef(false);
  const selectedFormatIdRef = useRef<string | null>(selectedFormatId);

  // Meta editing
  const [isEditingMeta, setIsEditingMeta] = useState(false);
  const [draftClient, setDraftClient] = useState(plan.clientName);
  const [draftCampaign, setDraftCampaign] = useState(plan.campaignName);

  // Sharing & Persistence
  const [shareId, setShareId] = useState<string | null>(sharedPlanId || null);
  const [editToken, setEditToken] = useState<string | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isSavingShare, setIsSavingShare] = useState(false);
  const [shareStorageMode, setShareStorageMode] = useState<"vercel-blob" | "local-fs" | null>(null);
  const [shareError, setShareError] = useState<string | null>(null);
  const [copiedPublicLink, setCopiedPublicLink] = useState(false);
  const [briefCopied, setBriefCopied] = useState(false);

  // Change tracking & conflict detection
  const [edits, setEdits] = useState<PlanEditInfo[]>(initialEdits ?? []);
  const [conflict, setConflict] = useState<PlanConflict | null>(null);
  const [isCompareOpen, setIsCompareOpen] = useState(false);
  const [editorName, setEditorName] = useState("");
  const [clockTick, setClockTick] = useState(0);
  const [remoteVersion, setRemoteVersion] = useState<number | null>(null);
  const planVersionRef = useRef(plan.version);

  // Saved local draft preview
  const [savedDraftMeta, setSavedDraftMeta] = useState<{
    clientName: string;
    campaignName: string;
    count: number;
  } | null>(null);

  const canEdit = !sharedPlanId || Boolean(editToken);

  useEffect(() => {
    planVersionRef.current = plan.version;
  }, [plan.version]);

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
    const url = new URL(window.location.href);
    const params = url.searchParams;

    if (sharedPlanId) {
      const keyParam = params.get("key");
      if (keyParam) {
        try {
          window.localStorage.setItem(editKeyStorageKey(sharedPlanId), keyParam);
        } catch {
          // Ignore storage quota errors
        }
        setEditToken(keyParam);
        params.delete("key");
        window.history.replaceState({}, "", url.pathname + (url.search ? url.search : ""));
      } else {
        try {
          const storedKey = window.localStorage.getItem(editKeyStorageKey(sharedPlanId));
          if (storedKey) setEditToken(storedKey);
        } catch {
          // Ignore storage read errors
        }
      }
    } else {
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

    const handlePopState = () => {
      const p = new URLSearchParams(window.location.search);
      setSelectedFormatId(p.get("format") || null);
    };
    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, [sharedPlanId]);

  // Remember what this browser calls itself, so saves can be attributed.
  useEffect(() => {
    setEditorName(readEditorName());
    setClockTick((n) => n + 1);
  }, []);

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

  // Keep "2 min ago" honest without a server round-trip.
  useEffect(() => {
    const timer = window.setInterval(() => setClockTick((n) => n + 1), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  // Watch the shared link for saves made elsewhere while this editor is open.
  useEffect(() => {
    if (!sharedPlanId) return;
    let cancelled = false;

    const checkRemote = async () => {
      try {
        const res = await fetch(`/api/plans/${sharedPlanId}`, { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { plan?: MediaPlanDocument; edits?: PlanEditInfo[] };
        const theirs = data.plan;
        if (cancelled || !theirs) return;

        if (Array.isArray(data.edits)) setEdits(data.edits);
        if (theirs.version > planVersionRef.current) {
          setRemoteVersion(theirs.version);
          setConflict({
            remotePlan: normalizePlanDocument(theirs),
            remoteEdit: latestEdit(data.edits),
            localVersion: planVersionRef.current,
          });
        }
      } catch {
        // Offline or transient — try again next tick.
      }
    };

    const timer = window.setInterval(checkRemote, REMOTE_REFRESH_MS);
    void checkRemote();
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [sharedPlanId]);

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

  const handleTrySample = () => {
    clearFormatQueryParam();
    setParseError(null);
    setLastSanitized(null);
    setPendingAiPlan(null);
    setPendingExcelRevision(null);
    setPlan(normalizePlanDocument(SAMPLE_CAMPAIGN_PLAN));
    setShareId(null);
    setEditToken(null);
    setHasUnsavedChanges(false);
    setHasLoadedPlan(true);
    setActiveTab("plan");
    setShowScale(false);
    setShowImportFeedback(false);
    setIsReviewing(false);
    setViewState("workspace");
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
    setSearchQuery("");
    setQuickFilter("none");
    setShowImportFeedback(true);
    setIsReviewing(false);
    setViewState("workspace");
  };

  // Show a plan that is already parsed while the AI result finishes.
  const showProvisionalPlan = (partial: MediaPlanDocument) => {
    isRefiningRef.current = true;
    setPlan(partial);
    setHasLoadedPlan(true);
    setShareId(null);
    setEditToken(null);
    setHasUnsavedChanges(false);
    setShowImportFeedback(false);
    setIsReviewing(false);
    setViewState("workspace");
    setRefiningFormats(`${partial.formats.length} formats found`);
  };

  const handleFileSelected = async (file: File) => {
    clearFormatQueryParam();
    setParseError(null);
    setLoaderProgress(8);
    setViewState("loading");
    setSelectedFormatId(null);
    setRefiningFormats(null);
    setPendingAiPlan(null);
    setPendingExcelRevision(null);
    isRefiningRef.current = false;
    userEditedDuringImportRef.current = false;

    const wasUpdatingExisting = hasLoadedPlan;
    let provisionalShown = false;

    try {
      const { plan: nextPlan, sanitized } = await parseMediaPlanHybrid({
        file,
        mode: localOnlyMode ? "local" : "hybrid",
        onProgress: (update) => {
          if (typeof update.progress === "number") setLoaderProgress(update.progress);
          if (update.partialPlan && !provisionalShown && !wasUpdatingExisting) {
            provisionalShown = true;
            showProvisionalPlan(update.partialPlan);
          }
        },
      });

      setLastSanitized(sanitized);

      if (nextPlan.formats.length === 0) {
        isRefiningRef.current = false;
        setRefiningFormats(null);
        setViewState(wasUpdatingExisting ? "workspace" : "dropzone");
        setParseError(
          `We couldn't find any media formats in "${file.name}". Make sure the file includes format names, publishers, or dimensions.`
        );
        return;
      }

      isRefiningRef.current = false;
      setRefiningFormats(null);

      if (wasUpdatingExisting) {
        // Show the diff modal so revising a plan highlights changes and preserves production status.
        setPendingExcelRevision({ previous: plan, next: nextPlan });
        setViewState("workspace");
        return;
      }

      if (provisionalShown) {
        setShowImportFeedback(true);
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
      isRefiningRef.current = false;
      setRefiningFormats(null);
      if (provisionalShown) {
        setShowImportFeedback(true);
        setParseError(
          "Couldn't check publisher specs this time. Your plan is loaded and editable, so you can keep working."
        );
        return;
      }
      setViewState(wasUpdatingExisting ? "workspace" : "dropzone");
      setParseError(err instanceof Error ? err.message : "Failed to read spreadsheet file.");
    }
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

  const handleSaveMeta = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!canEdit) return;
    mutatePlan((prev) => ({
      ...prev,
      clientName: draftClient.trim() || prev.clientName,
      campaignName: draftCampaign.trim() || prev.campaignName,
      updatedAt: new Date().toISOString(),
    }));
    setIsEditingMeta(false);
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

  const handleCreateOrOpenShare = async () => {
    setShareError(null);
    setIsShareModalOpen(true);

    if (shareId) {
      if (hasUnsavedChanges && editToken) {
        await handleSaveLatestChanges();
      }
      return;
    }

    setIsSavingShare(true);
    try {
      const res = await fetch("/api/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });

      const data = (await res.json()) as {
        id?: string;
        editToken?: string;
        storageMode?: "vercel-blob" | "local-fs";
        plan?: MediaPlanDocument;
        error?: string;
      };

      if (!res.ok || !data.id || !data.editToken || !data.plan) {
        setShareError(data.error || "Could not create share link.");
        return;
      }

      try {
        window.localStorage.setItem(editKeyStorageKey(data.id), data.editToken);
      } catch {
        // Ignore storage errors
      }

      setShareId(data.id);
      setEditToken(data.editToken);
      setShareStorageMode(data.storageMode || null);
      setPlan(data.plan);
      setHasUnsavedChanges(false);
    } catch {
      setShareError("Network error while creating share link.");
    } finally {
      setIsSavingShare(false);
    }
  };

  const handleSaveLatestChanges = async (options?: { force?: boolean }) => {
    if (!shareId || !editToken) return;
    setShareError(null);
    setIsSavingShare(true);
    try {
      const res = await fetch(`/api/plans/${shareId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-plan-edit-token": editToken,
        },
        body: JSON.stringify({
          clientName: plan.clientName,
          campaignName: plan.campaignName,
          sourceFileName: plan.sourceFileName,
          parseReport: plan.parseReport,
          formats: plan.formats,
          deliveryNotes: plan.deliveryNotes,
          ...(options?.force ? {} : { expectedVersion: plan.version }),
          editor: editorName || readEditorName() || undefined,
          source: detectEditSource(),
        }),
      });

      const data = (await res.json()) as {
        plan?: MediaPlanDocument;
        edits?: PlanEditInfo[];
        error?: string;
        conflict?: boolean;
      };

      if (res.status === 409 && data.conflict && data.plan) {
        const theirEdit = latestEdit(data.edits);
        setConflict({
          remotePlan: normalizePlanDocument(data.plan),
          remoteEdit: theirEdit,
          localVersion: plan.version,
        });
        setRemoteVersion(data.plan.version);
        if (Array.isArray(data.edits)) setEdits(data.edits);
        setShareError(null);
        return;
      }

      if (!res.ok || !data.plan) {
        setShareError(data.error || "Failed to save updates.");
        return;
      }

      setPlan(data.plan);
      if (Array.isArray(data.edits)) setEdits(data.edits);
      setRemoteVersion(null);
      setConflict(null);
      setIsCompareOpen(false);
      setHasUnsavedChanges(false);
    } catch {
      setShareError("Network error while saving updates.");
    } finally {
      setIsSavingShare(false);
    }
  };

  const handleReloadRemote = () => {
    if (!conflict) return;
    const localEdited = hasUnsavedChanges;
    if (
      localEdited &&
      typeof window !== "undefined" &&
      !window.confirm(
        "Load the latest saved version? Your unsaved changes in this browser will be replaced."
      )
    ) {
      return;
    }
    setPlan(conflict.remotePlan);
    if (conflict.remoteEdit) {
      setEdits((prev) =>
        prev.some((e) => e.version === conflict.remoteEdit?.version)
          ? prev
          : [...prev, conflict.remoteEdit!]
      );
    }
    setConflict(null);
    setIsCompareOpen(false);
    setRemoteVersion(null);
    setHasUnsavedChanges(false);
    setShareError(null);
  };

  const handleKeepMine = async () => {
    await handleSaveLatestChanges({ force: true });
  };

  // clockTick forces a refresh of "2 min ago" every half minute.
  const lastEdit = latestEdit(edits);
  const lastEditLabel = useMemo(() => {
    void clockTick;
    return lastEdit ? describeLastEdit(lastEdit) : "";
  }, [lastEdit, clockTick]);
  const lastEditFull = lastEdit
    ? `${lastEdit.editor ? `${lastEdit.editor} · ` : ""}${formatAbsoluteWhen(lastEdit.at)} · version v${lastEdit.version}`
    : "";
  const showLastEdit = Boolean(shareId && lastEdit);

  const handleCopyPublicLink = () => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.delete("key");
    navigator.clipboard?.writeText?.(url.toString());
    setCopiedPublicLink(true);
    setTimeout(() => setCopiedPublicLink(false), 1800);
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

  const attentionCount = useMemo(
    () => plan.formats.filter(formatNeedsAttention).length,
    [plan.formats]
  );

  const undatedCount = useMemo(
    () =>
      plan.formats.filter(
        (f) => !f.deadlineIso || !/^\d{4}-\d{2}-\d{2}$/.test(f.deadlineIso)
      ).length,
    [plan.formats]
  );

  const readyOrDeliveredCount = useMemo(
    () =>
      plan.formats.filter((f) => f.status === "ready" || f.status === "delivered").length,
    [plan.formats]
  );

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

  const visibleFormats = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return plan.formats.filter((f) => {
      if (sectionFilter !== "all" && !matchesSectionFilter(f, sectionFilter)) return false;
      if (quickFilter === "attention" && !formatNeedsAttention(f)) return false;
      if (
        quickFilter === "undated" &&
        f.deadlineIso &&
        /^\d{4}-\d{2}-\d{2}$/.test(f.deadlineIso)
      ) {
        return false;
      }
      if (
        quickFilter === "todo" &&
        (f.status === "ready" || f.status === "delivered")
      ) {
        return false;
      }
      if (q) {
        const hay = [
          f.formatName,
          f.publisher,
          f.dimensions,
          f.bookingNumber,
          f.deliveryCode,
          f.campaignPeriod,
          f.notes,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [plan.formats, sectionFilter, quickFilter, searchQuery]);

  const allSizeGroups = useMemo(() => groupFormatsBySize(plan.formats), [plan.formats]);
  const visibleSizeGroups = useMemo(() => groupFormatsBySize(visibleFormats), [visibleFormats]);

  const firstDeadline = useMemo(() => {
    const dated = plan.formats
      .filter((f) => f.deadlineIso && /^\d{4}-\d{2}-\d{2}$/.test(f.deadlineIso))
      .sort((a, b) => (a.deadlineIso || "").localeCompare(b.deadlineIso || ""));
    return dated[0]?.deadline || null;
  }, [plan.formats]);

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

  const isFiltered =
    sectionFilter !== "all" || quickFilter !== "none" || searchQuery.trim().length > 0;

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
    <div className="w-full min-h-screen bg-white text-[#191A1C] font-sans flex flex-col justify-between selection:bg-[#FFFE7D] selection:text-[#191A1C]">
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
                      {hasLoadedPlan ? "Update Excel" : "New upload"}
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
            errorMessage={parseError}
            hasExistingPlan={hasLoadedPlan}
            onCancelToWorkspace={() => setViewState("workspace")}
            savedDraftMeta={savedDraftMeta}
            onResumeDraft={handleResumeDraft}
            onTrySample={handleTrySample}
            onDownloadSample={downloadSampleExcelFile}
            localOnly={localOnlyMode}
            onLocalOnlyChange={setLocalOnlyMode}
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
            <div className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-black/[0.08] py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              {/* Left: Client & Campaign Lockup */}
              <div className="min-w-0 flex items-center gap-3">
                {isEditingMeta && canEdit ? (
                  <form onSubmit={handleSaveMeta} className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={draftClient}
                      onChange={(e) => setDraftClient(e.target.value)}
                      placeholder="Client"
                      autoFocus
                      className="px-2.5 py-1 text-[13px] font-bold bg-[#F7F7F7] border border-black/25 focus:border-black focus:outline-none w-36"
                    />
                    <input
                      type="text"
                      value={draftCampaign}
                      onChange={(e) => setDraftCampaign(e.target.value)}
                      placeholder="Campaign"
                      className="px-2.5 py-1 text-[13px] font-medium bg-[#F7F7F7] border border-black/25 focus:border-black focus:outline-none w-48"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1 bg-[#191A1C] text-white text-[11px] font-bold cursor-pointer"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditingMeta(false)}
                      className="px-2 py-1 text-[11px] font-semibold text-black/60 hover:text-black cursor-pointer"
                    >
                      Cancel
                    </button>
                  </form>
                ) : (
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="min-w-0">
                      <h1 className="text-[20px] sm:text-[22px] font-bold text-[#191A1C] tracking-tight leading-none truncate">
                        {canEdit ? (
                          <button
                            type="button"
                            onClick={() => {
                              setDraftClient(plan.clientName);
                              setDraftCampaign(plan.campaignName);
                              setIsEditingMeta(true);
                            }}
                            className="max-w-full truncate text-left underline-offset-4 decoration-1 hover:underline cursor-pointer"
                            title="Rename client and campaign"
                          >
                            {plan.clientName}
                          </button>
                        ) : (
                          plan.clientName
                        )}
                      </h1>
                      <div className="flex items-center gap-2 mt-1 text-[12px] text-[#191A1C]/65">
                        <span className="truncate">{plan.campaignName}</span>
                        {shareId && (
                          <span
                            className="text-[10px] font-bold px-1.5 py-0.5 bg-[#F7F7F7] border border-black/10 text-[#191A1C] shrink-0"
                            title={
                              conflict
                                ? `Saved on the link: v${conflict.remotePlan.version}. You are editing v${plan.version}.`
                                : "Saved version of this shared plan"
                            }
                          >
                            v{plan.version}
                            {conflict ? ` · saved v${conflict.remotePlan.version}` : ""}
                          </span>
                        )}
                        {shareId && hasUnsavedChanges && (
                          <span className="text-[10.5px] font-semibold px-1.5 py-0.5 bg-[#FFFFA8] text-[#4A4232] shrink-0">
                            Unsaved edits
                          </span>
                        )}
                        {showLastEdit && (
                          <button
                            type="button"
                            onClick={() => setIsShareModalOpen(true)}
                            className="hidden md:inline-flex items-center gap-1 text-[11px] text-[#191A1C]/60 hover:text-[#191A1C] cursor-pointer shrink-0"
                            title={lastEditFull || undefined}
                          >
                            <span className="w-1 h-1 bg-[#191A1C]/40 shrink-0" aria-hidden="true" />
                            <span className="truncate max-w-[22ch]">{lastEditLabel}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Center: Plan / Calendar / Notes */}
              <div className="flex self-start lg:self-auto p-0.5 bg-[#F7F7F7] border border-black/[0.06]">
                {(
                  [
                    { id: "plan", label: "Plan" },
                    { id: "calendar", label: "Calendar" },
                    { id: "notes", label: "Notes" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.id);
                      setIsReviewing(false);
                    }}
                    aria-pressed={activeTab === tab.id && !isReviewing}
                    className={`px-3 py-1.5 text-[12px] font-semibold cursor-pointer ${
                      activeTab === tab.id && !isReviewing
                        ? "bg-white text-[#191A1C]"
                        : "text-[#191A1C]/60 hover:text-[#191A1C]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Right: Export and Share */}
              <div className="flex items-center gap-2">
                <ExportMenu
                  idmlCount={uniqueIdmlCount}
                  digitalCount={uniqueDigitalCount}
                  datedCount={datedCount}
                  onDownloadIdml={() => downloadAllIdmlZip(plan)}
                  onDownloadDigitalZip={() => downloadAllDigitalSvgZip(plan)}
                  onPrintSummary={handlePrintSummary}
                  onCopyBrief={handleCopyBrief}
                  briefCopied={briefCopied}
                  onDownloadCsv={() => downloadPlanCsv(plan)}
                  onDownloadIcs={() => downloadPlanIcs(plan)}
                />

                {canEdit ? (
                  <button
                    type="button"
                    onClick={handleCreateOrOpenShare}
                    className="btn-morph px-5 py-2 bg-[#191A1C] text-white text-[12px] font-semibold hover:bg-black cursor-pointer"
                  >
                    {shareId && hasUnsavedChanges ? "Save & share" : "Share link"}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleCopyPublicLink}
                    className="btn-morph px-5 py-2 bg-[#191A1C] text-white text-[12px] font-semibold hover:bg-black cursor-pointer"
                  >
                    {copiedPublicLink ? "Link copied" : "Copy link"}
                  </button>
                )}
              </div>
            </div>

            {/* The plan is on screen, the agents are still checking specs */}
            {refiningFormats && viewState === "workspace" && (
              <div
                role="status"
                className="flex flex-wrap items-center gap-2.5 bg-[#F7F7F7] border border-black/[0.08] px-4 py-2.5"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#191A1C] animate-pulse" />
                <p className="text-[12px] text-[#191A1C]/75">
                  <span className="font-semibold text-[#191A1C]">{refiningFormats}</span> from your
                  file. Still checking sizes against publisher specs — you can start reading now.
                </p>
              </div>
            )}

            {/* User edited locally while AI finished in background */}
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

            {/* Import feedback (shown once, right after a spreadsheet is read) */}
            {showImportFeedback && viewState === "workspace" && !isReviewing && (
              <ImportFeedback
                plan={plan}
                onDismiss={() => setShowImportFeedback(false)}
                onInspectSanitized={lastSanitized ? () => setIsPrivacyModalOpen(true) : undefined}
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

            {/* Summary sentence + View switches */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[12px] text-[#191A1C]/65">
                <span className="font-semibold text-[#191A1C]">
                  {plan.formats.length} {plan.formats.length === 1 ? "placement" : "placements"}
                </span>
                {" · "}
                <span className="font-semibold text-[#191A1C]">
                  {allSizeGroups.length} unique {allSizeGroups.length === 1 ? "size" : "sizes"}
                </span>
                {firstDeadline && (
                  <>
                    {" · First deadline "}
                    <span className="font-semibold text-[#191A1C]">{firstDeadline}</span>
                  </>
                )}
                {readyOrDeliveredCount > 0 && (
                  <>
                    {" · "}
                    <span className="font-semibold text-[#191A1C]">
                      {readyOrDeliveredCount}/{plan.formats.length} ready
                    </span>
                  </>
                )}
                {attentionCount > 0 && (
                  <>
                    {" · "}
                    <button
                      type="button"
                      onClick={() => {
                        setShowImportFeedback(false);
                        setIsReviewing(true);
                      }}
                      className="font-semibold text-[#191A1C] underline underline-offset-4 decoration-1 cursor-pointer"
                    >
                      {attentionCount} {attentionCount === 1 ? "needs" : "need"} a check
                    </button>
                  </>
                )}
              </p>

              {activeTab === "plan" && !isReviewing && (
                <div className="flex flex-wrap items-center gap-2">
                  {/* All placements vs Unique sizes */}
                  {!showScale && (
                    <div className="flex p-0.5 bg-[#F7F7F7] border border-black/[0.06]">
                      {(
                        [
                          { id: "all", label: "All placements" },
                          { id: "unique", label: "Unique sizes" },
                        ] as const
                      ).map((option) => (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => setListMode(option.id)}
                          aria-pressed={listMode === option.id}
                          className={`px-3 py-1.5 text-[12px] font-semibold cursor-pointer ${
                            listMode === option.id
                              ? "bg-white text-[#191A1C]"
                              : "text-[#191A1C]/60 hover:text-[#191A1C]"
                          }`}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Format Cards vs Table */}
                  <div className="flex p-0.5 bg-[#F7F7F7] border border-black/[0.06]">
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
                      <span>Table</span>
                    </button>
                  </div>

                  {/* Quiet secondary scale comparison */}
                  {hasScaleEligibleFormats && (
                    <button
                      type="button"
                      onClick={() => setShowScale((v) => !v)}
                      aria-pressed={showScale}
                      title="Compare formats side by side at physical scale"
                      className={`px-2.5 py-1.5 text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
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
              )}
            </div>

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
            ) : (
              <div className="flex flex-col gap-3.5">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <SectionFilterBar
                    formats={plan.formats}
                    value={sectionFilter}
                    onChange={setSectionFilter}
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-[#191A1C]/40 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search format, publisher, booking…"
                        aria-label="Search formats"
                        className="pl-8 pr-3 py-1.5 text-[12px] bg-[#F7F7F7] border border-black/[0.08] focus:bg-white focus:border-black/30 focus:outline-none w-56 sm:w-64"
                      />
                    </div>

                    {attentionCount > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setQuickFilter((f) => (f === "attention" ? "none" : "attention"))
                        }
                        className={`px-2.5 py-1.5 text-[11.5px] font-semibold cursor-pointer border ${
                          quickFilter === "attention"
                            ? "bg-[#FFFFA8] text-[#191A1C] border-[#7C705A]/45"
                            : "bg-white text-[#191A1C]/70 border-black/10 hover:border-black/30"
                        }`}
                      >
                        Needs check ({attentionCount})
                      </button>
                    )}

                    {undatedCount > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setQuickFilter((f) => (f === "undated" ? "none" : "undated"))
                        }
                        className={`px-2.5 py-1.5 text-[11.5px] font-semibold cursor-pointer border ${
                          quickFilter === "undated"
                            ? "bg-[#191A1C] text-white border-[#191A1C]"
                            : "bg-white text-[#191A1C]/70 border-black/10 hover:border-black/30"
                        }`}
                      >
                        No deadline ({undatedCount})
                      </button>
                    )}

                    {readyOrDeliveredCount > 0 &&
                      readyOrDeliveredCount < plan.formats.length && (
                        <button
                          type="button"
                          onClick={() => setQuickFilter((f) => (f === "todo" ? "none" : "todo"))}
                          className={`px-2.5 py-1.5 text-[11.5px] font-semibold cursor-pointer border ${
                            quickFilter === "todo"
                              ? "bg-[#191A1C] text-white border-[#191A1C]"
                              : "bg-white text-[#191A1C]/70 border-black/10 hover:border-black/30"
                          }`}
                        >
                          Remaining ({plan.formats.length - readyOrDeliveredCount})
                        </button>
                      )}
                  </div>
                </div>

                {isFiltered && (
                  <div className="flex items-center gap-2 text-[11.5px] text-[#191A1C]/65">
                    <span>
                      Showing <strong className="text-[#191A1C]">{visibleFormats.length}</strong> of{" "}
                      {plan.formats.length} placements
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSectionFilter("all");
                        setSearchQuery("");
                        setQuickFilter("none");
                      }}
                      className="font-semibold text-[#191A1C] underline cursor-pointer"
                    >
                      Clear filters
                    </button>
                  </div>
                )}

                {planView === "cards" ? (
                  <PlanCardsView
                    formats={visibleFormats}
                    sizeGroups={visibleSizeGroups}
                    mode={listMode}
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
                ) : (
                  <PlanSpreadsheetView
                    formats={visibleFormats}
                    sizeGroups={visibleSizeGroups}
                    mode={listMode}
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
                )}
              </div>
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

            <div className="flex items-center gap-5 text-[11.5px] font-medium">
              <Link href="/" className="hover:text-[#191A1C] hover:underline">
                Home
              </Link>
              <Link href="/products/check" className="hover:text-[#191A1C] hover:underline">
                Finali Check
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
        onEditorNameChange={(name) => {
          setEditorName(name);
          saveEditorName(name);
        }}
      />

      <SanitizedPreviewModal
        isOpen={isPrivacyModalOpen}
        onClose={() => setIsPrivacyModalOpen(false)}
        sanitized={lastSanitized}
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
            setShowImportFeedback(true);
            setPendingExcelRevision(null);
            setActiveTab("plan");
            setIsReviewing(false);
          }}
        />
      )}
    </div>
  );
}
