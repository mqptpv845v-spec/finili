import {
  MediaFormatItem,
  MediaPlanDocument,
  SectionCategory,
  groupFormatsBySize,
} from "@/types/mediaPlan";
import { buildDeliverableFilename, idmlTemplateSpec } from "@/lib/plan/formatHelpers";

const BRIEF_SECTION_ORDER: readonly SectionCategory[] = [
  "Newsprint & Magazines (Print)",
  "Out of Home (OOH)",
  "Digital Out of Home (DOOH)",
  "Social Media (SoMe)",
  "Digital Display & High-Impact",
  "Audio",
  "Video",
  "Other Formats",
] as const;

function escapeCsv(value: string | number): string {
  let text = String(value);
  // Spreadsheet formula injection: cells beginning with = + - @ (or a
  // control character Excel treats as a formula lead-in) are prefixed with
  // an apostrophe so they stay text when the CSV is opened.
  if (/^[\t\r ]*[-=+@]/.test(text)) {
    text = `'${text}`;
  }
  return `"${text.replace(/"/g, '""')}"`;
}

function planFileSlug(plan: MediaPlanDocument): string {
  const slug = `${plan.clientName}_${plan.campaignName}`
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return slug || "Finali_Plan";
}

export function buildPlanCsv(plan: MediaPlanDocument): string {
  const headers = [
    "Format",
    "Channel",
    "Publisher",
    "Status",
    "Width",
    "Height",
    "Unit",
    "Bleed (mm)",
    "Ratio",
    "Safe Zone",
    "File Type",
    "Deadline",
    "Deadline Time",
    "Campaign Period",
    "Booking #",
    "Delivery Code",
    "Delivery Destination",
    "Suggested Filename",
    "Spec URL",
  ];
  const rows = plan.formats.map((format) =>
    [
      escapeCsv(format.formatName),
      escapeCsv(format.sectionCategory),
      escapeCsv(format.publisher),
      escapeCsv(format.status || "todo"),
      escapeCsv(format.width),
      escapeCsv(format.height),
      escapeCsv(format.unit),
      escapeCsv(format.bleedMm),
      escapeCsv(format.ratioLabel),
      escapeCsv(format.safeZone),
      escapeCsv(format.fileType),
      escapeCsv(format.deadlineIso || format.deadline),
      escapeCsv(format.deadlineTime || ""),
      escapeCsv(format.campaignPeriod || ""),
      escapeCsv(format.bookingNumber || ""),
      escapeCsv(format.deliveryCode || ""),
      escapeCsv(format.deliveryDestination || ""),
      escapeCsv(
        buildDeliverableFilename(format, {
          clientName: plan.clientName,
          campaignName: plan.campaignName,
        })
      ),
      escapeCsv(format.specsUrl),
    ].join(",")
  );
  return [headers.join(","), ...rows].join("\n");
}

export function downloadPlanCsv(plan: MediaPlanDocument): void {
  // UTF-8 BOM so Excel opens Swedish characters correctly.
  const csvContent = `\uFEFF${buildPlanCsv(plan)}`;
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${planFileSlug(plan)}_MediaPlan.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildPlanBriefText(plan: MediaPlanDocument): string {
  const uniqueSizes = groupFormatsBySize(plan.formats).length;
  const dated = plan.formats
    .filter((f) => f.deadlineIso && /^\d{4}-\d{2}-\d{2}$/.test(f.deadlineIso))
    .sort((a, b) => (a.deadlineIso || "").localeCompare(b.deadlineIso || ""));
  const firstDeadline = dated[0]?.deadline;
  const readyCount = plan.formats.filter(
    (f) => f.status === "ready" || f.status === "delivered"
  ).length;

  const summaryParts = [
    `${plan.formats.length} ${plan.formats.length === 1 ? "placement" : "placements"}`,
    `${uniqueSizes} unique ${uniqueSizes === 1 ? "size" : "sizes"}`,
  ];
  if (firstDeadline) summaryParts.push(`First deadline: ${firstDeadline}`);
  if (readyCount > 0) summaryParts.push(`${readyCount}/${plan.formats.length} ready`);

  const lines: string[] = [
    `${plan.clientName} -- ${plan.campaignName}`,
    summaryParts.join(" · "),
  ];

  const bySection = new Map<SectionCategory, MediaFormatItem[]>();
  for (const format of plan.formats) {
    const list = bySection.get(format.sectionCategory) ?? [];
    list.push(format);
    bySection.set(format.sectionCategory, list);
  }

  for (const section of BRIEF_SECTION_ORDER) {
    const items = bySection.get(section);
    if (!items || items.length === 0) continue;

    lines.push("", `## ${section} (${items.length})`);
    for (const format of items) {
      const sizeBits: string[] = [format.dimensions];
      if (format.unit === "mm" && format.width > 0 && format.height > 0) {
        if (format.bleedMm > 0) {
          sizeBits.push(`(+${format.bleedMm} mm bleed)`);
        }
        const geom = idmlTemplateSpec(format);
        if (geom && geom.scaleDenominator > 1) {
          sizeBits.push(`SCALE 1:${geom.scaleDenominator}`);
        }
      }

      const metaParts: string[] = [];
      if (format.fileType) metaParts.push(format.fileType);
      const deadlineStr =
        format.deadline && format.deadline !== "TBD"
          ? `${format.deadline}${format.deadlineTime ? ` ${format.deadlineTime}` : ""}`
          : "TBD";
      metaParts.push(`Deadline: ${deadlineStr}`);
      if (format.bookingNumber) metaParts.push(`Booking: ${format.bookingNumber}`);
      if (format.deliveryCode) metaParts.push(`Code: ${format.deliveryCode}`);
      if (format.campaignPeriod) metaParts.push(`Period: ${format.campaignPeriod}`);
      if (format.specsUrl) metaParts.push(`Specs: ${format.specsUrl}`);

      lines.push(
        `- ${format.formatName} (${format.publisher}) -- ${sizeBits.join(" ")} | ${metaParts.join(" · ")}`
      );
    }
  }

  if (plan.deliveryNotes && plan.deliveryNotes.length > 0) {
    lines.push("", "## Delivery notes");
    for (const note of plan.deliveryNotes) {
      lines.push(`- ${note.title}: ${note.body}`);
    }
  }

  return lines.join("\n");
}

export async function copyPlanBrief(plan: MediaPlanDocument): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) {
    return false;
  }
  try {
    await navigator.clipboard.writeText(buildPlanBriefText(plan));
    return true;
  } catch {
    return false;
  }
}
