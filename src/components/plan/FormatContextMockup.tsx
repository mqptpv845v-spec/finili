"use client";

import React, { useId } from "react";
import type { MediaFormatItem } from "@/types/mediaPlan";
import { showsAspectRatio } from "@/lib/plan/formatHelpers";
import { HUMAN_SCALE_COLOR, HUMAN_SCALE_HEIGHT, HUMAN_SCALE_PATH } from "./HumanScaleFigure";

const INK = "#191A1C";
const PAPER = "#FFFFFF";
const PHONE_FRAME = "#3A3B3F";
const PHONE_BEZEL = "#0B0B0C";
const PERSON = HUMAN_SCALE_COLOR;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface SlotTone {
  fill: string;
  stroke: string;
  text: string;
}

interface SceneProps {
  format: MediaFormatItem;
  tone: SlotTone;
}

const SLOT_TONES: Partial<Record<MediaFormatItem["sectionCategory"], SlotTone>> = {
  "Social Media (SoMe)": { fill: "#FFFFA8", stroke: "#7C705A", text: "#4A4232" },
  "Digital Display & High-Impact": { fill: "#FFADEB", stroke: "#520037", text: "#520037" },
  "Out of Home (OOH)": { fill: "#84CCEF", stroke: "#173537", text: "#173537" },
  "Digital Out of Home (DOOH)": { fill: "#D9F0FB", stroke: "#173537", text: "#173537" },
  "Newsprint & Magazines (Print)": { fill: "#C8CCD1", stroke: INK, text: INK },
  Video: { fill: "#FFC8B4", stroke: "#C94420", text: "#5C1C0C" },
};

const NEUTRAL_TONE: SlotTone = { fill: "#EAEAEA", stroke: INK, text: INK };

/** Largest size with the given width/height ratio that fits inside the box. */
function fitRatio(ratio: number, maxW: number, maxH: number): { w: number; h: number } {
  const w = Math.min(maxW, maxH * ratio);
  return { w, h: w / ratio };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function useSvgId(prefix: string): string {
  return `${prefix}-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
}

function heartPath(cx: number, cy: number): string {
  return `M${cx} ${cy + 4.6} C${cx - 5.8} ${cy + 0.6} ${cx - 5.6} ${cy - 4.8} ${cx - 2.6} ${cy - 4.8} C${cx - 1.2} ${cy - 4.8} ${cx - 0.4} ${cy - 3.9} ${cx} ${cy - 3} C${cx + 0.4} ${cy - 3.9} ${cx + 1.2} ${cy - 4.8} ${cx + 2.6} ${cy - 4.8} C${cx + 5.6} ${cy - 4.8} ${cx + 5.8} ${cy + 0.6} ${cx} ${cy + 4.6} Z`;
}

function sendPath(cx: number, cy: number): string {
  return `M${cx - 4.5} ${cy - 4.5} L${cx + 5} ${cy} L${cx - 4.5} ${cy + 4.5} L${cx - 2.5} ${cy} Z`;
}

function bookmarkPath(cx: number, cy: number): string {
  return `M${cx - 3.5} ${cy - 5} H${cx + 3.5} V${cy + 5} L${cx} ${cy + 2.4} L${cx - 3.5} ${cy + 5} Z`;
}

function Figure({ caption, children }: { caption: string; children: React.ReactNode }) {
  return (
    <figure className="w-full flex flex-col items-center gap-3">
      {children}
      <figcaption className="text-[12px] text-[#191A1C]/60">{caption}</figcaption>
    </figure>
  );
}

function Bar({
  x,
  y,
  w,
  h = 4,
  opacity = 0.16,
}: {
  x: number;
  y: number;
  w: number;
  h?: number;
  opacity?: number;
}) {
  if (w <= 0 || h <= 0) return null;
  return (
    <rect x={x} y={y} width={w} height={h} rx={Math.min(h / 2, 2)} fill={INK} fillOpacity={opacity} />
  );
}

const LINE_WIDTHS = [1, 0.94, 0.97, 0.9, 0.6];

function TextLines({
  x,
  y,
  w,
  bottom,
  lineH = 3.5,
  gap = 4.5,
}: {
  x: number;
  y: number;
  w: number;
  bottom: number;
  lineH?: number;
  gap?: number;
}) {
  const count = Math.max(0, Math.floor((bottom - y + gap) / (lineH + gap)));
  if (w <= 0 || count === 0) return null;
  return (
    <g>
      {Array.from({ length: count }, (_, i) => (
        <Bar
          key={i}
          x={x}
          y={y + i * (lineH + gap)}
          w={w * LINE_WIDTHS[i % LINE_WIDTHS.length]}
          h={lineH}
          opacity={0.14}
        />
      ))}
    </g>
  );
}

/** The booked format, drawn at its own width/height ratio with its size inside when it fits. */
function Slot({
  rect,
  tone,
  format,
  labelOffset = 0,
}: {
  rect: Rect;
  tone: SlotTone;
  format: MediaFormatItem;
  labelOffset?: number;
}) {
  const { x, y, w, h } = rect;
  const digital = showsAspectRatio(format);
  const primary = digital ? format.ratioLabel : format.dimensions;
  const showPrimary = w >= primary.length * (digital ? 7 : 5.4) + 10 && h >= 20;
  const showDims =
    digital && showPrimary && w >= format.dimensions.length * 5.6 + 12 && h >= 44;
  const cx = x + w / 2;
  const cy = y + h / 2 + labelOffset;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill={tone.fill} stroke={tone.stroke} strokeWidth={1} />
      {showPrimary && (
        <text
          x={cx}
          y={showDims ? cy - 1 : cy + 4}
          textAnchor="middle"
          fontSize={digital ? 12 : 11}
          fontWeight={700}
          fill={tone.text}
        >
          {primary}
        </text>
      )}
      {showDims && (
        <text x={cx} y={cy + 13} textAnchor="middle" fontSize={10} fill={tone.text}>
          {format.dimensions}
        </text>
      )}
    </g>
  );
}

function Ground({ y, width, height }: { y: number; width: number; height: number }) {
  return (
    <g>
      <rect x={0} y={y} width={width} height={height} fill="#EDEDED" />
      <rect x={0} y={y} width={width} height={1} fill={INK} fillOpacity={0.18} />
    </g>
  );
}

/** 175 cm standing silhouette (y = 0 head to y = 175 feet in a 60 × 175 cm box). */
function Person({ x, groundY, heightPx }: { x: number; groundY: number; heightPx: number }) {
  const k = heightPx / HUMAN_SCALE_HEIGHT;
  return (
    <g
      transform={`translate(${x} ${groundY}) scale(${k}) translate(0 -${HUMAN_SCALE_HEIGHT})`}
      fill={PERSON}
    >
      <path d={HUMAN_SCALE_PATH} fillRule="evenodd" />
    </g>
  );
}

// Phone: a 390 × 844 pt screen drawn at 172 × 372.
const SCREEN: Rect = { x: 14, y: 14, w: 172, h: 372 };
const SCREEN_BOTTOM = SCREEN.y + SCREEN.h;
const STATUS_BOTTOM = 42;

function StatusBar({ ink }: { ink: string }) {
  return (
    <g fill={ink}>
      <text x={44} y={33} textAnchor="middle" fontSize={10.5} fontWeight={600}>
        9:41
      </text>
      {[0, 1, 2, 3].map((i) => (
        <rect
          key={i}
          x={133 + i * 3.3}
          y={33 - (3.4 + i * 1.6)}
          width={2.2}
          height={3.4 + i * 1.6}
          rx={0.6}
        />
      ))}
      <path d="M152.9 33.2 L148.3 28.6 A6.5 6.5 0 0 1 157.5 28.6 Z" />
      <rect
        x={160.5}
        y={25.5}
        width={17}
        height={8.5}
        rx={2.4}
        fill="none"
        stroke={ink}
        strokeOpacity={0.45}
      />
      <rect x={162} y={27} width={12} height={5.5} rx={1.3} />
      <rect x={178.2} y={28.2} width={1.4} height={3} rx={0.7} fillOpacity={0.45} />
    </g>
  );
}

function PhoneFrame({
  label,
  screenFill,
  statusInk,
  homeInk,
  children,
}: {
  label: string;
  screenFill: string;
  statusInk: string;
  homeInk: string;
  children: React.ReactNode;
}) {
  const clipId = useSvgId("phone-screen");
  return (
    <svg viewBox="0 0 200 400" className="w-full max-w-[200px] h-auto" role="img" aria-label={label}>
      <defs>
        <clipPath id={clipId}>
          <rect x={SCREEN.x} y={SCREEN.y} width={SCREEN.w} height={SCREEN.h} rx={24} />
        </clipPath>
      </defs>
      <rect x={5.5} y={84} width={4} height={18} rx={1.5} fill={PHONE_FRAME} />
      <rect x={5.5} y={114} width={4} height={32} rx={1.5} fill={PHONE_FRAME} />
      <rect x={5.5} y={152} width={4} height={32} rx={1.5} fill={PHONE_FRAME} />
      <rect x={190.5} y={128} width={4} height={50} rx={1.5} fill={PHONE_FRAME} />
      <rect x={8} y={8} width={184} height={384} rx={31} fill={PHONE_FRAME} />
      <rect x={9.5} y={9.5} width={181} height={381} rx={29.5} fill={PHONE_BEZEL} />
      <g clipPath={`url(#${clipId})`}>
        <rect x={SCREEN.x} y={SCREEN.y} width={SCREEN.w} height={SCREEN.h} fill={screenFill} />
        {children}
      </g>
      <StatusBar ink={statusInk} />
      <rect x={74} y={21} width={52} height={16} rx={8} fill="#000000" />
      <rect x={68} y={378} width={64} height={4} rx={2} fill={homeInk} />
    </svg>
  );
}

function PlayBadge({ cx, cy }: { cx: number; cy: number }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={8} fill={INK} fillOpacity={0.7} />
      <path d={`M${cx - 2.6} ${cy - 4} L${cx + 4} ${cy} L${cx - 2.6} ${cy + 4} Z`} fill={PAPER} />
    </g>
  );
}

