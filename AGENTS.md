# AGENTS.md -- Finali Engineering & Product Guide

This file is the canonical source of truth for all AI coding agents (Antigravity/Gemini, Claude Code, Codex, Cursor, Windsurf, Copilot) working in the Finali repository.

---

## 1. Mission, Roadmap & Current Focus

Finali bridges **media planning** and **creative production** across Europe, engineered for rapid European expansion and a high-value strategic B2B SaaS exit.

- **Strict Product Sequence**: `01 Finali Plan` → `02 Finali Check` → `03 Finali Approve` → `04 Finali Route` → `05 Finali Automate`
- **Current Build Priority**: **Finali Plan** (Open Beta now, official launch **Q1 2027**).
  - Plan is Finali's zero-login entry point to build brand trust, industry relationships, and viral adoption via shared `/p/[id]` links. Long-term, Plan is bundled into all paid tiers.
  - **Next up**: `Finali Check` and `Finali Approve` (launching close together). User accounts/email login and flat team SaaS pricing start there -- **do not add login walls, email gates, or pricing pages to Finali Plan**.
  - **Long-term**: `Finali Route` later; `Finali Automate` (master-layout resizing engine) is ~2 years out. Never describe Finali today as an automated layout generator.
- **Market & Language**: **100% English** across all UI, marketing copy, code comments, and docs. Europe-first (Stockholm is the testbed, not the ceiling).

Read [`docs/STRATEGY.md`](docs/STRATEGY.md) for the full strategic context.

---

## 2. Non-Negotiable Product & Brand Rules

1. **Zero "Briefd"**: The legacy name *Briefd* is retired. Never reintroduce `/briefd` or the word `Briefd` in code, copy, or docs.
2. **No "Boring AI" or AI Hype**: AI is silent backend infrastructure. Never market "boring AI" or lead with AI buzzwords.
3. **Browser-Local Privacy Boundary**: Commercial data (budgets, net/gross rates, discounts, personal emails, phone numbers) **must** be stripped locally in the browser via `sanitizeWorkbookBuffer` (`src/lib/plan/privacySanitizer.ts`) before any payload is sent to `/api/plan/analyze`. Delivery role emails (`material@`, `annons@`, etc.), booking numbers, and delivery codes must be preserved.
4. **Publisher Naming vs. Aliases**: Display **Bauer Media Outdoor** (not Clear Channel) in user-facing UI and canonical `publisher` fields, while **keeping** `"clear channel"` / `"clearchannel"` in `publisherAliases`, `formatAliases`, and AI extraction prompts so legacy agency spreadsheets still match.
5. **100% Flat Prepress Aesthetic**: [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md) is canonical; `.gemini/rules/*.md` mirror it. Follow both:
   - Colors: `#7C705A` + `#FFFFA8` (never `#95886D` or `#FFFE7D`), `#173537` + `#84CCEF`, `#520037` + `#FFADEB`, `#191A1C` + `#F5F5F5`/`#FFFFFF`.
   - Typography: `Instrument Sans` only (no `font-mono`), no `uppercase`, no fractional pixel sizes (`11.5px`, `10.5px`, `9.5px`, etc.), no `<10px`.
   - Dashes: **never write an en dash or em dash** -- write `--` (two plain hyphens, typewriter style). Render every visible pair through `src/components/Dash.tsx`: `<Dash />` inline in JSX, `withDashes(text)` for strings that arrive as data, so the pair never splits across two lines. `npm run lint` (custom `finali/no-raw-double-dash` rule) and `npm run test:plan` both fail otherwise.
   - No `shadow-*` / `drop-shadow-*` and no hover `scale-*` / `translate-*` transforms (use `.btn-morph`).
6. **Desktop-First Tools, Mobile-Solid Marketing**: The Plan workspace, and the upcoming Check / Approve / Route / Automate tools, are **desktop-first**. Mobile work in the tools is paused -- do not spend effort on narrow-viewport layouts, mobile touch targets, or mobile-only flows there. Below `md`, tool routes render a calm "built for desktop" notice instead of the workspace (`DesktopOnlyNotice`, wired in `src/app/plan/page.tsx`); new tool routes must do the same. Shared `/p/[id]` links are the exception and stay readable on phones. The public marketing site (`/`, `/products/*`) must still look and read well on phones.

