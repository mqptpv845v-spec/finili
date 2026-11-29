"use client";

import React, { useEffect, useRef, useCallback } from "react";
import { cn } from "@/lib/utils";

export interface InteractiveDotGridProps {
  /** Distance between dots in pixels @default 32 */
  spacing?: number;
  /** Radius around mouse where dots scale up (px) @default 220 */
  influenceRadius?: number;
  /** Base radius of dots in pixels @default 1.2 */
  baseRadius?: number;
  /** Maximum radius of dots near mouse cursor (px) @default 5.5 */
  maxRadius?: number;
  /** Dot fill color @default "#191A1C" */
  dotColor?: string;
  /** Milliseconds of inactivity before fading out @default 600 */
  idleTimeout?: number;
  /** Fade out speed factor per frame @default 0.04 */
  fadeSpeed?: number;
  /** If true, tracks mouse anywhere in window. If false, only inside parent container @default true */
  globalMouse?: boolean;
  /** Idle base opacity when mouse is not moving (0 = completely hidden until mouse moves) @default 0 */
  idleOpacity?: number;
  /** Max peak opacity @default 0.9 */
  activeOpacity?: number;
  /** Optional custom CSS classes */
  className?: string;
}

export function InteractiveDotGrid({
  spacing = 28,
  influenceRadius = 560,
  baseRadius = 0.7,
  maxRadius = 11.7,
  dotColor = "#191A1C",
  idleTimeout = 500,
  fadeSpeed = 0.08,
  globalMouse = true,
  idleOpacity = 0,
  activeOpacity = 0.92,
  className,
}: InteractiveDotGridProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId: number | null = null;

    // Mouse & Animation State
    const mouse = {
      x: -9999,
      y: -9999,
      lastMoveTime: 0,
      active: false,
    };

    const smoothMouse = {
      x: -9999,
      y: -9999,
    };

    // Water drop ripple waves
    let ripples: Array<{
      x: number;
      y: number;
      startTime: number;
      duration: number;
      speed: number;
      wavelength: number;
      maxRadius: number;
    }> = [];

    // Smooth activity factor (0 = fully faded / idle, 1 = fully active)
    let currentActivity = idleOpacity;
    let targetActivity = idleOpacity;

    // Helper: Parse hex or rgb to [r, g, b]
    const parseColor = (color: string): [number, number, number] => {
      if (color.startsWith("#")) {
        let hex = color.slice(1);
        if (hex.length === 3) {
          hex = hex.split("").map((c) => c + c).join("");
        }
        const num = parseInt(hex, 16);
        return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
      }
      const match = color.match(/\d+/g);
      if (match && match.length >= 3) {
        return [Number(match[0]), Number(match[1]), Number(match[2])];
      }
      return [25, 26, 28]; // Default Finali dark
    };

    const [r, g, b] = parseColor(dotColor);

    const resize = () => {
      const parent = canvas.parentElement;
      width = parent ? parent.clientWidth : window.innerWidth;
      height = parent ? parent.clientHeight : window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawFrame();
    };

    const startAnimation = () => {
      if (rafId === null) {
        rafId = requestAnimationFrame(loop);
      }
    };

    const stopAnimation = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const drawFrame = () => {
      ctx.clearRect(0, 0, width, height);

      const now = performance.now();
      const isMobile = width <= 768;
      const curSpacing = isMobile ? Math.min(spacing, 24) : spacing;
      const curMaxRadius = isMobile ? 4.2 : maxRadius;
      const curBaseRadius = isMobile ? 0.5 : baseRadius;
      const curInfluence = isMobile ? Math.min(influenceRadius, 160) : influenceRadius;
      const curActiveOpacity = isMobile ? Math.min(activeOpacity, 0.38) : activeOpacity;

      // Clean up expired ripples
      ripples = ripples.filter((rip) => now - rip.startTime < rip.duration);

      const hasMouseEffect = currentActivity > 0.001 && smoothMouse.x !== -9999;
      const hasRipples = ripples.length > 0;

      if (!hasMouseEffect && !hasRipples) {
        return;
      }

      const cols = Math.ceil(width / curSpacing) + 1;
      const rows = Math.ceil(height / curSpacing) + 1;

      // Visibility radius extends across rings
      const fieldRadius = curInfluence * 1.5;

      for (let i = 0; i < cols; i++) {
        const x = i * curSpacing;
        for (let j = 0; j < rows; j++) {
          const y = j * curSpacing;

          let mouseRadius = 0;
          let mouseAlpha = 0;

          // 1. Mouse interaction with concentric rings
          if (hasMouseEffect) {
            const dx = x - smoothMouse.x;
            const dy = y - smoothMouse.y;
            const dist = Math.sqrt(dx * dx + dy * dy);

            if (dist < fieldRadius) {
              const proximity = 1 - dist / fieldRadius;
              const tierFactor = Math.pow(proximity, 2.0);
              mouseRadius = curBaseRadius + (curMaxRadius - curBaseRadius) * tierFactor;

              const alphaFactor = Math.pow(proximity, 1.2);
              mouseAlpha = Math.min(
                1,
                (idleOpacity + alphaFactor * (1 - idleOpacity)) * currentActivity * curActiveOpacity
              );
            }
          }

          // 2. Click ripple waves (water droplet pulse)
          let rippleRadius = 0;
          let rippleAlpha = 0;

          for (let rIdx = 0; rIdx < ripples.length; rIdx++) {
            const rip = ripples[rIdx];
            const elapsed = now - rip.startTime;
            const progress = elapsed / rip.duration;
            const waveFront = elapsed * rip.speed;

            const rdx = x - rip.x;
            const rdy = y - rip.y;
            const rdist = Math.sqrt(rdx * rdx + rdy * rdy);

            const deltaWave = rdist - waveFront;

            if (Math.abs(deltaWave) < rip.wavelength * 2.2) {
              const phase = (deltaWave / rip.wavelength) * Math.PI * 2;
              const envelope = Math.exp(-Math.pow(deltaWave / (rip.wavelength * 0.85), 2));
              const temporalDecay = (1 - progress) * (1 - progress * 0.5);
              const spatialDecay = Math.max(0, 1 - rdist / rip.maxRadius);

              const wave = (Math.cos(phase) * 0.5 + 0.5) * envelope * temporalDecay * spatialDecay;

              if (wave > 0.01) {
                rippleRadius = Math.max(rippleRadius, wave * (maxRadius + 1));
                rippleAlpha = Math.max(rippleAlpha, wave * activeOpacity);
              }
            }
          }

          const finalRadius = Math.max(mouseRadius, rippleRadius);
          const finalAlpha = Math.min(1.0, mouseAlpha + rippleAlpha);

          if (finalAlpha > 0.008 && finalRadius > 0.2) {
            ctx.beginPath();
            ctx.arc(x, y, finalRadius, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${finalAlpha.toFixed(3)})`;
            ctx.fill();
          }
        }
      }
    };

    const loop = () => {
      const now = performance.now();

      const dx = mouse.x - smoothMouse.x;
      const dy = mouse.y - smoothMouse.y;
      let lagDist = Math.sqrt(dx * dx + dy * dy);

      // Smooth delayed follow
      if (mouse.active) {
        if (smoothMouse.x === -9999) {
          smoothMouse.x = mouse.x;
          smoothMouse.y = mouse.y;
          lagDist = 0;
        } else {
          smoothMouse.x += dx * 0.06;
          smoothMouse.y += dy * 0.06;
        }
      }

      // Opacity goes to 0 as smoothMouse reaches mouse
      let targetActivity = idleOpacity;
      if (mouse.active && lagDist > 2.0) {
        targetActivity = Math.min(1.0, (lagDist - 2.0) / 32.0);
      }

      const delta = targetActivity - currentActivity;
      if (Math.abs(delta) > 0.001) {
        const speed = delta > 0 ? 0.15 : fadeSpeed;
        currentActivity += delta * speed;
      } else {
        currentActivity = targetActivity;
      }

      // Clean cutoff when reaching the mouse
      if (lagDist < 1.0) {
        currentActivity = Math.max(0, currentActivity - fadeSpeed * 1.5);
        if (currentActivity < 0.005) {
          currentActivity = idleOpacity;
          smoothMouse.x = mouse.x;
          smoothMouse.y = mouse.y;
        }
      }

      drawFrame();

      const isStillMoving = mouse.active && lagDist >= 1.0;
      const hasActiveRipples = ripples.length > 0;

      // Keep running if active or currently fading out or catching up or ripples active
      if (currentActivity > idleOpacity + 0.001 || isStillMoving || hasActiveRipples) {
        rafId = requestAnimationFrame(loop);
      } else {
        currentActivity = idleOpacity;
        drawFrame();
        stopAnimation();
      }
    };

    // Pointer Event Handlers
    const handlePointerMove = (e: MouseEvent | PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const newX = e.clientX - rect.left;
      const newY = e.clientY - rect.top;

      if (Math.abs(newX - mouse.x) < 1.0 && Math.abs(newY - mouse.y) < 1.0) {
        return;
      }

      mouse.x = newX;
      mouse.y = newY;
      mouse.active = true;

      startAnimation();
    };

    const handlePointerLeave = () => {
      mouse.active = false;
      startAnimation();
    };

    const handlePointerDown = (e: MouseEvent | PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      ripples.push({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        startTime: performance.now(),
        duration: 1600,
        speed: 0.42,
        wavelength: 55,
        maxRadius: Math.max(width, height) * 0.8,
      });
      startAnimation();
    };

    const resizeObserver = new ResizeObserver(() => {
      resize();
    });

    if (canvas.parentElement) {
      resizeObserver.observe(canvas.parentElement);
    }

    resize();

    const targetElement = globalMouse ? window : (canvas.parentElement || canvas);
    targetElement.addEventListener("pointermove", handlePointerMove as EventListener, { passive: true });
    targetElement.addEventListener("pointerleave", handlePointerLeave as EventListener, { passive: true });
    targetElement.addEventListener("pointerdown", handlePointerDown as EventListener, { passive: true });

    return () => {
      stopAnimation();
      resizeObserver.disconnect();
      targetElement.removeEventListener("pointermove", handlePointerMove as EventListener);
      targetElement.removeEventListener("pointerleave", handlePointerLeave as EventListener);
      targetElement.removeEventListener("pointerdown", handlePointerDown as EventListener);
    };
  }, [
    spacing,
    influenceRadius,
    baseRadius,
    maxRadius,
    dotColor,
    idleTimeout,
    fadeSpeed,
    globalMouse,
    idleOpacity,
    activeOpacity,
  ]);

  return (
    <canvas
      ref={canvasRef}
      className={cn("pointer-events-none block", className)}
      style={{ width: "100%", height: "100%" }}
    />
  );
}

export default InteractiveDotGrid;