function AppTabBar() {
  const y = 357;
  const xs = [0, 1, 2, 3, 4].map((i) => SCREEN.x + (SCREEN.w * (i + 0.5)) / 5);
  return (
    <g>
      <rect x={SCREEN.x} y={344} width={SCREEN.w} height={SCREEN_BOTTOM - 344} fill={PAPER} />
      <rect x={SCREEN.x} y={344} width={SCREEN.w} height={0.8} fill={INK} fillOpacity={0.1} />
      <g fill="none" stroke={INK} strokeWidth={1.3} strokeLinejoin="round" strokeLinecap="round">
        <path d={`M${xs[0] - 5} ${y + 0.5} L${xs[0]} ${y - 4.5} L${xs[0] + 5} ${y + 0.5} V${y + 5} H${xs[0] - 5} Z`} />
        <circle cx={xs[1] - 0.8} cy={y - 0.8} r={3.8} />
        <path d={`M${xs[1] + 2} ${y + 2} L${xs[1] + 4.8} ${y + 4.8}`} />
        <rect x={xs[2] - 4.8} y={y - 4.8} width={9.6} height={9.6} rx={2.6} />
        <path d={`M${xs[2]} ${y - 2.4} V${y + 2.4} M${xs[2] - 2.4} ${y} H${xs[2] + 2.4}`} />
        <rect x={xs[3] - 4.8} y={y - 4.8} width={9.6} height={9.6} rx={2.6} />
        <path d={`M${xs[3] - 1.4} ${y - 2.2} L${xs[3] + 2.4} ${y} L${xs[3] - 1.4} ${y + 2.2} Z`} />
        <circle cx={xs[4]} cy={y} r={4.8} />
      </g>
    </g>
  );
}

