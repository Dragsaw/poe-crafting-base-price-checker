---
id: 1
type: story
title: "Define rare-jewel tracked contracts, canonical key and AI import fence"
parent: epic-contracts-and-offline-curation
covers: [E02-REQ-01, E02-REQ-02, E02-REQ-03, E02-REQ-04]
okrs: [OKR-1]
invariants: [INV-1, INV-3, INV-15, INV-17]
context:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - packages/contracts/src/index.ts
  - packages/contracts/src/index.test.ts
  - packages/contracts/src/envelopes.ts
  - packages/contracts/src/canonical-key.ts
  - depcruise.rules.mjs
  - tools/boundary-check/boundary.test.ts
  - test/directory-structure.test.ts
after: []
refined: true
hitl: false
risk: low
---

# Define rare-jewel tracked contracts, canonical key and AI import fence

## Description

Implements `AD-44`, `AD-47` and the `AD-52` `dependency-cruiser` offline AI fence. Adds Zod schemas and `rareJewelCanonicalKey` under `packages/contracts/src/rare-jewels/` (re-exported through `packages/contracts/src/index.ts` and pinned in `index.test.ts`) and adds a forbidden rule in `depcruise.rules.mjs` (pinned in `tools/boundary-check/boundary.test.ts`) ensuring no package under `packages/` can ever import `tools/jewels-curate/`.

## Requirements

- **E02-REQ-01 — Jewel type enum:** `RareJewelTypeSchema` shall accept only `'Ruby'`, `'Emerald'` and `'Sapphire'` and reject `'Diamond'`, `'Time-Lost Ruby'` or any other base type (`AD-47`, INV-1).
- **E02-REQ-01 — Archetype and entry schemas:** `contracts` shall export `RareJewelArchetypeSchema`, `RareJewelSplitSchema` (`'2P+1S' | '1P+2S'`) and `RareJewelTrackedEntrySchema` (`kind: 'rare-jewel-3mod'`) (`AD-47`).
- **E02-REQ-01 — Entry validation:** `RareJewelTrackedEntrySchema` shall require three distinct UTF-8 sorted `statIds`, deduplicated sorted `archetypeTags` and `pruneReason` only when `status === 'pruned'` (`AD-47`).
- **E02-REQ-02 — Canonical key stability:** `rareJewelCanonicalKey` shall serialise `["rare-jewel-3mod", jewelType, statIds[0], statIds[1], statIds[2]]` using UTF-8 sorted `statIds` without `archetypeTags` or `status` (`AD-47`, INV-3).
- **E02-REQ-03 — Tracked file envelope:** `RareJewelTrackedFileSchema` (`schemaVersion: "1.0.0"`) shall refuse duplicate archetype ids, duplicate canonical keys and `archetypeTags` referencing unknown archetypes (`AD-47`).
- **E02-REQ-04 — Offline AI fence:** `depcruise.rules.mjs` shall forbid any import from `packages/` to `tools/jewels-curate/` (`AD-52`, INV-17).
- **E02-REQ-04 — Boundary test proof:** `tools/boundary-check/boundary.test.ts` shall prove the offline AI fence rule fires on a violating fixture (`AD-52`, INV-17).

## Invariants & Boundaries

- Binding invariants: `INV-1` (three jewel types only), `INV-3` (deduplicated pricing key), `INV-15` (untouched Crafting Bases and `packages/advisor`), `INV-17` (offline-only AI curation).
- Touched packages/directories: new files strictly under `packages/contracts/src/rare-jewels/` (never adding files to `packages/contracts/src/`, which is capped at `OVER_CAP = 44`; zero nested `index.ts`), `packages/contracts/src/index.ts`, `packages/contracts/src/index.test.ts`, `depcruise.rules.mjs`, `tools/boundary-check/boundary.test.ts`.
- Dependency boundary: `contracts` imports nothing in the workspace (`no-contracts-to-sibling`, `AD-1`).
- Must not change: any existing crafting-base schema, `packages/advisor/`, `data/*.json`.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E02-REQ-01 | `Diamond`, `Time-Lost Sapphire`, duplicate `statIds`, unsorted `statIds`, missing `pruneReason` on `pruned` | `safeParse` fails with targeted Zod issues | Vitest, `contracts` |
| E02-REQ-02 | Two entries with identical `(jewelType, statIds)` but different `archetypeTags` or `status` | `rareJewelCanonicalKey` returns identical string | Vitest, `contracts` |
| E02-REQ-03 | `RareJewelTrackedFileSchema` with duplicate canonical key or unknown `archetypeTag` | `parseEnvelope` returns `reason: 'invalid'` naming offending index | Vitest, `contracts` |
| E02-REQ-04 | Boundary fixture importing `tools/jewels-curate/` from `packages/core` or `packages/sync` | `depcruise` reports error rule violation | Vitest, `boundary.test.ts` |
| E02-REQ-01..04 | Repository placement and barrel checks | `index.test.ts`, `directory-structure.test.ts` and `pnpm check` pass | Vitest + `pnpm check` |

Verify: `pnpm exec vitest run --project contracts && pnpm exec vitest run tools/boundary-check/boundary.test.ts test/directory-structure.test.ts && pnpm check`.

## References

- parent — docs/initiative-rare-jewels/tickets/epic-contracts-and-offline-curation/epic-contracts-and-offline-curation.md
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md (`AD-44`, `AD-47`, `AD-52`)
- architecture — docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md (`AD-1`, `AD-3`)
