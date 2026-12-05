# Rule: Tone-on-Tone Color System

> Canonical source: `docs/DESIGN_SYSTEM.md` §2 (Color System) and §4 rule 2. If this rule and the design system disagree, the design system wins.

Enforce Finali's Tone-on-Tone color pairings on all marketing sections, editorial modules, headers/footers, and crop marks:

1. **Petroleum & Cyan**: Background `#173537` + Text/Marks `#84CCEF`
2. **Plum & Magenta**: Background `#520037` + Text/Marks `#FFADEB`
3. **Taupe & Yellow**: Background `#7C705A` + Text/Marks `#FFFFA8` (WCAG AA 4.64:1)
4. **Charcoal & Off-White**: Background `#191A1C` + Text/Marks `#F5F5F5` / `#FFFFFF`

Do not introduce uncurated brand colors or mix unrelated color families on marketing surfaces. Never use deprecated `#95886D` or `#FFFE7D`.

Inside the Finali Plan workspace (`/plan`, `/p/[id]`), media-channel badges, stripes, calendar bars, and status alerts must use the centralized tokens in `src/lib/plan/categoryStyles.ts` and `src/lib/plan/formatHelpers.ts` rather than ad-hoc hex values.
