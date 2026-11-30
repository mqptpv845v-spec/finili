"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Ruler } from "lucide-react";
import { CropFrame } from "@/components/CropFrame";
import {
  DeliveryNote,
  GroupedFormatEntry,
  MediaFormatItem,
  MediaPlanDocument,
  PlanEditInfo,
  groupFormatsByCreative,
  groupFormatsBySize,
  normalizePlanDocument,
} from "@/types/mediaPlan";
import { parseMediaPlanHybrid } from "@/lib/plan/excelParser";
import { SAMPLE_CAMPAIGN_PLAN } from "@/lib/plan/sampleCampaign";
import {
  downloadAllIdmlZip,
  downloadFormatIdml,
  isIdmlEligible,
} from "@/lib/plan/idmlGenerator";
import { downloadPlanIcs } from "@/lib/plan/calendarExport";
import { DropzoneView } from "@/components/plan/DropzoneView";
import { ExportMenu } from "@/components/plan/ExportMenu";
import { PreflightLoader } from "@/components/plan/PreflightLoader";
import { FormatDetailDrawer } from "@/components/plan/FormatDetailDrawer";
import { SpatialScaleView } from "@/components/plan/SpatialScaleView";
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
import { PlanConflictBanner, type PlanConflict } from "@/components/plan/PlanConflictBanner";
import { PlanCompareModal } from "@/components/plan/PlanCompareModal";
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
  planDocumentTitle,
  resolveFormatToStandard,
} from "@/lib/plan/formatHelpers";
import { downloadPlanCsv } from "@/lib/plan/planExport";

const DRAFT_STORAGE_KEY = "finali:draft:v2";
const editKeyStorageKey = (id: string) => `finali:editKey:${id}`;

interface PlanWorkspaceProps {
  initialPlan?: MediaPlanDocument;
  sharedPlanId?: string;
  initialEdits?: PlanEditInfo[];
}

/** How often an open shared editor link checks whether someone else saved. */
const REMOTE_REFRESH_MS = 20_000;

