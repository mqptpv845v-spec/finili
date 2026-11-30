import { MediaFormatItem } from "@/types/mediaPlan";

const MM_TO_PX_AT_96 = 96 / 25.4;

/**
 * Width and height in millimetres for proportional previews.
 * Screen formats (px) are converted at 96 dpi so a 1080×1920 banner keeps
 * its real-world feel when shown next to a 90×150 cm poster.
 */
export function previewSizeMm(format: MediaFormatItem): { w: number; h: number } | null {
  if (!(format.width > 0) || !(format.height > 0)) return null;
  if (format.unit === "mm") return { w: format.width, h: format.height };
  return { w: format.width / MM_TO_PX_AT_96, h: format.height / MM_TO_PX_AT_96 };
}

interface FormatThumbnailProps {
  format: MediaFormatItem;
  boxWidth?: number;
  boxHeight?: number;
  className?: string;
}

/**
 * Proportional silhouette of a format, sized to fit a box.
 * Deliberately print-friendly: solid fills and borders only.
 */
export function FormatThumbnail({
  format,
  boxWidth = 64,
  boxHeight = 40,
  className = "",
}: FormatThumbnailProps) {
  const size = previewSizeMm(format);
  if (!size) {
    return (
      <div
        className={`inline-flex items-center justify-center border border-dashed border-black/30 text-[8px] font-bold text-black/40 ${className}`}
        style={{ width: boxWidth, height: boxHeight }}
      >
        ?
      </div>
    );
  }

  const ratio = size.w / size.h;
  let drawW = boxWidth;
  let drawH = drawW / ratio;
  if (drawH > boxHeight) {
    drawH = boxHeight;
    drawW = drawH * ratio;
  }
  drawW = Math.max(10, Math.round(drawW));
  drawH = Math.max(8, Math.round(drawH));

  return (
    <div
      className={`inline-flex items-center justify-center shrink-0 ${className}`}
      style={{ width: boxWidth, height: boxHeight }}
      aria-hidden="true"
    >
      <div
        className="border border-[#191A1C] bg-white"
        style={{ width: drawW, height: drawH }}
      />
    </div>
  );
}
