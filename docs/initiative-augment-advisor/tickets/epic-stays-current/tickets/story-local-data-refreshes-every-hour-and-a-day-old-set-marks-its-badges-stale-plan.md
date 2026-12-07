---
title: 'Local Data refreshes every hour and a day-old set marks its Badges stale'
type: feature
ticket: 1
created: '2026-12-07'
status: built
baseline_revision: '794d371f9e4a3adac25f531eedcc1caead1e0c1d'
route: full
route_source: auto
risk: low
review: thorough
review_source: auto
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, must-discharge-audit, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - docs/initiative-augment-advisor/tickets/epic-stays-current/tickets/story-local-data-refreshes-every-hour-and-a-day-old-set-marks-its-badges-stale.md
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md
  - docs/initiative-augment-advisor/prd-2026-12-05/prd-augment-advisor.md
  - docs/domain/game-mechanics.md
warnings: [oversized]
deferred:
  - summary: >-
      [NOTE FOR ARCHITECT] Admit local-data.jsonl and the tap line's optional stale field in the advisor spine's Logging row and AD-42.
    evidence: |-
      The Logging row reads "AD-42's JSON-lines log only"; story 4.1 adds a second JSON-lines file because scripts/latency.ts parses every taps.jsonl line as a tap.
    location: >-
      packages/advisor/src/shell/local-data/refresh-record.ts
    severity: low
  - summary: >-
      Owner day run of the packaged Advisor (E04-REQ-07).
    evidence: |-
      The ticket's Verification row names the owner; the pass rule is in the plan's Acceptance Criteria.
    severity: low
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

### 2026-12-07 — Review pass
- verdicts: 32 findings — high 0, medium 3, low 25, false 4, maybe-false 0
- findings:
  - Blind Hunter
    - `[low]` `[reject]` an invalid published `weights.json` makes every check a swap — needs a publish that the sync's own schema check would refuse; the fix adds held state for refused bodies.
    - `[low]` `[patch]` a failed `weights.json` blocks the refresh when the current set holds no Weights File — the optional gate now tests whether the artifact is held; test added.
    - `[low]` `[patch]` the holder's `refresh()` is not re-entrant — JSDoc now states one call at a time, which the refresher guarantees.
    - `[low]` `[reject]` a tick that fires during a retry check is skipped — the in-flight check is that hour's check and logs its line; a failed one retries after the reset delay.
    - `[false]` `[reject]` `stop()` during a check that ends `kept` schedules a retry — `scheduleRetry` returns on `isStopped`.
    - `[low]` `[reject]` a second `start()` starts a second chain — `main.ts` is the one caller and calls it once.
    - `[low]` `[reject]` a `fetchedAt` in the future never marks stale — needs a wall clock set back after a check, and the next good check resets the time.
    - `[low]` `[reject]` the refresh-record schema is looser than the tap line and keys artifacts by path — the line is written, never parsed by the app; the path is what the owner reads.
    - `[low]` `[patch]` the `BadgeContent` JSDoc still says it carries no mark — it now names `stale` as AD-36's stale mark, not an INV-14 trust mark.
    - `[medium]` `[patch]` the Badge renderer's stale paint has no test — `paintBadge` moved to `badge/badge-paint.ts` with a jsdom test of a stale Badge, then a fresh one in the same element.
    - `[low]` `[defer]` no owner document admits `local-data.jsonl` or the tap line's `stale` field — `[NOTE FOR ARCHITECT]` entry in `deferred-work.md`; the display string is owned by the copy module (OQ-35), so that part is rejected.
    - `[low]` `[reject]` `TapLogStorePort` now also types the refresh log — a rename touches the tap path for a name only.
    - `[low]` `[reject]` test helper names echo production names — test-local, no caller can confuse them.
  - Edge Case Hunter
    - `[low]` `[reject]` an artifact with no held ETag answers 200 every hour — same as the invalid `weights.json` row; Pages sends an ETag on every artifact (spine brownfield facts).
    - `[low]` `[reject]` a tick during an in-flight check is dropped — same as the Blind Hunter row.
    - `[low]` `[reject]` a throwing `onReport` loses the line and retries — dev-only stdout write; a guard adds a branch for a case not met in use.
    - `[low]` `[reject]` a retry can run past the tick by up to the 30 s request timeout — the in-flight retry stands in for the tick.
  - Verification Gap
    - `[medium]` `[patch]` the stale mark's DOM paint has no test — same patch as the Blind Hunter renderer row.
    - `[low]` `[reject]` the log-failure test would pass if the write were awaited — the code does not await it; a timing test adds nothing a reader cannot see.
  - Intent Alignment
    - `[low]` `[patch]` no test composes the timer, the real holder and fake HTTP — `local-data-refresh-day.test.ts` runs them under one FakeClock: three ticks in 3 h.
    - `[low]` `[patch]` failure then success is not one scenario — the same file: network down at the tick, old set kept, retries at 61, 63, 67 min, the 75 min retry swaps.
    - `[low]` `[patch]` no set ages past 24 h through the refresh path — the same file: all checks fail, not stale at 23 h 59 min, stale at 24 h 1 min.
    - `[medium]` `[patch]` the visible Badge is not exercised — same patch as the renderer rows.
    - `[false]` `[reject]` the day-run lines are in `local-data.jsonl`, not the tap log or stdout — descriptive; the plan's AC names `local-data.jsonl` and the PR names the file.
    - `[low]` `[reject]` no test of a restart with no network keeping the persisted time — the holder keeps `fetchedAt` on every `kept` path, which the 24 h test shows.
    - `[false]` `[reject]` scope choices beyond the literal text — descriptive; each follows AD-36 or the plan's Design Notes.
    - `[low]` `[defer]` the day run has no automated stand-in — owner check by the ticket; ledger entry added.
  - Deferred Ledger Auditor
    - `[low]` `[defer]` the Logging-row reconciliation has no ledger entry — entry added (`[NOTE FOR ARCHITECT]`).
    - `[low]` `[defer]` the owner day run has no ledger entry — entry added.
  - OCR Delegate
    - `[false]` `[reject]` the retry delay is not reset after a successful retry — a retry follows only a failed check, so the next check after a success is the tick, which resets the delay; the subagent's extended test passes with and without a reset.
    - `[low]` `[reject]` an invalid optional artifact is never held — same as the Blind Hunter row.
    - `[low]` `[reject]` a failed save after an all-`304` check leaves disk older than memory — the next good check writes again; the window is one hour.
  - Must-Discharge Auditor: no findings (no epic context for this epic).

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