export function PlanWorkspace({ initialPlan, sharedPlanId, initialEdits }: PlanWorkspaceProps) {
  const [plan, setPlan] = useState<MediaPlanDocument>(() =>
    normalizePlanDocument(initialPlan || SAMPLE_CAMPAIGN_PLAN)
  );
  const [hasLoadedPlan, setHasLoadedPlan] = useState<boolean>(Boolean(initialPlan));
  const [viewState, setViewState] = useState<"dropzone" | "loading" | "workspace">(
    initialPlan ? "workspace" : "dropzone"
  );
  const [activeTab, setActiveTab] = useState<"plan" | "calendar" | "notes">("plan");
  const [showScale, setShowScale] = useState(false);
  const [deadlineMode, setDeadlineMode] = useState<DeadlineMode>("calendar");
  const [sectionFilter, setSectionFilter] = useState<SectionFilter>("all");
  const [listMode, setListMode] = useState<PlanListMode>("all");
  const [selectedFormatId, setSelectedFormatId] = useState<string | null>(null);
  const [editingNewId, setEditingNewId] = useState<string | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [loaderProgress, setLoaderProgress] = useState<number | undefined>(undefined);
  const [isReviewing, setIsReviewing] = useState<boolean>(false);
  const [showImportFeedback, setShowImportFeedback] = useState<boolean>(false);
  // Set while the agents are still reading publisher specs for a plan that is
  // already on screen, so the workspace can open before the AI is finished.
  const [refiningFormats, setRefiningFormats] = useState<string | null>(null);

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

  // Change tracking & conflict detection
  const [edits, setEdits] = useState<PlanEditInfo[]>(initialEdits ?? []);
  const [conflict, setConflict] = useState<PlanConflict | null>(null);
  const [isCompareOpen, setIsCompareOpen] = useState(false);
  const [editorName, setEditorName] = useState("");
  const [clockTick, setClockTick] = useState(0);
  const [remoteVersion, setRemoteVersion] = useState<number | null>(null);
  const pendingRemoteRef = useRef<PlanConflict | null>(null);

  // Saved local draft preview
  const [savedDraftMeta, setSavedDraftMeta] = useState<{
    clientName: string;
    campaignName: string;
    count: number;
  } | null>(null);

  const canEdit = !sharedPlanId || Boolean(editToken);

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
        setPlan((current) => {
          if (theirs.version <= current.version) return current;
          // Someone saved after this editor loaded. Do not swap data underneath
          // an in-progress edit — hold their version until they choose.
          const theirEdit = latestEdit(data.edits);
          // Deferred via a flag set from the updater below to keep this pure.
          pendingRemoteRef.current = {
            remotePlan: theirs,
            remoteEdit: theirEdit,
            localVersion: current.version,
          };
          return current;
        });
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

  // Turn a detected remote version into a visible conflict banner.
  useEffect(() => {
    const pending = pendingRemoteRef.current;
    if (!pending) return;
    pendingRemoteRef.current = null;
    if (pending.remotePlan.version <= plan.version) return;
    setConflict((prev) =>
      prev
        ? { ...prev, remotePlan: pending.remotePlan, remoteEdit: pending.remoteEdit }
        : pending
    );
  }, [plan.version]);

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

  const handleSelectFormat = useCallback(
    (id: string | null) => {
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
    },
    []
  );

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
    setShowImportFeedback(true);
    setIsReviewing(false);
    setViewState("workspace");
  };

  // Show a plan that is already parsed but will be replaced by the AI result,
  // without resetting the tab, the scroll position or anything the user did.
  const showProvisionalPlan = (partial: MediaPlanDocument) => {
    setPlan(partial);
    setHasLoadedPlan(true);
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
    let provisionalShown = false;

    try {
      const { plan: nextPlan } = await parseMediaPlanHybrid({
        file,
        mode: "hybrid",
        onProgress: (update) => {
          if (typeof update.progress === "number") setLoaderProgress(update.progress);
          if (update.partialPlan && !provisionalShown) {
            provisionalShown = true;
            showProvisionalPlan(update.partialPlan);
          }
        },
      });

      if (nextPlan.formats.length === 0) {
        setRefiningFormats(null);
        setViewState("dropzone");
        setParseError(
          `We couldn't find any media formats in "${file.name}". Make sure the file includes format names, publishers, or dimensions.`
        );
        return;
      }

      setRefiningFormats(null);
      if (provisionalShown) {
        // Keep the tab the user is looking at; only swap the data.
        setPlan((prev) => ({ ...nextPlan, id: prev.id, version: prev.version }));
        setHasUnsavedChanges(false);
        setViewState("workspace");
      } else {
        applyNewLoadedPlan(nextPlan);
      }
    } catch (err) {
      setRefiningFormats(null);
      if (provisionalShown) {
        // Local formats are already on screen and usable; say so instead of
        // dumping the user back to the dropzone.
        setParseError(
          "Couldn't check publisher specs this time. Your plan is loaded and editable, so you can keep working."
        );
        return;
      }
      setViewState("dropzone");
      setParseError(err instanceof Error ? err.message : "Failed to read spreadsheet file.");
    }
  };

  const mutatePlan = (updater: (prev: MediaPlanDocument) => MediaPlanDocument) => {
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
          // Optimistic concurrency: tell the server which version we edited.
          // Skipped when the user explicitly says "keep mine".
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
          remotePlan: data.plan,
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
      setEdits((prev) => (prev.some((e) => e.version === conflict.remoteEdit?.version) ? prev : [...prev, conflict.remoteEdit!]));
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

  const attentionCount = useMemo(
    () =>
      plan.formats.filter(
        (f) => Boolean(f.parseWarning) || Boolean(f.anomaly && !f.anomaly.resolved)
      ).length,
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

  const visibleFormats = useMemo(
    () =>
      sectionFilter === "all"
        ? plan.formats
        : plan.formats.filter((f) => matchesSectionFilter(f, sectionFilter)),
    [plan.formats, sectionFilter]
  );

  const sizeGroups = useMemo(() => groupFormatsBySize(visibleFormats), [visibleFormats]);
  const creativeGroups = useMemo(() => groupFormatsByCreative(visibleFormats), [visibleFormats]);

  const firstDeadline = useMemo(() => {
    const dated = plan.formats
      .filter((f) => f.deadlineIso && /^\d{4}-\d{2}-\d{2}$/.test(f.deadlineIso))
      .sort((a, b) => (a.deadlineIso || "").localeCompare(b.deadlineIso || ""));
    return dated[0]?.deadline || null;
  }, [plan.formats]);

  const datedCount = useMemo(
    () => plan.formats.filter((f) => f.deadlineIso && /^\d{4}-\d{2}-\d{2}$/.test(f.deadlineIso)).length,
    [plan.formats]
  );

  // In "Unique sizes" the drawer also lists every placement that shares the size.
  const selectedEntry = useMemo(() => {
    if (!selectedFormatId || listMode !== "unique") return null;
    return sizeGroups.find((e) => e.items.some((i) => i.id === selectedFormatId)) ?? null;
  }, [selectedFormatId, listMode, sizeGroups]);

  const selectedFormat = useMemo(() => {
    if (!selectedFormatId) return null;
    return plan.formats.find((f) => f.id === selectedFormatId) || null;
  }, [plan.formats, selectedFormatId]);

  const idmlEligibleCount = useMemo(
    () => plan.formats.filter(isIdmlEligible).length,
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
    // Safari and Firefox do not always fire afterprint.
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

              {/* Center: the plan itself, or the same formats at true scale */}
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
                  idmlCount={idmlEligibleCount}
                  datedCount={datedCount}
                  onDownloadIdml={() => downloadAllIdmlZip(plan)}
                  onPrintSummary={handlePrintSummary}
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
              <ImportFeedback plan={plan} onDismiss={() => setShowImportFeedback(false)} />
            )}

            {/* One sentence instead of banners and stat boxes */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[12px] text-[#191A1C]/65">
                <span className="font-semibold text-[#191A1C]">
                  {plan.formats.length} {plan.formats.length === 1 ? "placement" : "placements"}
                </span>
                {" · "}
                <span className="font-semibold text-[#191A1C]">
                  {sizeGroups.length} unique {sizeGroups.length === 1 ? "size" : "sizes"}
                </span>
                {firstDeadline && (
                  <>
                    {" · First deadline "}
                    <span className="font-semibold text-[#191A1C]">{firstDeadline}</span>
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

              <div className="flex items-center gap-2">
                {activeTab === "plan" && !isReviewing && (
                  <div className="flex p-0.5 bg-[#F7F7F7] border border-black/[0.06]">
                    {(
                      [
                        { id: "all", label: "All placements" },
                        { id: "creatives", label: "Creative sets" },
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

                {/* True-scale reference: useful when an artwork needs to be felt, not planned */}
                {!isReviewing && activeTab === "plan" && (
                  <button
                    type="button"
                    onClick={() => setShowScale((v) => !v)}
                    aria-pressed={showScale}
                    title="Show the formats at true physical scale"
                    className={`px-3 py-1.5 text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer border transition-colors ${
                      showScale
                        ? "bg-[#191A1C] text-white border-[#191A1C]"
                        : "bg-white text-[#191A1C]/70 border-black/[0.08] hover:text-[#191A1C]"
                    }`}
                  >
                    <Ruler className="w-3.5 h-3.5" />
                    <span>True scale</span>
                  </button>
                )}
              </div>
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
              <div className="flex flex-col gap-4">
                <SectionFilterBar
                  formats={plan.formats}
                  value={sectionFilter}
                  onChange={setSectionFilter}
                />
                <PlanSpreadsheetView
                  formats={visibleFormats}
                  sizeGroups={sizeGroups}
                  creativeGroups={creativeGroups}
                  mode={listMode}
                  canEdit={canEdit}
                  onSelectFormat={handleSelectFormat}
                  onDownloadTemplate={(fmt) =>
                    downloadFormatIdml(fmt, {
                      clientName: plan.clientName,
                      campaignName: plan.campaignName,
                    })
                  }
                  onAddFormat={handleAddFormat}
                />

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
                Made with Finali Plan — turn messy Excel media plans into visual cards &amp; blank
                InDesign templates for free →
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
    </div>
  );
}
