# Making media plan import faster

Status: Items A–G implemented (Web Worker sanitization remains optional future work if needed).

## 1. What actually happens today

Upload goes through `parseMediaPlanHybrid` (`src/lib/plan/excelParser.ts:1532`):

```
file ──► sanitizeWorkbookBuffer (browser)  ──► local parse (browser, instant)
                 │
                 └─► POST /api/plan/analyze (SSE)
                        Agent 1  layout   ── LLM (whole workbook, 140k chars)
                        Agent 2  extract  ── LLM × N tables, 4 in parallel
                        Agent 3  match    ── RAG + LLM (lite) on unclear rows
                        Agent 4  qa       ── deterministic, <10 ms
                        ──► client throws away the local result and uses the AI one
```

The AI result always replaces the local parse, and the user waits for all four
agents before seeing anything.

## 2. Measured timings

From `parseReport.agentTimingsMs` stored on real plans (`.data/plans`):

| plan | sheets | formats | layout | extract | match | qa | total |
|---|--:|--:|--:|--:|--:|--:|--:|
| a | 4 | 77 | 2.2 s | 9.7 s | 1.8 s | 1 ms | **13.6 s** |
| b | 1 | 31 | 1.9 s | 8.4 s | 3.7 s | 0 ms | **13.9 s** |
| c | 2 | 17 | 15.3 s | 2.9 s | 1.9 s | 4 ms | **20.2 s** |
| d | 4 | 111 | 11.0 s | 12.2 s | 4.3 s | 2 ms | **27.5 s** |
| e | 4 | 80 | 16.9 s | 11.2 s | 2.0 s | 8 ms | **30.1 s** |

Two things stand out:

- **Layout is wildly unstable** — 1.9 s to 16.9 s for the same job. That spread is
  not "the model thinking harder"; it is retries and model fallbacks. All five plans
  ended up on `gemini-flash-lite-latest`, which is the *third* string in the
  `aistudio` standard-tier candidate list (`llmClient.ts:168`). Every request
  therefore walks past the configured model and the next default first.
- **Extract is the floor** — 8–12 s, and it scales with the number of table blocks.

Local parse + sanitize in the browser does not appear in these numbers because it
is not timed; it is synchronous work on the main thread and is the reason the
loader cannot start animating until parsing is done.

## 3. Where the time goes (in order of payoff)

### A. The fallback chain retries models that cannot work (largest single win)

`getGeminiCandidateModels` puts `cachedMatch`, then `envStd`, then defaults. When
`GEMINI_MODEL` points at a model the key does not have, every single LLM call in
every agent pays for a 404 before trying the next one. With 4–6 extract blocks that
is 4–6 wasted round trips per import.

- Fix: probe the candidate list **once per instance**, cache the winner for the
  whole request (already partly done via `cachedHealthyGemini`, but the probe cost
  is per-first-call and the cache is per cold start).
- Fix: make failures loud — if `GEMINI_MODEL` 404s, log it once at error level with
  the model name. Right now a misconfigured env var silently doubles import time.
- Expected: removes 3–10 s from slow imports, at zero quality cost.

### B. Layout and extract are serialised for no reason

Extract needs the block boundaries from layout. But layout also spends its call on
`deliveryNotes`, client/campaign names and `dominantYear` — none of which extract
needs to *start*.

- Fix: split the layout call into (1) a cheap, tiny "where are the tables on each
  sheet" pass that returns only block ranges, and (2) the notes/meta pass, which
  runs **in parallel with extract**.
- Fix: for a single-sheet, single-table file (plan b: 1.9 s layout + 8.4 s extract
  = 13.9 s), skip layout entirely — `synthesizeFallbackBlocks` already does the
  right thing, and it is free.
- Expected: −2 to −6 s on multi-table files, −2 s on simple ones.

### C. Thinking-token budget is not set

`invokeGeminiRaw` sends `temperature`, `responseMimeType` and `responseSchema` but
no `thinkingConfig`. For structured extraction with a strict JSON schema and
temperature 0.05 there is no reasoning to spend tokens on, yet Gemini 3.x defaults
to a non-zero thinking budget, and the response cannot start until thinking ends.

- Fix: `thinkingConfig: { thinkingBudget: 0 }` for extract and match (both are
  schema-constrained lookups), and a small budget (e.g. 256) for layout, which does
  need some reasoning about stacked sub-tables.
- Expected: typically 30–60 % off time-to-first-token on flash-class models. This
  is the cheapest change in the list, roughly ten lines.
- Risk: some plan layouts need the layout agent's reasoning to split stacked
  sub-tables. Measure against the five stored plans before shipping.

### D. Nothing is shown until every agent is done

The SSE stream already emits progress, but the *plan* only arrives at `complete`.
The local parser has a usable format list in milliseconds.

- Fix: send the local parse in the first SSE event, render the workspace
  immediately with a banner ("Reading publisher specs… 3 of 4 tables"), and let the
  AI result replace it in place. The user is productive in under a second.
- Fix: run the sanitizer in a Web Worker — it caps at 500 rows per sheet
  (`MAX_ROWS_PER_SHEET`) and currently blocks the main thread.
- Expected: perceived time drops from 30 s to ~0 s. Actual time unchanged, which is
  why this should ship **regardless of the other items**, and early.

### E. Spec matching is sequential in chunks

`runSpecMatcherAgent` walks ambiguous items in chunks of 25 **in a `for` loop with
`await`**. Two or three chunks that could run at the same time are serialised.

- Fix: `Promise.all` over chunks (extract already uses `runWithConcurrency`).
- Expected: −1 to −3 s on large plans (plan d spends 4.3 s here).

