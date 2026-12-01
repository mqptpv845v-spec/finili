export interface PreflightTargetSpec {
  publisher?: string;
  formatName?: string;
  width?: number;
  height?: number;
  unit?: "mm" | "px";
  bleedMm?: number;
  safeMarginMm?: number;
  colorProfile?: string;
  fileType?: string;
  maxFileSizeMb?: number;
  deadline?: string;
  filename?: string;
}

export interface PdfBoxDimensionsMm {
  width: number;
  height: number;
}

export interface PdfBoxInspection {
  mediaBoxMm?: PdfBoxDimensionsMm;
  trimBoxMm?: PdfBoxDimensionsMm;
  bleedBoxMm?: PdfBoxDimensionsMm;
  pageCount: number;
  compressedStreamsOnly: boolean;
}

export interface PreflightCheckItem {
  id: string;
  label: string;
  detail: string;
  status: "pass" | "warn" | "fail";
}

export interface PreflightReport {
  verdict: "pass" | "warn" | "fail";
  fileName: string;
  fileSizeBytes: number;
  detectedSummary: string;
  checks: PreflightCheckItem[];
}

const PT_TO_MM = 25.4 / 72;

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function extractPdfBox(
  text: string,
  boxName: "TrimBox" | "BleedBox" | "CropBox" | "MediaBox"
): PdfBoxDimensionsMm | undefined {
  const re = new RegExp(
    `\\/${boxName}\\s*\\[\\s*(-?\\d+(?:\\.\\d+)?)\\s+(-?\\d+(?:\\.\\d+)?)\\s+(-?\\d+(?:\\.\\d+)?)\\s+(-?\\d+(?:\\.\\d+)?)\\s*\\]`,
    "g"
  );
  const match = re.exec(text);
  if (!match) return undefined;
  const x0 = Number(match[1]);
  const y0 = Number(match[2]);
  const x1 = Number(match[3]);
  const y1 = Number(match[4]);
  const wPt = Math.abs(x1 - x0);
  const hPt = Math.abs(y1 - y0);
  if (!Number.isFinite(wPt) || !Number.isFinite(hPt) || wPt <= 0 || hPt <= 0) {
    return undefined;
  }
  return {
    width: round1(wPt * PT_TO_MM),
    height: round1(hPt * PT_TO_MM),
  };
}