function FeedScene({ format, tone, video = false }: SceneProps & { video?: boolean }) {
  const ratio = format.width / format.height;
  const top = 92;
  const size = fitRatio(ratio, SCREEN.w, 340 - top);
  const creative: Rect = { x: SCREEN.x + (SCREEN.w - size.w) / 2, y: top, ...size };
  const bottom = creative.y + creative.h;
  const actionsY = bottom + 13;
  const nextY = bottom + 50;
  const caption = video ? "Video in a feed on a phone" : "Feed post on a phone";
  return (
    <Figure caption={caption}>
      <PhoneFrame
        label={`${caption}, ${format.dimensions}`}
        screenFill={PAPER}
        statusInk={INK}
        homeInk={INK}
      >
        <Bar x={26} y={49} w={44} h={9} opacity={0.85} />
        <g fill="none" stroke={INK} strokeWidth={1.2} strokeLinejoin="round">
          <path d={heartPath(156, 53.5)} />
          <path d={sendPath(172, 53.5)} />
        </g>
        <circle cx={28} cy={78} r={8.5} fill={tone.fill} stroke={tone.stroke} strokeWidth={1} />
        <Bar x={42} y={72.5} w={50} h={5} opacity={0.75} />
        <Bar x={42} y={81} w={32} h={4} opacity={0.3} />
        {[0, 1, 2].map((i) => (
          <circle key={i} cx={165 + i * 4.5} cy={78} r={1.3} fill={INK} />
        ))}
        <Slot rect={creative} tone={tone} format={format} />
        {video && <PlayBadge cx={creative.x + 15} cy={bottom - 15} />}
        <g fill="none" stroke={INK} strokeWidth={1.2} strokeLinejoin="round">
          <path d={heartPath(26, actionsY)} />
          <circle cx={44} cy={actionsY} r={4.6} />
          <path d={sendPath(61, actionsY)} />
          <path d={bookmarkPath(172, actionsY)} />
        </g>
        <Bar x={22} y={bottom + 24} w={128} h={4} opacity={0.55} />
        <Bar x={22} y={bottom + 33} w={92} h={4} opacity={0.22} />
        {nextY < 330 && (
          <g>
            <circle cx={28} cy={nextY + 8} r={8.5} fill={INK} fillOpacity={0.12} />
            <Bar x={42} y={nextY + 3} w={56} h={5} opacity={0.5} />
            <rect
              x={SCREEN.x}
              y={nextY + 22}
              width={SCREEN.w}
              height={SCREEN_BOTTOM - nextY - 22}
              fill={INK}
              fillOpacity={0.06}
            />
          </g>
        )}
        <AppTabBar />
      </PhoneFrame>
    </Figure>
  );
}

function StoryScene({ format, tone, video = false }: SceneProps & { video?: boolean }) {
  const ratio = format.width / format.height;
  const areaBottom = 349;
  const fullWidthHeight = SCREEN.w / ratio;
  let creative: Rect;
  if (fullWidthHeight <= areaBottom - STATUS_BOTTOM) {
    creative = { x: SCREEN.x, y: STATUS_BOTTOM, w: SCREEN.w, h: fullWidthHeight };
  } else {
    const size = fitRatio(ratio, SCREEN.w, SCREEN.h);
    creative = {
      x: SCREEN.x + (SCREEN.w - size.w) / 2,
      y: SCREEN.y + (SCREEN.h - size.h) / 2,
      ...size,
    };
  }
  const bottom = creative.y + creative.h;
  const right = creative.x + creative.w;
  const overlayTop = Math.max(creative.y, STATUS_BOTTOM);
  const segmentW = (creative.w - 22) / 3;
  const showReplyBar = !video && bottom <= areaBottom + 0.5;
  const caption = video ? "Vertical video on a phone" : "Story on a phone";
  return (
    <Figure caption={caption}>
      <PhoneFrame
        label={`${caption}, ${format.dimensions}`}
        screenFill="#000000"
        statusInk={creative.y < STATUS_BOTTOM - 4 ? INK : PAPER}
        homeInk={bottom > 374 ? INK : PAPER}
      >
        <Slot rect={creative} tone={tone} format={format} />
        {video ? (
          <g>
            <g
              fill="none"
              stroke={INK}
              strokeOpacity={0.75}
              strokeWidth={1.3}
              strokeLinejoin="round"
            >
              <path d={heartPath(right - 14, bottom - 92)} />
              <circle cx={right - 14} cy={bottom - 68} r={5} />
              <path d={sendPath(right - 14, bottom - 44)} />
            </g>
            <circle cx={creative.x + 16} cy={bottom - 40} r={6} fill={INK} fillOpacity={0.7} />
            <Bar x={creative.x + 26} y={bottom - 42.5} w={44} h={5} opacity={0.7} />
            <Bar
              x={creative.x + 10}
              y={bottom - 27}
              w={Math.min(110, creative.w - 44)}
              h={4}
              opacity={0.4}
            />
            <rect
              x={creative.x}
              y={bottom - 3}
              width={creative.w}
              height={3}
              fill={INK}
              fillOpacity={0.15}
            />
            <rect x={creative.x} y={bottom - 3} width={creative.w * 0.35} height={3} fill={tone.stroke} />
          </g>
        ) : (
          <g>
            {[0, 1, 2].map((i) => (
              <rect
                key={i}
                x={creative.x + 8 + i * (segmentW + 3)}
                y={overlayTop + 6}
                width={segmentW}
                height={2}
                rx={1}
                fill={INK}
                fillOpacity={i === 0 ? 0.75 : 0.22}
              />
            ))}
            <circle cx={creative.x + 17} cy={overlayTop + 21} r={7} fill={INK} fillOpacity={0.75} />
            <Bar x={creative.x + 29} y={overlayTop + 16.5} w={40} h={4.5} opacity={0.7} />
            <Bar x={creative.x + 29} y={overlayTop + 23.5} w={26} h={3.5} opacity={0.35} />
            {creative.h >= 200 && (
              <g>
                <rect
                  x={creative.x + (creative.w - 78) / 2}
                  y={bottom - 30}
                  width={78}
                  height={18}
                  rx={9}
                  fill={PAPER}
                />
                <text
                  x={creative.x + creative.w / 2}
                  y={bottom - 18}
                  textAnchor="middle"
                  fontSize={8.5}
                  fontWeight={600}
                  fill={INK}
                >
                  Learn more
                </text>
              </g>
            )}
          </g>
        )}
        {showReplyBar && (
          <g
            fill="none"
            stroke={PAPER}
            strokeOpacity={0.6}
            strokeWidth={1.2}
            strokeLinejoin="round"
          >
            <rect x={24} y={354} width={118} height={18} rx={9} />
            <path d={heartPath(157, 363)} />
            <path d={sendPath(174, 363)} />
          </g>
        )}
      </PhoneFrame>
    </Figure>
  );
}

