"use client";

import React, { useState } from "react";
import { Check, ChevronDown, ChevronRight, Edit2, Plus, RotateCcw, X } from "lucide-react";
import { MediaFormatItem } from "@/types/mediaPlan";

interface PlanSidebarProps {
  clientName: string;
  campaignName: string;
  formats: MediaFormatItem[];
  selectedFormatId: string | null;
  onSelectTab: (tab: "formats" | "scale" | "calendar" | "table") => void;
  onSelectFormat: (formatId: string | null) => void;
  onSelectCategory: (categoryId: string) => void;
  onAddFormat: () => void;
  onResetPlan: () => void;
  onUpdatePlanMeta?: (clientName: string, campaignName: string) => void;
}

function GeometricGlyph({
  widthRatio,
  heightRatio,
}: {
  widthRatio: number;
  heightRatio: number;
}) {
  const ratio = widthRatio / (heightRatio || 1);

  if (ratio > 1.8) {
    return (
      <span
        className="inline-block w-3 h-1.5 border border-black bg-white shrink-0"
        title="Landscape banner"
      />
    );
  }
  if (ratio > 1.05) {
    return (
      <span
        className="inline-block w-2.5 h-2 border border-black bg-white shrink-0"
        title="Landscape"
      />
    );
  }
  if (ratio >= 0.95 && ratio <= 1.05) {
    return (
      <span
        className="inline-block w-2 h-2 border border-black bg-white shrink-0"
        title="Square (1:1)"
      />
    );
  }
  if (ratio < 0.65) {
    return (
      <span
        className="inline-block w-1.5 h-3 border border-black bg-white shrink-0"
        title="Vertical (9:16)"
      />
    );
  }
  return (
    <span
      className="inline-block w-2 h-2.5 border border-black bg-white shrink-0"
      title="Portrait"
    />
  );
}

const CATEGORY_META = [
  { key: "some", name: "Social Media (SoMe)", title: "Social Media (SoMe)" },
  { key: "display", name: "Digital Display & High-Impact", title: "Digital Banners" },
  { key: "ooh", name: "Out of Home (OOH & DOOH)", title: "Out of Home (OOH)" },
  { key: "print", name: "Newsprint & Magazines (Print)", title: "Printed Media" },
  { key: "other", name: "Other Formats", title: "Other Formats" },
];

