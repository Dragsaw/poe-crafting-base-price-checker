---
title: 'Local Data refreshes every hour and a day-old set marks its Badges stale'
type: feature
ticket: 1
created: '2026-12-07'
status: in-review
baseline_revision: '794d371f9e4a3adac25f531eedcc1caead1e0c1d'
route: full
route_source: auto
risk: low
review: ''
review_source: ''
lenses_ran: []
review_loop_iteration: 0
followup_review_recommended: false
context:
  - docs/initiative-augment-advisor/tickets/epic-stays-current/tickets/story-local-data-refreshes-every-hour-and-a-day-old-set-marks-its-badges-stale.md
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md
  - docs/initiative-augment-advisor/prd-2026-12-05/prd-augment-advisor.md
  - docs/domain/game-mechanics.md
warnings: [oversized]
deferred: []
---

<intent-contract>

## Intent

**Traces:** E04-REQ-01, E04-REQ-02, E04-REQ-03, E04-REQ-04, E04-REQ-07; INV-6, INV-16, INV-17; OKR-3

**Problem:** Story 2.4 fetches Local Data once at start. A day of running leaves it as old as the start, and nothing tells the player when a Badge rests on day-old data.

**Approach:** The Local Data holder gains a conditional refresh (`If-None-Match`, `304` = unchanged) and an hourly timer with doubling backoff on the shell clock. Each check writes one JSON line to a refresh log in `userData`. The tap computes a pure stale predicate from the set's `fetchedAt` and the tap's wall time. The Badge content carries the flag, and the copy module holds the mark's words.

## Boundaries & Constraints

**Always:** INV-6 — a tap reads `current()` only and never awaits a refresh. INV-16 — a refresh starts every hour while the Advisor runs. INV-17 — a Badge is stale-marked when the last whole-set validation is more than 24 h before the tap. Swap whole (AD-36): a refresh that fails or refuses any artifact keeps the current set, its bodies and its ETags. The start order of story 2.4 stays: persisted set first, then fetch.

**Never:** A fetch on resume from sleep (spine *Explicitly deferred*). The *other league* cause (story 4.2). Edits to `packages/contracts`, `packages/core`, `copy-key.ts` or `keyboard-hook-uiohook.ts`. A refusal of an older or mixed CDN set: the open story 2.4 ledger entry is a human decision. New lines in `taps.jsonl` that are not taps (`scripts/latency.ts` reads it with `TapRecordSchema`).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E04-REQ-01 | timer | fake clock, 3 h of running | three refreshes; a tap during one decides from `current()` | an exception in a refresh does not stop the next tick |
| E04-REQ-01 | all unchanged | all six answer `304` to the held ETags | no index build; `fetchedAt` updated in memory and on disk | — |
| E04-REQ-01 | one changed | `dataset.json` `200` with a new body, the others `304` | one build and swap with the new dataset and the held other bodies | — |
| E04-REQ-01 | ETag sent | a held body with an ETag | the request carries `if-none-match: <etag>` verbatim; no ETag held → no header | a `304` for an artifact with no held body is *not arrived* |
| E04-REQ-02 | failure, then success | network error at the tick, success later | old set in use until success; retries after 1, 2, 4 … min | no retry at or past the next hourly start; the tick resets the delay |
| E04-REQ-02 | ETag atomicity | `dataset.json` `200` with a new ETag, `tracked.json` fails | set, bodies and ETags unchanged | the next request sends the old ETag |
| E04-REQ-03 | restart | persisted file with `fetchedAt` and `etags` | `current().fetchedAt` is the persisted time; requests send the persisted ETags | a story 2.4 file without `etags` still loads |
| E04-REQ-04 | bound | `fetchedAt` 23 h 59 min / 24 h 1 min before the tap | not stale / stale | no Local Data → not stale (the cause is *no data*) |
| E04-REQ-04 | mark only | stale set, sell pair | Verdict `sell`, stale flag set, Badge words from `badge-copy.ts` | — |
| E04-REQ-07 | day run | packaged exe, 24 h | one `local-data.jsonl` line per check: start, hourly ticks, retries | a failed log write never stops the timer |

</intent-contract>

## Code Map

