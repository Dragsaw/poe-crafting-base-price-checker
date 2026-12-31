---
type: epic
title: "At-least-three-modifier trade sync"
parent: initiative-rare-jewels
covers: [CAP-3]
okrs: [OKR-1, OKR-2]
invariants: [INV-1, INV-2, INV-3, INV-4, INV-5, INV-6, INV-7, INV-8, INV-12, INV-13, INV-14, INV-15, INV-19, INV-23]
sources:
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
companions:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - docs/domain/game-mechanics.md
  - ops/pi/README.md
after: []
refined: true
risk: high
---

# At-least-three-modifier trade sync

## Description

Delivers PRD E03 (CAP-3): live prices for the curated triples. It adds the search for jewels with at least the three modifiers of a triple, the rare-jewels side of the general runner, and the first full pass on the sync host. The crafting-base files do not change while this profile runs.

## Outcome

Each active triple has a current Divine price or a stated reason, and the owner knows the real pass time and yield (OKR-1, OKR-2).

## OKRs

OKR-1 and OKR-2, as the PRD's *OKRs* section states. Story 3.3 reads both, and CM-1.

## Invariants

- **INV-1 — Three jewel types only:** The epic shall obey the PRD's `INV-1`.
- **INV-2 — Legal triples only:** The epic shall obey the PRD's `INV-2`.
- **INV-3 — One price per triple:** The epic shall obey the PRD's `INV-3`.
- **INV-4 — Curated workload only:** The epic shall obey the PRD's `INV-4`.
- **INV-5 — At least the three modifiers:** The epic shall obey the PRD's `INV-5`.
- **INV-6 — Every currency, shown in Divine:** The epic shall obey the PRD's `INV-6`.
- **INV-7 — Trade limits hold across a switch:** The epic shall obey the PRD's `INV-7`.
- **INV-8 — A missing price is never zero:** The epic shall obey the PRD's `INV-8`.
- **INV-12 — Active league only:** The epic shall obey the PRD's `INV-12`.
- **INV-13 — Frozen crafting-base snapshot:** The epic shall obey the PRD's `INV-13`.
- **INV-14 — One sync at a time:** The epic shall obey the PRD's `INV-14`.
- **INV-15 — Crafting Bases and Advisor untouched:** The epic shall obey the PRD's `INV-15`.
- **INV-19 — Pruned is out:** The epic shall obey the PRD's `INV-19`.
- **INV-23 — Results of the present search only:** The epic shall obey the PRD's `INV-23`.

## Requirements

- **E03-REQ-01 — Search:** The sync shall search with the body of `AD-48`, for uncorrupted rare jewels with at least the three modifiers of the triple.
- **E03-REQ-02 — Divine price:** The pricing step shall accept every currency and follow the price rule of `AD-48`.
- **E03-REQ-03 (OKR-2) — Four states:** The pricing step shall record one state of price checker AD-9 for each entry, without roll values.
- **E03-REQ-04 (OKR-1) — Profile in the commands:** The sync commands shall price the active entries under the rare-jewels profile (`AD-46`).
- **E03-REQ-05 — Run-start checks:** The run shall check the catalogue, the legality and the league, in the order of `AD-46`.
- **E03-REQ-06 — Frozen root files:** The rare-jewels run shall leave each crafting-base data file unchanged.
- **E03-REQ-07 — Kept fixtures:** The stale-fixture cleanup shall keep the two captured rare-jewel fixtures.
- **E03-REQ-08 — Refusal:** IF the list is illegal, THEN the run shall refuse before its first request.
- **E03-REQ-09 — Offline proof:** The dry run shall price the captured triple under the rare-jewels profile.
- **E03-REQ-10 (OKR-1, OKR-2) — Live pass:** The first full pass on the host shall give OKR-1, OKR-2 and CM-1.
- **E03-REQ-11 — Live unknowns:** The first full pass shall answer OQ-49 and test A-12.
- **E03-REQ-12 — Published files parse:** The data tests shall parse each published rare-jewels file.
- **E03-REQ-13 — Results of an earlier search:** The sync and the page shall treat a triple as never searched when its only result has a key of an earlier search (`AD-47`).
- **E03-REQ-14 — Words of the page:** The page shall state that a priced jewel can have a fourth modifier, in the words of `EXPERIENCE.md`.

## Story Coverage Matrix

| Story | Slice | Requirements covered | Binding invariants | OKRs |
| --- | --- | --- | --- | --- |
| 3.1 | Search body and pricing step | E03-REQ-01, E03-REQ-02, E03-REQ-03 | INV-1, INV-3, INV-5, INV-6, INV-8 | OKR-2 |
| 3.2 | Rare-jewels descriptor, checks and dry run | E03-REQ-04, E03-REQ-05, E03-REQ-06, E03-REQ-07, E03-REQ-08, E03-REQ-09, E03-REQ-12 | INV-2, INV-3, INV-4, INV-7, INV-12, INV-13, INV-14, INV-15, INV-19 | OKR-1 |
| 3.4 | At least three modifiers, and the end of the earlier results | E03-REQ-01, E03-REQ-08, E03-REQ-13, E03-REQ-14 | INV-5, INV-7, INV-8, INV-13, INV-15, INV-23 | OKR-2 |
| 3.3 | First live pass, with the owner | E03-REQ-10, E03-REQ-11 | INV-5, INV-7, INV-13, INV-14, INV-23 | OKR-1, OKR-2 |

## Done when

- The dry run prices the captured triple with no live request.
- Tests prove unchanged root files for every end state of a run.
- One full live pass on the host is complete.
- The record of story 3.3 holds OKR-1, OKR-2, CM-1, the answer to OQ-49 and the result for A-12.

## Boundaries

- Non-goal: a trade search for four modifiers, and stored roll values (OQ-52).
- Non-goal: a live trade request in CI or in `pnpm check` (price checker AD-13).
- Touch point: `packages/sync/src/pricing/price-entry.ts` also prices crafting bases. Story 3.1 owns the change.
- Touch point: the sync host, in story 3.3. The coordinator works on it over `ssh`, and the owner does the steps that `ops/pi/README.md` marks **HUMAN**.

## References

- parent — docs/initiative-rare-jewels/initiative-rare-jewels.md, Capabilities
- prd — docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md, *Epic map* E03, UJ-15, UJ-16
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md, AD-44, AD-45, AD-46, AD-48
- domain — docs/domain/game-mechanics.md, GM-35, GM-65, GM-67, GM-68
- fixture — fixtures/trade-rare-jewel-exact3-search.json, fixtures/trade-rare-jewel-exact3-fetch.json

## Notes

- Decision: 2026-12-31, story 3.1 needs only stories 1.3 and 2.1, so it can start before the list and the profile setting exist.
- Decision: 2026-12-31, the live pass is its own story with the owner. The build of E04 and E05 does not wait for it.
- Decision: 2026-12-31, the owner replaced the search for exactly three modifiers (PRD, *Owner decisions*). Story 3.4 is new, and story 3.3 waits for it. Stories 3.1 and 3.2 are built and keep the text of the earlier search. The title, the folder and the file names of this epic keep `exact3`, because a rename changes only links.
- Assumption: PA-1 and PA-2 are working defaults that the owner can change. They affect stories 3.2 and 3.3.
