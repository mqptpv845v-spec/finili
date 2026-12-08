"use client";

import React, { useEffect, useState } from "react";

interface PreflightLoaderProps {
  title?: string;
  progress?: number;
  onComplete?: () => void;
}

const CMYK_COLUMNS = [
  { key: "C", bgDark: "#173537", fillLight: "#84CCEF", phaseOffset: 0 },
  { key: "M", bgDark: "#520037", fillLight: "#FFADEB", phaseOffset: Math.PI / 2 },
  { key: "Y", bgDark: "#7C705A", fillLight: "#FFFFA8", phaseOffset: Math.PI },
  { key: "K", bgDark: "#191A1C", fillLight: "#E4E6E9", phaseOffset: (3 * Math.PI) / 2 },
];

export function PreflightLoader({
  title = "Preparing your plan",
  progress: controlledProgress,
  onComplete,
}: PreflightLoaderProps) {
  const isControlled = typeof controlledProgress === "number";
  const [internalProgress, setInternalProgress] = useState(0);
  const [displayProgress, setDisplayProgress] = useState(controlledProgress ?? 0);
  const [waveTime, setWaveTime] = useState(0);

  useEffect(() => {
    const waveInterval = setInterval(() => {
      setWaveTime((prev) => prev + 0.08);
    }, 25);

    if (isControlled) {
      return () => clearInterval(waveInterval);
    }

    const progressInterval = setInterval(() => {
      setInternalProgress((prev) => {
        if (prev >= 100) {
          clearInterval(progressInterval);
          if (onComplete) {
            setTimeout(onComplete, 180);
          }
          return 100;
        }
        return prev + 5;
      });
    }, 45);

    return () => {
      clearInterval(waveInterval);
      clearInterval(progressInterval);
    };
  }, [isControlled, onComplete]);

  useEffect(() => {
    if (!isControlled) return;
    const target = Math.max(0, Math.min(100, Math.round(controlledProgress!)));
    const tick = setInterval(() => {
      setDisplayProgress((prev) => {
        if (prev >= target) return prev;
        const step = Math.max(1, Math.ceil((target - prev) / 4));
        return Math.min(target, prev + step);
      });
    }, 35);
    return () => clearInterval(tick);
  }, [isControlled, controlledProgress]);

  const activeProgress = isControlled ? displayProgress : internalProgress;
  const stageLabel =
    activeProgress < 30
      ? "Reading spreadsheet structure"
      : activeProgress < 65
      ? "Matching publisher dimensions"
      : activeProgress < 90
      ? "Checking bleed & safe areas"
      : "Preparing your production plan";

  return (
    <div className="w-full max-w-lg mx-auto bg-transparent p-6 sm:p-10 flex flex-col items-center justify-center text-center gap-6">
      <div className="flex flex-col items-center gap-2">
        <h2 className="text-[24px] sm:text-[30px] font-bold text-black tracking-tight leading-tight">
          {title}
        </h2>
        <span className="text-[16px] font-bold text-black/75">{activeProgress}%</span>
        <span className="text-[13px] text-[#191A1C]/60">{stageLabel}</span>
      </div>

      <div className="flex items-end justify-center gap-3 sm:gap-4 my-2">
        {CMYK_COLUMNS.map((col) => {
          const waveHeight =
            activeProgress >= 95
              ? 100
              : 28 + Math.sin(waveTime + col.phaseOffset) * 20 + activeProgress * 0.45;
          const clampedHeight = Math.min(100, Math.max(15, waveHeight));

          return (
            <div
              key={col.key}
              className="w-12 sm:w-14 h-36 sm:h-44 overflow-hidden relative flex flex-col justify-end ring-1 ring-inset ring-black/10"
              style={{ backgroundColor: col.bgDark }}
            >
              <div
                className="w-full transition-[height] duration-100 ease-out"
                style={{
                  height: `${clampedHeight}%`,
                  backgroundColor: col.fillLight,
                }}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
