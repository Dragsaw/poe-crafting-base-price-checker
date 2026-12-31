---
type: epic
title: "Rare-jewel contracts, offline curation and workload seeding"
parent: initiative-rare-jewels
covers: [CAP-2]
okrs: [OKR-1, OKR-2]
invariants: [INV-1, INV-2, INV-3, INV-4, INV-15, INV-17, INV-19]
sources:
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
companions:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/domain/game-mechanics.md
  - docs/initiative-rare-jewels/seed/README.md
after: []
refined: true
risk: high
---

# Rare-jewel contracts, offline curation and workload seeding

## Description

Delivers PRD E02 (CAP-2). It gives rare-jewel triples one format, one key and one legality check. It turns the approved seed into the committed workload. It also builds the offline tool that the operator uses to change that workload later. AI runs only in that tool.

## Outcome

The sync, the valuation and the page read one legal, curated list with no duplicate, and the running product holds no AI call (OKR-1, OKR-2).

## OKRs

OKR-1 and OKR-2, as the PRD's *OKRs* section states. The list size sets the pass time, and the list quality sets the yield.

## Invariants

- **INV-1 — Three jewel types only:** The epic shall obey the PRD's `INV-1`.
- **INV-2 — Legal triples only:** The epic shall obey the PRD's `INV-2`.
- **INV-3 — One price per triple:** The epic shall obey the PRD's `INV-3`.
- **INV-4 — Curated workload only:** The epic shall obey the PRD's `INV-4`.
- **INV-15 — Crafting Bases and Advisor untouched:** The epic shall obey the PRD's `INV-15`.
- **INV-17 — Offline AI only:** The epic shall obey the PRD's `INV-17`.
- **INV-19 — Pruned is out:** The epic shall obey the PRD's `INV-19`.

## Requirements

- **E02-REQ-01 — Entry format:** `packages/contracts` shall export schemas for the tracked file of `AD-47`, for the three jewel types only.
- **E02-REQ-02 — Canonical key:** `rareJewelCanonicalKey` shall give one key to one jewel type and one set of three stats.
- **E02-REQ-03 — Load refusals:** The tracked-file schema shall refuse each contradiction that `AD-47` lists.
- **E02-REQ-04 — AI fence:** The build shall fail when a file in `packages/` imports the curation tool or names the AI service.
- **E02-REQ-05 — Candidates:** The curation tool shall form each legal triple of each archetype once, with tags from the pools.
- **E02-REQ-06 — List check:** `pnpm rare-jewels:check` shall exit `1` on a violation and list unvalidated entries.
- **E02-REQ-07 (OKR-2) — Curation method:** `pnpm jewels:curate` shall ask, decide and heal as `AD-52` states.
- **E02-REQ-08 — Loud failure:** IF the key is missing or an answer is bad, THEN the curation tool shall exit `1` and write no list.
- **E02-REQ-09 (OKR-1, OKR-2) — Seed promotion:** `data/rare-jewels/tracked.json` shall hold the seed's 3,892 entries, of which 2,982 are active.
- **E02-REQ-10 — Lasting data test:** A data test shall check the schema, legality, unique keys and size band of the list.
- **E02-REQ-11 — One legality function:** `packages/core` shall export one pure legality check that separates a violation from an unvalidated entry.
- **E02-REQ-12 — Bounded spend:** The curation tool shall stop at the limits of `AD-52` and resume from its checkpoint.
- **E02-REQ-13 — Quality gate:** The curation tool shall pass the calibration cases of `AD-52` before it scores another triple.
- **E02-REQ-14 — Curation inputs:** The repository shall hold the archetype pools and the exceptions file that the operator edits.

## Story Coverage Matrix

| Story | Slice | Requirements covered | Binding invariants | OKRs |
| --- | --- | --- | --- | --- |
| 2.1 | Format, key, legality check and AI fence | E02-REQ-01, E02-REQ-02, E02-REQ-03, E02-REQ-04, E02-REQ-11 | INV-1, INV-2, INV-3, INV-15, INV-17, INV-19 | none |
| 2.2 | Curation tool and list check | E02-REQ-05, E02-REQ-06, E02-REQ-07, E02-REQ-08, E02-REQ-12, E02-REQ-13, E02-REQ-14 | INV-1, INV-2, INV-3, INV-4, INV-17 | OKR-2 |
| 2.3 | Seed promotion and lasting data test | E02-REQ-09, E02-REQ-10 | INV-1, INV-2, INV-3, INV-4, INV-15, INV-19 | OKR-1, OKR-2 |

## Done when

- The committed list equals the approved seed entry by entry.
- `pnpm rare-jewels:check` reports no violation and lists the 48 unvalidated triples of GM-70.
- The curation tool reproduces every decision of the seed from its stored scores, with no API call.
- The boundary test and the source scan fail on an AI import or an AI name in `packages/`.
- `pnpm check` passes with no root data file changed.

## Boundaries

- Non-goal: `Diamond` and `Time-Lost_*` jewels (INV-1).
- Non-goal: a live AI call in a test, in CI or in a runtime package (INV-17).
- Non-goal: a fix of the Weights File producer. GM-70 and the spine's *Explicitly deferred decisions* record that gap.
- Touch point: `CrossFileCheckSchema` in `packages/contracts` also serves the crafting-base report. Story 2.1 owns the change.

## References

- parent — docs/initiative-rare-jewels/initiative-rare-jewels.md, Capabilities
- prd — docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md, *Epic map* E02, UJ-14
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md, AD-44, AD-47, AD-52
- domain — docs/domain/game-mechanics.md, GM-15, GM-16, GM-22, GM-66, GM-67, GM-70
- seed — docs/initiative-rare-jewels/seed/README.md

## Notes

- Decision: 2026-12-31, story 2.1 comes first, because stories 2.2, 3.1, 4.1, 4.2 and 5.1 all read its contracts.
- Decision: 2026-12-31, story 2.3 follows story 2.2, because the check command and the candidate step prove the promoted list.
- Assumption: PA-2 and PA-8 are working defaults that the owner can change. They affect stories 2.1, 2.2 and 2.3.
