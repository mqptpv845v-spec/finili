# Finali

**Finali** is the operational layer bridging **media planning** and **creative production** -- built for European agencies and in-house teams.

> Current focus: **Finali Plan** (Open Beta → Q1 2027 launch)

---

## Product Suite

Finali rolls out sequentially across five focused modules:

| # | Module | Status | Overview |
|---|---|---|---|
| `01` | **Finali Plan** | **Live (Open Beta)** | Drop any `.xlsx`, `.numbers`, `.csv`, or pasted Google Sheet to strip prices locally in your browser, view scale-accurate visual format cards, cross-check verified Nordic & European publisher specs, download 1:10 `.idml` & `.svg` templates, track deadlines, and share one clean link (`/p/[id]`) with zero login friction. |
| `02` | **Finali Check** | Up next | Calm, plain-language PDF preflight tied directly to the specs organized in Finali Plan. |
| `03` | **Finali Approve** | Up next | Timestamped client artwork review and legally traceable sign-off (eIDAS + European agency/print terms). |
| `04` | **Finali Route** | Later | Package, rename, and route approved deliverables to printers and publishers. |
| `05` | **Finali Automate** | Future | Deterministic master-layout-to-multi-format resizing engine. |

---

## Getting Started

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment** (copy `.env.example` to `.env.local`):
   - `GEMINI_API_KEY` (or `DEEPSEEK_API_KEY`) -- optional for the multi-agent spreadsheet parser; local deterministic parsing works offline without keys.
   - `BLOB_STORE_ID` / `PLANS_BLOB_STORE_ID` -- optional Vercel Blob store for `/p/[id]` shared links; falls back to `./.data/plans/` in local development.

3. **Run development server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) (marketing site) or [http://localhost:3000/plan](http://localhost:3000/plan) (Finali Plan workspace).

### Production setup (Vercel)

The workspace works without any of these, but the AI pass and shared `/p/[id]` links only work once they are set in the Vercel project (Production) and a new deployment is created.

| Variable | What breaks without it | Command |
|---|---|---|
| `GEMINI_API_KEY` | No AI pass; imports stay on the deterministic local parse | `vercel env add GEMINI_API_KEY production` |
| `GEMINI_MODEL` + `GEMINI_MODEL_LITE` | Pipeline probes which models the key can reach on every cold start | `vercel env add GEMINI_MODEL production` (`gemini-3.5-flash-lite`) |
| `BLOB_STORE_ID` | Sharing returns `503` -- serverless cannot write `./.data/plans` | `vercel blob create-store finali-plans --access private --region arn1` (connects and sets the ID) |
| `UPSTASH_REDIS_REST_URL` + `_TOKEN` | Rate limits and AI budget are per instance instead of global | optional, for AI-budget protection |

Rate limits and the AI budget are layered and configurable via `ANALYZE_MAX_*`
environment variables -- see [`docs/RATE-LIMITS.md`](docs/RATE-LIMITS.md).

Verify a deployment with `GET /api/health`; it reports which integrations are live, the pinned model, the shared rate-limit state, and today's budget usage. Environment changes only take effect after a redeploy (`vercel redeploy <deployment-url>`).

---

## Scripts

- `npm run dev` -- Start Next.js development server
- `npm run test:plan` -- Run deterministic pipeline, Spec Hub, privacy sanitizer, golden workbook, and brand/design invariant checks
- `npm run test:ai-replay` -- Opt-in AI replay suite (requires `FINALI_AI_REPLAY=1` + `GEMINI_API_KEY`/`DEEPSEEK_API_KEY`)
- `npm run lint` -- Run ESLint
- `npm run build` -- Build production bundle

---

## Documentation

- [`AGENTS.md`](AGENTS.md) -- Shared rules and architecture guide for all coding agents
- [`CLAUDE.md`](CLAUDE.md) -- Quick-start instructions for Claude Code
- [`docs/STRATEGY.md`](docs/STRATEGY.md) -- Product roadmap, European positioning, and brand guardrails
- [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md) -- Prepress visual language, Tone-on-Tone color tokens, and typography scale
- [`docs/PLAN-IMPORT-SPEED.md`](docs/PLAN-IMPORT-SPEED.md) -- AI import pipeline latency measurements and architecture notes
- [`docs/RATE-LIMITS.md`](docs/RATE-LIMITS.md) -- rate limit layers, AI budget caps, and how to read `/api/health`

Production deployments are triggered by pushes to `main` in `mqptpv845v-spec/finili` -- the Vercel project is linked to that repository, so there is no separate deploy step.
