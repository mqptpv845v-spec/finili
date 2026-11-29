"use client";

import React, { useState, useEffect } from "react";

interface PreflightLoaderProps {
  title?: string;
  subtitle?: string;
  onComplete?: () => void;
}

const CMYK_COLUMNS = [
  { key: "C", bgDark: "#173537", fillLight: "#84CCEF", phaseOffset: 0 },
  { key: "M", bgDark: "#520037", fillLight: "#FFADEB", phaseOffset: Math.PI / 2 },
  { key: "Y", bgDark: "#7C705A", fillLight: "#FFFFA8", phaseOffset: Math.PI },
  { key: "K", bgDark: "#191A1C", fillLight: "#FFFFFF", phaseOffset: (3 * Math.PI) / 2 },
];

export function PreflightLoader({
  title = "Scrubbing budgets locally & parsing media plan...",
  subtitle = "Stripping prices, discounts & normalizing print/digital specs",
  onComplete,
}: PreflightLoaderProps) {
  const [progress, setProgress] = useState(0);
  const [waveTime, setWaveTime] = useState(0);

  useEffect(() => {
    const waveInterval = setInterval(() => {
      setWaveTime((prev) => prev + 0.08);
    }, 25);

    const progressInterval = setInterval(() => {
      setProgress((prev) => {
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
  }, [onComplete]);

  return (
    <div className="w-full max-w-lg mx-auto bg-transparent p-6 sm:p-10 flex flex-col items-center justify-center text-center gap-6">
      <div className="flex flex-col items-center gap-2">
        <h2 className="text-[26px] sm:text-[30px] font-bold text-black tracking-tight leading-tight">
          {title}
        </h2>
        <p className="text-[13px] font-medium text-black/65">{subtitle}</p>
        <span className="text-[16px] font-bold font-mono text-black/75">{progress}%</span>
      </div>

      <div className="flex items-end justify-center gap-3 sm:gap-4 my-2">
        {CMYK_COLUMNS.map((col) => {
          const waveHeight =
            progress >= 95
              ? 100
              : 28 + Math.sin(waveTime + col.phaseOffset) * 20 + progress * 0.45;
          const clampedHeight = Math.min(100, Math.max(15, waveHeight));

          return (
            <div
              key={col.key}
              className="w-12 sm:w-14 h-36 sm:h-44 overflow-hidden relative flex flex-col justify-end"
              style={{ backgroundColor: col.bgDark }}
            >
              <div
                className="w-full transition-all duration-100 ease-out"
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
