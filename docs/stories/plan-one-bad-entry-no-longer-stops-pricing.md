---
title: 'One bad entry no longer stops all pricing'
type: bugfix
ticket: ''
created: '2027-01-02'
status: built
baseline_revision: '0f883a5eb33db2b66bfe41a1907d4387ac10a5fc'
route: full
route_source: auto
risk: high
review: thorough
review_source: auto
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, must-discharge-audit, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
warnings: [oversized]
deferred: []
---

<intent-contract>

## Intent

**Problem:** In the `pnpm sync` session one entry that fails each time stops the pricing of all others, for both profiles. A `4xx` pauses 6 h, and the entry is tried again and again at the end of its pass. Other failures repeat each 36 s, or with growing waits, and never let the pass end.

**Approach:** Build the rule of AD-9 (*A failed attempt of one entry never holds up the other entries*, to the end of that rule) and the wait rules of AD-7. Read only these two ADs in the spine. They are the source of truth.

## Boundaries & Constraints

**Always:**
- The same code serves both profiles.
- The session's counts live in memory, in one object that `sync.ts` creates and gives to each chunk.
- A `429`, a lost login, a failed league check, a failed write and a lost lock never count as a failure of an entry.
- The dataset and the report are written as today: the stamp, the price state and the `run-failure` record.
- The pause is saved before the dataset, as today.
- No two requests after a failed attempt are closer than 36 s.

**Never:**
- No change of a saved or published format. No change of `sync:batch` except that a refused entry is done for its pass.
- No edit of the spine, of `sprint-status.yaml` or of `deferred-work.md`. No evidence capture of refused answers (step 6 of the audit plan).
- No request to a real address. No read of `.env`. No `eslint --suppress-*`.

## I/O & Edge-Case Matrix

Rows 1 to 12 are session tests for both profiles, with a fake site and a fake clock.

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| 1 | Refused | One entry always gets `400`; the others answer | The others are priced again in the next pass. One request for the bad entry in each pass, no 6 h wait | Record in the report |
| 2 | No answer, no headers | One entry always gets `503`, or times out | The others are priced again; at most two attempts of the bad entry in each pass | Backoff |
| 3 | No answer, with headers | `503` with rate-limit headers | As 2 | Backoff |
| 4 | Unreadable | `200` with `<html>` | As 1 | Record |
| 5 | Another error | The step throws a plain error before an answer | The others are priced again; two attempts in each pass | Record |
| 6 | One refusal that heals | One `405`, then good answers | The entry waits for the next pass and is priced there | Record |
| 7 | Several bad entries side by side | 3 and 12 neighbours always get `400`; priced entries exist | Controls are answered. The bad entries stay done and the pass ends. With 12, one stop after the tenth refusal | Stop is 6 h |
| 8 | The address is refused | From some point each search gets `405` (also as a `200` block page) | Two entries and the control are refused, then `notBefore` is 6 h later and nothing is sent before it. None of the three is in `completed`. When the site is well again, all are priced in the same pass | 3 refused requests in each 6 h |
| 9 | Outage that ends | Each search gets `503`, with and without headers, for 12 h | Waits double up to 6 h. Only controls are sent after the second failure. No entry is lost for the pass | None |
| 10 | Restart between two failures | A new process after the first failure and after the second refusal | The pass goes on and ends. The saved pause holds in the new process | None |
| 11 | No priced entry exists | Each search is refused and no entry has a price | Stop after the third entry; the entries stay done | Stop is 6 h |
| 12 | Host failures | `429`, and `403` with the cookie, between two refusals | Not counted, never done, and they do not reset the counts | As today |
| 13 | Pinned | A pinned entry always gets `400` or `503` | The others are priced; it is tried again after its maximum age. It is never in `completed` | Record |
| 14 | Batch | One `400` in `sync:batch` | `completed` holds the entry, `notBefore` is 6 h later, exit 1. Unreadable and other errors as today | As today |

</intent-contract>

## Code Map

Paths are in `packages/sync/src/`.

