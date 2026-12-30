---
type: epic
title: "Rare-jewel contracts, offline Jev curation and workload seeding"
parent: initiative-rare-jewels
covers: [CAP-2]
okrs: [OKR-1, OKR-2]
invariants: [INV-1, INV-2, INV-3, INV-4, INV-15, INV-17]
sources:
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
companions:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/domain/game-mechanics.md
after: []
refined: true
risk: medium
---

# Rare-jewel contracts, offline Jev curation and workload seeding

## Description

Delivers PRD E02 (CAP-2): isolated Zod contracts and canonical key in `packages/contracts/src/rare-jewels/` (`AD-44`, `AD-47`), the `dependency-cruiser` offline AI fence (`AD-52`), the repeatable `pnpm jewels:curate` TypeSafe Jev (`jev-1.16.0`) CLI and `pnpm rare-jewels:check` validator in `tools/jewels-curate/`, and promotion of the owner-approved 2,982-triple curated seed (`858` Ruby, `1,162` Emerald, `962` Sapphire; `3,627` full `4/4` jackpots and `416` scarce `3/4` candidates across 25 archetypes) into `data/rare-jewels/tracked.json`.

## Outcome

A validated, deduplicated static workload of 2,982 active multi-tagged `Ruby`, `Emerald` and `Sapphire` 3-mod triples sits in `data/rare-jewels/tracked.json`, backed by a repeatable offline `pnpm jewels:curate` CLI with zero AI dependencies in runtime packages (OKR-1, OKR-2).

## OKRs

OKR-1 and OKR-2, as the initiative table states.

## Invariants

- **INV-1:** This epic shall enforce PRD INV-1 (`AD-47`).
- **INV-2:** This epic shall enforce PRD INV-2 (`AD-47`, `GM-15`, `GM-16`).
- **INV-3:** This epic shall enforce PRD INV-3 (`AD-47`).
- **INV-4:** This epic shall enforce PRD INV-4 (`AD-12`, `AD-47`).
- **INV-15:** This epic shall enforce PRD INV-15 (`AD-44`).
- **INV-17:** This epic shall enforce PRD INV-17 (`AD-52`).

## Requirements

- **E02-REQ-01 — Jewel type and entry schemas:** `contracts` shall export Zod schemas accepting only `Ruby`, `Emerald` and `Sapphire` 3-mod entries (`AD-47`, INV-1).
- **E02-REQ-02 — Canonical key:** `rareJewelCanonicalKey` shall serialise `["rare-jewel-3mod", jewelType, stat0, stat1, stat2]` without `archetypeTags` or `status` (`AD-47`, INV-3).
- **E02-REQ-03 — Envelope invariants:** `RareJewelTrackedFileSchema` shall refuse duplicate canonical keys, unsorted `statIds` and unknown `archetypeTags` (`AD-47`).
- **E02-REQ-04 — Offline AI fence:** `depcruise.rules.mjs` shall forbid any import from `tools/jewels-curate/` inside `packages/` (`AD-52`, INV-17).
- **E02-REQ-05 — Deterministic candidate validation:** `tools/jewels-curate/` shall enumerate and validate `2P+1S` and `1P+2S` triples against `weights.json` and `catalogue/stats.json` (`GM-15`, `GM-16`).
- **E02-REQ-06 — Offline check CLI:** `pnpm rare-jewels:check` shall verify pool membership, `split`, `GM-15`, `GM-16`, deduplication and target triple budget offline (`AD-47`).
- **E02-REQ-07 (OKR-2) — Offline Jev curation CLI:** `pnpm jewels:curate` shall call `jev-1.16.0` via injectable `HttpPort` with bundled `Noul` questions and deterministic truth-table thresholds (`AD-52`).
- **E02-REQ-08 — Loud CLI failure:** IF `TYPESAFE_API_KEY` is unset or a Jev HTTP call fails, THEN `pnpm jewels:curate` shall exit `1` without substituting `false` (`AD-52`).
- **E02-REQ-09 (OKR-1, OKR-2) — Approved seed promotion:** `data/rare-jewels/tracked.json` shall hold the approved 2,982 active triples (`858` Ruby, `1,162` Emerald, `962` Sapphire) across 25 archetypes (`AD-47`, `AD-52`).
- **E02-REQ-10 — Committed seed pools and data tests:** `tools/jewels-curate/` shall commit the 25-archetype pool and override inputs and verify `data/rare-jewels/tracked.json` under `pnpm test:data` (`AD-52`).

## Story Coverage Matrix

| Story | Slice | Requirements covered | Binding invariants | OKRs |
| --- | --- | --- | --- | --- |
| 2.1 | Rare-jewel contracts, canonical key and `depcruise` AI fence | E02-REQ-01, E02-REQ-02, E02-REQ-03, E02-REQ-04 | INV-1, INV-3, INV-15, INV-17 | OKR-1 |
| 2.2 | Offline Jev curation CLI (`pnpm jewels:curate`) and `pnpm rare-jewels:check` | E02-REQ-05, E02-REQ-06, E02-REQ-07, E02-REQ-08 | INV-1, INV-2, INV-3, INV-4, INV-17 | OKR-2 |
| 2.3 | Promote approved 2,982-triple curated seed into `data/rare-jewels/tracked.json` | E02-REQ-09, E02-REQ-10 | INV-1, INV-2, INV-3, INV-4, INV-15 | OKR-1, OKR-2 |

## Done when

- `pnpm rare-jewels:check` passes on committed `data/rare-jewels/tracked.json` with 2,982 active triples (`858` Ruby, `1,162` Emerald, `962` Sapphire), 25 archetypes, zero `GM-15`/`GM-16` violations and zero duplicates.
- Unit tests cover `tools/jewels-curate/` against fake `HttpPort` responses with zero live API calls (`AD-13`).
- `pnpm check` passes including `depcruise` AI-fence verification, `test/directory-structure.test.ts` and unchanged root `data/tracked.json`.

## Boundaries

- Non-goal: `Diamond` or `Time-Lost_*` jewels (`INV-1`).
- Non-goal: live calls to `api.typesafe.ai` during `pnpm check` or in any runtime package (`INV-17`, `AD-13`).
- Non-goal: reading or printing `.env` or `TYPESAFE_API_KEY` in tests or logs.
- Touch point: `packages/contracts/src/rare-jewels/`, `packages/contracts/src/index.ts`, `depcruise.rules.mjs`, `tools/jewels-curate/`, `data/rare-jewels/tracked.json`, `package.json`.

## References

- prd — docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md, Epic map E02, Offline Jev curation
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md, AD-44, AD-47, AD-52
- domain — docs/domain/game-mechanics.md, GM-15, GM-16, GM-22, GM-66, GM-67
- seed — C:/Users/ilyal/orca/workspaces/poe-crafting-base-price-checker/curate-jewel-pools/curated-jewel-pools-final.json (owner-approved 2,982-triple Jev `jev-1.16.0` artifact)

## Notes

- Decision: 2026-12-30, story 2.1 unblocks E03 (story 3.1), E04 (stories 4.1 and 4.2), E05 (story 5.1) and story 2.2 immediately.
- Decision: 2026-12-30, the owner locked in the verified `curated-jewel-pools-final.json` seed (2,982 active triples, 3,627 full `4/4` jackpots, 416 scarce `3/4` candidates, 25 archetypes incl. Duelist Banner AoE/Glory & Sand Disk AoE) for promotion in story 2.3.
