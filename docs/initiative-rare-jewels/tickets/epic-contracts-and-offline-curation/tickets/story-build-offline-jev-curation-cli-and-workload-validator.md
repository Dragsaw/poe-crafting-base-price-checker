---
id: 2
type: story
title: "Build offline Jev curation CLI and workload validator"
parent: epic-contracts-and-offline-curation
covers: [E02-REQ-05, E02-REQ-06, E02-REQ-07, E02-REQ-08]
okrs: [OKR-2]
invariants: [INV-1, INV-2, INV-3, INV-4, INV-17]
context:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
  - docs/domain/game-mechanics.md
  - packages/contracts/src/weights-file.ts
  - packages/contracts/src/index.ts
  - package.json
  - test/directory-structure.test.ts
after: [1]
refined: true
hitl: false
risk: medium
---

# Build offline Jev curation CLI and workload validator

## Description

Implements `AD-47`'s offline validator (`pnpm rare-jewels:check`) and `AD-52`'s repeatable offline TypeSafe System One (`jev-1.16.0`) curation CLI (`pnpm jewels:curate`) exclusively inside `tools/jewels-curate/`. Candidate generation and structural legality (`GM-15` distinct `modGroup`, `GM-16` blocking tags, pool membership, deduplication) run deterministically in code before any Jev request. Jev judgments pass through an injectable `HttpPort` so all Vitest tests run offline against deterministic fake responses with zero live API calls (`AD-13`).

## Requirements

- **E02-REQ-05 — Deterministic candidate generator:** `tools/jewels-curate/` shall enumerate valid `2P+1S` and `1P+2S` candidate triples for `Ruby`, `Emerald` and `Sapphire` obeying `GM-15` and `GM-16` (`AD-52`, INV-2).
- **E02-REQ-05 — Pool and catalogue checks:** The validator shall confirm every `statId` exists in `data/catalogue/stats.json` and belongs to the entry's `jewelType` prefix or suffix pool in `data/weights.json` (`AD-47`).
- **E02-REQ-06 — `pnpm rare-jewels:check` CLI:** `pnpm rare-jewels:check` shall validate `data/rare-jewels/tracked.json` schema, split, `GM-15`, `GM-16`, deduplication and 1,800–3,600 active-triple budget (`AD-47`, INV-3).
- **E02-REQ-07 — Auditable question module:** `tools/jewels-curate/questions.ts` shall hold the `jev-1.16.0` model pin, bundled atomic `Noul` criteria (coherence, mechanics compatibility, per-archetype tags) and human-readable state builder (`AD-52`).
- **E02-REQ-07 — Deterministic truth table:** `tools/jewels-curate/` shall apply explicit primary thresholds (`>= 0.7`), the 4-mod single-triple hole-heal gate, `--unresolved=drop|keep` (default `drop`) and committed `overrides` (`AD-52`).
- **E02-REQ-07 — Deterministic JSON output:** `pnpm jewels:curate` shall emit sorted, deduplicated `RareJewelTrackedFile` JSON (UTF-8 no-BOM, LF, 2-space indent, trailing newline) and write an unresolved-band review summary (`AD-47`, `AD-52`).
- **E02-REQ-08 — Loud key and HTTP failure:** IF `TYPESAFE_API_KEY` is missing or a Jev HTTP call fails after bounded retries, THEN `pnpm jewels:curate` shall exit `1` without substituting `false` (`AD-52`, INV-17).
- **E02-REQ-08 — Zero live calls in tests:** Every unit test under `tools/jewels-curate/` shall drive an injected fake `HttpPort` and never read `.env` or contact `api.typesafe.ai` (`AD-13`, INV-17).

## Invariants & Boundaries

- Binding invariants: `INV-1`, `INV-2`, `INV-3`, `INV-4` (curated valid deduplicated workload), `INV-17` (offline-only AI curation).
- Touched packages/directories: `tools/jewels-curate/` (at or below 25 TS files, no banned filenames per `test/directory-structure.test.ts`), root `package.json` (`jewels:curate` and `rare-jewels:check` scripts).
- Dependency boundary: zero imports from `tools/jewels-curate/` inside `packages/*` (`depcruise` rule from story 2.1); zero new npm runtime dependencies (uses Node 24 native `fetch` behind `HttpPort`).
- Security hygiene: never read, log or print `.env`, `POESESSID` or `TYPESAFE_API_KEY`.
- Must not change: `packages/*`, `data/*.json`.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E02-REQ-05 | Candidate pool containing same-`modGroup` prefixes (`GM-15`) and `no_*` blocking-tag suffix (`GM-16`) | Illegal pairs/triples excluded before Jev calls; legal `2P+1S` and `1P+2S` deduplicated | Vitest, `tools/jewels-curate/` |
| E02-REQ-06 | Valid vs malformed tracked JSON (wrong split, unknown statId, duplicate key, `Diamond`) | `rare-jewels:check` exits `0` on valid and `1` naming every violation on invalid | Vitest, `tools/jewels-curate/` |
| E02-REQ-07 | Fake `HttpPort` returning representative keep (`>= 0.7`), drop (`< 0.3`), unresolved (`0.3..0.7`), 4-mod hole-heal and multi-archetype tag scores plus `overrides.keep`/`drop` | Exact expected active/pruned decisions, sorted `archetypeTags`, unresolved review output | Vitest, `tools/jewels-curate/` |
| E02-REQ-08 | Missing `TYPESAFE_API_KEY` or fake HTTP `500`/`429`/timeout beyond retry bound | Exits `1` with error message; writes no partial `tracked.json` and never coerces to `false` | Vitest, `tools/jewels-curate/` |

Verify: `pnpm exec vitest run tools/jewels-curate && pnpm exec vitest run test/directory-structure.test.ts && pnpm check`.

## References

- parent — docs/initiative-rare-jewels/tickets/epic-contracts-and-offline-curation/epic-contracts-and-offline-curation.md
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md (`AD-47`, `AD-52`, `A-3`)
- domain — docs/domain/game-mechanics.md (`GM-15`, `GM-16`, `GM-66`, `GM-67`)
- seed — C:/Users/ilyal/orca/workspaces/poe-crafting-base-price-checker/curate-jewel-pools/curated-jewel-pools-final.json (reference truth-table parameters: primary `no_clash >= 0.7` and `single_build_synergy >= 0.7`; 4-mod hole-heal `no_clash >= 0.9`, `single_build_synergy >= 0.55`, sibling `no_clash >= 0.9`, sibling avg synergy `>= 0.92`)
