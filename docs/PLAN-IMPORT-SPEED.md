# Finali Plan import pipeline

Status: all planned optimizations are implemented. This document records the
current design and the few remaining optional items -- it is not a changelog.

## Architecture

```
file ──► sanitizeWorkbookBuffer (browser)  ──► local parse (browser, instant)
                 │
                 └─► POST /api/plan/analyze (SSE)
                        Agent 1  layout   ── LLM (block ranges) + delivery notes in parallel
                        Agent 2  extract  ── LLM × N tables, 4 in parallel
                        Agent 3  match    ── RAG + LLM (lite) on unclear rows
                        Agent 4  qa       ── deterministic, < 10 ms
                        ──► client renders the local plan immediately; AI result swaps in
```

- The local parse is emitted as `partialPlan` as soon as it has formats, so the
  workspace opens behind a non-blocking banner (~238 ms to a usable plan).
- Successful multi-agent results are cached in an in-memory LRU (50 entries,
  30 min TTL) keyed by SHA-256 of the sanitized payload, so re-imports are instant.

## Implemented optimizations

| Item | What changed |
|---|---|
| Show local plan first | Local parse renders immediately; the AI result replaces it when ready. |
| Model fallback chain | Known-good Gemini model cached; 503/429 stick to the *model*, not the endpoint; known-bad candidates fail fast. |
| Thinking budget | Extract and match run with `thinkingBudget: 0`; layout uses `256`. |
| Parallel match chunks | Ambiguous 25-item chunks run via `runWithConcurrency(..., 4)`. |
| Fast single-table layout | `tryBuildFastSingleTableLayout` skips the LLM on clean single-sheet, single-table files. |
| Layout/notes split | Layout returns block ranges; delivery notes run in parallel with extract. |
| Timeouts | Layout 24 s, extract 18 s, match 16 s (was one 14 s attempt for everything). |
| Cache | In-memory LRU keyed by the sanitized payload hash. |
| Pinned model | `GEMINI_MODEL`/`GEMINI_MODEL_LITE` are set in every environment, so a cold start never probes the model list. `gemini-3.5-flash-lite` is pre-seeded as a model that rejects `thinkingConfig`, so it no longer costs a failed `400` round trip per process. |

## Open / optional

- **Cold-start re-probe.** The healthy-model cache is per process, so a
  serverless cold start re-pays the first 503 once. Pointing `GEMINI_MODEL` at a
  model that is not chronically overloaded removes it.
- **Web Worker sanitization (optional).** The sanitizer caps at 500 rows/sheet
  (`MAX_ROWS_PER_SHEET`) and runs on the main thread. Only worth moving if large
  files show visible jank before the loader appears.

## Reference: measured timings (historical)

From `parseReport.agentTimingsMs` on real plans, before the optimizations:

| plan | sheets | formats | layout | extract | match | qa | total |
|---|--:|--:|--:|--:|--:|--:|--:|
| a | 4 | 77 | 2.2 s | 9.7 s | 1.8 s | 1 ms | 13.6 s |
| b | 1 | 31 | 1.9 s | 8.4 s | 3.7 s | 0 ms | 13.9 s |
| c | 2 | 17 | 15.3 s | 2.9 s | 1.9 s | 4 ms | 20.2 s |
| d | 4 | 111 | 11.0 s | 12.2 s | 4.3 s | 2 ms | 27.5 s |
| e | 4 | 80 | 16.9 s | 11.2 s | 2.0 s | 8 ms | 30.1 s |

After the optimizations, layout runs ~2 s on a cold start with
`gemini-3.5-flash-lite`, and perceived time to a usable plan is ~238 ms.

## How to verify

- `npm run test:plan` -- deterministic pipeline, golden workbooks, privacy and brand invariants.
- `npm run test:ai-replay` -- opt-in, calls paid models; checks that AI output never
  reduces completeness vs. the local baseline.
- Record `agentTimingsMs` before/after any pipeline change and diff the golden
  formats field by field.