function MobileWebScene({ format, tone }: SceneProps) {
  const ratio = format.width / format.height;
  const text = `${format.formatName} ${format.publisher}`.toLowerCase();
  const contentBottom = 340;
  const centerX = SCREEN.x + SCREEN.w / 2;
  const takeover =
    (format.width >= 720 && ratio < 0.8) ||
    /topscroll|takeover|fullscreen|interstitial|interscroll/.test(text);
  const sticky = !takeover && /sticky/.test(text);
  // Ad width relative to a 390 px wide phone viewport.
  const trueW = (Math.min(format.width, 390) / 390) * SCREEN.w;
  const trueH = trueW / ratio;

  let slot: Rect;
  if (takeover) {
    const size = fitRatio(ratio, SCREEN.w, contentBottom - 66);
    slot = { x: centerX - size.w / 2, y: 66, ...size };
  } else if (sticky) {
    const size = trueH <= 110 ? { w: trueW, h: trueH } : fitRatio(ratio, trueW, 110);
    slot = { x: centerX - size.w / 2, y: contentBottom - size.h, ...size };
  } else if (trueH <= contentBottom - 132) {
    slot = { x: centerX - trueW / 2, y: 132, w: trueW, h: trueH };
  } else {
    const size =
      trueH <= contentBottom - 80 ? { w: trueW, h: trueH } : fitRatio(ratio, trueW, contentBottom - 80);
    slot = { x: centerX - size.w / 2, y: 80, ...size };
  }
  const showHeadline = sticky || (!takeover && slot.y >= 132);
  const caption = takeover ? "Full screen on a phone" : "In an article on a phone";

  return (
    <Figure caption={caption}>
      <PhoneFrame
        label={`${caption}, ${format.dimensions}`}
        screenFill={PAPER}
        statusInk={INK}
        homeInk={INK}
      >
        <Bar x={26} y={48} w={42} h={8} opacity={0.85} />
        {[0, 1, 2].map((i) => (
          <rect
            key={i}
            x={162}
            y={47.5 + i * 4}
            width={12}
            height={1.6}
            rx={0.8}
            fill={INK}
            fillOpacity={0.7}
          />
        ))}
        <rect x={SCREEN.x} y={62} width={SCREEN.w} height={0.8} fill={INK} fillOpacity={0.1} />
        {showHeadline && (
          <g>
            <Bar x={26} y={72} w={148} h={7} opacity={0.8} />
            <Bar x={26} y={83} w={112} h={7} opacity={0.8} />
            <Bar x={26} y={96} w={60} h={3.5} opacity={0.3} />
            <TextLines x={26} y={106} w={148} bottom={sticky ? slot.y - 12 : 118} />
          </g>
        )}
        {!takeover && (
          <text x={slot.x} y={slot.y - 4} fontSize={7} fill={INK} fillOpacity={0.45}>
            Ad
          </text>
        )}
        <Slot rect={slot} tone={tone} format={format} />
        {!sticky && <TextLines x={26} y={slot.y + slot.h + 10} w={148} bottom={contentBottom} />}
        <rect
          x={SCREEN.x}
          y={344}
          width={SCREEN.w}
          height={SCREEN_BOTTOM - 344}
          fill="#F2F2F2"
        />
        <rect x={SCREEN.x} y={344} width={SCREEN.w} height={0.8} fill={INK} fillOpacity={0.1} />
        <rect x={26} y={350} width={148} height={20} rx={10} fill={PAPER} />
        <Bar x={78} y={358} w={44} h={4} opacity={0.35} />
      </PhoneFrame>
    </Figure>
  );
}

function ArticleBlock({ x, y, w, bottom }: { x: number; y: number; w: number; bottom: number }) {
  if (bottom - y < 17) return null;
  const imageH = Math.min(72, bottom - y - 34);
  return (
    <g>
      <Bar x={x} y={y} w={w * 0.82} h={6.5} opacity={0.8} />
      <Bar x={x} y={y + 10} w={w * 0.5} h={6.5} opacity={0.8} />
      {imageH > 12 && (
        <rect x={x} y={y + 24} width={w} height={imageH} fill={INK} fillOpacity={0.07} />
      )}
      <TextLines x={x} y={y + 32 + Math.max(imageH, 0)} w={w} bottom={bottom} />
    </g>
  );
}

function SidebarBlock({ x, y, w, bottom }: { x: number; y: number; w: number; bottom: number }) {
  if (bottom - y < 12) return null;
  const boxH = Math.min(54, bottom - y);
  return (
    <g>
      <rect x={x} y={y} width={w} height={boxH} fill={INK} fillOpacity={0.06} />
      <TextLines x={x} y={y + boxH + 8} w={w} bottom={bottom} />
    </g>
  );
}

