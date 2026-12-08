# Finali Design System

Finali's visual identity draws directly from **prepress and print production** -- sharp hairline crop marks, duplex halftone imagery, flat Tone-on-Tone color blocks, and strict typographic discipline.

> **Canonical source.** This file is the single source of truth for Finali's design system. `AGENTS.md`, `CLAUDE.md` and `.gemini/rules/*.md` summarize it, and CI (`verify-plan-pipeline.mjs`) enforces the hard negatives. If any summary disagrees with this file, this file wins.

---

## 1. Visual Language & Core Components

- **100% Flat & Sharp**: Zero drop shadows (`shadow-*`, `drop-shadow-*`) anywhere. Use crisp `1px` borders (`border-[#191A1C]` or `border-black/15`) for separation and modals.
- **Prepress Registration Marks (`CropFrame` / `CropSeam`)**: `0.5px` hairline corner marks, `12px` arm length, `4px` open corner gap (`#000000` default). Used cleanly around top headers, bottom footers, and major marketing seams.
- **Editorial Halftone Grid**: Continuous halftone alpine/landscape backdrops paired with solid Tone-on-Tone editorial tiles.
- **Signature Button Morph (`.btn-morph`)**: Sharp `0px` rectangular buttons that morph smoothly to `40px` pill radius on hover (`globals.css`). Never scale or translate buttons/cards on hover.
- **4px Spacing Grid**: Keep padding, margins, and gaps aligned to multiples of `4px` (`4px`, `8px`, `12px`, `16px`, `20px`, `24px`, `32px`, `48px`).

---

## 2. Color System

### Marketing & Brand Pairs (Tone-on-Tone)
All marketing pages, editorial blocks, headers, and footers strictly use these 4 Tone-on-Tone pairs:

| Family | Background | Text / Marks | Usage |
|---|---|---|---|
| **Petroleum & Cyan** | `#173537` | `#84CCEF` | Finali Plan accents, active showcase, callouts |
| **Plum & Magenta** | `#520037` | `#FFADEB` | Finali Check accents, editorial blocks, bleed guides |
| **Taupe & Yellow** | `#7C705A` | `#FFFFA8` | Site footer, editorial block, text selection (`WCAG AA 4.64:1`) |
| **Charcoal & Off-White** | `#191A1C` | `#F5F5F5` / `#FFFFFF` | Primary typography, dark CTAs, surfaces |

*Deprecated hexes `#95886D` and `#FFFE7D` must never be used.*

### Application Workspace Tokens
Media-channel category stripes, dots, scale borders, calendar bars, and status badges inside `/plan` and `/p/[id]` are centralized in `src/lib/plan/categoryStyles.ts` and `src/lib/plan/formatHelpers.ts`. Reuse those helpers rather than hardcoding new colors.

---

## 3. Typography System

- **Font Family**: **100% `Instrument Sans`** everywhere. Never apply `font-mono` utility classes in React components (`globals.css` also overrides `--font-mono` to `Instrument Sans`).
- **Casing**: **Never use `uppercase`** or ALL CAPS formatting. Always use Sentence case or Title case.
- **Dashes**: Never use the en dash or em dash. Use `--` (two plain hyphens, typed as on a typewriter) as the only separating or breaking dash: in UI copy, comments, docs, and generated filenames and briefs. Ranges follow the same rule (`1:10 -- 1:20`, `v.8--9`). It is a deliberate nod to typewriter and prepress typesetting, and it keeps typographic filler out of the product.
- **The pair never splits**: a line must never end with one hyphen and start the next with the other. Browsers allow a break straight after a hyphen, so render every visible `--` through `src/components/Dash.tsx`: `<Dash />` inline in JSX, `withDashes(text)` for strings that arrive as data (parse warnings, notes, publisher messages). Copy-paste stays clean because the helper adds markup, not invisible characters. Enforced by the `finali/no-raw-double-dash` ESLint rule, which fails `npm run lint` on a raw pair in JSX text.

### Context A: Marketing & Editorial Pages (`/`, `/products/plan`, `/products/check`)
Use the Golden Ratio (`φ = 1.618`) fluid CSS variables and utility classes in `src/app/globals.css`:
- `h1` / `.h1` (`clamp(3.0rem, 7.45vw, 8.4rem)`)
- `h2` / `.h2` (`clamp(2.4rem, 4.6vw, 5.2rem)`)
- `h3` / `.h3` (`clamp(1.6rem, 2.84vw, 3.2rem)`)
- `h4` / `.h4` (`clamp(1.25rem, 2.22vw, 2.5rem)`)
- `.text-lead`, `.text-body`, `.text-ui`

### Context B: Application Workspace (`/plan`, `/p/[id]`)
Use clean integer pixel steps only:
- **Dropzone Hero**: `48px` (desktop) / `30px` (mobile)
- **Headings & Values**: `30px`, `24px`, `20px`, `18px`, `16px`, `14px`
- **Body & UI Controls**: `13px`, `12px`, `11px`
- **Miniature Artboard & Diagram Labels**: `10px`

Never use fractional pixel sizes (`11.5px`, `10.5px`, `9.5px`, `12.5px`) or sizes below `10px`.

---

## 4. Hard Negative Rules (Enforced by CI / `verify-plan-pipeline.mjs`)

1. No `Briefd` references anywhere in `src/`.
2. No `#FFFE7D` or `#95886D` hex values anywhere in `src/`.
3. No `uppercase` CSS class in `src/`.
4. No `shadow-*` or `drop-shadow-*` CSS classes in `src/`.
5. No hover/group-hover `scale-*` or `translate-*` transforms in `src/`.
6. No `font-mono` CSS class in `src/`.
7. No fractional or uncurated pixel sizes (`8px`, `9px`, `9.5px`, `10.5px`, `11.5px`, `12.5px`, `15px`, `17px`, `22px`, `26px`, `28px`, `36px`).
8. No en dash or em dash characters anywhere in `src/` (`.ts`, `.tsx`, `.css`, `.json`); use `--` instead. Parser character classes that must accept a dash from an incoming spreadsheet use the `\u2013` / `\u2014` escapes rather than the literal characters.

---

## 5. Anti-Ornament Rules (No AI Slop)

Every visual element must earn its place by helping the user read, decide, or act. If it only decorates, remove it.

- **No eyebrow badges or pills above headlines**: Do not place small tinted tags (`Open beta`, `01`, `New`, etc.) above `h1`--`h3` headings. Let the heading carry the hierarchy.
- **No decorative arrows (`→`, `↗`, `ArrowRight`, `ArrowUpRight`) on clickable cards or standard links**: If a card is clickable, its border/hover state and clear title are enough. Never repeat `"Specs →"` or `"View →"` on every item in a grid or table.
- **No badge stacking on cards or rows**: Keep format cards calm. Surface only what changes a production decision (e.g., an unresolved size/spec flag or active status). Do not duplicate information already conveyed by the section header or left border.
- **No double color-coding**: If a table row already carries a channel-colored left border, do not add a second colored dot for the same channel.
- **No frosted glass / `backdrop-blur` in flat surfaces**: Keep sticky headers and bars crisp and solid (`bg-white`) with a `1px` hairline border.
- **No redundant explanatory chrome**: If a view or control is self-evident from its label, do not add a helper sentence above it.
