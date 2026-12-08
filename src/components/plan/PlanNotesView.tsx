"use client";

import React, { useState } from "react";
import { Pencil, Plus, Trash2, X, Check } from "lucide-react";
import { DeliveryNote } from "@/types/mediaPlan";
import { Dash } from "@/components/Dash";

interface PlanNotesViewProps {
  notes: DeliveryNote[];
  canEdit: boolean;
  onChange: (notes: DeliveryNote[]) => void;
}

const APPLIES_TO_SUGGESTIONS = [
  "Social Media",
  "Digital Display",
  "Out of Home",
  "Print",
  "Video",
  "All formats",
];

function newNoteId(): string {
  return `note-${Date.now().toString(36)}`;
}

interface Draft {
  id: string;
  title: string;
  body: string;
  appliesTo: string;
}

function draftFrom(note?: DeliveryNote): Draft {
  return {
    id: note?.id ?? newNoteId(),
    title: note?.title ?? "",
    body: note?.body ?? "",
    appliesTo: note?.appliesTo ?? "",
  };
}

/**
 * Delivery notes are instructions that apply to the whole plan, not to one
 * artwork: bleed and colour for print, sound and age gates for social. They
 * get their own page so they can be read in full and edited, instead of
 * hiding at the bottom of the plan.
 */
