---
title: 'Price a triple from jewels with at least its three modifiers'
type: feature
ticket: '4'
created: '2026-12-31'
status: in-review
baseline_revision: '8c0b5d605f83298f177fb7d1540085208273a588'
route: full
route_source: auto
risk: high
review: thorough
review_source: auto
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, impeccable-design-review, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - docs/initiative-rare-jewels/tickets/epic-exact3-trade-sync/tickets/story-price-a-triple-from-jewels-with-at-least-its-three-modifiers.md
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md
warnings: [oversized]
deferred: []
---

<intent-contract>

## Intent

**Traces:** E03-REQ-01, E03-REQ-08, E03-REQ-13, E03-REQ-14, INV-5, INV-7, INV-8, INV-13, INV-15, INV-23, OKR-2

**Problem:** The search finds only jewels with exactly three modifiers, so most triples have no listing or one. The owner decided on 2026-12-31 to search for jewels with at least the three modifiers.

**Approach:** Remove the filter on the number of modifiers and all code that exists only for it. Change the first element of the canonical key, so that each result of the earlier search counts as not yet tried. Correct each text of the page that implies exactly three.

## Boundaries & Constraints

**Always:** INV-5, INV-7, INV-8, INV-13, INV-15, INV-23. The formulas, the price rule and the rest of the body stay as they are. The sync host needs no step by hand.

**Never:** An option or fallback for the earlier search. A change in `data/`, in the tracked `kind` `rare-jewel-3mod`, in Crafting Bases, the Advisor or `ops/pi/tick.sh`. A live trade call. An edit of a ticket or planning document: they are already correct. A rename of the `exact3` fixture files. The live record of story 3.3.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E03-REQ-01, INV-5 | Body | One triple of each jewel type | The serialised body equals the `AD-48` text: three stat filters | No error expected |
| E03-REQ-01 | Offline price | The two captured files | The captured triple is `priced` in the dry run | No error expected |
| E03-REQ-08 | No count stat | A catalogue without `pseudo.pseudo_number_of_affix_mods` | The run prices as usual | No refusal |
| E03-REQ-13, INV-23 | Old results | Old-key dataset with a price, an empty result and an unresolvable entry; old progress with each old key complete | Each active triple is searched once, in key order. The new dataset and progress hold no old key | No error expected |
| E03-REQ-13, INV-7 | Old pause | Old progress with a `notBefore` ahead | The run is deferred with no request | No error expected |
| E03-REQ-13, INV-7 | Old hold-off | Old progress with an `authHoldOffUntil` ahead | The hold-off stays in the new progress file | No error expected |
| E03-REQ-13, INV-8 | Page on old data | An old-key dataset of the active league | State 53; each triple in the no-price group; no old figure, no link | No error expected |
| E03-REQ-13 | Data tests | Old-key dataset, report and progress | No problem reported | A crafting-base key still fails |
| E03-REQ-14 | Footer | Each of the three views | The footer sentence shows | No error expected |
| E03-REQ-14 | Words | An open jackpot, four and five chosen modifiers, a trade link | The words of `EXPERIENCE.md` | No error expected |

</intent-contract>

## Code Map

- `packages/contracts/src/rare-jewels/canonical-key.ts` -- the one place that builds the key. Every consumer (sync, page, curation tool) calls it.
- `packages/contracts/src/rare-jewels/tracked-file.ts:17` -- a description that says "exactly three modifiers".
- `packages/sync/src/rare-jewels/search-body.ts` -- `EXACT_COUNT_STAT_ID`, `EXACTLY_THREE_MODIFIERS`.
- `packages/sync/src/rare-jewels/run-start.ts`, `profile.ts`, `packages/sync/src/index.ts:105` -- `MissingCountStatError`, its gate, its refusal entry, its export.
- `packages/sync/src/rare-jewels/captured-fixtures.ts` -- `CAPTURED_SEARCH_NAME` is the digest of the real request. `fixtures/README.md` states when it can move.
- `packages/sync/src/rare-jewels/published.data.test.ts` -- `KEY_START` tells the two profiles apart.
- `packages/sync/src/rare-jewels/triples.test-support.ts` -- `rareBatch`, `pricedEntry`, `rareDatasetText`, `searchedKeys`: reuse them for the old-data tests. `test-support.ts` has `progressText`.
- `packages/web/src/rare-jewels/mode-copy.ts` -- `JACKPOT_STATEMENT`, `LIFT_MEANING`, state 62 in `modeStatement`, `RARE_JEWELS_LEGEND`. `row-cells.tsx` `TripleLink` -- the ↗ label.
- `packages/web/src/rare-jewels/test-support.tsx` -- `openMode`, `openJackpots`, `published`, `setOf`.
- Read only: `packages/core/src/rare-jewels/`, `packages/sync/src/chunk/`. The runner already drops unknown keys and filters `completed`; the tests must prove it, and no production code for old keys is necessary.