---

## 3. Tech Stack & Codebase Map

- **Framework**: Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS v4
- **UI & Motion**: `lucide-react`, `framer-motion` (`FadeIn`), `clsx`, `tailwind-merge`
- **Parsing & Storage**: SheetJS (`xlsx`), custom 4-agent Gemini/DeepSeek pipeline, Vercel Blob (`BLOB_STORE_ID` / `PLANS_BLOB_STORE_ID`) with local `.data/` fallback

Key directories:
- `src/app/` -- App Router pages (`/`, `/plan`, `/p/[id]`, `/products/plan`, `/products/check`) and API routes (`/api/plan/analyze`, `/api/plans`, `/api/plans/[id]`).
- `src/components/marketing/` -- Homepage and product-page sections (`SiteHeader`, `SiteFooter`, `PlanShowcaseSection`, `RoadmapSuiteList`, `FadeIn`).
- `src/components/plan/` -- Finali Plan workspace (`PlanWorkspace`, `DropzoneView`, `PlanCardsView`, `PlanSpreadsheetView`, `PlanDeadlineView`, `PlanCalendarView`, `PlanTimelineView`, `PlanNotesView`, `PlanReview`, `PlanSummaryView`, `FormatDetailDrawer`, `SharePlanModal`, etc.).
- `src/lib/plan/` -- Local sanitizer (`privacySanitizer.ts`), hybrid parser (`excelParser.ts`), multi-agent pipeline (`agents/`), `.idml`/`.svg` generator (`idmlGenerator.ts`), Spec Hub repository (`specHub/`), category styling (`categoryStyles.ts`), sharing (`blobStorage.ts`, `usePlanSharing.ts`).
- `src/data/specHub/` -- Verified publisher specifications (`print.json`, `ooh.json`, `dooh.json`, `display.json`, `social.json`, `audio-video.json`).
- `docs/` -- `STRATEGY.md`, `DESIGN_SYSTEM.md`, `PLAN-IMPORT-SPEED.md`.
- `Mediaplan/` -- Golden test workbooks used by `scripts/verify-plan-pipeline.mjs` (never delete or alter without updating tests).

---

## 4. Design Review Skills

Design-review skills are installed globally for goose in `~/.agents/skills/` (mirrored into `~/.claude/skills/`) and are available in every session. Pick one deliberately instead of running them all:

| Task | Skill |
| --- | --- |
| Filtering out AI slop (eyebrow badges, decorative arrows, redundant chrome, fluff copy) while building or reviewing UI -- pair with `docs/DESIGN_SYSTEM.md` | `antislop` + `antislop-ui` + `antislop-copywriting` |
| Fast, rule-based audit of a page or component with `file:line` findings | `web-design-guidelines` |
| Finding a visual direction for new UI that does not read as a template | `frontend-design` |
| Larger redesigns, critiques, polish, adaptation, with rendered-screenshot checks | `impeccable` |
| Concrete tokens, palettes, font pairings, UX rules, Next.js/React stack guidance | `ui-ux-pro-max` |
| Apple HIG principles: accessibility, typography, color, layout, craft | `apple-design` |

Rules:
- Skill output is **advisory**. Every finding must be checked against §2.5 and [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md) before it becomes a change; the design system always wins.
- Announce conflicts instead of silently adopting a skill's defaults. Common collisions: rounded cards and soft shadows, system fonts instead of Instrument Sans, 44px touch targets, title case, and generous whitespace budgets.
- `PRODUCT.md` (repo root) is the product-truth record read by `impeccable`. It must not contradict `AGENTS.md` or `docs/STRATEGY.md`; update it there, not in a second file.

---

## 5. Required Verification Before Finishing Any Change

Always run all three checks after code, spec, or styling edits:

```bash
npm run test:plan   # deterministic pipeline, golden workbooks & brand/design invariant checks
npm run lint        # ESLint
npm run build       # Full Next.js production build
```
