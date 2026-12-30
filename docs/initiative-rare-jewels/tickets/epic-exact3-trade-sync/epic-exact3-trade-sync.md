---
type: epic
title: "Exact-3-mod trade2 sync pipeline"
parent: initiative-rare-jewels
covers: [CAP-3]
okrs: [OKR-1, OKR-2, OKR-4]
invariants: [INV-1, INV-2, INV-3, INV-4, INV-5, INV-6, INV-7, INV-8, INV-13, INV-14, INV-15]
sources:
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
companions:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/domain/game-mechanics.md
  - fixtures/trade-rare-jewel-exact3-search.json
  - fixtures/trade-rare-jewel-exact3-fetch.json
after: []
refined: true
risk: medium
---

# Exact-3-mod trade2 sync pipeline

## Description

Delivers PRD E03 (CAP-3): builds the exact-3-mod uncorrupted rare-jewel `trade2` search builder (`AD-48`, `GM-68`, `GM-69`), reuses the governed `TradeClient` (`AD-8`, `AD-30`, `AD-45`) and shared `data/currencies.json` Divine normalisation (`AD-16`, `AD-20`), and wires `POE_SYNC_PROFILE=rare-jewels` through `pnpm sync`, `pnpm sync:batch` and `pnpm sync:dry` with offline fixture tests and root crafting-base snapshot-immutability proof (`AD-46`).

## Outcome

Offline fixture-backed sync tests and `pnpm sync:dry` under `POE_SYNC_PROFILE=rare-jewels` price exact-3-mod rare jewels into `data/rare-jewels/{dataset,sync-report,sync-progress}.json` while leaving frozen root `data/*.json` byte-for-byte unchanged (OKR-1, OKR-2, OKR-4).

## OKRs

OKR-1, OKR-2 and OKR-4, as the initiative table states.

## Invariants

- **INV-1:** This epic shall enforce PRD INV-1 (`AD-47`).
- **INV-2:** This epic shall enforce PRD INV-2 (`AD-47`).
- **INV-3:** This epic shall enforce PRD INV-3 (`AD-47`).
- **INV-4:** This epic shall enforce PRD INV-4 (`AD-12`, `AD-48`).
- **INV-5:** This epic shall enforce PRD INV-5 (`AD-48`, `GM-68`, `GM-69`).
- **INV-6:** This epic shall enforce PRD INV-6 (`AD-16`, `AD-20`, `GM-65`).
- **INV-7:** This epic shall enforce PRD INV-7 (`AD-8`, `AD-45`).
- **INV-8:** This epic shall enforce PRD INV-8 (`AD-9`, `AD-48`).
- **INV-13:** This epic shall enforce PRD INV-13 (`AD-44`, `AD-46`).
- **INV-14:** This epic shall enforce PRD INV-14 (`AD-7`, `AD-46`).
- **INV-15:** This epic shall enforce PRD INV-15 (`AD-44`).

## Requirements

- **E03-REQ-01 — Exact-3-mod search body:** `buildRareJewelSearchBody` shall emit deterministic JSON with `rarity: "rare"`, `corrupted: "false"`, exact `type`, three unbounded stats and exact 3 affixes (`AD-48`).
- **E03-REQ-02 — Unfiltered currency and Divine pricing:** The rare-jewel pricing step shall omit listing currency filters, fetch at most 10 results and compute rounded cheapest-two Divine means (`AD-16`, `AD-20`, `GM-65`).
- **E03-REQ-03 (OKR-2) — Four-state and fixture parity:** The pricing step shall record `AD-9` four-state outcomes, discard `T1` rolls (`OQ-52`) and pass offline against `fixtures/trade-rare-jewel-exact3-*.json` (`AD-13`).
- **E03-REQ-04 (OKR-1) — Profile-wired sync shells:** `pnpm sync`, `pnpm sync:batch` and `pnpm sync:dry` shall dispatch `POE_SYNC_PROFILE=rare-jewels` through the governed `TradeClient` and shared `data/sync.lock` (`AD-46`).
- **E03-REQ-05 — Rare-jewel run-start gate:** Under `rare-jewels`, run-start validation shall check `catalogue/stats.json`, optional `weights.json` pool rules and the `AD-19` league gate without EV checks (`AD-46`).
- **E03-REQ-06 (OKR-4) — Snapshot immutability:** Automated tests shall prove a `rare-jewels` sync pass leaves root `data/{tracked,dataset,sync-report,sync-progress}.json` byte-for-byte unchanged (`INV-13`).
- **E03-REQ-07 — Fixture preservation:** `fixtures-record.ts` stale-cleanup shall leave `fixtures/trade-rare-jewel-exact3-*.json` untouched (`AD-48`).

## Story Coverage Matrix

| Story | Slice | Requirements covered | Binding invariants | OKRs |
| --- | --- | --- | --- | --- |
| 3.1 | Exact-3-mod search builder and rare-jewel pricing step | E03-REQ-01, E03-REQ-02, E03-REQ-03 | INV-1, INV-3, INV-4, INV-5, INV-6, INV-8 | OKR-2 |
| 3.2 | Profile-wired sync shells, dry-run and snapshot-immutability tests | E03-REQ-04, E03-REQ-05, E03-REQ-06, E03-REQ-07 | INV-2, INV-7, INV-13, INV-14, INV-15 | OKR-1, OKR-4 |

## Done when

- `buildRareJewelSearchBody` and the rare-jewel pricing step pass offline unit tests against the committed exact-3-mod fixtures with zero network (`AD-13`).
- `POE_SYNC_PROFILE=rare-jewels` runs end-to-end in `dryRun` and chunk integration tests without modifying any root crafting-base file (`INV-13`).
- `pnpm check` passes with existing crafting-base sync tests and `packages/advisor` untouched.

## Boundaries

- Non-goal: direct 4-mod live trade queries or roll-magnitude persistence (`OQ-52`).
- Non-goal: live GGG API calls inside CI or `pnpm check` (`AD-13`).
- Touch point: `packages/sync/src/rare-jewels/`, `packages/sync/src/compose-chunk.ts`, `packages/sync/src/sync.ts`, `packages/sync/src/sync-batch.ts`, `packages/sync/src/dry-run.ts`.

## References

- prd — docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md, Epic map E03, Exact-3-mod query semantics
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md, AD-45, AD-46, AD-48
- domain — docs/domain/game-mechanics.md, GM-35, GM-65, GM-68, GM-69
- fixture — fixtures/trade-rare-jewel-exact3-search.json, fixtures/trade-rare-jewel-exact3-fetch.json

## Notes

- Decision: 2026-12-30, story 3.1 waits only on story 2.1 and can run in parallel with E01, story 2.2 and E04.
- Open question: OQ-49 (operational check on Pi via `pnpm sync:auth-status` and Pi journal after E03 merges; non-blocking for implementation).