- `chunk/run-chunk/entry-failures.ts` -- new. The constants (`2` failures before a control, `10` unusable answers), the memory type with its factory (the keys of the series, the keys with one failure, the count of refused or unreadable answers), and the pure decision: given the key, the kind (`unusable` or `unanswered`) and `isControl` / `isPinned`, is the entry done, which keys are open again, does the safety stop follow.
- `chunk/run-chunk/step-loop.ts` -- `visitEntries` is the one place that knows the current entry. A yield with neither `retryAfterMs` nor `sessionExpired` is an unanswered failure. A completed step counts as answered only when it sent a request: a step for an `unresolvable` base type sends none, and its entry state is `unresolvable`.
- `chunk/run-chunk/failure-path.ts` -- `failRun` handles throws. `state.current` is set only when the pricing step threw, so it tells an entry failure from a write fault or a gate error. Count after the lock check. `noteFailurePause` writes the abort pause: for the gate always, for a batch refusal always, for a session only on the stop.
- `chunk/run-chunk/run-state.ts` -- holds `rotationCompleted`; needs the control and the keys that are open again.
- `chunk/run-chunk/publish-artifacts.ts` -- `completedNow` builds the saved list; leave out the keys that are open again, also when they came from `order.completed`.
- `chunk/run-chunk/run-start.ts` -- `planOrder` has the tracked list, the dataset and the order, so the control is chosen here. A control is an `active` entry, not in the series, whose price is `priced` with `observation.observedAt === lastAttemptedAt`; the newest wins. Do not change `state.order`: the not-reached figure and `newPass` come from it. Choose no control when the order has nothing to do.
- `chunk/run-chunk.ts` (`ChunkSession`), `sync.ts` (`SessionRuntime`, `runSessionChunk`) -- carry the memory object.
- `sync/session-state.ts` -- `waitAfterError`, `waitAfterYield`, `isBackoff`, `backoffCountFor`. `freshReading` has no use after this change: remove it and its source in `sync.ts`. A `MalformedRequestError` or an `UnexpectedTradeResponseError` without `notBefore` waits the even interval, 36 s at least, with the reason `one entry failed`, and ends the backoff count. A yield without `notBefore` waits the backoff, 36 s at least.
- `sync/session-wait.ts` -- `orInputChange` has no use after this change: remove the field, its loop branch and its words in `describeWait`.
- `chunk/run-chunk.ts` line 180, `pricing/price-entry.ts` line 36 -- comments that state the old rule.
- Keep: the reason `a rejected request` (the runbook greps for it), `INVALID_REQUEST_THRESHOLD`, the message of `MalformedRequestError` (it is the identity of committed records).
- Test support: `sync/test-support.ts` (`sessionFor`), `rare-jewels/test-support.ts` (`DIRECTIONS`, `environmentFor`), `rare-jewels/triples.test-support.ts` (`RARE_SEEDS`, `PRICED_ANSWERS`). `sync/unnamed-refusal.test.ts` shows a closed loop for both profiles.
- `test/directory-structure.test.ts` caps a folder at 25 TypeScript files: `chunk/run-chunk` and `sync` count. Put new session tests in `sync/entry-failures/` if needed.
- `ops/pi/README.md`, the table under *What the session log tells you* -- one new row for `one entry failed`; the row `a rejected request …` must say what the stop now means.

## Tasks & Acceptance

**Execution:**
- [x] `sync/entry-failures/*.test.ts` -- write the matrix rows as failing session tests first, and run them once against the old code.
- [x] `chunk/run-chunk/entry-failures.ts` with a unit test -- the decision.
- [x] `chunk/run-chunk/*`, `chunk/run-chunk.ts`, `sync.ts` -- wire it. Log one line when a control is sent and one when the safety stop starts.
- [x] `sync/session-state.ts`, `sync/session-wait.ts` -- the waits; remove `orInputChange` and `freshReading`.
- [x] Existing tests that assert the old rule -- change only these, and list each one in Implementation Notes with its reason.
- [x] `ops/pi/README.md` -- the two rows, in simple English.

**Acceptance Criteria:**
- WHEN one entry fails at each attempt in any of the six ways, the session shall price each other entry again in the next pass.
- WHEN the site refuses each search, the session shall send at most three searches before a pause of 6 h, and shall keep the three entries open.
- WHEN two refusals and one good answer alternate, the session shall send at most ten refused requests before a pause of 6 h.
- WHEN a process restarts, the session shall need no information from the old process to end its pass.

## Implementation Notes

**Red run.** The session tests ran against the old production files: 53 of 54 failed.

**Existing tests that stated the old rule:**

