---
title: 'Keep the old prices until the first price of the new league'
type: bugfix
ticket: ''
created: '2026-12-31'
status: built
baseline_revision: '8f65127453118f98b6c3fda2cf3b80e031cc0ffa'
route: oneshot
route_source: pinned
risk: medium
review: quick
review_source: auto
lenses_ran: [quick, deferred-ledger-audit, must-discharge-audit, impeccable-design-review, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
warnings: []
deferred:
  - summary: >-
      The PRD, epics.md and EXPERIENCE.md do not yet name the kept prices of a previous league.
    evidence: |-
      The entry of this plan in deferred-work.md holds the sentences. The PRD and EXPERIENCE.md have other owners.
    location: >-
      docs/stories/deferred-work.md
    severity: medium
  - summary: >-
      Sync searches while there is no Divine rate for the active league, and a kept price then leaves no trace.
    evidence: |-
      The second entry of this plan in deferred-work.md holds the proposal and its five conditions.
    location: >-
      docs/stories/deferred-work.md
    severity: low
---

<intent-contract>

## Intent

**Traces:** FR-9, FR-23, FR-31, AD-9, AD-19, AD-20

**Problem:** After a league change, a search in the new league removes the old prices that Crafting Bases still shows. It writes `no-listings` after an empty search, and `no-exchange-rate` while there is no rate of the new league. The page then loses prices and changes its order under an unchanged label.

**Approach:** While no entry that is not `pruned` has a price of the active league, the crafting-bases profile keeps a price of another league through both answers. An optional entry field records the empty search, and `core` reads the entry as `no-listings` once the page shows the new league. From the first price of the new league on, and for rare jewels at all times, nothing changes.

</intent-contract>

## Implementation Notes

The change is small and sits behind one decision per chunk, so the route is oneshot.

## Plan Change Log

## Review Triage Log

### 2026-12-31 — Review pass
- verdicts: 3 findings — high 0, medium 1, low 2, false 0, maybe-false 0
- findings:
  - `[medium]` `[defer]` FR-31 and state 51 say that an entry with only an old price reads as not yet synced after the first new price, but an entry with an empty search reads as `no-listings` — real. The code follows AD-9 and the task. The PRD and `EXPERIENCE.md` have other owners, so the ledger entry names the three sentences.
  - `[low]` `[reject]` `createChunkLoad` does not see the `unresolvable` marks of the same chunk — real. The only price of the new league must fail the catalogue check, and the same chunk must then replace old prices. The fix adds a second decision after the run start, and the next chunk decides correctly.
  - `[low]` `[patch]` The description of `lastSearchEmpty` says that Crafting Bases shows the price, which is false after the first new price — fixed: it now says that the price is a kept price of another league.
- lenses with no finding: deferred-ledger-audit, must-discharge-audit, impeccable-design-review, ocr-delegate

### 2026-12-31 — Independent review of PR #334 at `7e34c461`
- verdicts: 13 findings — high 0, medium 6, low 6, question 1
- findings:
  - `[medium]` `[patch]` M0 PR #333 also took spine revision 72 — master is merged, and this change is revision 73.
  - `[medium]` `[patch]` M1 the runbook named the old behaviour and a removed ledger entry — *After a league change*, step 2.
  - `[medium]` `[patch]` M2 the runbook had no step for the Advisor — step 1, for the agent.
  - `[medium]` `[patch]` M3 a revert after the first mark stops sync and the deploy — step 4, for the agent.
  - `[medium]` `[patch]` M4 older sentences of AD-9, AD-19 and the entity list contradicted the rule — corrected.
  - `[medium]` `[patch]` M5 three guard breaks passed all tests — three new cases, see *Guard breaks*.
  - `[low]` `[patch]` L1 the page test compared ages of the real clock — `Date` is now fake.
  - `[low]` `[patch]` L2 a mark of the middle league goes with the next search after a second change — accepted, named in AD-9.
  - `[low]` `[patch]` L3 the test row for an empty search of another league had the active league — it now starts from `PREVIOUS`.
  - `[low]` `[patch]` L4 the note for the PM and UX was too short — all sentences are listed.
  - `[low]` `[defer]` L5 a kept price with no Divine rate leaves no trace — in the ledger, with the proposal to wait.
  - `[low]` `[reject]` L6 a `pruned` entry keeps its mark — true, and no code reads it. The Advisor step and the revert step stay necessary.
  - `[question]` `[defer]` D1 the crafted rows lose their EV when the new rates arrive before the first new price — accepted as a coordinator default, **not decided by the owner**. PR #327 already did this. AD-9 and the ledger say so. The "rates" step of the closed-loop test has only raw rows, so it does not show this.

## Verification

**Commands:**
- `pnpm check` -- expected: exit 0
- a byte comparison of a simulated sync day, master against this branch, with the present `data/` -- expected: equal files and requests for both profiles

**Agent browser checks:**
- The present data -- expected: the page text of both modes equals that of master.
- A league change with no price of the new league, after empty searches -- expected: the frozen label, the same rows, order and prices.
- The same files with one price of the new league -- expected: no label, one priced row, and `no listings` on an entry with an empty search in the new league.

### Guard breaks

Each guard was broken once in a temporary checkout at `af3dabb0`. The command was the contracts, core and sync tests that touch the change (371 tests).

| Break | Failed tests |
| --- | --- |
| A price of the active league is kept too | 2 |
| The keep decision is ignored | 6 |
| The mark is never set | 2 |
| The mark outlives the next search | 11 |
| A missing rate removes the old price | 2 |
| Every profile keeps by default | 2 |
| The league of the search is ignored | 1 |
| The mark is ignored when read | 1 |
| Only the first tracked entry decides | 4 |
| Only the last tracked entry decides | 3 |
| A price of any league ends the keeping | 2 |
| A price of a `pruned` entry ends it | 1 |
| The keeping never ends | 1 |
| The profile is ignored | 1 |

After the review of PR #334, each break was made once on the merged branch:

| Break | Failed tests |
| --- | --- |
| `priceCounting` gives `other-league` for a marked entry | 1 in `counts.test.ts` |
| `sync` lets only `active` entries end the keeping | 1 in `league-change.test.ts` |
| `core` lets only `active` entries end the frozen page | 1 in `crafted-branch.test.ts` |
| An empty search of another league is kept | 1 in `price-entry.league-change.test.ts` |

### Simulated sync day

Present `data/`, three batch runs for each profile, invented answers, master against this branch. Files and requests are byte-identical.

| Profile | Requests | Searches | Digest of all files |
| --- | --- | --- | --- |
| crafting-bases | 6693 | 3711 | `0fe013e36c21b20e` |
| rare-jewels | 16120 | 8946 | `053e8920a66928c8` |

### Agent browser checks (after review)

Session `poe-df882453e67b`, 2026-12-31 16:43 local time, HEAD `7f1ad8927b844496d1be0d5a1fc4f091fc246666`. The tree was dirty only in this file and `deferred-work.md`. Built pages, served from copies outside the repository. Screenshots are in `C:/Users/ilyal/AppData/Local/Temp/rj329/shots/`.

- Present data: the text of Crafting Bases (closed list, all rows read) and of Rare Jewels equals that of master (`base-present*.png`, `head-present*.png`). Pass.
- League change, an empty search on each old price: only the label and the statement differ from the present page. Rows, order and prices are equal (`head-marked.png`). Pass.
- One price of the new league: no label, one priced row at 7.77, and `no listings` on the open Amulets row (`head-first.png`, `head-first-row.png`). Pass.

## Auto Run Result

Status: built

- Summary: while no entry has a price of the active league, crafting-bases sync keeps the prices of the previous league. An empty search is recorded in `lastSearchEmpty`.
- Files: `dataset.ts` (the field), `price-trust.ts` and `rank.ts` (the reading), `sync-profile.ts`, `compose-chunk.ts` and `price-entry.ts` (the keeping), and their tests. `sync-batch/league-change.test.ts` is the closed loop for both profiles.
- Review: one patch (low), one deferral (medium), one rejection (low). The log above holds the reasons.
- Follow-up review recommendation: false. Patched: high 0, medium 0, low 1.
- Verification: the first `pnpm check` failed on one test, the file cap of `packages/sync/src`. The closed-loop test moved to `sync-batch/`, and the pre-push hook runs the complete check again.
- Residual risks: an Advisor built before this change, and an older sync, refuse a dataset that holds `lastSearchEmpty`. The runbook has a step for each. When the new rates arrive before the first new price, the crafted rows lose their EV (D1, not decided by the owner).
