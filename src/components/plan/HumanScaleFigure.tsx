import React from "react";

/**
 * Architectural standing human scale figure in a 64 × 175 cm coordinate box
 * (y = 0 is top of head, y = 175 is bottom of shoes).
 * Relaxed 3/4 posture facing gently right (toward the ad/formats), left hand
 * in pocket, right arm relaxed at side, solid silhouette with clean negative space.
 */
export const HUMAN_SCALE_WIDTH = 64;
export const HUMAN_SCALE_HEIGHT = 175;

/**
 * Solid muted slate-teal derived from Finali's OOH ink (#173537).
 * Opaque so background lines never bleed through, yet softer than a heavy dark shadow.
 */
export const HUMAN_SCALE_COLOR = "#4A6062";

export const HUMAN_SCALE_PATH = [
  // Outer silhouette clockwise from top of head (31.5, 0)
  "M 31.5 0",
  // Head in soft 3/4 profile facing right
  "C 36.8 0 40.4 3.4 40.6 8.8",
  "C 40.8 11.4 40.4 13.4 39.8 15.2",
  "C 39.4 16.8 39.2 18.6 38.2 20.1",
  "C 37.3 21.4 35.8 22.1 34.4 22.3",
  // Front of neck curving gently into right shoulder
  "L 34.6 27.6",
  "C 38.6 28.6 43.0 30.2 45.4 33.2",
  "C 47.4 35.6 48.2 39.2 48.6 44.6",
  // Right arm hanging naturally at side with a gentle elbow bend
  "C 49.1 51.8 49.5 59.5 49.6 67.5",
  "C 49.7 74.0 49.5 80.2 49.2 85.4",
  // Right hand (relaxed profile)
  "C 49.0 88.8 47.9 91.6 46.2 91.6",
  "C 44.8 91.6 44.1 89.8 44.2 86.8",
  "C 44.3 83.4 44.4 79.4 44.2 75.0",
  // Inner edge of right arm up to armpit, leaving clear negative space from torso
  "C 43.9 67.5 43.3 59.8 42.6 52.8",
  "C 42.3 50.0 42.0 48.2 41.6 47.6",
  // Right side of relaxed jacket/sweater down to hip
  "C 41.3 54.0 41.1 62.5 41.2 71.0",
  "C 41.3 77.0 41.8 82.0 42.4 86.0",
  // Slight trouser taper along outer front/right leg (relaxed forward stance)
  "C 42.2 92.0 42.2 99.5 42.2 108.5",
  "C 42.2 117.5 42.0 125.5 42.0 132.5",
  "C 42.0 140.0 42.3 148.5 41.9 156.5",
  "C 41.6 161.8 41.2 165.8 41.0 168.4",
  // Front/right shoe pointing right, resting flat on y = 175
  "C 43.2 169.8 46.4 171.4 47.9 172.6",
  "C 48.7 173.3 48.6 175 46.8 175",
  "L 36.2 175",
  "C 35.1 175 34.8 174.1 35.0 172.8",
  "L 35.6 168.6",
  // Inner edge of front leg up to stride split
  "C 35.1 161.4 34.3 151.6 33.5 141.6",
  "C 32.7 131.8 31.8 121.0 30.8 110.2",
  "C 30.2 103.5 29.8 97.4 29.2 94.2",
  // Inner edge of back/left leg down to ankle
  "C 28.5 97.6 28.0 104.2 27.4 112.5",
  "C 26.8 122.0 26.3 132.2 26.0 142.4",
  "C 25.6 152.2 25.4 161.4 25.2 168.4",
  // Back/left shoe ALSO pointing gently right (natural parallel stance, not splayed)
  "C 27.2 169.8 29.8 171.3 31.1 172.5",
  "C 31.9 173.2 31.8 175 30.0 175",
  "L 20.0 175",
  "C 18.9 175 18.6 174.0 18.8 172.6",
  "L 19.4 168.4",
  // Outer back/left leg up to hip
  "C 19.2 162.5 18.8 155.2 18.6 147.2",
  "C 18.4 139.0 18.7 131.2 18.6 124.2",
  "C 18.4 115.5 17.9 105.5 17.8 96.5",
  "C 17.8 91.5 18.0 88.0 18.6 85.4",
  // Left forearm coming out of pocket to relaxed elbow
  "C 14.8 80.2 10.6 71.2 8.6 62.6",
  "C 7.8 59.2 8.0 56.0 9.0 52.4",
  // Left upper arm curving smoothly to natural sloped shoulder
  "C 10.5 47.0 12.2 40.8 13.8 35.8",
  "C 15.2 31.6 18.8 29.2 23.6 27.9",
  "L 25.8 27.3",
  // Back of neck and rounded back of head
  "L 25.8 21.4",
  "C 23.0 19.0 21.6 15.2 21.8 10.4",
  "C 22.0 4.2 25.8 0 31.5 0",
  "Z",
  // Clean triangular negative-space cutout between bent left arm and waist
  "M 19.2 46.8",
  "C 16.8 51.4 14.6 55.8 13.8 58.6",
  "C 13.4 60.0 13.7 61.6 14.6 64.2",
  "C 15.8 67.6 17.5 71.6 19.4 75.4",
  "C 19.3 66.2 19.2 56.2 19.2 46.8",
  "Z",
].join(" ");

interface HumanScaleFigureProps {
  className?: string;
  title?: string;
}

export function HumanScaleFigure({ className, title }: HumanScaleFigureProps) {
  return (
    <svg
      viewBox={`0 0 ${HUMAN_SCALE_WIDTH} ${HUMAN_SCALE_HEIGHT}`}
      className={className}
      fill="currentColor"
      role="img"
      aria-label={title ?? "175 cm human scale reference"}
    >
      <path d={HUMAN_SCALE_PATH} fillRule="evenodd" />
    </svg>
  );
}
