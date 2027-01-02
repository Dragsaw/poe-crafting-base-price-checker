---
title: 'One bad entry no longer stops all pricing'
type: bugfix
ticket: ''
created: '2027-01-02'
status: in-review
baseline_revision: '05fefcdb8a1b5200b4abc1eb7671b417da6bac94'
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

## Design Notes

A control answers the question that a count cannot: is it these entries, or the site? Entries with similar keys are neighbours in the order, so several bad ones in a row are the normal form of a game patch.

The keys are saved as done at once and taken back when the control fails. Holding them in memory instead would leave the last bad entry of a pass open for ever.

## Verification

**Commands:**
- `pnpm vitest run packages/sync/src/sync packages/sync/src/chunk packages/sync/src/rare-jewels packages/sync/src/sync-batch packages/sync/src/pricing --maxWorkers=2` -- expected: all pass
- `pnpm exec tsc -b` or the type check script of `package.json` -- expected: no error
- `pnpm exec eslint packages/sync/src` -- expected: no error

The page cannot change: no file under `packages/web/`, `packages/core/`, `packages/contracts/` or `data/` is touched, so there is no agent browser list.
