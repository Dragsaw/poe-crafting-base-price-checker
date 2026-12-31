---
id: 1
type: story
title: "Define the rare-jewel contracts, the legality check and the AI fence"
parent: epic-contracts-and-offline-curation
covers: [E02-REQ-01, E02-REQ-02, E02-REQ-03, E02-REQ-04, E02-REQ-11]
okrs: []
invariants: [INV-1, INV-2, INV-3, INV-15, INV-17, INV-19]
context:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/domain/game-mechanics.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - packages/contracts/src/index.ts
  - packages/contracts/src/index.test.ts
  - packages/contracts/src/tracked-entry.ts
  - packages/contracts/src/sync-run-report.ts
  - packages/core/src/cross-file.ts
  - packages/core/src/index.ts
  - depcruise.rules.mjs
  - tools/boundary-check/boundary.test.ts
  - test/directory-structure.test.ts
after: []
refined: true
hitl: false
risk: high
---

# Define the rare-jewel contracts, the legality check and the AI fence

## Description

Curation, sync, valuation and the page all read one list of jewel triples. This story gives that list one format, one canonical key and one legality check (`AD-47`). Three other epics wait for it.

**Format.** A file load refuses a list that contradicts itself, such as a duplicate triple or a tag of another jewel type.

**Legality.** One pure function compares a list with the Weights File. It separates a violation from an entry that the Weights File does not list.

**Fence.** AI runs only in `tools/jewels-curate/` (`AD-52`). The build fails when a runtime package imports from there, or names the AI service or its key.

## Requirements

- **E02-REQ-01 — Jewel types:** `RareJewelTrackedFileSchema` shall accept only `Ruby`, `Emerald` and `Sapphire` entries in the format of `AD-47`.
- **E02-REQ-01 — Status:** The entry schema shall accept the status `active` or `pruned`, and no `pinned`.
- **E02-REQ-01 — Reason:** The entry schema shall require `prunedReason` on a pruned entry and refuse it on an active entry.
- **E02-REQ-01 — Shared parts:** The schemas shall reuse `StatIdSchema`, `PrunedReasonSchema` and `compareByCodeUnit` from `@poe/contracts`.
- **E02-REQ-02 — Canonical key:** `rareJewelCanonicalKey` shall serialise the kind, the jewel type and the three sorted stat ids, as `AD-47` states.
- **E02-REQ-02 — Key without labels:** The canonical key shall not depend on `archetypeTags`, `split` or `status`.
- **E02-REQ-03 — Load refusals:** The file schema shall refuse each case that `AD-47` lists under *Load refuses each of these*.
- **E02-REQ-03 — Sorted arrays:** The file schema shall refuse unsorted or repeated `statIds` and `archetypeTags`.
- **E02-REQ-03 — Archetype ids:** The file schema shall refuse two archetypes with one id.
- **E02-REQ-04 — Import fence:** `depcruise.rules.mjs` shall forbid each import from `packages/` into `tools/jewels-curate/`.
- **E02-REQ-04 — Name fence:** A source scan shall fail when a file in `packages/` contains the AI host name or the name of its key.
- **E02-REQ-11 — One legality function:** `packages/core/src/rare-jewels/` shall export one pure function that checks tracked entries against an optional Weights File.
- **E02-REQ-11 — Active entries:** The function shall check only the entries with the status `active`.
- **E02-REQ-11 — Violation:** IF a triple breaks GM-15, GM-16 or a complete pool, THEN the function shall return the violation with its check name.
- **E02-REQ-11 — Wrong slot:** IF the Weights File lists a stat only in the other slot, THEN the function shall return a violation.
- **E02-REQ-11 — Unvalidated:** IF a stat is in neither slot of a `partial` or absent pool, THEN the function shall return `unvalidated` with `partial-pool`.
- **E02-REQ-11 — No Weights File:** IF the Weights File is absent, THEN the function shall return `unvalidated` with `weights-absent`.
- **E02-REQ-11 — Report values:** `CrossFileCheckSchema` shall hold one value for each rare-jewel violation.

## Invariants & Boundaries

- Binding invariants:
  - `INV-1` (Three jewel types only)
  - `INV-2` (Legal triples only)
  - `INV-3` (One price per triple)
  - `INV-15` (Crafting Bases and Advisor untouched)
  - `INV-17` (Offline AI only)
  - `INV-19` (Pruned is out)