## Tasks & Acceptance

**Execution:**
- [ ] `packages/contracts/src/rare-jewels/canonical-key.ts` + test -- start the key with `rare-jewel-min3`; comment cites AD-47 and INV-23; pin the literal -- no old result is found under a present key.
- [ ] `packages/contracts/src/rare-jewels/tracked-file.ts` -- describe the three named modifiers -- the old words are false.
- [ ] `packages/sync/src/rare-jewels/search-body.ts` + test -- remove the filter and its constants; the expected `AD-48` text has three stat filters -- E03-REQ-01.
- [ ] `run-start.ts`, `profile.ts`, `index.ts` -- remove the error class, the gate, the refusal entry and the export -- E03-REQ-08.
- [ ] `captured-fixtures.ts` + test -- move the digest name; correct the comments to the origin that `fixtures/README.md` states.
- [ ] `run-start.test.ts`, `session-after-refusal.test.ts`, `profile-run.test.ts`, `triples.test-support.ts`, `fixtures-record/stale-fixtures.test.ts` -- remove the count-stat cases. Where such a case also tested another rule (the order of faults, the entry records in the report of a refusal), keep that rule with the illegal triple as the fault.
- [ ] `packages/sync/src/rare-jewels/earlier-search.test.ts` (new) -- the three old-data rows of the matrix, with old keys written as literals.
- [ ] `published.data.test.ts` -- accept both key generations by two literals; add an old-key sample of each file.
- [ ] `mode-copy.ts`, `row-cells.tsx` + `mode-states.test.tsx`, `leaderboard.test.tsx`, `jackpot-rows.test.tsx`, `jackpots.test.tsx` -- the words of `EXPERIENCE.md`; the footer in each view; the old-key page row.

**Acceptance Criteria:**
- E03-REQ-01: WHEN `git grep` searches `packages/`, `test/` and `tools/` for `affix_mods`, `EXACT_COUNT` and `MissingCountStat`, the system shall give only the frozen catalogue.
- INV-15: WHEN the tests of Crafting Bases and of the bundle run, the system shall pass them with no change to their expectations.
- E03-REQ-13: WHILE each new guard is broken once, a named test shall fail.

## Implementation Notes

## Plan Change Log

## Review Triage Log

## Design Notes

The key changes, and not the file names or a schema version. New file names would lose the trade pauses of the progress file. A new schema version would refuse the old files at the first tick.

```text
old  ["rare-jewel-3mod","Ruby","explicit.stat_1","explicit.stat_2","explicit.stat_4"]
new  ["rare-jewel-min3","Ruby","explicit.stat_1","explicit.stat_2","explicit.stat_4"]
```

The data tests accept old keys, because the first tick after the merge publishes the last old files on top of the new code.

## Verification

**Commands:**
- `pnpm vitest run packages/contracts/src/rare-jewels packages/sync/src/rare-jewels packages/sync/src/dry-run packages/sync/src/fixtures-record packages/web/src/rare-jewels` -- expected: all pass
- `pnpm test:data` -- expected: all pass
- `pnpm typecheck && pnpm lint` -- expected: no error
- `pnpm check` -- expected: pass; it runs once, in the pre-push hook

**Agent browser checks:**
- The built page at 1080 by 900 and 600 by 900, in both modes. Seeded data with present keys: footer sentence in each view, the jackpot statement, state 62 with four and with five modifiers, the ↗ label.
- The built page with a copy of old-key data: state 53, no old figure, no link.
- Crafting Bases: the footer and the list as before.
