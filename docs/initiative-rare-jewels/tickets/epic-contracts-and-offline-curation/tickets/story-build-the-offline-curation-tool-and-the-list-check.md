---
id: 2
type: story
title: "Build the offline curation tool and the list check"
parent: epic-contracts-and-offline-curation
covers: [E02-REQ-05, E02-REQ-06, E02-REQ-07, E02-REQ-08, E02-REQ-12, E02-REQ-13, E02-REQ-14]
okrs: [OKR-2]
invariants: [INV-1, INV-2, INV-3, INV-4, INV-17]
context:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/domain/game-mechanics.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/AGENT-WORKFLOW.md
  - docs/initiative-rare-jewels/seed/README.md
  - docs/initiative-rare-jewels/seed/jev-curation-report.md
  - docs/initiative-rare-jewels/seed/curated-jewel-pools-final.json
  - tsconfig.tools.json
  - vitest.config.ts
  - test/hand-listed-coverage.test.ts
  - package.json
  - .gitignore
after: [1]
refined: true
hitl: false
risk: high
---

# Build the offline curation tool and the list check

## Description

After a meta shift the operator edits the modifier pools and needs a new list (UJ-14). This story builds the two offline commands for that.

- `pnpm jewels:curate` forms every legal triple from the pools, asks the AI model two questions for each, and decides by fixed thresholds. It writes the list and prints the difference.
- `pnpm rare-jewels:check` checks a list with the function of story 2.1. It needs no network.

`AD-52` owns the method, the thresholds, the HTTP contract and the limits. The approved seed came from that method, so the seed is the test oracle.

All tests use a fake HTTP port. The builder never calls the API, and never reads `.env`.

## Requirements

- **E02-REQ-14 — Committed inputs:** `tools/jewels-curate/` shall hold the seed's 25 pools in `pools.json` and an empty `exceptions.json`.
- **E02-REQ-14 — Known stats:** IF `data/catalogue/stats.json` holds no text for a pool stat, THEN the tool shall exit `1` and name the stat and archetype.
- **E02-REQ-14 — Weights File needed:** IF `data/weights.json` is absent, THEN `pnpm jewels:curate` shall exit `1` before any request.
- **E02-REQ-05 — Candidates:** The tool shall form each legal `2P+1S` and `1P+2S` triple inside each archetype, once over all archetypes.
- **E02-REQ-05 — Tags from pools:** The tool shall tag a triple with each archetype whose pools hold all three stats.
- **E02-REQ-06 — Check command:** `pnpm rare-jewels:check` shall exit `1` on a violation and name the triple and the check.
- **E02-REQ-06 — Unvalidated entries:** `pnpm rare-jewels:check` shall list unvalidated entries with their reason and still exit `0`.
- **E02-REQ-07 — Questions:** The tool shall ask `no_clash` and `single_build_synergy` in the request form of `AD-52`.
- **E02-REQ-07 — First gate:** The tool shall decide each triple by the ordered table of `AD-52`.
- **E02-REQ-07 — Hole-heal gate:** The tool shall apply the hole-heal gate of `AD-52` once, on the results of the first gate.
- **E02-REQ-07 — Exact mean:** The hole-heal gate shall compare the mean without a floating-point error at the bound.
- **E02-REQ-07 — Exceptions:** The tool shall apply the committed exceptions file after both gates.
- **E02-REQ-07 — Exception reason:** An exception that forces a triple to pruned shall carry the `prunedReason` that the list gets.
- **E02-REQ-07 — Bad exception:** IF an exception key is in both lists or no candidate, THEN the tool shall exit `1` and name it.
- **E02-REQ-08 — Missing key:** IF `TYPESAFE_API_KEY` is unset, THEN `pnpm jewels:curate` shall exit `1` and send no request.
- **E02-REQ-08 — Bad answer:** IF an answer is missing or malformed, THEN the tool shall exit `1` and write no list.
- **E02-REQ-08 — Retry:** The tool shall retry only a `429` or `5xx` answer, as `AD-52` states.
- **E02-REQ-12 — Spend limits:** The tool shall stop at the request limit or the token limit of `AD-52`, whichever comes first.
- **E02-REQ-12 — After a limit stop:** WHEN a limit stops the run, the tool shall exit `1`, keep its checkpoint and write no list.
- **E02-REQ-12 — Dry run:** WHERE the operator passes `--dry-run`, the tool shall print the candidate and request counts and send nothing.
- **E02-REQ-12 — Checkpoint:** WHEN a run restarts, the tool shall reuse each stored answer whose model, state and question are unchanged.
- **E02-REQ-13 — Quality gate:** WHEN a live run starts, the tool shall score the 25 calibration cases before any other triple.
- **E02-REQ-13 — Failed gate:** IF a gating calibration case gets the wrong decision, THEN the tool shall exit `1` and write no list.
- **E02-REQ-13 — Edge cases:** The tool shall print the four edge cases without gating on them.

## Invariants & Boundaries

- Binding invariants:
  - `INV-1` (Three jewel types only)
  - `INV-2` (Legal triples only)
  - `INV-3` (One price per triple)
  - `INV-4` (Curated workload only)
  - `INV-17` (Offline AI only)