- Touched files:
  - `packages/contracts/src/rare-jewels/` (new modules and tests), `packages/contracts/src/index.ts`, `packages/contracts/src/index.test.ts`
  - `packages/contracts/src/sync-run-report.ts` and `packages/contracts/src/sync-run-report.test.ts`: the new check values and the next minor schema version
  - `packages/core/src/rare-jewels/legality.ts` and its test, `packages/core/src/index.ts`
  - `depcruise.rules.mjs`, `tools/boundary-check/boundary.test.ts`, `tools/boundary-check/fixture/forbidden/`
  - one new source-scan test, `test/ai-fence/ai-name-fence.test.ts`. The folder `test/` already holds its maximum of 25 files.
- Must not change: the crafting-base tracked schema, the check names that exist, `data/`, `packages/advisor`.
- The module `packages/contracts/src/rare-jewels/` has no index file. `test/directory-structure.test.ts` refuses one.
- Non-goal: curation, a check command and any network call. Story 2.2 adds them.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E02-REQ-01, INV-1 | `Ruby`, `Emerald`, `Sapphire`, `Diamond`, `Time-Lost Ruby` | The first three parse. The last two fail | Vitest, `contracts` |
| E02-REQ-01, INV-19 | `active` with a reason, `pruned` without a reason, `pinned` | Each fails | Vitest, `contracts` |
| E02-REQ-02, INV-3 | Two entries with equal stats and different tags and status | Equal keys | Vitest, `contracts` |
| E02-REQ-02 | A known triple | The exact key string of `AD-47` | Vitest, `contracts` |
| E02-REQ-03, INV-3 | A file with one duplicate key | The parse fails and names the key | Vitest, `contracts` |
| E02-REQ-03 | One file for each other refusal of `AD-47`. Also unsorted `statIds`, unsorted tags, empty tags and a repeated archetype id | Each parse fails with its own message | Vitest, `contracts` |
| E02-REQ-11, INV-2 | A triple with two stats of one mod group, a triple with a blocked tag, and a stat outside a complete pool | One violation each, with its own check name | Vitest, `core` |
| E02-REQ-11, INV-2 | A stat outside a `partial` pool, alone and with a GM-15 violation of the other two | `partial-pool`, then the violation | Vitest, `core` |
| E02-REQ-11, INV-2 | A `partial` pool that lists a prefix stat only as a suffix. A Weights File with no pool for the jewel type | A violation. Then `partial-pool` | Vitest, `core` |
| E02-REQ-11, INV-19 | An illegal triple and an unlisted stat, both on pruned entries | No result for either | Vitest, `core` |
| E02-REQ-11 | No Weights File | `weights-absent` for each entry, no violation | Vitest, `core` |
| E02-REQ-11 | `SYNC_REPORT_SCHEMA_VERSION` and a report of the version before | The next minor version. The older report still parses | Vitest, `contracts` |
| E02-REQ-04, INV-17 | A fixture file in `sync` that imports from `tools/jewels-curate/` | `EXPECTED_VIOLATIONS` holds the new edge | Vitest, `tools/boundary-check/boundary.test.ts` |
| E02-REQ-04, INV-17 | The scan over `packages/`, and over a string that holds the host name | Pass, then a failure that names the file | Vitest, `ai-name-fence.test.ts` |
| INV-15 | The existing suites | Pass without a change, apart from the version pins | `pnpm check` |

Verify: `pnpm exec vitest run --project contracts --project core`, `pnpm exec vitest run --project root boundary ai-name-fence`, then `pnpm check`.

## References

- parent — docs/initiative-rare-jewels/tickets/epic-contracts-and-offline-curation/epic-contracts-and-offline-curation.md, Requirements
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md, AD-44, AD-47, AD-52
- architecture — docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md, AD-1, AD-2, AD-12, AD-17
- domain — docs/domain/game-mechanics.md, GM-15, GM-16, GM-22, GM-67
- prd — docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md, INV-1 to INV-3, INV-17, INV-19

## Notes

- Decision: 2026-12-31, the legality function is in this story, because stories 2.2, 3.2 and 4.2 all call it.
- Assumption: PA-8. The format has no `pinned` status. A later change of PA-8 changes this schema and the cap of story 1.3.
- Assumption: the check names are `rare-jewel-mod-group`, `rare-jewel-blocked-tag` and `rare-jewel-slot-pool`.
- Assumption: the GM-15 and GM-16 test of one pair of modifiers is its own exported function, because story 4.2 needs it for four modifiers. It returns `unknown` for a stat that the Weights File does not list.
- The legality check skips pruned entries, as the crafting-base checks do. GM-70 counts 48 active triples, and 154 pruned entries use the same stat.
- No browser check applies. The page does not import the new symbols before story 5.1, and the report version is a compatible minor step.
