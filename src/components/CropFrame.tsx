import React from "react";

interface CropFrameProps {
  children: React.ReactNode;
  id?: string;
  className?: string;
  markColor?: string; // CSS color string (e.g. "#000000", "#84CCEF", "#FFADEB")
  markLength?: number; // length of crop mark lines in px (default: 12, follows 4px grid)
  markThickness?: number; // thickness in px (default: 0.5)
  gap?: number; // offset gap from corner vertex in px (default: 4, lines never touch)
  offset?: number; // optional alias for gap
  hideTop?: boolean;
  hideBottom?: boolean;
  corners?: {
    topLeft?: boolean;
    topRight?: boolean;
    bottomLeft?: boolean;
    bottomRight?: boolean;
  };
  style?: React.CSSProperties;
}

/**
 * CropFrame renders authentic print pre-flight crop marks (skärmärken).
 * The lines project along the trim axes but have an offset gap from the corner vertex
 * so the horizontal and vertical lines never touch each other.
 */
export const CropFrame: React.FC<CropFrameProps> = ({
  children,
  id,
  className = "",
  markColor = "#000000",
  markLength = 12,
  markThickness = 0.5,
  gap = 4,
  offset,
  hideTop = false,
  hideBottom = false,
  corners,
  style = {},
}) => {
  const actualGap = offset !== undefined ? offset : gap;

  const showTopLeft = corners?.topLeft ?? !hideTop;
  const showTopRight = corners?.topRight ?? !hideTop;
  const showBottomLeft = corners?.bottomLeft ?? !hideBottom;
  const showBottomRight = corners?.bottomRight ?? !hideBottom;

  return (
    <div id={id} className={`relative crop-container ${className}`} style={style}>
      {/* Top Left Corner */}
      {showTopLeft && (
        <>
          <div
            className="crop-mark"
            style={{
              top: `-${actualGap + markLength}px`,
              left: `0px`,
              width: `${markThickness}px`,
              height: `${markLength}px`,
              backgroundColor: markColor,
            }}
          />
          <div
            className="crop-mark"
            style={{
              top: `0px`,
              left: `-${actualGap + markLength}px`,
              width: `${markLength}px`,
              height: `${markThickness}px`,
              backgroundColor: markColor,
            }}
          />
        </>
      )}

      {/* Top Right Corner */}
      {showTopRight && (
        <>
          <div
            className="crop-mark"
            style={{
              top: `-${actualGap + markLength}px`,
              right: `0px`,
              width: `${markThickness}px`,
              height: `${markLength}px`,
              backgroundColor: markColor,
            }}
          />
          <div
            className="crop-mark"
            style={{
              top: `0px`,
              right: `-${actualGap + markLength}px`,
              width: `${markLength}px`,
              height: `${markThickness}px`,
              backgroundColor: markColor,
            }}
          />
        </>
      )}

      {/* Bottom Left Corner */}
      {showBottomLeft && (
        <>
          <div
            className="crop-mark"
            style={{
              bottom: `-${actualGap + markLength}px`,
              left: `0px`,
              width: `${markThickness}px`,
              height: `${markLength}px`,
              backgroundColor: markColor,
            }}
          />
          <div
            className="crop-mark"
            style={{
              bottom: `0px`,
              left: `-${actualGap + markLength}px`,
              width: `${markLength}px`,
              height: `${markThickness}px`,
              backgroundColor: markColor,
            }}
          />
        </>
      )}

      {/* Bottom Right Corner */}
      {showBottomRight && (
        <>
          <div
            className="crop-mark"
            style={{
              bottom: `-${actualGap + markLength}px`,
              right: `0px`,
              width: `${markThickness}px`,
              height: `${markLength}px`,
              backgroundColor: markColor,
            }}
          />
          <div
            className="crop-mark"
            style={{
              bottom: `0px`,
              right: `-${actualGap + markLength}px`,
              width: `${markLength}px`,
              height: `${markThickness}px`,
              backgroundColor: markColor,
            }}
          />
        </>
      )}

      {children}
    </div>
  );
};

interface CropSeamProps {
  markColor?: string;
  markLength?: number;
  verticalLength?: number;
  markThickness?: number;
  gap?: number;
  className?: string;
}

/**
 * CropSeam renders simplified 3-stroke T-cross registration marks (┤ / ├)
 * where two framed sections meet cleanly along the same vertical margin axis.
 */
export const CropSeam: React.FC<CropSeamProps> = ({
  markColor = "#000000",
  markLength = 12,
  verticalLength = 8,
  markThickness = 0.5,
  gap = 4,
  className = "",
}) => {
  return (
    <div
      aria-hidden="true"
      className={`relative w-full h-0 pointer-events-none select-none z-20 ${className}`}
    >
      {/* Left T-cross (┤): outward horizontal stroke + vertical up/down strokes */}
      <div
        className="crop-mark"
        style={{
          top: "0px",
          left: `-${gap + markLength}px`,
          width: `${markLength}px`,
          height: `${markThickness}px`,
          backgroundColor: markColor,
        }}
      />
      <div
        className="crop-mark"
        style={{
          top: `-${verticalLength}px`,
          left: `-${gap}px`,
          width: `${markThickness}px`,
          height: `${verticalLength}px`,
          backgroundColor: markColor,
        }}
      />
      <div
        className="crop-mark"
        style={{
          top: "0px",
          left: `-${gap}px`,
          width: `${markThickness}px`,
          height: `${verticalLength}px`,
          backgroundColor: markColor,
        }}
      />

      {/* Right T-cross (├): outward horizontal stroke + vertical up/down strokes */}
      <div
        className="crop-mark"
        style={{
          top: "0px",
          right: `-${gap + markLength}px`,
          width: `${markLength}px`,
          height: `${markThickness}px`,
          backgroundColor: markColor,
        }}
      />
      <div
        className="crop-mark"
        style={{
          top: `-${verticalLength}px`,
          right: `-${gap}px`,
          width: `${markThickness}px`,
          height: `${verticalLength}px`,
          backgroundColor: markColor,
        }}
      />
      <div
        className="crop-mark"
        style={{
          top: "0px",
          right: `-${gap}px`,
          width: `${markThickness}px`,
          height: `${verticalLength}px`,
          backgroundColor: markColor,
        }}
      />
    </div>
  );
};
