"use client";

import React, { useState } from "react";
import { Dash } from "@/components/Dash";
import { Check, Clock, Copy, History, Link2, Lock, RefreshCw, User, X } from "lucide-react";
import { useDialogBehavior } from "@/lib/useDialogBehavior";
import type { PlanEditInfo } from "@/types/mediaPlan";
import {
  describeLastEdit,
  formatAbsoluteWhen,
  formatRelativeWhen,
  editSourceLabel,
  hasEditHistory,
} from "@/lib/plan/changeTracking";

interface SharePlanModalProps {
  isOpen: boolean;
  onClose: () => void;
  shareId: string | null;
  editToken: string | null;
  hasUnsavedChanges: boolean;
  isSaving: boolean;
  storageMode?: "vercel-blob" | "local-fs" | null;
  errorMessage?: string | null;
  onSaveLatestChanges: () => Promise<void>;
  /** Most recent save on the shared plan. */
  lastEdit?: PlanEditInfo | null;
  /** Recent saves, oldest first. */
  edits?: PlanEditInfo[];
  /** Version open in this browser. */
  currentVersion?: number;
  /** Version on the shared link, when it is ahead of `currentVersion`. */
  remoteVersion?: number | null;
  editorName?: string;
  onEditorNameChange?: (name: string) => void;
}