function DesktopScene({ format, tone }: SceneProps) {
  const clipId = useSvgId("browser");
  const ratio = format.width / format.height;
  const win: Rect = { x: 4, y: 4, w: 412, h: 282 };
  const contentBottom = win.y + win.h - 8;
  // The browser viewport stands for a 1280 px wide page with a 1000 px content column.
  const scale = win.w / 1280;
  const container = { x: win.x + (win.w - 1000 * scale) / 2, w: 1000 * scale };
  const main = { x: container.x, w: 680 * scale };
  const side = { x: container.x + 700 * scale, w: 300 * scale };
  const trueW = Math.min(format.width, 1280) * scale;
  const trueH = trueW / ratio;
  const placement =
    ratio >= 2.5 ? "banner" : ratio < 1.25 && trueW <= side.w * 1.08 ? "sidebar" : "inline";
  const slotTop = placement === "inline" ? 84 : 58;
  const size =
    trueH <= contentBottom - slotTop
      ? { w: trueW, h: trueH }
      : fitRatio(ratio, trueW, contentBottom - slotTop);
  const inMain = size.w <= main.w;
  const slotX =
    placement === "sidebar"
      ? side.x + (side.w - size.w) / 2
      : placement === "inline" && inMain
        ? main.x + (main.w - size.w) / 2
        : win.x + (win.w - size.w) / 2;
  const slot: Rect = { x: slotX, y: slotTop, ...size };
  const slotBottom = slot.y + slot.h;

  return (
    <Figure caption="On a news site, desktop">
      <svg
        viewBox="0 0 420 290"
        className="w-full max-w-[420px] h-auto"
        role="img"
        aria-label={`On a news site, desktop, ${format.dimensions}`}
      >
        <defs>
          <clipPath id={clipId}>
            <rect x={win.x} y={win.y} width={win.w} height={win.h} rx={8} />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          <rect x={win.x} y={win.y} width={win.w} height={win.h} fill={PAPER} />
          <rect x={win.x} y={win.y} width={win.w} height={24} fill="#EFEFEF" />
          {[0, 1, 2].map((i) => (
            <circle key={i} cx={17 + i * 11} cy={16} r={3.3} fill={INK} fillOpacity={0.18} />
          ))}
          <rect x={130} y={9.5} width={160} height={13} rx={6.5} fill={PAPER} />
          <Bar x={182} y={14} w={56} h={4} opacity={0.3} />
          <Bar x={main.x} y={36} w={48} h={8} opacity={0.85} />
          {[0, 1, 2, 3].map((i) => (
            <Bar
              key={i}
              x={container.x + container.w - 20 - i * 28}
              y={38}
              w={20}
              h={4}
              opacity={0.35}
            />
          ))}
          <rect x={win.x} y={50} width={win.w} height={0.8} fill={INK} fillOpacity={0.1} />

          {placement === "banner" && (
            <g>
              <ArticleBlock x={main.x} y={slotBottom + 10} w={main.w} bottom={contentBottom} />
              <SidebarBlock x={side.x} y={slotBottom + 10} w={side.w} bottom={contentBottom} />
            </g>
          )}
          {placement === "sidebar" && (
            <g>
              <ArticleBlock x={main.x} y={58} w={main.w} bottom={contentBottom} />
              <TextLines x={side.x} y={slotBottom + 10} w={side.w} bottom={contentBottom} />
            </g>
          )}
          {placement === "inline" && (
            <g>
              <Bar x={main.x} y={58} w={main.w * 0.82} h={6.5} opacity={0.8} />
              <Bar x={main.x} y={68} w={main.w * 0.5} h={6.5} opacity={0.8} />
              <TextLines
                x={inMain ? main.x : container.x}
                y={slotBottom + 10}
                w={inMain ? main.w : container.w}
                bottom={contentBottom}
              />
              {inMain && <SidebarBlock x={side.x} y={58} w={side.w} bottom={contentBottom} />}
            </g>
          )}
          <Slot rect={slot} tone={tone} format={format} />
        </g>
        <rect
          x={win.x + 0.5}
          y={win.y + 0.5}
          width={win.w - 1}
          height={win.h - 1}
          rx={7.5}
          fill="none"
          stroke={INK}
          strokeOpacity={0.25}
        />
      </svg>
    </Figure>
  );
}

