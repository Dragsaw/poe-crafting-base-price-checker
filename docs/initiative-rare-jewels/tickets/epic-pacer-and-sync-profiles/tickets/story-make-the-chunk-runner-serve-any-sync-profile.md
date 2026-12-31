---
id: 3
type: story
title: "Make the chunk runner serve any sync profile"
parent: epic-pacer-and-sync-profiles
covers: [E01-REQ-08]
okrs: []
invariants: [INV-3, INV-13, INV-14, INV-15]
context:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/AGENT-WORKFLOW.md
  - packages/sync/src/chunk/run-chunk.ts
  - packages/sync/src/chunk/run-chunk/data-paths.ts
  - packages/sync/src/chunk/run-chunk/run-start.ts
  - packages/sync/src/chunk/catalogue-check.ts
  - packages/sync/src/chunk/cross-file-gate.ts
  - packages/sync/src/chunk/publish-dataset.ts
  - packages/sync/src/compose-chunk.ts
  - packages/sync/src/pinned-cap.ts
  - packages/sync/src/sync/session-state.ts
  - packages/sync/src/sync/session-inputs.ts
  - packages/sync/src/sync/session-wait.ts
  - packages/sync/src/auth-status/auth-status.ts
  - packages/core/src/chunk-order.ts
after: []
refined: true
hitl: false
risk: high
---

# Make the chunk runner serve any sync profile

## Description

The chunk runner accepts only `TrackedEntry` and reads fixed paths under `data/`. A second workload would need a copy of the runner, with a second lock rule and a second failure path.

This story makes the runner general, as `AD-46` states in *Profile descriptor* and *Places that take the descriptor*. One object carries the paths, the tracked-file parser, the key function, the entry order, the pricing step and the run-start checks. The crafting-bases descriptor is the default, so no caller changes.

This is a refactor. It adds no profile setting, no rare-jewels code and no new behaviour. Stories 1.2, 3.1 and 3.2 build on it.

## Requirements

- **E01-REQ-08 — One descriptor:** `runChunk` shall take one profile descriptor with the members that `AD-46` lists.
- **E01-REQ-08 — Generic entry type:** The runner, its step type and `chunkOrder` shall accept any entry type that the descriptor can key and order.
- **E01-REQ-08 — Default descriptor:** WHERE a caller passes no descriptor, each changed function shall use the crafting-bases descriptor.
- **E01-REQ-08 — Every place:** Each place that `AD-46` lists shall read its paths, parser and key from the descriptor.
- **E01-REQ-08 — Refusal per descriptor:** `isRefusal` shall accept the refusal errors that the active descriptor names.
- **E01-REQ-08 — Path in messages:** WHEN a load or a cap check fails, the error message shall name the path of the active descriptor.
- **E01-REQ-08 — No behaviour change:** The refactor shall keep each output byte, exit code, log line and request order of a crafting-base run.

## Invariants & Boundaries

- Binding invariants:
  - `INV-3` (One price per triple)
  - `INV-13` (Frozen crafting-base snapshot)
  - `INV-14` (One sync at a time)
  - `INV-15` (Crafting Bases and Advisor untouched)
- Touched files in `packages/sync/src/`:
  - `chunk/run-chunk.ts`, and in `chunk/run-chunk/`: `run-start.ts`, `run-state.ts`, `step-loop.ts`, `failure-records.ts`, `pause-deferral.ts`, `publish-artifacts.ts`, `write-report.ts`, `chunk-ending.ts`, `failure-path.ts`
  - `chunk/publish-dataset.ts`
  - `pinned-cap.ts`, `compose-chunk.ts`, `index.ts`
  - `sync/session-state.ts`, `sync/session-inputs.ts`, `sync/session-wait.ts`
  - `auth-status/auth-status.ts`
  - `league/league-gate.ts`: the type of the gate context only
  - one new module for the descriptor type and the default, and its new tests, all in `chunk/`
- Touched files in `packages/core/src/`: `chunk-order.ts`, and `index.ts` only if an exported type changes its name.
- Must not change: any existing test file, `sync.ts`, `sync-batch.ts`, `dry-run.ts`, `pricing/price-entry.ts`, `data/`.
- Non-goal: `POE_SYNC_PROFILE`, a rare-jewels path, and penalty memory across profiles. Story 1.2 adds them.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-08, INV-15 | `git diff --name-only` against the base of the story | No existing `*.test.ts` file in the list | Git |
| E01-REQ-08, INV-15 | The complete `sync` and `core` suites | All pass | Vitest, `sync` and `core` projects |
| E01-REQ-08, INV-13 | A chunk with a test descriptor: its own four paths, a small entry type, and root files in the fake filesystem | The chunk completes. It writes only the paths of the descriptor. Each root file keeps its bytes | Vitest, new test in `chunk/` |
| E01-REQ-08, INV-3 | The same chunk with two entries, one completed before | The key function of the descriptor decides the order and the completed keys | Vitest, new test in `chunk/` |
| E01-REQ-08, INV-14 | The same chunk while `data/sync.lock` is held | Outcome `busy`. No request | Vitest, new test in `chunk/` |
| E01-REQ-08 | An invalid tracked file and a pinned excess under the test descriptor | Each message names the tracked path of the test descriptor | Vitest, new test in `chunk/` |
| E01-REQ-08 | An error class that only the test descriptor names as a refusal | `isRefusal` is true with it, and false with the default | Vitest, new test in `chunk/` |

Verify: `pnpm exec vitest run --project sync --project core`, then `pnpm check`, then `pnpm sync:dry` before and after the change with equal output.

## References

- parent — docs/initiative-rare-jewels/tickets/epic-pacer-and-sync-profiles/epic-pacer-and-sync-profiles.md, Requirements
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md, AD-46
- architecture — docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md, AD-3, AD-7, AD-12
- workflow — docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/AGENT-WORKFLOW.md, Build order

## Notes

- Decision: 2026-12-31, this story precedes every other change to the runner, because `AD-46` *Sequence* puts the descriptor first and alone.
- Assumption: a new field of `WaitPorts` is optional and defaults to the crafting-base paths. The existing tests build that object by hand and must pass unedited.
- Assumption: `ChunkStep` gets a type parameter with `TrackedEntry` as its default, so `price-entry.ts` compiles without a change. Story 3.1 owns that file.
- Assumption: PA-8. The rare list has no pinned entry. `checkPinnedCap` still takes the descriptor, because the runner calls it for each profile.
- Risk check: high risk, because each sync run uses this code. The builder adds one independent code review that compares the old and the new control flow of `run-start.ts` and `step-loop.ts`.
- No browser check applies. The page imports neither `sync` nor `chunkOrder`, so the page cannot change.
