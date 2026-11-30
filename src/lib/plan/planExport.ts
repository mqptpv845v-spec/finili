import { MediaPlanDocument } from "@/types/mediaPlan";

function escapeCsv(value: string | number): string {
  return `"${String(value).replace(/"/g, '""')}"`;
}

function planFileSlug(plan: MediaPlanDocument): string {
  const slug = `${plan.clientName}_${plan.campaignName}`
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return slug || "Finali_Plan";
}

export function downloadPlanCsv(plan: MediaPlanDocument): void {
  const headers = [
    "Format",
    "Channel",
    "Publisher",
    "Width",
    "Height",
    "Unit",
    "Bleed (mm)",
    "Ratio",
    "Safe Zone",
    "File Type",
    "Deadline",
    "Spec URL",
  ];
  const rows = plan.formats.map((format) =>
    [
      escapeCsv(format.formatName),
      escapeCsv(format.sectionCategory),
      escapeCsv(format.publisher),
      escapeCsv(format.width),
      escapeCsv(format.height),
      escapeCsv(format.unit),
      escapeCsv(format.bleedMm),
      escapeCsv(format.ratioLabel),
      escapeCsv(format.safeZone),
      escapeCsv(format.fileType),
      escapeCsv(format.deadlineIso || format.deadline),
      escapeCsv(format.specsUrl),
    ].join(",")
  );
  const csvContent = [headers.join(","), ...rows].join("\n");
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