function formatSeconds(totalSeconds: number): string {
  const seconds = Math.round(totalSeconds);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function PlayerScene({ format, tone }: SceneProps) {
  const ratio = format.width / format.height;
  const size = fitRatio(ratio, 372, 200);
  const video: Rect = { x: (420 - size.w) / 2, y: 14, ...size };
  const cx = video.x + video.w / 2;
  const playY = video.y + video.h / 2 - 16;
  const controlsY = video.y + video.h + 14;
  const duration = format.durationSec ? `0:00 / ${formatSeconds(format.durationSec)}` : null;
  const trackX = video.x + 18;
  const trackW = video.w - 18 - (duration ? 62 : 4);
  return (
    <Figure caption="In a video player">
      <svg
        viewBox={`0 0 420 ${controlsY + 22}`}
        className="w-full max-w-[420px] h-auto"
        role="img"
        aria-label={`In a video player, ${format.dimensions}`}
      >
        <rect x={video.x - 8} y={video.y - 8} width={video.w + 16} height={video.h + 36} rx={8} fill={INK} />
        <Slot rect={video} tone={tone} format={format} labelOffset={14} />
        <circle cx={cx} cy={playY} r={14} fill={INK} fillOpacity={0.82} />
        <path d={`M${cx - 4.5} ${playY - 7} L${cx + 7.5} ${playY} L${cx - 4.5} ${playY + 7} Z`} fill={PAPER} />
        <path
          d={`M${video.x + 1} ${controlsY - 4} L${video.x + 8} ${controlsY} L${video.x + 1} ${controlsY + 4} Z`}
          fill={PAPER}
        />
        <rect x={trackX} y={controlsY - 1.5} width={trackW} height={3} rx={1.5} fill={PAPER} fillOpacity={0.25} />
        <rect x={trackX} y={controlsY - 1.5} width={trackW * 0.35} height={3} rx={1.5} fill={tone.fill} />
        {duration && (
          <text
            x={video.x + video.w}
            y={controlsY + 3}
            textAnchor="end"
            fontSize={9}
            fill={PAPER}
            fillOpacity={0.7}
          >
            {duration}
          </text>
        )}
      </svg>
    </Figure>
  );
}

function DoohScene({ format, tone }: SceneProps) {
  const ratio = format.width / format.height;
  const groundY = 262;
  const cx = 210;
  const portrait = ratio < 1;
  const pad = portrait ? 7 : 8;
  const screen = portrait ? fitRatio(ratio, 130, 196) : fitRatio(ratio, 300, 150);
  const housing = { w: screen.w + pad * 2, h: screen.h + pad * 2 };
  const standH = portrait ? 36 : 64;
  const hx = cx - housing.w / 2;
  const hy = groundY - standH - housing.h;
  return (
    <Figure caption="On a digital screen">
      <svg
        viewBox="0 0 420 290"
        className="w-full max-w-[420px] h-auto"
        role="img"
        aria-label={`On a digital screen, ${format.dimensions}`}
      >
        <Ground y={groundY} width={420} height={28} />
        {portrait ? (
          <g fill={INK}>
            <rect x={cx - housing.w * 0.14} y={hy + housing.h - 2} width={housing.w * 0.28} height={standH - 3} />
            <rect x={cx - housing.w * 0.36} y={groundY - 5} width={housing.w * 0.72} height={5} rx={1.5} />
          </g>
        ) : (
          <rect x={cx - 9} y={hy + housing.h - 2} width={18} height={standH + 2} fill={INK} />
        )}
        <rect x={hx} y={hy} width={housing.w} height={housing.h} rx={6} fill={INK} />
        <Slot rect={{ x: hx + pad, y: hy + pad, ...screen }} tone={tone} format={format} />
      </svg>
    </Figure>
  );
}

interface MmPart {
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
  outline?: boolean;
}

/** Physical OOH, drawn in millimetres next to a 175 cm person. Ground is y = 0. */
function OutdoorScene({ format, tone }: SceneProps) {
  const W = format.width;
  const H = format.height;
  const ratio = W / H;
  const frame = clamp(Math.max(W, H) * 0.035, 35, 220);
  const housingW = W + frame * 2;
  const housingH = H + frame * 2;
  const personW = 640;
  const parts: MmPart[] = [];
  let panelBottom: number;
  let personX: number;
  let minX: number;
  let maxX: number;
  let top: number;

  if (ratio >= 1.25 && W >= 2000) {
    const bottom = Math.max(1800, H * 0.7);
    const postW = clamp(W * 0.04, 150, 450);
    for (const at of W > 6000 ? [0.25, 0.75] : [0.5]) {
      parts.push({ x: housingW * at - postW / 2, y: 0, w: postW, h: bottom, fill: INK });
    }
    parts.push({ x: 0, y: bottom, w: housingW, h: housingH, fill: INK });
    panelBottom = bottom + frame;
    personX = -personW - 500;
    minX = personX - 250;
    maxX = housingW + 250;
    top = bottom + housingH;
  } else if (ratio < 1.25 && H >= 1400 && H <= 2400) {
    const bottom = 250;
    const post = 60;
    const glassW = 1700;
    const overhang = 150;
    const roofT = 110;
    const roofY = Math.max(bottom + housingH + 180, 2300);
    parts.push({ x: -glassW - post, y: 0, w: post, h: roofY, fill: INK });
    parts.push({ x: -glassW, y: bottom, w: glassW, h: housingH, fill: PAPER, outline: true });
    parts.push({ x: housingW, y: 0, w: post, h: roofY, fill: INK });
    parts.push({
      x: -glassW - post - overhang,
      y: roofY,
      w: glassW + housingW + post * 2 + overhang * 2,
      h: roofT,
      fill: INK,
    });
    parts.push({ x: 0, y: bottom, w: housingW, h: housingH, fill: INK });
    panelBottom = bottom + frame;
    personX = -glassW + 420;
    minX = -glassW - post - overhang - 150;
    maxX = housingW + post + overhang + 150;
    top = roofY + roofT;
  } else {
    const bottom = H <= 1200 ? 700 : 400;
    const legW = clamp(frame * 1.2, 45, 180);
    parts.push({ x: frame, y: 0, w: legW, h: bottom, fill: INK });
    parts.push({ x: housingW - frame - legW, y: 0, w: legW, h: bottom, fill: INK });
    parts.push({ x: 0, y: bottom, w: housingW, h: housingH, fill: INK });
    panelBottom = bottom + frame;
    personX = -personW - 400;
    minX = personX - 250;
    maxX = housingW + 250;
    top = bottom + housingH;
  }
  top = Math.max(top, 1750) + 200;

  const vbW = 420;
  const sceneW = maxX - minX;
  const s = Math.min((vbW - 20) / sceneW, 250 / top);
  const groundY = top * s;
  const vbH = groundY + 24;
  const offsetX = (vbW - sceneW * s) / 2;
  const toSvg = (part: { x: number; y: number; w: number; h: number }): Rect => ({
    x: offsetX + (part.x - minX) * s,
    y: groundY - (part.y + part.h) * s,
    w: part.w * s,
    h: part.h * s,
  });
  const panel = toSvg({ x: frame, y: panelBottom, w: W, h: H });

  return (
    <Figure caption="Next to a person, 175 cm tall">
      <svg
        viewBox={`0 0 ${vbW} ${vbH}`}
        className="w-full max-w-[420px] h-auto"
        role="img"
        aria-label={`Next to a person 175 cm tall, ${format.dimensions}`}
      >
        <Ground y={groundY} width={vbW} height={vbH - groundY} />
        {parts.map((part, i) => {
          const r = toSvg(part);
          return (
            <rect
              key={i}
              x={r.x}
              y={r.y}
              width={r.w}
              height={r.h}
              fill={part.fill}
              stroke={part.outline ? INK : undefined}
              strokeOpacity={part.outline ? 0.25 : undefined}
            />
          );
        })}
        <Slot rect={panel} tone={tone} format={format} />
        <Person x={offsetX + (personX - minX) * s} groundY={groundY} heightPx={1750 * s} />
      </svg>
    </Figure>
  );
}

function ColumnText({
  region,
  columnW,
  gap,
  patternId,
}: {
  region: Rect;
  columnW: number;
  gap: number;
  patternId: string;
}) {
  if (region.w < columnW * 0.4 || region.h < 6) return null;
  const count = Math.max(1, Math.round((region.w + gap) / (columnW + gap)));
  const w = (region.w - gap * (count - 1)) / count;
  return (
    <g>
      {Array.from({ length: count }, (_, i) => (
        <rect
          key={i}
          x={region.x + i * (w + gap)}
          y={region.y}
          width={w}
          height={region.h}
          fill={`url(#${patternId})`}
        />
      ))}
    </g>
  );
}

function LinePattern({ id }: { id: string }) {
  return (
    <pattern id={id} patternUnits="userSpaceOnUse" width={6} height={3.3}>
      <rect x={0} y={0} width={6} height={1.2} fill={INK} fillOpacity={0.22} />
    </pattern>
  );
}

const NEWSPAPER_PAGES = [
  { caption: "On a tabloid newspaper page", typeW: 252, typeH: 365, pageW: 280, pageH: 400 },
  { caption: "On a broadsheet newspaper page", typeW: 380, typeH: 530, pageW: 410, pageH: 570 },
];

function NewspaperScene({ format, tone }: SceneProps) {
  const patternId = useSvgId("news-lines");
  const W = format.width;
  const H = format.height;
  const page = NEWSPAPER_PAGES.find((p) => W <= p.typeW + 2 && H <= p.typeH + 2) ?? {
    caption: "On a newspaper page",
    typeW: W,
    typeH: H,
    pageW: W + 28,
    pageH: H + 36,
  };
  const vbW = 300;
  const s = Math.min((vbW - 24) / page.pageW, 330 / page.pageH);
  const sheet: Rect = { x: (vbW - page.pageW * s) / 2, y: 8, w: page.pageW * s, h: page.pageH * s };
  const type: Rect = {
    x: sheet.x + ((page.pageW - page.typeW) / 2) * s,
    y: sheet.y + ((page.pageH - page.typeH) / 2) * s,
    w: page.typeW * s,
    h: page.typeH * s,
  };
  const adW = Math.min(W, page.typeW) * s;
  const adH = Math.min(H, page.typeH) * s;
  const ad: Rect = { x: type.x + type.w - adW, y: type.y + type.h - adH, w: adW, h: adH };
  const gutter = 4 * s;
  const columnW = 48 * s;
  const above: Rect = { x: type.x, y: type.y, w: type.w, h: ad.y - type.y - gutter };
  const beside: Rect = { x: type.x, y: ad.y, w: ad.x - type.x - gutter, h: ad.h };
  const hasHeadline = above.h >= 34;
  const imageW = Math.min(columnW * 2 + gutter, above.w);
  const imageH = Math.min(64, above.h - 30);

  return (
    <Figure caption={page.caption}>
      <svg
        viewBox={`0 0 ${vbW} ${sheet.h + 16}`}
        className="w-full max-w-[300px] h-auto"
        role="img"
        aria-label={`${page.caption}, ${format.dimensions}`}
      >
        <defs>
          <LinePattern id={patternId} />
        </defs>
        <rect x={sheet.x} y={sheet.y} width={sheet.w} height={sheet.h} fill="#FBFBF9" stroke={INK} strokeOpacity={0.25} />
        <Bar x={type.x} y={type.y - 9} w={34} h={2.5} opacity={0.5} />
        <Bar x={type.x + type.w - 10} y={type.y - 9} w={10} h={2.5} opacity={0.5} />
        <rect x={type.x} y={type.y - 4} width={type.w} height={0.8} fill={INK} fillOpacity={0.25} />
        {hasHeadline ? (
          <g>
            <Bar x={above.x} y={above.y} w={above.w * 0.92} h={7} opacity={0.8} />
            <Bar x={above.x} y={above.y + 11} w={above.w * 0.58} h={7} opacity={0.8} />
            <ColumnText
              region={{ x: above.x, y: above.y + 26, w: above.w, h: above.h - 26 }}
              columnW={columnW}
              gap={gutter}
              patternId={patternId}
            />
            {imageH > 12 && (
              <rect x={above.x} y={above.y + 26} width={imageW} height={imageH} fill="#E4E4E2" />
            )}
          </g>
        ) : (
          <ColumnText region={above} columnW={columnW} gap={gutter} patternId={patternId} />
        )}
        <ColumnText region={beside} columnW={columnW} gap={gutter} patternId={patternId} />
        <Slot rect={ad} tone={tone} format={format} />
      </svg>
    </Figure>
  );
}

function MagazineScene({ format, tone }: SceneProps) {
  const patternId = useSvgId("magazine-lines");
  const W = format.width;
  const H = format.height;
  const fullWidth = W >= 180;
  const fullHeight = H >= 240;
  let pageW: number;
  let pageH: number;
  if (fullWidth && fullHeight) {
    pageW = W;
    pageH = H;
  } else if (fullWidth) {
    pageW = W;
    pageH = Math.max(H + 40, Math.round(W * 1.3));
  } else if (fullHeight) {
    pageH = H;
    pageW = Math.max(W + 40, Math.round(H / 1.3));
  } else {
    pageW = Math.max(215, W + 28);
    pageH = Math.max(280, H + 28);
  }

  const vbW = 420;
  const s = Math.min((vbW - 20) / (pageW * 2), 300 / pageH);
  const pw = pageW * s;
  const ph = pageH * s;
  const left: Rect = { x: (vbW - pw * 2) / 2, y: 8, w: pw, h: ph };
  const right: Rect = { x: left.x + pw, y: 8, w: pw, h: ph };
  const m = 14 * s;
  const gap = 4 * s;
  const columnW = (pw - m * 2 - gap) / 2;
  const aw = W * s;
  const ah = H * s;

  let ad: Rect;
  const free: Rect[] = [];
  if (fullWidth && fullHeight) {
    ad = right;
  } else if (fullWidth) {
    ad = { x: right.x, y: right.y + ph - ah, w: aw, h: ah };
    free.push({ x: right.x + m, y: right.y + m, w: pw - m * 2, h: ad.y - right.y - m - gap });
  } else if (fullHeight) {
    ad = { x: right.x + pw - aw, y: right.y, w: aw, h: ah };
    free.push({ x: right.x + m, y: right.y + m, w: ad.x - right.x - m - gap, h: ph - m * 2 });
  } else if (W >= H) {
    ad = { x: right.x + (pw - aw) / 2, y: right.y + ph - m - ah, w: aw, h: ah };
    free.push({ x: right.x + m, y: right.y + m, w: pw - m * 2, h: ad.y - right.y - m - gap });
  } else {
    ad = { x: right.x + pw - m - aw, y: right.y + ph - m - ah, w: aw, h: ah };
    free.push({ x: right.x + m, y: right.y + m, w: pw - m * 2, h: ad.y - right.y - m - gap });
    free.push({ x: right.x + m, y: ad.y, w: ad.x - right.x - m - gap, h: ah });
  }

  const text: Rect = { x: left.x + m, y: left.y + m, w: pw - m * 2, h: ph - m * 2 };
  const imageH = text.h * 0.42;

  return (
    <Figure caption="In a magazine spread">
      <svg
        viewBox={`0 0 ${vbW} ${ph + 16}`}
        className="w-full max-w-[420px] h-auto"
        role="img"
        aria-label={`In a magazine spread, ${format.dimensions}`}
      >
        <defs>
          <LinePattern id={patternId} />
        </defs>
        <rect x={left.x} y={left.y} width={pw * 2} height={ph} fill={PAPER} stroke={INK} strokeOpacity={0.25} />
        <Bar x={text.x} y={text.y} w={text.w * 0.8} h={8} opacity={0.8} />
        <Bar x={text.x} y={text.y + 12} w={text.w * 0.5} h={8} opacity={0.8} />
        <rect x={text.x} y={text.y + 28} width={text.w} height={imageH} fill="#E4E4E2" />
        <ColumnText
          region={{ x: text.x, y: text.y + 36 + imageH, w: text.w, h: text.h - 36 - imageH }}
          columnW={columnW}
          gap={gap}
          patternId={patternId}
        />
        {free.map((region, i) => (
          <ColumnText key={i} region={region} columnW={columnW} gap={gap} patternId={patternId} />
        ))}
        <Slot rect={ad} tone={tone} format={format} />
        <rect x={right.x - 5} y={right.y} width={10} height={ph} fill={INK} fillOpacity={0.05} />
        <rect x={right.x - 0.4} y={right.y} width={0.8} height={ph} fill={INK} fillOpacity={0.3} />
      </svg>
    </Figure>
  );
}

function PlainScene({ format, tone }: SceneProps) {
  const ratio = format.width / format.height;
  const size = fitRatio(ratio, 360, 220);
  return (
    <Figure caption="True proportions">
      <svg
        viewBox={`0 0 420 ${size.h + 20}`}
        className="w-full max-w-[420px] h-auto"
        role="img"
        aria-label={`True proportions, ${format.dimensions}`}
      >
        <Slot rect={{ x: (420 - size.w) / 2, y: 10, ...size }} tone={tone} format={format} />
      </svg>
    </Figure>
  );
}

type SceneKind =
  | "story"
  | "reel"
  | "feed"
  | "feed-video"
  | "mobile-web"
  | "desktop"
  | "player"
  | "dooh"
  | "outdoor"
  | "newspaper"
  | "magazine"
  | "plain";

function isMobileDisplay(format: MediaFormatItem, text: string, ratio: number): boolean {
  if (/desktop|dator/.test(text)) return false;
  if (/mobil|phone|\bapp\b/.test(text)) return true;
  if (format.width >= 320 && format.width <= 414) return true;
  return format.width >= 720 && ratio < 0.8;
}

function pickScene(format: MediaFormatItem): SceneKind {
  const ratio = format.width / format.height;
  const text = `${format.formatName} ${format.publisher}`.toLowerCase();
  const isVideo = format.categoryTag === "Video" || /\b(reels?|tiktok|shorts|video)\b/.test(text);
  switch (format.sectionCategory) {
    case "Social Media (SoMe)":
      if (isVideo && ratio < 0.8) return "reel";
      if (ratio < 0.65) return "story";
      return isVideo ? "feed-video" : "feed";
    case "Video":
      if (ratio < 0.8) return "reel";
      return ratio < 1.25 ? "feed-video" : "player";
    case "Digital Display & High-Impact":
      return isMobileDisplay(format, text, ratio) ? "mobile-web" : "desktop";
    case "Out of Home (OOH)":
      return "outdoor";
    case "Digital Out of Home (DOOH)":
      return "dooh";
    case "Newsprint & Magazines (Print)":
      if (format.unit !== "mm") return "plain";
      return /magazine|magasin|tidskrift|weekend|\ba4\b/.test(text) || format.bleedMm > 0
        ? "magazine"
        : "newspaper";
    default:
      return "plain";
  }
}

/**
 * Shows a format where it will be seen. The booked area always keeps the
 * format's own width/height ratio; only the surroundings are illustrative.
 */
export function FormatContextMockup({ format }: { format: MediaFormatItem }) {
  if (!(format.width > 0 && format.height > 0)) return null;
  const props: SceneProps = { format, tone: SLOT_TONES[format.sectionCategory] ?? NEUTRAL_TONE };
  switch (pickScene(format)) {
    case "story":
      return <StoryScene {...props} />;
    case "reel":
      return <StoryScene {...props} video />;
    case "feed":
      return <FeedScene {...props} />;
    case "feed-video":
      return <FeedScene {...props} video />;
    case "mobile-web":
      return <MobileWebScene {...props} />;
    case "desktop":
      return <DesktopScene {...props} />;
    case "player":
      return <PlayerScene {...props} />;
    case "dooh":
      return <DoohScene {...props} />;
    case "outdoor":
      return <OutdoorScene {...props} />;
    case "newspaper":
      return <NewspaperScene {...props} />;
    case "magazine":
      return <MagazineScene {...props} />;
    default:
      return <PlainScene {...props} />;
  }
}
