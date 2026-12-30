---
id: 3
type: story
title: "Promote the curated seed into the tracked workload"
parent: epic-contracts-and-offline-curation
covers: [E02-REQ-09, E02-REQ-10]
okrs: [OKR-1, OKR-2]
invariants: [INV-1, INV-2, INV-3, INV-4, INV-15, INV-19]
context:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/domain/game-mechanics.md
  - docs/initiative-rare-jewels/seed/README.md
  - docs/initiative-rare-jewels/seed/curated-jewel-pools-final.json
  - packages/web/src/list/tracked.data.test.ts
  - vitest.config.ts
  - test/directory-structure.test.ts
after: [1, 2]
refined: true
hitl: false
risk: medium
---

# Promote the curated seed into the tracked workload

## Description

The approved seed is evidence in the `docs/` folder. The sync and the page need it in the format of story 2.1.

This story converts the seed one time into `data/rare-jewels/tracked.json`. It keeps the pruned triples with their reason, so that a later curation does not propose them again. It also commits the 25 archetype pools as the input of the curation tool.

The conversion makes no AI call and changes no decision. The story record holds the exact counts as evidence. The lasting test checks only rules that stay true after a later curation.

## Requirements

- **E02-REQ-09 — Source:** The conversion shall read the seed file whose SHA-256 the seed `README.md` states, and refuse another file.
- **E02-REQ-09 (OKR-1, OKR-2) — Every entry:** `data/rare-jewels/tracked.json` shall hold each seed entry with its key, tags and status unchanged.
- **E02-REQ-09 — Pruned records:** Each pruned entry shall carry the seed's `statusReason` as `prunedReason`.
- **E02-REQ-09 — Stop condition:** IF the check reports a violation, or not 48 unvalidated entries, THEN the builder shall stop and report it.
- **E02-REQ-10 — Curation inputs:** `tools/jewels-curate/` shall hold the 25 archetype pools and an empty exceptions file.
- **E02-REQ-10 — Same list from the tool:** The candidates from the committed pools shall have the same keys and tags as the committed list.
- **E02-REQ-10 — Lasting data test:** The data test shall assert the schema, legality, unique keys and 1,800 to 3,600 active entries.

## Invariants & Boundaries

- Binding invariants:
  - `INV-1` (Three jewel types only)
  - `INV-2` (Legal triples only)
  - `INV-3` (One price per triple)
  - `INV-4` (Curated workload only)
  - `INV-15` (Crafting Bases and Advisor untouched)
  - `INV-19` (Pruned is out)
- Touched files: `data/rare-jewels/tracked.json` (new), `tools/jewels-curate/pools.json` and `tools/jewels-curate/exceptions.json` (new), and one new data test `packages/sync/src/rare-jewels/tracked.data.test.ts`.
- Field map from the seed: `className` to `jewelType`, `shape` to `split`, `statusReason` to `prunedReason` on pruned entries only, archetype `builds` to `summary`, and the two pools to `prefixStatIds` and `suffixStatIds`.
- Must not change: the seed files, root `data/*.json`, `packages/*/src` outside the new test.
- The conversion script is not committed. The commit message records its command and its evidence.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E02-REQ-09, INV-3, INV-4 | A comparison of the list with the seed, entry by entry | Equal on key, tags and status for 3,892 entries | One-time script, output in the story record |
| E02-REQ-09, INV-1 | Active entries for each jewel type | 858 Ruby, 1,162 Emerald, 962 Sapphire | One-time script |
| E02-REQ-09, INV-19 | Pruned entries | 910, each with a reason | One-time script |
| E02-REQ-09 | Sets of two prefixes and two suffixes with four active triples | 3,628, of which 3,627 are inside one archetype | One-time script |
| E02-REQ-09, INV-2 | `pnpm rare-jewels:check` | Exit `0`, no violation, 48 unvalidated with `partial-pool` | Command output |
| E02-REQ-10 | The committed pools through the candidate step of story 2.2 | The keys and tags of the committed list | Vitest, `root` project, or one-time script |
| E02-REQ-10, INV-2, INV-3 | The committed list | The four lasting assertions hold | Vitest, `data` project |
| E02-REQ-09 | File size | About 1.4 MB before compression | `ls -l` |
| INV-15 | `git status` after the story | No root data file changed | Git |

Verify: `pnpm rare-jewels:check`, `pnpm test:data`, then `pnpm check`.

## References

- parent — docs/initiative-rare-jewels/tickets/epic-contracts-and-offline-curation/epic-contracts-and-offline-curation.md, Requirements
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md, AD-44, AD-47, AD-52
- domain — docs/domain/game-mechanics.md, GM-15, GM-16, GM-70
- prd — docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md, E02, Owner decisions
- seed — docs/initiative-rare-jewels/seed/README.md, Counts and Quadruples

## Notes

- Decision: 2026-12-31, all 3,892 entries go into the list. `AD-47` keeps a pruned candidate as a record.
- Assumption: PA-2. The 48 triples of GM-70 stay active and unvalidated. If the owner changes PA-2, they become pruned, and the count of active triples falls by 48.
- Assumption: the new file has a deterministic order by canonical key and two-space indentation, so that a later difference is readable.
- No browser check applies. No page reads the file before story 5.1.