export function PlanSidebar({
  clientName,
  campaignName,
  formats,
  selectedFormatId,
  onSelectTab,
  onSelectFormat,
  onSelectCategory,
  onAddFormat,
  onResetPlan,
  onUpdatePlanMeta,
}: PlanSidebarProps) {
  const [openCategories, setOpenCategories] = useState<Record<string, boolean>>({});
  const [isEditingMeta, setIsEditingMeta] = useState(false);
  const [draftClient, setDraftClient] = useState(clientName);
  const [draftCampaign, setDraftCampaign] = useState(campaignName);

  const toggleCategory = (catName: string) => {
    setOpenCategories((prev) => ({
      ...prev,
      [catName]: !prev[catName],
    }));
  };

  const handleSaveMeta = (e?: React.FormEvent) => {
    e?.preventDefault();
    onUpdatePlanMeta?.(draftClient, draftCampaign);
    setIsEditingMeta(false);
  };

  return (
    <aside className="w-full lg:w-52 xl:w-56 bg-white flex flex-col justify-between shrink-0 lg:sticky lg:top-6 lg:h-[calc(100vh-100px)] lg:max-h-[calc(100vh-100px)] overflow-hidden">
      {/* 1. Client & Campaign Lockup */}
      <div className="flex flex-col gap-2.5 shrink-0 pt-1 pb-2">
        <div className="flex flex-col gap-0.5 pb-0.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold text-black/70">Client &amp; Campaign</span>
            {onUpdatePlanMeta && !isEditingMeta && (
              <button
                type="button"
                onClick={() => {
                  setDraftClient(clientName);
                  setDraftCampaign(campaignName);
                  setIsEditingMeta(true);
                }}
                className="p-0.5 text-black/45 hover:text-black cursor-pointer"
                title="Rename client & campaign"
                aria-label="Rename client and campaign"
              >
                <Edit2 className="w-3 h-3" />
              </button>
            )}
          </div>

          {isEditingMeta ? (
            <form onSubmit={handleSaveMeta} className="flex flex-col gap-1.5 mt-1">
              <input
                type="text"
                value={draftClient}
                onChange={(e) => setDraftClient(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setIsEditingMeta(false);
                }}
                placeholder="Client name"
                autoFocus
                className="w-full px-2 py-1 text-[12px] font-bold bg-[#FAFAFA] border border-black/25 focus:border-black focus:outline-none text-black"
              />
              <input
                type="text"
                value={draftCampaign}
                onChange={(e) => setDraftCampaign(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setIsEditingMeta(false);
                }}
                placeholder="Campaign name"
                className="w-full px-2 py-1 text-[11px] font-medium bg-[#FAFAFA] border border-black/25 focus:border-black focus:outline-none text-black"
              />
              <div className="flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsEditingMeta(false)}
                  className="px-2 py-0.5 text-[10px] font-bold text-black/70 hover:text-black cursor-pointer flex items-center gap-0.5"
                >
                  <X className="w-3 h-3" />
                  <span>Cancel</span>
                </button>
                <button
                  type="submit"
                  className="px-2 py-0.5 text-[10px] font-bold bg-black text-white cursor-pointer flex items-center gap-0.5"
                >
                  <Check className="w-3 h-3" />
                  <span>Save</span>
                </button>
              </div>
            </form>
          ) : (
            <>
              <h2 className="text-[22px] font-bold text-black tracking-tight leading-tight truncate">
                {clientName}
              </h2>
              <p className="text-[11px] font-medium text-black truncate">{campaignName}</p>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            onSelectTab("formats");
            onSelectFormat(null);
          }}
          className="w-full text-left text-[11px] font-bold text-black px-1.5 py-1 hover:bg-black/5 transition-colors flex items-center justify-between cursor-pointer"
        >
          <span className="hover:underline">All campaign formats</span>
          <span className="text-[11px] font-bold text-black">{formats.length}</span>
        </button>
      </div>

      {/* 2. Scrollable Category Tree (Non-empty categories) */}
      <div className="flex-1 min-h-0 overflow-y-auto pr-1 flex flex-col gap-0.5 py-1">
        {CATEGORY_META.map((cat) => {
          const catFormats = formats.filter((f) => f.sectionCategory === cat.name);
          if (catFormats.length === 0) return null;
          const isOpen = !!openCategories[cat.name];

          return (
            <div key={cat.key} className="flex flex-col gap-0.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-black py-1 px-1.5 hover:bg-black/5 transition-colors">
                <button
                  type="button"
                  onClick={() => {
                    onSelectTab("formats");
                    onSelectCategory(cat.key);
                    onSelectFormat(null);
                  }}
                  className="flex-1 text-left cursor-pointer text-black font-bold truncate hover:underline"
                >
                  {cat.title}
                </button>

                <button
                  type="button"
                  onClick={() => toggleCategory(cat.name)}
                  className="p-0.5 text-black hover:opacity-60 cursor-pointer flex items-center gap-1 shrink-0"
                  title={isOpen ? "Collapse section" : "Expand section"}
                >
                  <span className="text-[10px] font-bold text-black">{catFormats.length}</span>
                  {isOpen ? (
                    <ChevronDown className="w-3.5 h-3.5 text-black" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-black" />
                  )}
                </button>
              </div>

              {isOpen && (
                <div className="flex flex-col gap-0.5 pl-1.5 my-0.5">
                  {catFormats.map((item) => {
                    const isSelected = selectedFormatId === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onSelectFormat(item.id);
                        }}
                        className={`w-full text-left px-2 py-1 text-[10.5px] transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                          isSelected
                            ? "bg-black text-white font-semibold"
                            : "text-black hover:bg-black/5 font-medium"
                        }`}
                      >
                        <span className="truncate">{item.formatName}</span>
                        <div className="shrink-0">
                          <GeometricGlyph
                            widthRatio={item.widthRatio}
                            heightRatio={item.heightRatio}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* 3. Bottom Actions */}
      <div className="shrink-0 pt-2 pb-1 bg-white flex flex-col gap-1.5">
        <button
          type="button"
          onClick={onAddFormat}
          className="btn-morph w-full py-2 text-[10.5px] font-bold text-black border border-black/20 hover:border-black flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3 h-3 text-black" />
          <span>Add format</span>
        </button>

        <button
          type="button"
          onClick={onResetPlan}
          className="btn-morph w-full py-2 text-[10.5px] font-bold text-black bg-black/5 hover:bg-black/10 flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3 h-3 text-black" />
          <span>Upload spreadsheet</span>
        </button>
      </div>
    </aside>
  );
}