## Auto Run Result

Status: built

- **Summary:** the Local Data holder refreshes with conditional GETs (held bodies and ETags, `304` reuse, ETags commit with the swap, `etags` persisted and optional on load). A shell refresher checks at start and every hour, with a retry after 1, 2, 4, 8 and 16 min that never reaches the next tick. Each check writes one JSON line to `local-data.jsonl`. A tap marks its Badge stale when the set validated more than 24 h before the tap; the Verdict and cause are unchanged and the words are in `badge-copy.ts`.
- **Files:** `local-data-holder.ts` (conditional refresh), `local-data-refresher.ts` (timer, backoff, check + log), `refresh-record.ts` (log line), `tap-log-file.ts` and `app-identity.ts` (second JSON-lines file), `domain/local-data.ts` (`isStale`), `badge-content.ts` and `badge-copy.ts` (flag and words), `badge/badge-paint.ts`, `badge.ts`, `badge.css` (paint), `tap-handler.ts` and `tap-record.ts` (flag on the Badge and the line), `main.ts` (wiring), `fake-clock.ts` (moving wall time), tests.
- **Review:** 32 findings; 4 patch entries applied (weights gate, refresh JSDoc, BadgeContent JSDoc, renderer test; plus the composed day test), 2 deferred to `deferred-work.md` (architect note, owner day run), the rest rejected with reasons in the triage log.
- **Follow-up review recommended:** false (one medium entry patched, no high).
- **Verification:** `pnpm check` passed 8 of 8 after the patches. Live: two `pnpm advisor:dev` runs; the second logged `unchanged` with `304` for all six artifacts and the persisted ETags sent back verbatim.
- **Residual risks:** the hourly tick and the backoff ran on the fake clock only; the owner day run (E04-REQ-07) is outstanding; the stale Badge was painted in jsdom, not in a real Badge window; each good check rewrites the ~13 MB `local-data.json` once an hour.
