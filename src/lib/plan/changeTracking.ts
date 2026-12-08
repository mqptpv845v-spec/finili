import type { PlanEditInfo, PlanEditSource } from "@/types/mediaPlan";

/** localStorage key remembering what this browser calls itself. */
const EDITOR_NAME_STORAGE_KEY = "finali:editorName";

export function detectEditSource(): PlanEditSource {
  if (typeof window === "undefined") return "unknown";
  const coarse = window.matchMedia?.("(pointer: coarse)")?.matches ?? false;
  if (!coarse) return "desktop";
  return window.innerWidth < 640 ? "mobile" : "tablet";
}

const SOURCE_LABEL: Record<PlanEditSource, string> = {
  desktop: "desktop",
  mobile: "phone",
  tablet: "tablet",
  unknown: "browser",
};

/** "desktop" | "phone" | "tablet" | "browser" -- used in "saved from your phone". */
export function editSourceLabel(source?: PlanEditSource | null): string {
  return source && source in SOURCE_LABEL ? SOURCE_LABEL[source] : SOURCE_LABEL.unknown;
}

export function readEditorName(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(EDITOR_NAME_STORAGE_KEY)?.trim() || "";
  } catch {
    return "";
  }
}

export function saveEditorName(name: string): void {
  if (typeof window === "undefined") return;
  try {
    const trimmed = name.trim().slice(0, 60);
    if (trimmed) {
      window.localStorage.setItem(EDITOR_NAME_STORAGE_KEY, trimmed);
    } else {
      window.localStorage.removeItem(EDITOR_NAME_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors (private mode, quota)
  }
}

/** Time part, e.g. "14:32" or "14:32:07" (with seconds for the minute it happened). */
export function formatClockTime(iso?: string | null, now: Date = new Date()): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const sameMinute =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate() &&
    date.getHours() === now.getHours() &&
    date.getMinutes() === now.getMinutes();
  const time = date.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    ...(sameMinute ? { second: "2-digit" as const } : {}),
  });
  return time;
}

/**
 * Plain-English "when" for a save: "just now", "2 min ago",
 * "today 14:32", "yesterday 09:10" or "24 Feb 2027, 09:10".
 */
export function formatRelativeWhen(iso?: string | null, now: Date = new Date()): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";

  const diffMs = now.getTime() - date.getTime();
  if (diffMs >= 0 && diffMs < 45_000) return "just now";
  if (diffMs >= 45_000 && diffMs < 60 * 60_000) {
    const minutes = Math.max(1, Math.round(diffMs / 60_000));
    return `${minutes} min ago`;
  }

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const time = formatClockTime(iso, now);
  if (date.getTime() >= startOfToday) return `today ${time}`;
  if (date.getTime() >= startOfToday - 86_400_000) return `yesterday ${time}`;

  const day = date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: date.getFullYear() === now.getFullYear() ? undefined : "numeric",
  });
  return `${day}, ${time}`;
}

/** Full timestamp for tooltips: "Tue 24 Feb 2027, 09:10". */
export function formatAbsoluteWhen(iso?: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const weekday = date.toLocaleDateString("en-GB", { weekday: "short" });
  const day = date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  return `${weekday} ${day}, ${date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
}

export function latestEdit(edits?: PlanEditInfo[] | null): PlanEditInfo | null {
  if (!edits || edits.length === 0) return null;
  return edits[edits.length - 1] ?? null;
}

/**
 * One-line summary: "Last edited by Anna from desktop · 2 min ago".
 * Falls back to "Last edited 2 min ago" when no name was given.
 */
export function describeLastEdit(
  edit: PlanEditInfo | null,
  now: Date = new Date()
): string {
  if (!edit) return "";
  const when = formatRelativeWhen(edit.at, now);
  const who = edit.editor ? `by ${edit.editor}` : "";
  // "by Anna from desktop" reads as a clarification; "from desktop" alone is noise.
  const where = edit.editor && edit.source ? `from ${editSourceLabel(edit.source)}` : "";
  const prefix = [who, where].filter(Boolean).join(" ");
  return `Last edited${prefix ? ` ${prefix}` : ""} · ${when}`;
}

/** At least one save on top of the creation, i.e. changes worth showing. */
export function hasEditHistory(edits?: PlanEditInfo[] | null): boolean {
  return Boolean(edits && edits.length > 1);
}