export function parsePdfPageBoxesMm(bytes: Uint8Array): PdfBoxInspection {
  const decoder = new TextDecoder("latin1");
  let text: string;
  if (bytes.length > 4 * 1024 * 1024) {
    const head = decoder.decode(bytes.subarray(0, 512 * 1024));
    const tail = decoder.decode(bytes.subarray(bytes.length - 512 * 1024));
    text = `${head}\n${tail}`;
  } else {
    text = decoder.decode(bytes);
  }

  const trimBoxMm = extractPdfBox(text, "TrimBox");
  const bleedBoxMm = extractPdfBox(text, "BleedBox");
  const cropBoxMm = extractPdfBox(text, "CropBox");
  const mediaBoxMm = extractPdfBox(text, "MediaBox");

  const pageMatches = text.match(/\/Type\s*\/Page\b(?!s)/g);
  const mediaBoxMatches = text.match(/\/MediaBox\s*\[/g);
  const pageCount = pageMatches?.length || mediaBoxMatches?.length || (mediaBoxMm || trimBoxMm ? 1 : 0);
  const effectiveMediaBox = mediaBoxMm || cropBoxMm;
  const compressedStreamsOnly =
    !effectiveMediaBox && !trimBoxMm && /\/ObjStm\b/.test(text);

  return {
    mediaBoxMm: effectiveMediaBox,
    trimBoxMm,
    bleedBoxMm,
    pageCount,
    compressedStreamsOnly,
  };
}

function approxEq(a: number, b: number, tol: number): boolean {
  return Math.abs(a - b) <= tol;
}

export function evaluateLocalPreflight(
  input: {
    fileName: string;
    fileSizeBytes: number;
    mimeType?: string;
    pdf?: PdfBoxInspection;
    imageDims?: { width: number; height: number };
  },
  target: PreflightTargetSpec
): PreflightReport {
  const checks: PreflightCheckItem[] = [];
  const lowerName = input.fileName.toLowerCase();
  const ext = lowerName.includes(".") ? lowerName.slice(lowerName.lastIndexOf(".")) : "";
  const isPdfFile = ext === ".pdf" || input.mimeType === "application/pdf";
  const isImageFile =
    [".jpg", ".jpeg", ".png", ".webp", ".gif"].includes(ext) ||
    Boolean(input.mimeType?.startsWith("image/"));

  // 1. File type check
  const targetUnit = target.unit || (isPdfFile ? "mm" : "px");
  const targetFileType = (target.fileType || "").toLowerCase();
  if (targetUnit === "mm") {
    if (isPdfFile) {
      checks.push({
        id: "file-type",
        label: "File format",
        detail: "PDF document matches print/OOH delivery.",
        status: "pass",
      });
    } else {
      checks.push({
        id: "file-type",
        label: "File format",
        detail: `Uploaded ${ext || "file"} — print & OOH specs normally require PDF/X-4.`,
        status: "warn",
      });
    }
  } else {
    if (isImageFile || (targetFileType.includes("pdf") && isPdfFile)) {
      checks.push({
        id: "file-type",
        label: "File format",
        detail: `${ext ? ext.toUpperCase().slice(1) : "Digital"} asset format looks compatible.`,
        status: "pass",
      });
    } else if (isPdfFile) {
      checks.push({
        id: "file-type",
        label: "File format",
        detail: `Uploaded PDF for a digital pixel spec (${target.fileType || "JPG/PNG/MP4"}).`,
        status: "warn",
      });
    } else {
      checks.push({
        id: "file-type",
        label: "File format",
        detail: `Inspecting ${ext || "file"} against ${target.fileType || "digital spec"}.`,
        status: "pass",
      });
    }
  }

  let detectedSummary = `${formatFileSize(input.fileSizeBytes)}`;
  let detectedScaleDenominator = 1;

  // 2. Dimensions & bleed
  const hasTargetDims = Boolean(target.width && target.width > 0 && target.height && target.height > 0);
  if (targetUnit === "mm" && isPdfFile && input.pdf) {
    const pdf = input.pdf;
    const effectiveTrim = pdf.trimBoxMm || pdf.mediaBoxMm;
    const outerBox = pdf.bleedBoxMm || pdf.mediaBoxMm;

    if (!effectiveTrim) {
      checks.push({
        id: "dimensions",
        label: "Trim dimensions",
        detail: pdf.compressedStreamsOnly
          ? "PDF page dictionary uses compressed Object Streams (/ObjStm); verify trim box in the Q2 pilot or Acrobat."
          : "Could not read MediaBox/TrimBox from this PDF.",
        status: "warn",
      });
    } else {
      detectedSummary = `${effectiveTrim.width} × ${effectiveTrim.height} mm · ${
        pdf.pageCount || 1
      } page${pdf.pageCount === 1 ? "" : "s"}`;

      if (hasTargetDims && target.width && target.height) {
        const tw = target.width;
        const th = target.height;
        const bleedTarget = target.bleedMm ?? 0;

        const matchScale = (scale: 1 | 10 | 100): "exact" | "with-bleed" | "swapped" | null => {
          const stw = tw / scale;
          const sth = th / scale;
          const sbleed = bleedTarget / scale;
          const tol = scale === 1 ? 1.5 : 0.6;
          if (approxEq(effectiveTrim.width, stw, tol) && approxEq(effectiveTrim.height, sth, tol)) {
            return "exact";
          }
          if (
            !pdf.trimBoxMm &&
            sbleed > 0 &&
            approxEq(effectiveTrim.width, stw + sbleed * 2, tol) &&
            approxEq(effectiveTrim.height, sth + sbleed * 2, tol)
          ) {
            return "with-bleed";
          }
          if (approxEq(effectiveTrim.width, sth, tol) && approxEq(effectiveTrim.height, stw, tol)) {
            return "swapped";
          }
          return null;
        };

        const directMatch = matchScale(1);
        const scale10Match = Math.max(tw, th) > 2000 ? matchScale(10) : null;
        const scale100Match = Math.max(tw, th) > 54000 ? matchScale(100) : null;

        if (scale10Match && scale10Match !== "swapped") {
          detectedScaleDenominator = 10;
          checks.push({
            id: "dimensions",
            label: "Trim dimensions",
            detail: `Matches 1:10 production scale (${effectiveTrim.width} × ${effectiveTrim.height} mm = ${tw} × ${th} mm full scale).`,
            status: "pass",
          });
        } else if (scale100Match && scale100Match !== "swapped") {
          detectedScaleDenominator = 100;
          checks.push({
            id: "dimensions",
            label: "Trim dimensions",
            detail: `Matches 1:100 production scale (${effectiveTrim.width} × ${effectiveTrim.height} mm = ${tw} × ${th} mm full scale).`,
            status: "pass",
          });
        } else if (directMatch === "exact") {
          checks.push({
            id: "dimensions",
            label: "Trim dimensions",
            detail: `Matches ${tw} × ${th} mm (measured ${effectiveTrim.width} × ${effectiveTrim.height} mm).`,
            status: "pass",
          });
        } else if (directMatch === "with-bleed") {
          checks.push({
            id: "dimensions",
            label: "Trim dimensions",
            detail: `MediaBox matches ${tw} × ${th} mm + ${bleedTarget} mm bleed (${effectiveTrim.width} × ${effectiveTrim.height} mm), but PDF lacks an explicit TrimBox.`,
            status: "warn",
          });
        } else if (directMatch === "swapped" || scale10Match === "swapped") {
          checks.push({
            id: "dimensions",
            label: "Orientation mismatch",
            detail: `PDF is ${effectiveTrim.width} × ${effectiveTrim.height} mm (swapped width/height vs target ${tw} × ${th} mm).`,
            status: "fail",
          });
        } else {
          checks.push({
            id: "dimensions",
            label: "Trim dimensions",
            detail: `Measured ${effectiveTrim.width} × ${effectiveTrim.height} mm — expected ${tw} × ${th} mm.`,
            status: "fail",
          });
        }

        // 3. Bleed check when target specifies bleed rules
        if (target.bleedMm !== undefined) {
          const expectedBleedScaled = round1(bleedTarget / detectedScaleDenominator);
          if (pdf.trimBoxMm && outerBox) {
            const bleedW = round1(Math.max(0, (outerBox.width - pdf.trimBoxMm.width) / 2));
            const bleedH = round1(Math.max(0, (outerBox.height - pdf.trimBoxMm.height) / 2));
            const minBleed = Math.min(bleedW, bleedH);
            const fullScaleBleed = round1(minBleed * detectedScaleDenominator);

            if (bleedTarget === 0) {
              if (minBleed <= 0.5) {
                checks.push({
                  id: "bleed",
                  label: "Bleed",
                  detail: "0 mm bleed (matches no-bleed specification).",
                  status: "pass",
                });
              } else {
                checks.push({
                  id: "bleed",
                  label: "Bleed",
                  detail: `Detected ${fullScaleBleed} mm bleed, but publisher specifies 0 mm bleed.`,
                  status: "warn",
                });
              }
            } else if (minBleed + 0.5 >= expectedBleedScaled) {
              checks.push({
                id: "bleed",
                label: "Bleed",
                detail:
                  detectedScaleDenominator > 1
                    ? `+${minBleed} mm at 1:${detectedScaleDenominator} (= ${fullScaleBleed} mm full scale, meets +${bleedTarget} mm).`
                    : `+${minBleed} mm bleed detected (meets +${bleedTarget} mm requirement).`,
                status: "pass",
              });
            } else {
              checks.push({
                id: "bleed",
                label: "Bleed",
                detail:
                  minBleed === 0
                    ? `Missing bleed — PDF BleedBox/MediaBox equals TrimBox, requires +${bleedTarget} mm.`
                    : `Insufficient bleed — detected ${fullScaleBleed} mm, requires +${bleedTarget} mm.`,
                status: "fail",
              });
            }
          } else if (bleedTarget > 0) {
            checks.push({
              id: "bleed",
              label: "Bleed",
              detail: `No separate TrimBox/BleedBox found to verify +${bleedTarget} mm bleed separately.`,
              status: "warn",
            });
          }
        }
      }
    }
  } else if (isImageFile && input.imageDims) {
    const { width: iw, height: ih } = input.imageDims;
    detectedSummary = `${iw} × ${ih} px`;

    if (hasTargetDims && target.width && target.height) {
      const tw = target.width;
      const th = target.height;
      if (approxEq(iw, tw, 1) && approxEq(ih, th, 1)) {
        checks.push({
          id: "dimensions",
          label: "Pixel dimensions",
          detail: `Exact match: ${iw} × ${ih} px.`,
          status: "pass",
        });
      } else {
        const imgRatio = iw / ih;
        const targetRatio = tw / th;
        const ratioDiff = Math.abs(imgRatio - targetRatio) / targetRatio;
        if (ratioDiff <= 0.02 && iw >= tw && ih >= th) {
          checks.push({
            id: "dimensions",
            label: "Pixel dimensions",
            detail: `Higher resolution (${iw} × ${ih} px) with exact aspect ratio vs ${tw} × ${th} px target.`,
            status: "warn",
          });
        } else {
          checks.push({
            id: "dimensions",
            label: "Pixel dimensions",
            detail: `Image is ${iw} × ${ih} px — target specifies ${tw} × ${th} px.`,
            status: "fail",
          });
        }
      }
    }
  }

  // 4. File size check
  const sizeMb = input.fileSizeBytes / (1024 * 1024);
  if (target.maxFileSizeMb && sizeMb > target.maxFileSizeMb) {
    checks.push({
      id: "file-size",
      label: "File size",
      detail: `${formatFileSize(input.fileSizeBytes)} exceeds ${target.maxFileSizeMb} MB limit.`,
      status: "fail",
    });
  } else {
    checks.push({
      id: "file-size",
      label: "File size",
      detail: target.maxFileSizeMb
        ? `${formatFileSize(input.fileSizeBytes)} (within ${target.maxFileSizeMb} MB max).`
        : `${formatFileSize(input.fileSizeBytes)}.`,
      status: "pass",
    });
  }

  const verdict: PreflightReport["verdict"] = checks.some((c) => c.status === "fail")
    ? "fail"
    : checks.some((c) => c.status === "warn")
    ? "warn"
    : "pass";

  return {
    verdict,
    fileName: input.fileName,
    fileSizeBytes: input.fileSizeBytes,
    detectedSummary,
    checks,
  };
}
