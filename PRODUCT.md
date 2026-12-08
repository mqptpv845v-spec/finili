# Product

<!-- impeccable:product-schema 1 -->

This record was derived from [`docs/STRATEGY.md`](docs/STRATEGY.md), [`AGENTS.md`](AGENTS.md) and [`README.md`](README.md) on 2026-12-05. Facts marked *(inferred)* need a human confirmation; edit them in place rather than adding a second source of truth.

## Platform

web

## Users

- **Primary**: production managers, designers and creatives at European creative agencies and in-house brand teams. They receive a media plan as a spreadsheet from a media agency and must turn it into production-ready artwork on a deadline. Europe-first: Stockholm is the testbed, then the Nordics, DACH, the UK and wider Europe. *(inferred)*
- **Secondary**: the media agency planner who shares the plan, and the production partner or printer who receives a `/p/[id]` link. *(inferred)*

## Product Purpose

Finali is the operational layer between media planning and creative production: it turns fragmented campaign spreadsheets into verified specs, clean production briefs, validated deliverables and traceable approvals. Success for the current module, Finali Plan, means an agency can drop a plan and immediately get a shareable, spec-checked production overview -- no account, no sales call. Official Plan launch is Q1 2027.

## Positioning

Three things a neighbouring tool could not truthfully copy by shipping a feature: commercial rates, budgets and personal contact data are stripped **locally in the browser** before any payload leaves the device; publisher specifications are a verified European Spec Hub rather than a guess; and the entry point stays zero-login so the product spreads through shared `/p/[id]` links.

## Operating Context

- Input is whatever the agency actually sends: `.xlsx`, `.csv`, `.numbers`, or a pasted Google Sheet, typically 40+ rows, often reworked late in the week before a production deadline.
- Output is consumed by print (offset and digital), OOH/DOOH, display, social and audio/video production, each with publisher-specific trim, bleed, safe margins and ICC profiles.
- Sharing happens through clean `/p/[id]` links, with optional password protection; recipients are not Finali users and must not be asked to sign in.
- The tools are used at a desk, on a laptop with a spreadsheet open beside the browser. **Desktop-first is a product decision**: Plan and the later Check / Approve / Route / Automate tools are not designed for phones, and mobile work in them is paused. Below `md` the tool routes show a calm "built for desktop" notice; shared `/p/[id]` links stay readable on phones because a production partner may open what they were sent. The marketing site (`/`, `/products/*`) must look good on phones.
- Publishers are named as they are known in the market (e.g. **Bauer Media Outdoor**), while legacy spreadsheet aliases stay in matching data so old agency files still parse.

## Capabilities and Constraints

- **Finali Plan today**: browser-local sanitization (`sanitizeWorkbookBuffer`), deterministic spreadsheet parsing plus an optional AI pass, publisher Spec Hub, scale-accurate format cards, 1:10 `.idml` and `.svg` templates, timelines, calendars, notes, and shareable links.
- **No login wall, email gate or pricing page in Plan.** Accounts and flat team SaaS pricing start with Check and Approve.
- **Roadmap order is fixed**: Plan → Check → Approve → Route → Automate. Automate (master-layout resizing) is roughly two years out; never describe Finali today as an automated layout generator.
- **100% English** across UI, marketing, code and docs.
- The legacy name *Briefd* is retired and must not reappear in code, copy, routes or docs.
- AI is infrastructure, never a marketing claim.

## Brand Commitments

- **Voice**: calm, precise, editorial -- written by agency insiders who know the pain of a 47-row spreadsheet on a Friday afternoon. No AI hype, no growth-bro tone.
- **Visual identity**: 100% flat prepress aesthetic. The binding rules (palette, Instrument Sans, flat 1px borders, no shadows or hover transforms) live in [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md) and are not restated here.
- Roadmap claims are honest: describe only what ships.

## Evidence on Hand

- `Mediaplan/` -- golden test workbooks used by `scripts/verify-plan-pipeline.mjs`. Never alter without updating the tests.
- `src/data/specHub/*.json` -- verified publisher specifications (print, OOH, DOOH, display, social, audio/video).
- `docs/STRATEGY.md`, `docs/DESIGN_SYSTEM.md`, `docs/PLAN-IMPORT-SPEED.md`, `docs/RATE-LIMITS.md`.
- **Absent**: customer testimonials, case studies, press coverage, benchmarks or pricing figures. Do not fabricate any of them.

## Product Principles

1. **No friction before value.** A visitor must reach a usable plan without an account, an email address or a demo request.
2. **Privacy is architecture, not a promise.** Commercial data is removed in the browser; that boundary is enforced in code and never relaxed for convenience.
3. **Verified specs over guesses.** The Spec Hub is the moat; unverified publisher data is worse than none.
4. **Honest roadmap.** Ship claims match shipped features.
5. **Calm craft over AI theatre.** The product feels like production software, not a demo.

## Open Decisions

- No product-specific accessibility standard has been recorded. A WCAG 2.2 AA baseline on a desktop-first web app is assumed but **unconfirmed**.
