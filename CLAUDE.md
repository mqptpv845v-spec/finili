# CLAUDE.md

Start every task by reading [`AGENTS.md`](AGENTS.md) -- it is the shared engineering and product constitution for all coding agents in this repository.

## Quick Orientation
- **Product & Roadmap**: `Plan` (Open Beta, Q1 2027 launch) → `Check` → `Approve` (accounts + pricing start here) → `Route` → `Automate` (~2 years out). Read [`docs/STRATEGY.md`](docs/STRATEGY.md).
- **Design Rules**: Short version -- flat `1px` borders (no `shadow-*`), no `uppercase`, no `font-mono`, no hover `scale`/`translate`, `#7C705A` + `#FFFFA8` (never `#95886D`/`#FFFE7D`). Never write an en or em dash: write `--`, and render it through `<Dash />` or `withDashes()` (`src/components/Dash.tsx`) so the pair never breaks across lines. The canonical, always-current source is [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md); `.gemini/rules/*.md` mirror it for Gemini.
- **Language & Brand**: 100% English, Europe-first, never mention retired `Briefd` or "boring AI".
- **Import Performance**: Read [`docs/PLAN-IMPORT-SPEED.md`](docs/PLAN-IMPORT-SPEED.md) before touching `src/lib/plan/agents/` or `excelParser.ts`.
- **Verify**: Always run `npm run test:plan`, `npm run lint`, and `npm run build` after changes.
