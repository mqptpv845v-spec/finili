"use client";

import React, { useState } from "react";
import { ExportMenu } from "@/components/plan/ExportMenu";
import type { PlanConflict } from "@/components/plan/PlanConflictBanner";

export type WorkspaceTab = "list" | "cards" | "calendar" | "notes";

interface WorkspaceTopBarProps {
  clientName: string;
  campaignName: string;
  version: number;
  canEdit: boolean;
  shareId: string | null;
  hasUnsavedChanges: boolean;
  conflict: PlanConflict | null;
  showLastEdit: boolean;
  lastEditLabel: string;
  lastEditFull: string;
  activeTab: WorkspaceTab;
  isReviewing: boolean;
  datedCount: number;
  briefCopied: boolean;
  copiedPublicLink: boolean;
  onSaveMeta: (clientName: string, campaignName: string) => void;
  onOpenShareModal: () => void;
  onSelectTab: (tab: WorkspaceTab) => void;
  onPrintSummary: () => void;
  onCopyBrief: () => void;
  onDownloadCsv: () => void;
  onDownloadIcs: () => void;
  onCreateOrOpenShare: () => void;
  onCopyPublicLink: () => void;
}

export function WorkspaceTopBar({
  clientName,
  campaignName,
  version,
  canEdit,
  shareId,
  hasUnsavedChanges,
  conflict,
  showLastEdit,
  lastEditLabel,
  lastEditFull,
  activeTab,
  isReviewing,
  datedCount,
  briefCopied,
  copiedPublicLink,
  onSaveMeta,
  onOpenShareModal,
  onSelectTab,
  onPrintSummary,
  onCopyBrief,
  onDownloadCsv,
  onDownloadIcs,
  onCreateOrOpenShare,
  onCopyPublicLink,
}: WorkspaceTopBarProps) {
  const [isEditingMeta, setIsEditingMeta] = useState(false);
  const [draftClient, setDraftClient] = useState(clientName);
  const [draftCampaign, setDraftCampaign] = useState(campaignName);

  const handleSubmitMeta = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    onSaveMeta(draftClient, draftCampaign);
    setIsEditingMeta(false);
  };

  return (
    <div className="sticky top-0 z-30 bg-white border-b border-black/10 py-3 grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] items-center gap-4">
      {/* Left: Client & Campaign Lockup */}
      <div className="min-w-0 flex items-center gap-3">
        {isEditingMeta && canEdit ? (
          <form onSubmit={handleSubmitMeta} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={draftClient}
              onChange={(e) => setDraftClient(e.target.value)}
              placeholder="Client"
              aria-label="Client name"
              autoFocus
              className="px-2.5 py-1 text-[13px] font-bold bg-[#F7F7F7] border border-black/25 focus:border-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#191A1C] w-36"
            />
            <input
              type="text"
              value={draftCampaign}
              onChange={(e) => setDraftCampaign(e.target.value)}
              placeholder="Campaign"
              aria-label="Campaign name"
              className="px-2.5 py-1 text-[13px] font-medium bg-[#F7F7F7] border border-black/25 focus:border-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#191A1C] w-48"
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
              <h1 className="text-[20px] sm:text-[24px] font-bold text-[#191A1C] tracking-tight leading-none truncate">
                {canEdit ? (
                  <button
                    type="button"
                    onClick={() => {
                      setDraftClient(clientName);
                      setDraftCampaign(campaignName);
                      setIsEditingMeta(true);
                    }}
                    className="max-w-full truncate text-left underline-offset-4 decoration-1 hover:underline cursor-pointer"
                    title="Rename client and campaign"
                  >
                    {clientName}
                  </button>
                ) : (
                  clientName
                )}
              </h1>
              <div className="flex items-center gap-2 mt-1 text-[12px] text-[#191A1C]/65">
                <span className="truncate">{campaignName}</span>
                {shareId && (
                  <span
                    className="text-[10px] font-bold px-1.5 py-0.5 bg-[#F7F7F7] border border-black/10 text-[#191A1C] shrink-0"
                    title={
                      conflict
                        ? `Saved on the link: v${conflict.remotePlan.version}. You are editing v${version}.`
                        : "Saved version of this shared plan"
                    }
                  >
                    v{version}
                    {conflict ? ` · saved v${conflict.remotePlan.version}` : ""}
                  </span>
                )}
                {shareId && hasUnsavedChanges && (
                  <span className="text-[11px] font-semibold px-1.5 py-0.5 bg-[#FFFFA8] text-[#4A4232] shrink-0">
                    Unsaved edits
                  </span>
                )}
                {showLastEdit && (
                  <button
                    type="button"
                    onClick={onOpenShareModal}
                    className="hidden md:inline-flex items-center gap-1 text-[11px] text-[#191A1C]/60 hover:text-[#191A1C] cursor-pointer shrink-0"
                    title={lastEditFull || undefined}
                  >
                    <span aria-hidden="true">·</span>
                    <span className="truncate max-w-[22ch]">{lastEditLabel}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Center: Primary Top-Level View Switcher */}
      <nav
        aria-label="Workspace views"
        className="inline-flex flex-wrap items-center self-start lg:justify-self-center p-1 bg-[#F5F5F5] border border-black/12"
      >
        {(
          [
            { id: "list", label: "List" },
            { id: "cards", label: "Cards" },
            { id: "calendar", label: "Calendar" },
            { id: "notes", label: "Notes" },
          ] as const
        ).map((tab) => {
          const isActive = activeTab === tab.id && !isReviewing;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              aria-pressed={isActive}
              className={`px-3.5 py-1.5 text-[13px] font-semibold cursor-pointer transition-colors ${
                isActive
                  ? "bg-[#191A1C] text-white"
                  : "text-[#191A1C]/65 hover:text-[#191A1C]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* Right: Export and Share */}
      <div className="flex items-center gap-2 lg:justify-self-end">
        <ExportMenu
          datedCount={datedCount}
          onPrintSummary={onPrintSummary}
          onCopyBrief={onCopyBrief}
          briefCopied={briefCopied}
          onDownloadCsv={onDownloadCsv}
          onDownloadIcs={onDownloadIcs}
        />

        {canEdit ? (
          <button
            type="button"
            onClick={onCreateOrOpenShare}
            className="btn-morph px-5 py-2 bg-[#191A1C] text-white text-[12px] font-semibold hover:bg-black cursor-pointer"
          >
            {shareId && hasUnsavedChanges ? "Save & share" : "Share link"}
          </button>
        ) : (
          <button
            type="button"
            onClick={onCopyPublicLink}
            className="btn-morph px-5 py-2 bg-[#191A1C] text-white text-[12px] font-semibold hover:bg-black cursor-pointer"
          >
            {copiedPublicLink ? "Link copied" : "Copy link"}
          </button>
        )}
      </div>

      <span role="status" aria-live="polite" className="sr-only">
        {copiedPublicLink ? "Link copied to clipboard" : ""}
      </span>
    </div>
  );
}
