# Rate Limits & AI Budget Protection

Finali Plan protects its AI spend and availability with four independent layers.
They are additive: a request must pass every layer before a paid model call can
start.

## Layers

1. **Edge (per-IP rate limiting)** -- `src/lib/api/rateLimit.ts`
   - `POST /api/plan/analyze`: 20 requests / 10 min and 100 / 24 h per IP.
   - `POST /api/plans`: 30 / 10 min per IP.
   - `PATCH /api/plans/[id]`: 120 / 10 min per IP.
   - Rejects with HTTP 429 and `{ available: false, reason: "rate_limited" }`.

2. **App (concurrency slots)** -- `src/lib/api/rateLimit.ts`
   - `analyze` allows at most 2 concurrent analyses per IP and 8 per serverless
     instance. Rejects with HTTP 429 and `reason: "busy"`.

3. **Global budget (request caps)** -- `src/lib/api/usageBudget.ts`
   - Shared counters across all serverless instances (Upstash Redis or Vercel
     KV).
   - Caps the number of analyses globally and per IP regardless of source.
   - Rejects with HTTP 200 and `{ available: false, reason: "budget_reached" }`
     so the client keeps its local parse and never shows an error.

4. **Spend cap (token budget)** -- `src/lib/api/usageBudget.ts`
   - Sums `promptTokenCount + candidatesTokenCount` from each Gemini response and
     refuses new analyses once the daily token budget is exhausted.

## Limits

| Layer | Limit | Default | Env override |
| --- | --- | --- | --- |
| Per IP, 10 min | analyze requests | 20 | `ANALYZE_MAX_PER_IP_10MIN` |
| Per IP, 24 h | analyze requests | 60 | `ANALYZE_MAX_PER_IP_DAY` |
| Global, 1 h | analyze requests | 60 | `ANALYZE_MAX_PER_HOUR` |
| Global, 24 h | analyze requests | 300 | `ANALYZE_MAX_PER_DAY` |
| Global, 24 h | input + output tokens | 5,000,000 | `ANALYZE_MAX_TOKENS_PER_DAY` |

The edge limits (20/10 min and 100/24 h per IP on `analyze`) remain the first
gate; the budget layer adds global caps on top of them.

## Shared counters

The edge limiter and the budget module use the same Redis-compatible REST store
when `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` (or the
`KV_REST_API_URL` + `KV_REST_API_TOKEN` equivalents) are set. Counters are
advanced with `INCR` + `PEXPIRE`, so no new npm dependency is required.

Without a store the counters fall back to per-instance in-memory maps. That is
fine for local development but is not global in production. `/api/health`
reports `rateLimit.shared: true` when a store is wired up.

## Client IP resolution

`getClientIp()` reads `x-real-ip` first, then the LAST value of
`x-forwarded-for`, then falls back to `"anonymous"`.

- `x-real-ip` is written by Vercel and cannot be overridden by the client, so it
  is the trustworthy source.
- `x-forwarded-for` is a chain appended by each proxy. The FIRST value is
  client-controlled and trivially spoofable by sending your own header, so it is
  never trusted. Vercel appends the real client IP at the END, so the last value
  is the real one.

## Reading /api/health

`GET /api/health` reports the live integration and budget state without any
secrets:

- `rateLimit.shared` -- `true` when a shared Redis store is configured.
- `usage` -- `{ analysesToday, tokensToday, limits }` when a store is reachable,
  otherwise `null`.

## Ordering guarantee

The global budget gate in `analyze/route.ts` runs after payload validation and
after concurrency slots are acquired, but BEFORE the SSE stream opens. A budget
breach therefore returns `budget_reached` before any agent can spend tokens.
