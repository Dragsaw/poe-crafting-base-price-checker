---
id: 3
type: story
title: "Promote approved 2982-triple curated seed into tracked workload"
parent: epic-contracts-and-offline-curation
covers: [E02-REQ-09, E02-REQ-10]
okrs: [OKR-1, OKR-2]
invariants: [INV-1, INV-2, INV-3, INV-4, INV-15]
context:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
  - docs/domain/game-mechanics.md
  - package.json
  - test/directory-structure.test.ts
after: [1, 2]
refined: true
hitl: false
risk: low
---

# Promote approved 2982-triple curated seed into tracked workload

## Description

Promotes the owner-approved TypeSafe Jev (`jev-1.16.0`) curated artifact at `C:/Users/ilyal/orca/workspaces/poe-crafting-base-price-checker/curate-jewel-pools/curated-jewel-pools-final.json` into the repository's canonical tracked files:
- `tools/jewels-curate/pools.json` (all 25 archetypes across `Ruby`, `Emerald` and `Sapphire`, including Duelist Banner AoE/Glory & Sand Disk AoE, with curated prefix/suffix pools and patch 1.0 `poe.ninja` build summaries) and `tools/jewels-curate/overrides.json`,
- `data/rare-jewels/tracked.json` conforming to `RareJewelTrackedFileSchema` (`schemaVersion: "1.0.0"`) with the **2,982 active multi-tagged 3-mod triples** (`858` Ruby: `480` `2P+1S` + `378` `1P+2S`; `1,162` Emerald: `649` `2P+1S` + `513` `1P+2S`; `962` Sapphire: `500` `2P+1S` + `462` `1P+2S`; forming `3,627` full `4/4` 4-mod jackpots and `416` scarce `3/4` candidates),
- a `test:data` validation test pinning schema validity, `GM-15`/`GM-16` legality, exact seed counts and frozen root `data/tracked.json` preservation.

## Requirements

- **E02-REQ-09 — Tracked workload promotion:** `data/rare-jewels/tracked.json` shall conform to `RareJewelTrackedFileSchema` (`schemaVersion: "1.0.0"`) with all 2,982 active triples (`858` Ruby, `1,162` Emerald, `962` Sapphire) (`AD-47`, INV-1).
- **E02-REQ-09 — Multi-label archetype tags:** Every entry in `data/rare-jewels/tracked.json` shall carry UTF-8 sorted `statIds`, deduplicated canonical key and sorted committed `archetypeTags` referencing the 25 declared archetypes (`AD-47`, INV-3).
- **E02-REQ-09 — Exact 4-mod coverage parity:** The promoted 2,982 active triples shall preserve the approved seed's `3,627` full `4/4` `2P+2S` quadruples and `416` scarce `3/4` quadruples (`AD-47`, `AD-52`).
- **E02-REQ-10 — Committed repeatable seed inputs:** `tools/jewels-curate/pools.json` and `tools/jewels-curate/overrides.json` shall commit the 25-archetype pools and override structure consumed by `pnpm jewels:curate` (`AD-52`).
- **E02-REQ-10 — Data-suite validation:** `pnpm rare-jewels:check` and a `.data.test.ts` test under `tools/jewels-curate/` shall validate `data/rare-jewels/tracked.json` against live `data/weights.json` and `data/catalogue/stats.json` (`GM-15`, `GM-16`, INV-2).
- **E02-REQ-10 — Frozen root snapshot preserved:** Promoting `data/rare-jewels/tracked.json` shall leave root `data/{tracked,dataset,sync-report,sync-progress}.json` and `packages/advisor/` byte-for-byte unchanged (`INV-15`).

## Invariants & Boundaries

- Binding invariants: `INV-1`, `INV-2`, `INV-3`, `INV-4` (curated valid deduplicated workload), `INV-15` (untouched Crafting Bases and `packages/advisor`).
- Touched directories: `data/rare-jewels/tracked.json`, `tools/jewels-curate/pools.json`, `tools/jewels-curate/overrides.json`, `tools/jewels-curate/*.data.test.ts`.
- Offline execution: promotion converts the approved local JSON seed deterministically with zero live Jev API calls (`AD-13`).
- Must not change: root `data/*.json`, `packages/advisor/`, `packages/web/`.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E02-REQ-09 | `pnpm rare-jewels:check` on `data/rare-jewels/tracked.json` | Exits `0`; reports 2,982 active triples (`858` Ruby, `1,162` Emerald, `962` Sapphire), 25 archetypes, 0 violations | CLI, `pnpm rare-jewels:check` |
| E02-REQ-09 | Quadruple structural check over promoted `data/rare-jewels/tracked.json` | Exactly `3,627` `4/4` tracked `2P+2S` quads and `416` `3/4` quads | Vitest, `pnpm test:data` |
| E02-REQ-10 | `data/rare-jewels/tracked.json` parsed with `parseEnvelope(RareJewelTrackedFileSchema, ...)` | `ok: true`; zero `Diamond`/`Time-Lost_*`; zero `GM-15`/`GM-16` violations; zero duplicate keys | Vitest, `pnpm test:data` |
| E02-REQ-10 | `git diff -- data/tracked.json data/dataset.json` and `pnpm check` | Empty diff on root crafting-base files; `pnpm check` passes (8 of 8) | Git + `pnpm check` |

Verify: `pnpm rare-jewels:check && pnpm test:data && pnpm check`.

## References

- parent — docs/initiative-rare-jewels/tickets/epic-contracts-and-offline-curation/epic-contracts-and-offline-curation.md
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md (`AD-44`, `AD-47`, `AD-52`)
- seed — C:/Users/ilyal/orca/workspaces/poe-crafting-base-price-checker/curate-jewel-pools/curated-jewel-pools-final.json