export function SharePlanModal({
  isOpen,
  onClose,
  shareId,
  editToken,
  hasUnsavedChanges,
  isSaving,
  storageMode,
  errorMessage,
  onSaveLatestChanges,
  lastEdit,
  edits = [],
  currentVersion,
  remoteVersion,
  editorName = "",
  onEditorNameChange,
}: SharePlanModalProps) {
  const [copiedTeam, setCopiedTeam] = useState(false);
  const [copiedEdit, setCopiedEdit] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const dialogRef = useDialogBehavior(onClose, isOpen);

  if (!isOpen) return null;

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const teamUrl = shareId ? `${origin}/p/${shareId}` : "";
  const editUrl =
    shareId && editToken ? `${origin}/p/${shareId}?key=${encodeURIComponent(editToken)}` : "";
  const isStale =
    typeof currentVersion === "number" &&
    typeof remoteVersion === "number" &&
    remoteVersion > currentVersion;

  const handleCopy = (value: string, target: "team" | "edit") => {
    if (!value) return;
    navigator.clipboard?.writeText?.(value);
    if (target === "team") {
      setCopiedTeam(true);
      setTimeout(() => setCopiedTeam(false), 2000);
    } else {
      setCopiedEdit(true);
      setTimeout(() => setCopiedEdit(false), 2000);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="w-full max-w-lg max-h-[88vh] overflow-y-auto bg-white border border-[#191A1C] p-6 sm:p-7 flex flex-col gap-5 focus:outline-none"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-modal-title"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 id="share-modal-title" className="text-[20px] font-bold text-[#191A1C] tracking-tight">
              Share plan with your team
            </h2>
            <p className="text-[13px] text-[#191A1C]/70">
              Designers and freelancers can view every format and download InDesign templates <Dash /> no
              login required.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#191A1C]/60 hover:text-[#191A1C] cursor-pointer"
            aria-label="Close share dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {errorMessage && (
          <div className="p-3 bg-[#FFADEB]/30 border border-[#520037]/25 text-[#520037] text-[12px]">
            {errorMessage}
          </div>
        )}

        {isSaving && !shareId ? (
          <div className="py-8 flex items-center justify-center gap-2.5 text-[13px] font-medium text-[#191A1C]/70">
            <RefreshCw className="w-4 h-4 animate-spin" />
            <span>Creating shareable link...</span>
          </div>
        ) : shareId ? (
          <div className="flex flex-col gap-4">
            {/* Who touched it last */}
            {lastEdit && (
              <div
                className={`flex flex-col gap-1 px-3 py-2.5 border ${
                  isStale
                    ? "bg-[#FFF1E8] border-[#C2410C]/35"
                    : "bg-[#F7F7F7] border-black/10"
                }`}
                data-testid="last-edited"
              >
                <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#191A1C]">
                  <Clock className="w-3.5 h-3.5 text-[#173537]" />
                  <span>{describeLastEdit(lastEdit)}</span>
                </div>
                <div className="text-[11px] text-[#191A1C]/60" title={formatAbsoluteWhen(lastEdit.at)}>
                  {formatAbsoluteWhen(lastEdit.at)} · saved as version v{lastEdit.version}
                  {!lastEdit.editor && lastEdit.source
                    ? ` from a ${editSourceLabel(lastEdit.source)}`
                    : ""}
                </div>
                {isStale && (
                  <div className="mt-1 text-[12px] font-medium text-[#8A3410] leading-snug">
                    The shared link is now at version v{remoteVersion} <Dash /> newer than the v
                    {currentVersion} open here. Reload it before your next save, or your save will
                    ask you to choose.
                  </div>
                )}
                {hasEditHistory(edits) && (
                  <button
                    type="button"
                    onClick={() => setShowHistory((v) => !v)}
                    className="mt-1 self-start inline-flex items-center gap-1 text-[11px] font-bold text-[#191A1C]/70 hover:text-[#191A1C] underline cursor-pointer"
                  >
                    <History className="w-3 h-3" />
                    <span>
                      {showHistory ? "Hide" : "Show"} save history ({edits.length})
                    </span>
                  </button>
                )}
                {showHistory && hasEditHistory(edits) && (
                  <ul className="mt-1.5 flex flex-col gap-1 border-t border-black/10 pt-2">
                    {[...edits].reverse().map((edit, index) => (
                      <li
                        key={`${edit.version}-${edit.at}-${index}`}
                        className="flex items-center justify-between gap-2 text-[11px] text-[#191A1C]/70"
                      >
                        <span className="truncate">
                          v{edit.version}
                          {edit.editor ? ` · ${edit.editor}` : ""}
                          {edit.source ? ` (${editSourceLabel(edit.source)})` : ""}
                        </span>
                        <span className="shrink-0" title={formatAbsoluteWhen(edit.at)}>
                          {formatRelativeWhen(edit.at)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {hasUnsavedChanges && (
              <div className="p-3 bg-[#FFFFA8]/70 border border-[#7C705A]/30 flex items-center justify-between gap-3 text-[12px]">
                <span className="font-medium text-[#191A1C]">
                  You made edits since your last save.
                </span>
                <button
                  type="button"
                  onClick={onSaveLatestChanges}
                  disabled={isSaving}
                  className="btn-morph px-3.5 py-1.5 bg-[#191A1C] text-white text-[11px] font-bold cursor-pointer disabled:opacity-50 shrink-0"
                >
                  {isSaving ? "Saving…" : "Save updates"}
                </button>
              </div>
            )}

            {/* Team Read-Only Link */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[11px] font-bold text-[#191A1C] flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5 text-[#173537]" />
                <span>Team link (view &amp; download)</span>
              </label>
              <div className="flex items-stretch gap-2">
                <input
                  type="text"
                  readOnly
                  value={teamUrl}
                  onFocus={(e) => e.currentTarget.select()}
                  className="flex-1 px-3 py-2 text-[12px] bg-[#F7F7F7] border border-black/15 text-[#191A1C] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleCopy(teamUrl, "team")}
                  className="btn-morph px-4 py-2 bg-[#191A1C] text-white text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  {copiedTeam ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#84CCEF]" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Editor Link */}
            {editUrl && (
              <div className="p-3.5 bg-[#F7F7F7] border border-black/10 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-[#191A1C] flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-[#7C705A]" />
                    <span>Your private editor link</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(editUrl, "edit")}
                    className="text-[11px] font-bold text-[#191A1C] underline cursor-pointer"
                  >
                    {copiedEdit ? "Copied editor link" : "Copy editor link"}
                  </button>
                </div>
                <p className="text-[12px] text-[#191A1C]/65 leading-snug">
                  Saved in this browser. Keep the editor link if you want to update formats from
                  another device later.
                </p>
                {onEditorNameChange && (
                  <label className="flex items-center gap-2 mt-1 text-[11px] text-[#191A1C]/70">
                    <User className="w-3.5 h-3.5 text-[#191A1C]/50 shrink-0" />
                    <span className="shrink-0">Sign saves as</span>
                    <input
                      type="text"
                      value={editorName}
                      maxLength={60}
                      onChange={(e) => onEditorNameChange(e.target.value)}
                      placeholder="Your name (optional)"
                      className="flex-1 min-w-0 px-2 py-1 text-[12px] bg-white border border-black/15 text-[#191A1C] focus:outline-none focus:border-black/40"
                    />
                  </label>
                )}
              </div>
            )}

            {storageMode === "local-fs" && (
              <p className="text-[11px] text-[#191A1C]/50">
                Local dev mode: saved in ./.data/plans/{shareId}.json
              </p>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