- `sync/next-wait.test.ts`: `freshReading` and `orInputChange` are gone. A refused or unreadable answer with no `notBefore` now waits 36 s at least and ends the backoff count; before, it had the backoff of an unexpected failure. A stop wait does not end on an input change.
- `sync/unnamed-refusal.test.ts`: a `503` with headers waited 36 s each time. It now doubles (AD-7). The two `429` rows are unchanged.
- `sync/wait-and-pacing.test.ts`: the headers of a `503` no longer reset the backoff. One `orInputChange` field is removed.
- `chunk/sync-profile/session.test.ts`: the row of a timed wait that ends on an input change is removed with `orInputChange`.
- `chunk/run-chunk/sync-report/failure-reports.test.ts`: in a batch, a refused entry is now in `completed`.

**Moved:** `chunk/run-chunk/session-cookie-hold-off.test.ts` to `chunk/run-chunk/pause-store/`, because the folder was at its cap of 25 files.

**Differences from the plan:**

- Row 13 runs for the crafting bases only: the schema of the rare-jewels list has no `pinned` status.
- A failed control is open again too, as row 8 needs, and the one-failure marks of the series are removed.
- The keys that are open again are also left out of the early save of the pause, so a failed dataset write does not use up the series.
- A control that is not due does not lower the not-reached figure (`write-report.ts`).
- The runbook row `(no answer)` is changed too: its text about 36 s was no longer true.