- Touched files:
  - `tools/jewels-curate/` (new): entry points, `pools.json`, `exceptions.json`, candidates, questions, thresholds, HTTP client, checkpoint, calibration cases, tests
  - `package.json` (two scripts), `tsconfig.tools.json`, `vitest.config.ts` (`root` project), `test/hand-listed-coverage.test.ts` (`TARGETS`), `.gitignore` (checkpoint file)
  - `knip.json` or its equivalent only if the gate names the new entry points
- Must not change: `packages/`, `data/`, the files in `docs/initiative-rare-jewels/seed/`.
- Secret rule: the tool never prints the key. No test, log or error message holds it.
- Non-goal: a new list. Story 2.3 promotes the seed, and the tool does not run for that.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E02-REQ-14 | A pool stat with a wrong id, and an absent Weights File | Exit `1` with the archetype and stat. Exit `1`. No request in both cases | Vitest, `root` project |
| E02-REQ-05, E02-REQ-14, INV-3 | The committed `pools.json` | 3,892 candidates. Their keys and tags equal the seed's | Vitest, `root` project |
| E02-REQ-07, INV-4 | The stored `jevScores` of the seed | Each status and reason equals the seed's, for all 3,892 | Vitest, `root` project |
| E02-REQ-07 | The Ruby triple of `explicit.stat_1181501418`, `explicit.stat_239367161` and `explicit.stat_4095671657` | The decision of the seed. Its three partners have a mean of exactly 0.92 | Vitest, `root` project |
| E02-REQ-07 | `no_clash` at 0.69 and 0.70. `single_build_synergy` at 0.29, 0.30, 0.69 and 0.70 | The decisions of the `AD-52` table on each side | Vitest, `root` project |
| E02-REQ-07 | Hole-heal inputs just below and at 0.90, 0.55 and 0.92 | Promoted only at the bound | Vitest, `root` project |
| E02-REQ-07 | An exception that forces an active triple to pruned | The list holds it with the reason of the exception | Vitest, `root` project |
| E02-REQ-07 | An exception in both lists, and one that is not a candidate | Exit `1` with the key | Vitest, `root` project |
| E02-REQ-07, E02-REQ-08 | The request that the fake port receives | URL, header name, body shape and batch size of `AD-52`. One request at a time | Vitest, `root` project |
| E02-REQ-08 | No key. A missing answer. A `noul` of 1.2. A `400` | Exit `1`, no list file. No request in the first case | Vitest, `root` project |
| E02-REQ-08 | `429` with `Retry-After`, and `503` five times | One wait as stated, then success. Then exit `1` after five attempts | Vitest with a fake clock |
| E02-REQ-12 | A fake usage that passes each limit | The run stops before the next request with exit `1`, a checkpoint and no list | Vitest, `root` project |
| E02-REQ-12 | A second run after a stop, then a run with a changed question | No repeated request, then every request again | Vitest, `root` project |
| E02-REQ-12 | `--dry-run` with no key | Counts printed, exit `0`, no request | Vitest, `root` project |
| E02-REQ-13 | Fake answers with one wrong gating case, then with one wrong edge case | Exit `1` and no list, then a normal run | Vitest, `root` project |
| E02-REQ-06, INV-1, INV-2 | A list with one GM-15 violation, one with a missing `partial` stat, one with both | Exit `1`, exit `0` with the entry listed, exit `1` | Vitest, `root` project |
| INV-17 | `pnpm check` with no key in the environment | Pass | Gate |

Verify: `pnpm exec vitest run --project root --project eslint-config jewels-curate hand-listed-coverage`, `pnpm jewels:curate --dry-run`, then `pnpm check`.

## References

- parent — docs/initiative-rare-jewels/tickets/epic-contracts-and-offline-curation/epic-contracts-and-offline-curation.md, Requirements
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md, AD-47, AD-52, A-3, A-10
- architecture — docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md, AD-13
- domain — docs/domain/game-mechanics.md, GM-15, GM-16, GM-70
- prd — docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md, UJ-14, OKR-2, R-24
- seed — docs/initiative-rare-jewels/seed/jev-curation-report.md, 4. Jev & Deterministic Execution Architecture

## Notes

- Assumption: the repository does not hold the exact `state` text and the exact true and false criteria of the seed run. The builder writes them from the seed report and the archetype summaries.
- Field map from the seed archetypes: `builds` to `summary`, and the two modifier pools to `prefixStatIds` and `suffixStatIds`.
- Assumption: the modifier text in a request comes from `data/catalogue/stats.json`.
- Assumption: each live run scores the calibration cases first. That proves a changed model, state or question without a separate command.
- Assumption: the 25 cases are a committed data module with the expected decision of each. The seed report lists them, and each one is an entry of the seed.
- Assumption: PA-2. The check lists the 48 triples of GM-70 as unvalidated. A change of PA-2 changes only the list, not the tool.
- Open question: the first live run proves the written criteria. The operator does that run when the pools change. No story waits for it.
- Risk check: high risk, because a wrong decision rule changes the workload without a visible error. The builder adds one independent code review of candidates and gates.
