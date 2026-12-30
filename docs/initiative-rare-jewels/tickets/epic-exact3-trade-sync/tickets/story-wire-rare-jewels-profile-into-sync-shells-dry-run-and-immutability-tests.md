---
id: 2
type: story
title: "Wire rare-jewels profile into sync shells, dry-run and immutability tests"
parent: epic-exact3-trade-sync
covers: [E03-REQ-04, E03-REQ-05, E03-REQ-06, E03-REQ-07]
okrs: [OKR-1, OKR-4]
invariants: [INV-2, INV-7, INV-13, INV-14, INV-15]
context:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - packages/sync/src/compose-chunk.ts
  - packages/sync/src/chunk/run-chunk.ts
  - packages/sync/src/sync.ts
  - packages/sync/src/sync-batch.ts
  - packages/sync/src/dry-run.ts
  - packages/sync/src/fixtures-record.ts
  - fixtures/trade-rare-jewel-exact3-search.json
  - fixtures/trade-rare-jewel-exact3-fetch.json
  - test/directory-structure.test.ts
after: [1, "1.1", "1.2", "2.3"]
refined: true
hitl: false
risk: medium
---

# Wire rare-jewels profile into sync shells, dry-run and immutability tests

## Description

Completes PRD E03 (`AD-46`, `AD-48`): wires `POE_SYNC_PROFILE=rare-jewels` into `compose-chunk`, `pnpm sync`, `pnpm sync:batch` and `pnpm sync:dry`, adds the rare-jewel run-start offline gates (validating `data/rare-jewels/tracked.json` against `catalogue/stats.json` and optional `weights.json` plus the `AD-19` league gate, skipping crafting-base tier-containment and EV coverage checks), and adds automated snapshot-immutability and fixture-preservation tests.

## Requirements

- **E03-REQ-04 — Shell profile dispatch:** `pnpm sync`, `pnpm sync:batch` and `pnpm sync:dry` shall read `POE_SYNC_PROFILE`, reject invalid values with exit `1` before acquiring `data/sync.lock`, and route `'rare-jewels'` cleanly (`AD-46`, INV-14).
- **E03-REQ-04 — Governed pacing and rotation:** Under `rare-jewels`, the chunk runner shall reuse the tuned ~88% `TradeClient`, shared `data/sync.lock`, `AD-30` cookie downgrade flow and per-profile `data/rare-jewels/sync-progress.json` (`AD-45`, `AD-46`, INV-7).
- **E03-REQ-05 — Rare-jewel run-start gate:** Under `rare-jewels`, run-start checks shall validate `catalogue/stats.json`, optional `weights.json` legality and the `AD-19` league gate without EV checks (`AD-46`, INV-2).
- **E03-REQ-05 — Profile report envelope:** Under `rare-jewels`, the sync run shall write valid `DatasetFileSchema`, `SyncReportFileSchema` and `SyncProgressFileSchema` envelopes keyed by `rareJewelCanonicalKey` (`AD-47`).
- **E03-REQ-06 — Root snapshot immutability:** Integration tests running `POE_SYNC_PROFILE=rare-jewels` shall prove root `data/{tracked,dataset,sync-report,sync-progress}.json` stay byte-for-byte unchanged (`AD-46`, INV-13).
- **E03-REQ-06 — Crafting-base default parity:** When `POE_SYNC_PROFILE` is unset or `'crafting-bases'`, all existing `sync`, `sync:batch` and `sync:dry` tests shall pass unchanged (`INV-15`).
- **E03-REQ-07 — Fixture preservation:** Tests shall verify `fixtures-record.ts` stale-fixture pruning leaves `fixtures/trade-rare-jewel-exact3-search.json` and `fixtures/trade-rare-jewel-exact3-fetch.json` intact (`AD-48`).

## Invariants & Boundaries

- Binding invariants: `INV-2` (valid 3-mod triples), `INV-7` (governed pacer safety), `INV-13` (frozen crafting-base snapshot), `INV-14` (single shared sync lock), `INV-15` (untouched Crafting Bases and `packages/advisor`).
- Touched packages/directories: new orchestration helpers strictly under `packages/sync/src/rare-jewels/` (respecting `OVER_CAP = 27` on `packages/sync/src/` and zero nested `index.ts`), plus narrow profile dispatch in `compose-chunk.ts`, `sync.ts`, `sync-batch.ts`, `dry-run.ts`.
- Offline execution: zero live network calls in tests (`AD-13`); live Pi `POESESSID` bucket verification remains operational check `OQ-49` after merge.
- Must not change: root `data/*.json`, `packages/advisor/`, `packages/web/`.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E03-REQ-04 | `POE_SYNC_PROFILE=invalid` on `sync`, `sync:batch`, `sync:dry` | Exits `1` with refusal message before acquiring `data/sync.lock` or issuing HTTP | Vitest, `sync` |
| E03-REQ-04 | Fake FS holding active `data/sync.lock` from `crafting-bases` while `rare-jewels` starts | Contends on the same `data/sync.lock` and refuses concurrent run (`INV-14`) | Vitest, `sync` |
| E03-REQ-05 | `rare-jewels` chunk over committed `data/rare-jewels/tracked.json` + exact-3-mod fixtures with missing statId and absent `weights.json` | Marks missing stat `unresolvable`; records absent weights without crashing; passes league gate | Vitest, `sync` |
| E03-REQ-06 | Full `rare-jewels` `dryRun` and chunk run with frozen root `data/*.json` seeded in fake FS | Only `data/rare-jewels/{dataset,sync-report,sync-progress}.json` written; root `data/*.json` byte-identical | Vitest, `sync` |
| E03-REQ-07 | `fixtures-record.test.ts` with `trade-rare-jewel-exact3-*.json` present alongside stale digest files | Stale digest files removed; `trade-rare-jewel-exact3-*.json` preserved | Vitest, `fixtures-record.test.ts` |

Verify: `pnpm --filter @poe/sync exec vitest run && pnpm exec vitest run test/directory-structure.test.ts && pnpm check`.

## References

- parent — docs/initiative-rare-jewels/tickets/epic-exact3-trade-sync/epic-exact3-trade-sync.md
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md (`AD-45`, `AD-46`, `AD-48`, `OQ-49`)
- architecture — docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md (`AD-7`, `AD-8`, `AD-19`, `AD-30`)
