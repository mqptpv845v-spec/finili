# Rule: Typewriter Double Hyphen

> Canonical source: `docs/DESIGN_SYSTEM.md` §3 (Typography) and §4 rule 8. If this rule and the design system disagree, the design system (and CI) win.

Never write an en dash or an em dash in Finali. Write `--` -- two plain hyphens, the way a typewriter produces them -- in UI copy, code comments, docs, generated briefs, filenames and calendar entries. Ranges follow the same rule (`1:10 -- 1:20`, `v.8--9`).

The pair must never split across two lines. Browsers allow a line break straight after a hyphen, so a raw `--` can end a line on one hyphen and start the next on the other. Render every visible pair through `src/components/Dash.tsx`:

- `<Dash />` inline in JSX text.
- `withDashes(text)` for strings that arrive as data (parse warnings, delivery notes, publisher messages, generated labels).

Copy-paste stays clean because the helper adds markup, not invisible characters.

Enforcement:

- `npm run test:plan` fails on a literal en or em dash anywhere in `src/`.
- `npm run lint` (custom `finali/no-raw-double-dash` rule) fails on a raw `--` in JSX text.

Parser character classes that must accept a dash arriving from an agency spreadsheet use the `\u2013` / `\u2014` escapes rather than the literal characters.
