# Rule: Unified Typography Scale

> Canonical source: `docs/DESIGN_SYSTEM.md` §3 (Typography) and §4 rule 7. If this rule and the design system disagree, the design system (and CI) win.

Finali uses **100% Instrument Sans** everywhere. Never use `font-mono` utility classes anywhere in React components (keep `--font-mono: 'Instrument Sans', ...` in `src/app/globals.css` as a fallback override).

Typography follows two strict contexts:

1. **Marketing & Editorial Pages** (`/`, `/products/plan`, `/products/check`):
   Use the Golden Ratio (`φ = 1.618`) fluid classes defined in `src/app/globals.css`:
   - `h1` / `.h1`, `h2` / `.h2`, `h3` / `.h3`, `h4` / `.h4`
   - `.text-lead`, `.text-body`, `.text-ui`

2. **Application Workspace** (`/plan`, `/p/[id]`):
   Use clean integer pixel steps only:
   - **Dropzone Hero**: `48px` (desktop) / `30px` (mobile)
   - **Headings**: `30px`, `24px`, `20px`, `18px`, `16px`, `14px`
   - **Body & UI Controls**: `13px`, `12px`, `11px`
   - **Miniature Artboard & Diagram Labels**: `10px`

Never introduce fractional or uncurated pixel sizes (`8px`, `9px`, `9.5px`, `10.5px`, `11.5px`, `12.5px`, `15px`, `17px`, `22px`, `26px`, `28px`, `36px`). These are enforced by CI in `verify-plan-pipeline.mjs`.