- `packages/advisor/src/shell/local-data/local-data-holder.ts` -- `createLocalDataHolder`: add per-artifact `{body, etag}` held state, a `304` fetch kind, `refresh()` that returns an outcome (`swapped` / `unchanged` / `kept`), and persistence of `etags`. Reuse `validateArtifacts`, `localDataOf`, `swap`, `save`.
- `packages/advisor/src/shell/local-data/local-data-refresher.ts` (new) -- the hourly timer and backoff over `ClockPort.schedule`. One refresh at a time.
- `packages/advisor/src/shell/local-data/refresh-record.ts` (new) -- the JSON line for one check (`at`, `trigger`, outcome, version, `fetchedAt`, per-artifact status, reason).
- `packages/advisor/src/shell/tap-log-file.ts` -- generalise to a JSON-lines file with a name and a rotated name, so the refresh log reuses rotation and serial writes.
- `packages/advisor/src/shell/app-identity.ts` -- `REFRESH_LOG_FILE = 'local-data.jsonl'` and its rotated name.
- `packages/advisor/src/domain/local-data.ts` -- `isStale(fetchedAt, at)`: strictly more than 24 h (OQ-34).
- `packages/advisor/src/domain/badge-content.ts` -- `badgeContentOf(outcome, stale)`; each variant carries `stale: boolean` (AD-35's "words, stale flag"). It is not a trust mark (INV-14, AD-36).
- `packages/advisor/src/domain/badge-copy.ts` -- the provisional stale-mark words (OQ-35).
- `packages/advisor/src/badge/badge.ts`, `badge.css` -- paint the mark as a second small line inside the fixed 96 × 32 window.
- `packages/advisor/src/shell/tap-handler.ts` (AD-41 file) -- in `finishTap` only: compute `stale` from `localData` and `start.at`, pass it to `badgeContentOf` and the log record.
- `packages/advisor/src/shell/tap-record.ts` -- optional `stale` field on the tap line.
- `packages/advisor/src/shell/main.ts` -- start the refresher after `localData.start()`; write each check to the refresh log; stop on `will-quit`.
- `packages/advisor/src/shell/test-support/fake-clock.ts` -- `isoNow()` advances with `time` from the same start value, so existing assertions hold.
- Do not change: `copy-key.ts`, `keyboard-hook-uiohook.ts`, `packages/contracts`, `packages/core`, `scripts/latency.ts`.

## Tasks & Acceptance

**Execution:**
- [x] `packages/advisor/src/shell/test-support/fake-clock.ts` -- wall clock follows `time` -- the 24 h bound and the fetch time need a moving clock.
- [x] `packages/advisor/src/shell/local-data/local-data-holder.ts` + test -- held bodies and ETags, `304`, `refresh()`, `etags` persisted and optional on load -- E04-REQ-01/02/03.
- [x] `packages/advisor/src/shell/local-data/local-data-refresher.ts` + test -- hourly tick scheduled before any await; backoff 1 min doubling, cancelled by the tick, never at or past it; no overlap -- E04-REQ-01/02.
- [x] `packages/advisor/src/shell/local-data/refresh-record.ts`, `tap-log-file.ts`, `app-identity.ts` + tests -- one JSON line per check in `local-data.jsonl` -- E04-REQ-07.
- [x] `packages/advisor/src/domain/local-data.ts`, `badge-content.ts`, `badge-copy.ts` + tests -- `isStale`, the flag, the words -- E04-REQ-04.
- [x] `packages/advisor/src/shell/tap-handler.ts`, `tap-record.ts` + `tap-inputs.test.ts` -- stale flag on the Badge and the line; the Verdict unchanged -- E04-REQ-04.
- [x] `packages/advisor/src/badge/badge.ts`, `badge.css` -- paint the mark -- E04-REQ-04.
- [x] `packages/advisor/src/shell/main.ts` -- wire the refresher and the refresh log -- E04-REQ-01, E04-REQ-07.

**Acceptance Criteria:**
- E04-REQ-01: WHILE the Advisor runs, the refresh log shall show one check per hour after the start check.
- E04-REQ-04: WHEN a stale-flagged Badge shows, the Badge shall show the Verdict or cause words and the stale-mark words of `badge-copy.ts`.
- E04-REQ-07: WHEN the owner runs the packaged Advisor for a day, `local-data.jsonl` shall show a start line and about 24 hourly lines, with no restart.

## Implementation Notes

- The refresh tests live in `local-data-holder-refresh.test.ts`; the holder test file is at its 300-line lint cap.
- The refresher owns the start check: `createLocalDataCheck` runs `holder.start()` for the start trigger, so the start order of story 2.4 holds.
- Live check, 2026-12-07: the second `pnpm advisor:dev` run logged `unchanged` with `304` for all six artifacts, the persisted weak ETags sent back verbatim.

## Plan Change Log

## Review Triage Log

## Design Notes

- The ETags commit with the swap. A refresh builds a candidate `{body, etag}` map from its responses, and it replaces the held map only when the whole set validates.
- With an all-`304` set, the holder replaces `current` by `{...current, fetchedAt}` and does not build indices.
- The tick schedules the next tick first. Then it cancels any pending retry, resets the delay, and runs a refresh, unless one is already in flight. A failed refresh, whether it did not arrive, was refused or threw, schedules a retry at `delay`, but only if that time is before the next tick. Each retry doubles `delay`.
- The start fetch counts as the first check. When it fails, it enters the same backoff.
- `badgeContentOf(outcome, stale)`, for example `{ kind: 'verdict', verdict: 'sell', stale: true }`. `decideTap` does not see `stale`.
- The refresh log is a second JSON-lines file because `taps.jsonl` is one line per tap (AD-42), and `advisor:latency` parses each line as a tap. The spine's Logging row allows only JSON-lines logs. That is a note for the architect, not a spine edit.

## Verification

**Commands:**
- `pnpm --filter @poe/advisor exec vitest run src/shell/local-data src/domain src/shell/tap-inputs.test.ts src/shell/tap-log-file.test.ts` -- expected: all pass.
- `pnpm check` -- expected: pass.

**Manual checks (if no CLI):**
- A live `pnpm advisor:dev` run, done twice. The second run's refresh log shows `304` for each artifact, with the persisted ETags sent back verbatim.
- Owner day run (E04-REQ-07). This is a background check, and the PR states its steps and its pass rule.
- Agent browser checks: exempt. The change touches only `packages/advisor`, and no web page can change.