### F. The client gives up before the server does

`runAISmartParseOnSanitized` aborts at 55 s; `callSingleProvider` caps each call at
28 s; `invokeGeminiRaw` caps each *attempt* at 14 s. On the slow imports above the
layout agent is burning most of its 14 s attempt timeout, so a plan that is only
slightly bigger falls off a cliff: the whole import quietly degrades to the local
parse and the user sees a worse plan, not an error.

- Fix: separate "slow" from "broken". A 14 s attempt timeout is too tight for the
  layout call on a 4-sheet workbook — give layout 25 s and let the SSE keep the UI
  alive, or retry the layout call once with the same model before falling back.
- Expected: fewer silent quality drops on large plans, which today look like
  "import worked but the plan is wrong".

### G. No cache

Re-importing the same file (very common while a planner iterates) redoes all four
agents. Extracted deliverables for a given sheet + dominant year are deterministic.

- Fix: hash the serialized block text and cache layout + extract results
  (in-memory LRU per instance is enough; plan imports repeat within minutes).
- Expected: near-instant re-import.

## 4. Suggested order

Ship in this sequence — each step is independently shippable and verifiable
against the five stored plans:

1. **D — show the local plan immediately.** Biggest perceived win, no quality risk.
2. **A — fix the model fallback chain.** Biggest real win, no quality risk.
3. **C — thinking budget.** Ten lines, large win, needs a quality check.
4. **E — parallel match chunks.** Small, obvious.
5. **B — split layout, overlap notes.** Structural, medium effort.
6. **F + G — timeouts and caching.** Safety net and icing.

## 5. How to verify

- Replay the five stored plans through the API and record `agentTimingsMs` before
  and after each step, plus the golden set of formats (publisher, formatName,
  width × height, deadline) diffed field by field. Speed must never be bought with
  a format that disappears or a deadline that moves by a day.
- Keep a small set of adversarial files: stacked platform sub-tables, a copy-only
  sheet, year-less deadlines, and a 500-row sheet.
- Instrument the browser side too — sanitize + local parse time is currently
  invisible and may be a meaningful part of the perceived wait on large files.

## Done

- **D implemented.** `parseMediaPlanHybrid` now emits `partialPlan` as soon as the
  local parse has formats; the workspace opens behind a non-blocking "still
  checking sizes" banner and the AI result swaps in when it arrives. Measured on
  `Mediaplan/Spec. SoMe & Programatic.xlsx`: **238 ms to a usable plan** instead
  of ~12 s.
- **A partly implemented.** Root cause was worse than assumed: `GEMINI_MODEL`
  pointed at `gemini-flash-latest`, which answers 503 under load. The old loop
  marked the *endpoint* unhealthy and kept walking candidates, so a single
  successful call retired the whole chain for 2 minutes — and then, on expiry,
  layout paid 4-6 s on the dead model again. Now:
  - a known-good model is tried first and survives the 30 s cooldown;
  - 503/429 stick to the *model*, not the endpoint, and successful models float
    back to the front;
  - when every remaining candidate is known-bad the call fails fast instead of
    burning the 14 s attempt timeout.
  Measured: layout 15.5 s -> 2.0 s on the same file.
- **Still open from A:** the healthy cache is per process, so serverless cold
  starts re-pay the first 503 once. Preferring `GEMINI_MODEL_LITE` (or pointing
  `GEMINI_MODEL` at a model that is not chronically overloaded) removes that too.
- **Model default changed.** `.env.example` and the local `.env.local` now point
  `GEMINI_MODEL` at `gemini-3.5-flash-lite`. Measured: `gemini-flash-latest` and
  `gemini-3.8-flash` both return 429 RESOURCE_EXHAUSTED for this key, while
  `gemini-3.5-flash-lite` answers 200. A cold start now succeeds on its first
  call, and layout runs in 1.8 s. Quality went **up**, not down: the same file
  yields 66 formats instead of 62, and the four extra rows (R34, R41, R42, R63)
  were verified against the spreadsheet as real rows the previous model dropped.
- **C implemented.** `llmClient.ts` supports optional `thinkingBudget` in
  `generationConfig.thinkingConfig` (with automatic retry and per-model memory
  fallback if an endpoint returns HTTP 400). `extractorAgent` and `specMatcherAgent`
  run with `thinkingBudget: 0`; `layoutAgent` uses `thinkingBudget: 256` for
  block boundary reasoning.
- **E implemented.** `runSpecMatcherAgent` now runs ambiguous 25-item chunks in
  parallel (`runWithConcurrency(..., 4)`) instead of a sequential loop.
- **F implemented.** `llmClient.ts` supports caller-configurable `attemptTimeoutMs`,
  giving `runLayoutBlocksAgent` 24 s (up from 14 s) while keeping `extract` and
  `match` snappy (18 s / 16 s).
- **B implemented.** `tryBuildFastSingleTableLayout` bypasses the LLM layout call
  in 0 ms on clean single-sheet, single-table workbooks (`<= 45` rows, no
  stacked headers). On multi-sheet/stacked plans, `runLayoutBlocksAgent` returns
  only block ranges while `runDeliveryNotesAgent` runs **in parallel** with
  `runExtractorAgent` in `orchestrator.ts`.
- **G implemented.** `orchestrator.ts` caches successful multi-agent results in an
  in-memory LRU cache (max 50 entries, 30 min TTL) keyed by SHA-256 of
  `serializeSanitizedForAI(payload)` so repeated imports are instant and
  deterministic.
