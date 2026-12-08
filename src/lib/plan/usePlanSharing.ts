"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  MediaPlanDocument,
  PlanEditInfo,
  normalizePlanDocument,
} from "@/types/mediaPlan";
import {
  describeLastEdit,
  detectEditSource,
  formatAbsoluteWhen,
  latestEdit,
  readEditorName,
  saveEditorName,
} from "@/lib/plan/changeTracking";
import type { PlanConflict } from "@/components/plan/PlanConflictBanner";

export const editKeyStorageKey = (id: string) => `finali:editKey:${id}`;

/** How often an open shared editor link checks whether someone else saved. */
const REMOTE_REFRESH_MS = 20_000;

interface UsePlanSharingOptions {
  sharedPlanId?: string;
  initialEdits?: PlanEditInfo[];
  plan: MediaPlanDocument;
  setPlan: React.Dispatch<React.SetStateAction<MediaPlanDocument>>;
}

export function usePlanSharing({
  sharedPlanId,
  initialEdits,
  plan,
  setPlan,
}: UsePlanSharingOptions) {
  const [shareId, setShareId] = useState<string | null>(sharedPlanId || null);
  const [editToken, setEditToken] = useState<string | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isSavingShare, setIsSavingShare] = useState(false);
  const [shareStorageMode, setShareStorageMode] = useState<"vercel-blob" | "local-fs" | null>(null);
  const [shareError, setShareError] = useState<string | null>(null);
  const [copiedPublicLink, setCopiedPublicLink] = useState(false);

  const [edits, setEdits] = useState<PlanEditInfo[]>(initialEdits ?? []);
  const [conflict, setConflict] = useState<PlanConflict | null>(null);
  const [isCompareOpen, setIsCompareOpen] = useState(false);
  const [editorName, setEditorName] = useState("");
  const [clockTick, setClockTick] = useState(0);
  const [remoteVersion, setRemoteVersion] = useState<number | null>(null);
  const planVersionRef = useRef(plan.version);

  const canEdit = !sharedPlanId || Boolean(editToken);

  useEffect(() => {
    planVersionRef.current = plan.version;
  }, [plan.version]);

  // Hydrate edit token from URL (?key=) or localStorage for shared plans.
  useEffect(() => {
    if (typeof window === "undefined" || !sharedPlanId) return;
    const url = new URL(window.location.href);
    const keyParam = url.searchParams.get("key");
    if (keyParam) {
      try {
        window.localStorage.setItem(editKeyStorageKey(sharedPlanId), keyParam);
      } catch {
        // Ignore storage quota errors
      }
      setEditToken(keyParam);
      url.searchParams.delete("key");
      window.history.replaceState({}, "", url.pathname + (url.search ? url.search : ""));
      return;
    }

    try {
      const storedKey = window.localStorage.getItem(editKeyStorageKey(sharedPlanId));
      if (storedKey) setEditToken(storedKey);
    } catch {
      // Ignore storage read errors
    }
  }, [sharedPlanId]);

  useEffect(() => {
    setEditorName(readEditorName());
    setClockTick((n) => n + 1);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setClockTick((n) => n + 1), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  // Poll the shared link for remote saves made elsewhere while this editor is open.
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
        // Offline or transient -- try again next tick.
      }
    };

    const timer = window.setInterval(checkRemote, REMOTE_REFRESH_MS);
    void checkRemote();
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [sharedPlanId]);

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

  const handleReloadRemote = () => {
    if (!conflict) return;
    if (
      hasUnsavedChanges &&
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

  const handleCopyPublicLink = () => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.delete("key");
    navigator.clipboard?.writeText?.(url.toString());
    setCopiedPublicLink(true);
    window.setTimeout(() => setCopiedPublicLink(false), 1800);
  };

  const updateEditorName = (name: string) => {
    setEditorName(name);
    saveEditorName(name);
  };

  const lastEdit = latestEdit(edits);
  const lastEditLabel = useMemo(() => {
    void clockTick;
    return lastEdit ? describeLastEdit(lastEdit) : "";
  }, [lastEdit, clockTick]);
  const lastEditFull = lastEdit
    ? `${lastEdit.editor ? `${lastEdit.editor} · ` : ""}${formatAbsoluteWhen(lastEdit.at)} · version v${lastEdit.version}`
    : "";
  const showLastEdit = Boolean(shareId && lastEdit);

  return {
    shareId,
    setShareId,
    editToken,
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
  };
}