**Simulations** (fake site and clock, the code of this branch; copies of the planner's two scripts and a new one with a restart each 4 h):

| Run | Result |
|---|---|
| The six failures of one entry, 4 entries, 48 h | The other three are priced again and again in each of the six |
| 12 h outage, without and with headers | 11 requests in both. 34 entries done before, 34 after |
| Each search refused, 2 days | 12 refused requests in the worst 24 h, no entry used up |
| Two refusals and one answer in turn, 3 days | 40 in the worst 24 h |
| 40 bad neighbours of 100, 4 days, with and without restarts | 40 in the worst 24 h; each other entry priced 3 times or more |
| One bad entry in ten, 4 days | 40 in the worst 24 h; each other entry priced 14 times or more |

## Plan Change Log

## Review Triage Log

### 2027-01-02 — Review pass
- verdicts: 42 findings — high 0, medium 16, low 17, false 9, maybe-false 0
- findings:
  - blind-hunter
    - `[false]` `[reject]` The league check is skipped for a new pass when a failure ends the old one — `runLeagueGate` reads `plan.newPass` itself and sends the check.
    - `[medium]` `[patch]` `requestsBySource` adds up over passes when the first entry of a pass is refused — `nextState` kept the old `passStart` after a throw. The chunk now tells the session about the new pass also when it throws.
    - `[low]` `[reject]` One bad entry causes a stop in its tenth pass — a pass takes more than a day, and the tick restarts the process each 4 h, so ten passes do not fit in one process.
    - `[medium]` `[patch]` A pinned entry with another error holds up the others — an entry of the open series now gives way to the rotation (AD-9 amended).
    - `[low]` `[reject]` The entries that a control without an answer opens stay done when the dataset write fails in that chunk — needs a disk fault in exactly that chunk, costs one pass of two entries, and the fix is one more memory.
    - `[low]` `[reject]` An edit can end the wait after another error before 36 s — AD-7 keeps this wait, a person must edit a file in those seconds, and the spread pacer still spaces requests under a known limit.
    - `[low]` `[patch]` The control line says "two" for each series — it prints the real size now.
    - `[low]` `[patch]` The safety-stop line names only refused searches — it names refused and unreadable answers now.
    - `[low]` `[patch]` The runbook has no row for the two new lines — added, with the log filter.
    - `[low]` `[patch]` The runbook does not say that an edit does not shorten the pause — added.
    - `[medium]` `[patch]` No session test for an outage with no priced entry — added. AD-9 already states the cost.
    - `[low]` `[reject]` The plan's review records are empty and the scripts have no path — about the plan file, no defect in the code.
    - `[false]` `[reject]` The memlog has no entry for revision 75 — true of master before this change, so this change lost nothing.
  - edge-case-hunter
    - `[low]` `[reject]` Opened entries are lost when each progress write of the chunk fails — the same disk fault as above.
    - `[low]` `[reject]` `passEnded` stays false after a failure that ends the pass, so the pre-wait leaves out the league-check lane — at least 36 s passed since the last request and a whole pass since the last check, so the governor has no wait left to do under the lock.
    - `[medium]` `[patch]` `passStart` is not refreshed — same defect as the request figure above.
    - `[low]` `[reject]` Less than 36 s after an edit — as above.
    - `[low]` `[reject]` Tenth pass of one bad entry — as above.
    - `[medium]` `[patch]` Pinned entry with a plain error — as above.
    - `[low]` `[reject]` With 8 or 9 refusals counted, the stop comes before a control and one or two good entries stay done — they wait for one pass. To open them without a control would bring back the endless repeat of bad neighbours.
    - `[low]` `[reject]` A long outage can use up all controls — needs as many failed waits of up to 6 h as there are priced entries, and there are thousands.
  - verification-gap
    - `[medium]` `[patch]` No test of the request figure after a refused first entry — session test added for both profiles.
    - `[medium]` `[patch]` No test that a control without an answer gives back entries that are saved as done — test added.
    - `[medium]` `[patch]` The test "is not chosen when nothing is due" checks another rule — renamed, and the guard that nothing can reach is deleted.
    - `[medium]` `[patch]` The stale `passStart` is a defect — as above.
    - `[medium]` `[patch]` Pinned entry with a plain error — as above.
    - `[low]` `[reject]` `passEnded` stays false — as above.
  - intent-alignment
    - `[false]` `[reject]` Entries are not always given back after a stop — AD-9 decides this: without an answered control nothing shows whose failure it is, and the intent leaves the design of the stop to the builder.
    - `[false]` `[reject]` A restart inside a series loses up to two entries for the pass — the intent asks to state the effect of a restart, and AD-9 states it.
    - `[medium]` `[patch]` Pinned entry with another error — as above.
    - `[low]` `[reject]` An outage longer than the supply of controls — as above.
    - `[false]` `[reject]` Unreadable answers count with refusals — wanted: a block page can have the status `200`.
    - `[medium]` `[patch]` No session test with a failed fetch — added, refused and unreadable.
    - `[false]` `[reject]` No test with a `403` on each search — without a cookie a `403` takes the same branch as the tested `405`, and with a cookie it is a lost login, which is tested.
    - `[false]` `[reject]` The daily sum is only calculated — the limits that make it up are tested (three, ten, the saved pause after a restart), and the simulations ran the days.
    - `[false]` `[reject]` One restart per test, not the cycle of 4 h — the simulation has the cycle.
    - `[low]` `[patch]` The runbook does not say what a restart does — added.
    - `[medium]` `[patch]` No test edits a file during a safety stop — added.
    - `[false]` `[reject]` The evidence cannot show what the next search would get — a stated limit of the evidence, and the reason for the control.
  - deferred-ledger-audit
    - `[medium]` `[reject]` No ledger entry for the evidence of refused answers — step 6 of the same audit plan builds it now, so an entry would double it.
  - must-discharge-audit: no findings, the plan belongs to no epic.
  - ocr-delegate
    - `[medium]` `[patch]` Request figure — as above.
    - `[medium]` `[patch]` Pinned entry with a plain error — as above.

### 2027-01-02 — Follow-up review by a fresh reviewer (`bmad-code-review`)
- verdicts: 3 findings — high 0, medium 1, low 2, false 0, maybe-false 0
- findings:
  - `[medium]` `[patch]` Two pinned entries with an unexpected error stop the rotation for ever — the answer of the control cleared the series, so both were first again. They are held back in an own set now, which only an answer in the rotation clears. Session test with three pinned entries, two of them bad.
  - `[low]` `[patch]` In a list with no other kind of entry one such pinned entry holds up the other pinned ones — the full order is used only when nothing else is left. Session test.
  - `[low]` `[reject]` AD-8 still says that a chunk that ends on a refused request saves a pause — true for the batch and for the safety stop, and no longer for one refused entry in the session. This step may edit only AD-7 and AD-9, so it is reported to the coordinator.

### 2027-01-02 — Third review by a fresh reviewer: commit 796a49e2 and the safety stop as a whole
- verdicts: 8 findings — high 0, medium 2, low 6, false 0, maybe-false 0
- findings:
  - `[medium]` `[defer]` A `429` that names a short wait has no daily limit: 2,335 in 24 h with `Retry-After: 1` — older than this change, and `packages/sync/src/trade` is not changed. AD-9 now says that its two numbers hold without `429`s, and the ledger entry has the measured numbers.
  - `[medium]` `[patch]` Ten or more bad pinned entries stop the rotation: 1 of 40 good entries was priced in 14 days — after a failed pinned entry the rotation now gets the next attempt. The same simulation now prices 40 of 40 in 25 h. Session test.
  - `[low]` `[patch]` One failure could hold back a good pinned entry for the life of the process — the same patch: any attempt in the rotation ends the turn. Session test.
  - `[low]` `[reject]` A restart in the 36 s after a refusal sends the next request early — AD-7 wants the first request of a process without a wait, and the *Always* line holds inside one process.
  - `[low]` `[reject]` A process that crashes after each refusal has no limit — no code path does this, and AD-9 names the restart each 4 h as the condition of its number.
  - `[low]` `[reject]` An unreadable league check is in neither count: 54 in 24 h when each one is a block page — older than this change, and the backoff grows to 6 h. Reported.
  - `[low]` `[reject]` A lost lock drops the pause of a `429` — AD-8 accepts it, and it costs one early request. Reported.
  - `[low]` `[patch]` Three guards have no test — two have a test now (a control from the series, a control that the catalogue excludes). The third is gone with the patch above.

## Design Notes

A control answers the question that a count cannot: is it these entries, or the site? Entries with similar keys are neighbours in the order, so several bad ones in a row are the normal form of a game patch.

The keys are saved as done at once and taken back when the control fails. Holding them in memory instead would leave the last bad entry of a pass open for ever.

## Verification

**Commands:**
- `pnpm vitest run packages/sync/src/sync packages/sync/src/chunk packages/sync/src/rare-jewels packages/sync/src/sync-batch packages/sync/src/pricing --maxWorkers=2` -- expected: all pass
- `pnpm exec tsc -b` or the type check script of `package.json` -- expected: no error
- `pnpm exec eslint packages/sync/src` -- expected: no error

The page cannot change: no file under `packages/web/`, `packages/core/`, `packages/contracts/` or `data/` is touched, so there is no agent browser list.

**Guards broken once** (23, each alone, then restored; 138 tests ran each time, and at least one failed each time):

| Guard | Failed tests |
|---|---|
| No control / a control after one failure | 26 / 48 |
| No stop after a failed control / no stop when no entry can be a control | 12 / 3 |
| No stop at ten / a stop at nine | 5 / 5 |
| A stop keeps the count | 5 |
| The series is not open again | 11 |
| A pinned entry can be done / can be the control / stays first after an error | 3 / 1 / 1 |
| A `429` and a lost login count | 2 |
| A step that sends no request counts as an answer | 1 |
| An old price can be the control | 8 |
| The session does not learn of a new pass | 2 |
| The rotation is not first after a failed pinned entry / no exception for an empty rotation (144 tests ran) | 3 / 1 |
| The failed pinned entries are not last / not in turn (144 tests ran) | 2 / 1 |
| A control from the series / one that the catalogue excludes (144 tests ran) | 1 / 1 |
| The stop saves no pause / a refusal in the session pauses at once | 16 / 28 |

## Auto Run Result

Status: built

- **Change:** in the `pnpm sync` session a failed entry no longer holds up the others. After two failures in a row a control search tells bad entries from a site that refuses us; only then, or after ten refused or unreadable answers, sync stops for 6 h.
- **Files:** `chunk/run-chunk/entry-failures.ts` (new, the decision), `failure-path.ts`, `chunk-ending.ts`, `step-loop.ts`, `run-start.ts`, `run-state.ts`, `publish-artifacts.ts`, `write-report.ts` (wiring), `chunk/run-chunk.ts`, `sync.ts`, `sync/session-state.ts`, `sync/session-wait.ts` (session and waits), `pricing/price-entry.ts` (`isUnusableAnswer`), `ops/pi/README.md` (log lines), and their tests.
- **Review:** 42 findings. Patched: the request figure over passes, the pinned entry with an unexpected error, log and runbook texts, and seven missing or wrongly named tests. Deferred: none. The rejected ones have their reason in the triage log.
- **Follow-up review:** done by a fresh reviewer: one `medium` and one `low` finding patched, one reported. A third reviewer then broke more than 40 guards: one `medium` and two `low` findings patched. No `high` in any pass.
- **Residual risks:** the history cannot show what the site answers directly after a refusal, because a 6 h pause followed each one. 40 entries that are bad for good cost about four stops of 6 h in each pass.