export function PlanNotesView({ notes, canEdit, onChange }: PlanNotesViewProps) {
  const [editing, setEditing] = useState<Draft | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const startAdd = () => setEditing(draftFrom());
  const startEdit = (note: DeliveryNote) =>
    setEditing(draftFrom({ ...note, appliesTo: note.appliesTo ?? "" }));

  const commit = () => {
    if (!editing) return;
    const title = editing.title.trim();
    const body = editing.body.trim();
    if (!title && !body) {
      setEditing(null);
      return;
    }
    const note: DeliveryNote = {
      // Keep the original id so an edit updates in place rather than duplicating.
      id: editing.id,
      title: title || "Note",
      body: body || "",
      appliesTo: editing.appliesTo.trim() || undefined,
    };
    const existing = notes.findIndex((n) => n.id === note.id);
    const next =
      existing === -1
        ? [...notes, note]
        : notes.map((n, i) => (i === existing ? { ...n, ...note } : n));
    onChange(next);
    setEditing(null);
  };

  const remove = (id: string) => {
    onChange(notes.filter((n) => n.id !== id));
    setConfirmDelete(null);
  };

  return (
    <div className="w-full flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[20px] sm:text-[24px] font-bold text-[#191A1C] tracking-tight leading-none">
            Delivery notes &amp; instructions
          </h2>
          <p className="text-[12px] text-[#191A1C]/60 mt-1.5 max-w-2xl">
            Rules that apply to whole sections of the plan <Dash /> colour and bleed for print, sound
            and age gates for social. Read these before producing anything.
          </p>
        </div>

        {canEdit && !editing && (
          <button
            type="button"
            onClick={startAdd}
            className="btn-morph px-4 py-2 bg-[#191A1C] text-white text-[12px] font-semibold hover:bg-black inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add note</span>
          </button>
        )}
      </div>

      {/* Editor, shared by add and edit */}
      {editing && (
        <section className="w-full bg-white border border-[#191A1C]/20 p-4 sm:p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-[13px] font-bold text-[#191A1C]">
              {notes.some((n) => n.id === editing.id) ? "Edit note" : "New note"}
            </h3>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="p-1 text-[#191A1C]/50 hover:text-[#191A1C] cursor-pointer"
              title="Cancel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-semibold text-[#191A1C]/65">Title</span>
            <input
              value={editing.title}
              onChange={(e) => setEditing({ ...editing, title: e.target.value })}
              placeholder="e.g. Print & OOH specifications"
              className="w-full px-3 py-2 border border-black/15 text-[13px] text-[#191A1C] focus:outline-none focus:border-[#191A1C]"
              autoFocus
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-semibold text-[#191A1C]/65">Instruction</span>
            <textarea
              value={editing.body}
              onChange={(e) => setEditing({ ...editing, body: e.target.value })}
              placeholder="What the producer needs to know or do."
              rows={5}
              className="w-full px-3 py-2 border border-black/15 text-[13px] text-[#191A1C] leading-relaxed focus:outline-none focus:border-[#191A1C] resize-y"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-semibold text-[#191A1C]/65">Applies to</span>
            <input
              value={editing.appliesTo}
              onChange={(e) => setEditing({ ...editing, appliesTo: e.target.value })}
              placeholder="e.g. Print & OOH"
              className="w-full px-3 py-2 border border-black/15 text-[13px] text-[#191A1C] focus:outline-none focus:border-[#191A1C]"
            />
            <span className="flex flex-wrap gap-1.5 mt-1">
              {APPLIES_TO_SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => setEditing({ ...editing, appliesTo: suggestion })}
                  className="px-2 py-1 text-[11px] bg-[#F7F7F7] text-[#191A1C]/70 hover:text-[#191A1C] cursor-pointer"
                >
                  {suggestion}
                </button>
              ))}
            </span>
          </label>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={commit}
              className="btn-morph px-4 py-2 bg-[#191A1C] text-white text-[12px] font-semibold hover:bg-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Save note</span>
            </button>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="px-3 py-2 text-[12px] font-semibold text-[#191A1C]/60 hover:text-[#191A1C] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </section>
      )}

      {notes.length === 0 && !editing && (
        <div className="w-full bg-white border border-dashed border-black/15 p-8 text-center">
          <p className="text-[13px] text-[#191A1C]/65">
            No delivery notes yet.
            {canEdit ? " Add the first one so nothing gets produced without it." : ""}
          </p>
        </div>
      )}

      {/* One readable card per note */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {notes.map((note) => {
          const isConfirming = confirmDelete === note.id;
          return (
            <article
              key={note.id}
              className="bg-white border border-black/[0.08] p-4 sm:p-5 flex flex-col gap-2"
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-[14px] font-bold text-[#191A1C] leading-snug">
                  {note.title}
                </h3>
                {canEdit && !isConfirming && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEdit(note)}
                      className="p-1.5 text-[#191A1C]/45 hover:text-[#191A1C] cursor-pointer"
                      title="Edit this note"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(note.id)}
                      className="p-1.5 text-[#191A1C]/45 hover:text-[#B3261E] cursor-pointer"
                      title="Delete this note"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {isConfirming && (
                <div className="flex flex-wrap items-center gap-2 bg-[#FFADEB]/15 border border-[#520037]/20 px-3 py-2">
                  <span className="text-[12px] text-[#191A1C]/80">Delete this note?</span>
                  <button
                    type="button"
                    onClick={() => remove(note.id)}
                    className="px-2.5 py-1 text-[11px] font-semibold bg-[#B3261E] text-white cursor-pointer"
                  >
                    Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(null)}
                    className="px-2.5 py-1 text-[11px] font-semibold text-[#191A1C]/70 hover:text-[#191A1C] cursor-pointer"
                  >
                    Keep
                  </button>
                </div>
              )}

              <p className="text-[13px] text-[#191A1C]/80 leading-relaxed whitespace-pre-wrap">
                {note.body}
              </p>

              <div className="flex flex-wrap items-center gap-2 mt-auto pt-1">
                {note.appliesTo && (
                  <span className="text-[11px] font-semibold px-2 py-0.5 bg-[#F7F7F7] text-[#191A1C]/70">
                    {note.appliesTo}
                  </span>
                )}
                {note.sourceSheet && (
                  <span className="text-[11px] text-[#191A1C]/40">
                    from {note.sourceSheet}
                    {note.sourceRow ? `, row ${note.sourceRow}` : ""}
                  </span>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
