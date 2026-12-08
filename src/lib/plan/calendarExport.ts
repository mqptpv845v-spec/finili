import { MediaPlanDocument } from "@/types/mediaPlan";

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function addOneDayIcs(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + 1));
  const ny = dt.getUTCFullYear();
  const nm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const nd = String(dt.getUTCDate()).padStart(2, "0");
  return `${ny}${nm}${nd}`;
}

function formatUtcStamp(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  const hh = String(date.getUTCHours()).padStart(2, "0");
  const mm = String(date.getUTCMinutes()).padStart(2, "0");
  const ss = String(date.getUTCSeconds()).padStart(2, "0");
  return `${y}${m}${d}T${hh}${mm}${ss}Z`;
}

export function buildPlanIcsText(
  plan: MediaPlanDocument,
  now: Date = new Date()
): string | null {
  const scheduled = plan.formats.filter(
    (f) => f.deadlineIso && /^\d{4}-\d{2}-\d{2}$/.test(f.deadlineIso)
  );
  if (scheduled.length === 0) return null;

  const dtstamp = formatUtcStamp(now);
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Finali//Finali Plan//EN",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${escapeIcsText(`${plan.clientName} -- ${plan.campaignName}`)}`,
  ];

  scheduled.forEach((fmt, idx) => {
    const iso = fmt.deadlineIso!;
    const dtStart = iso.replace(/-/g, "");
    const dtEnd = addOneDayIcs(iso);
    const weekNote = fmt.deadlinePrecision === "week" ? ` (${fmt.deadline})` : "";
    const summary = `[Finali] ${fmt.publisher} -- ${fmt.formatName} (${fmt.dimensions})${weekNote}`;
    const descParts = [
      `Campaign: ${plan.clientName} · ${plan.campaignName}`,
      `Safe zone: ${fmt.safeZone}`,
      `File type: ${fmt.fileType}`,
      fmt.colorProfile ? `Color profile: ${fmt.colorProfile}` : "",
      fmt.specsUrl ? `Specs: ${fmt.specsUrl}` : "",
    ].filter(Boolean);

    lines.push("BEGIN:VEVENT");
    lines.push(`UID:finali-${plan.id}-${fmt.id}-${idx}@finali.ai`);
    lines.push(`DTSTAMP:${dtstamp}`);
    lines.push(`DTSTART;VALUE=DATE:${dtStart}`);
    lines.push(`DTEND;VALUE=DATE:${dtEnd}`);
    lines.push(`SUMMARY:${escapeIcsText(summary)}`);
    lines.push(`DESCRIPTION:${escapeIcsText(descParts.join("\n"))}`);
    lines.push("END:VEVENT");
  });

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

export function downloadPlanIcs(plan: MediaPlanDocument): number {
  const ics = buildPlanIcsText(plan);
  if (!ics) return 0;

  const slug = `${plan.clientName}_${plan.campaignName}`
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${slug || "Finali_Plan"}_Deadlines.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);

  return plan.formats.filter(
    (f) => f.deadlineIso && /^\d{4}-\d{2}-\d{2}$/.test(f.deadlineIso)
  ).length;
}
