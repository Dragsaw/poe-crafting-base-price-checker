---
id: 3
type: story
title: "Hide near-zero and mixed jackpots, and give Mirror a rate"
parent: epic-pure-valuation-core
covers: [E04-REQ-10, E04-REQ-11, E04-REQ-12]
okrs: [OKR-3]
invariants: [INV-6, INV-8, INV-9, INV-15]
context:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - packages/contracts/src/primitives.ts
  - packages/core/src/rare-jewels/jackpots.ts
  - packages/core/src/rare-jewels/priced-triples.ts
  - packages/sync/src/pricing/normalise.ts
  - packages/sync/src/compose-chunk.ts
  - packages/sync/src/chunk/sync-profile.ts
  - tools/currencies-refresh/plan.ts
  - ops/pi/README.md
after: [2]
refined: true
hitl: false
risk: medium
---

# Hide near-zero and mixed jackpots, and give Mirror a rate

## Description

The owner changed two jackpot rules after story 4.2 was built, and asked for a Mirror rate. This story is small. It changes `inferFourModJackpots`, which pull request #316 merged.

**Near-zero price.** `sync` publishes 0.0001 Divine when the cheapest listings are in a currency with no rate. The function now hides a set that holds such a price. Its present test for a price above 0 never fails, because the dataset schema refuses 0.

**Build filter.** The archetypes of a jackpot are now only those that all four triples carry. A set with none is *mixed*. It shows with no archetype chosen, and it matches no chosen archetype.

**Mirror.** `pnpm currencies:refresh` updates only the currencies that `data/currencies.json` already lists. It now adds `mirror` when the entry is absent. The rare-jewels profile converts Mirror listings with this rate. The crafting-bases profile ignores it.

## Requirements

- **E04-REQ-10 — Near-zero price:** The function shall make no row from a set with a triple priced at the published minimum of `AD-49`.
- **E04-REQ-10 — Scarce rows too:** The rule shall hold for full rows and for scarce rows.
- **E04-REQ-10 — One constant:** `sync` and `core` shall read the published minimum from one constant in `packages/contracts`.
- **E04-REQ-10 — Other views:** `rankRareJewels` and `summariseModSynergy` shall still count a price at the published minimum as priced.
- **E04-REQ-11 (OKR-3) — Shared archetypes:** The `archetypeTags` of a row shall be the archetypes that all four triples carry, sorted by code unit.
- **E04-REQ-11 — Mixed set:** IF the four triples share no archetype, THEN `archetypeTags` shall be empty, so that the set matches no chosen archetype.
- **E04-REQ-11 — No filter:** WHILE no archetype is chosen, the function shall return mixed sets with the other rows.
- **E04-REQ-11 — No tag source:** A row shall hold no `archetypeTagSource`.
- **E04-REQ-12 — Added by the refresh:** IF `data/currencies.json` has no `mirror` entry, THEN `pnpm currencies:refresh` shall add one from the poe2scout response.
- **E04-REQ-12 — No Mirror price:** IF neither the file nor the response has a Mirror price, THEN the refresh shall print a warning, add nothing and exit 0.
- **E04-REQ-12 — Rare jewels:** The rare-jewels profile shall convert a Mirror listing with the `mirror` rate.
- **E04-REQ-12 — Crafting bases:** The crafting-bases profile shall count a Mirror listing as 0 Divine and publish no `mirror` rate (OQ-54).
- **E04-REQ-12 — Other currencies:** A listing in any other currency with no rate shall still count as 0 Divine in both profiles.

## Invariants & Boundaries

- Binding invariants:
  - `INV-6` (Every currency, shown in Divine)
  - `INV-8` (A missing price is never zero)
  - `INV-9` (Derived on read)
  - `INV-15` (Crafting Bases and Advisor untouched)
- Touched files:
  - `packages/contracts/src/primitives.ts` and the package index, for the constant
  - `packages/core/src/rare-jewels/jackpots.ts` and its tests
  - `packages/sync/src/pricing/normalise.ts`, `packages/sync/src/compose-chunk.ts`, the two profile descriptors, and their tests
  - `tools/currencies-refresh/plan.ts`, `currencies-refresh.ts` if necessary, and their tests
- Must not change: the formulas, the order and the keys of story 4.2, the functions of story 4.1, `packages/web`, `packages/advisor`, `data/`, `ops/pi/`.
- Do not add `mirror` to `data/currencies.json` by hand. The tick on the host adds it, and a second writer makes the next tick fail (`ops/pi/README.md`, *One syncer at a time*).
- The change of `sync` and the change of the refresh land in one pull request. The host can still sync crafting bases, and a rate without the profile rule would change those prices.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E04-REQ-10, INV-8 | Prices 0.0001, 5, 5, 5 | No row, with scarce rows on and off | Vitest, `core` |
| E04-REQ-10 | Prices 0.0002, 5, 5, 5, with the threshold 0 | One row | Vitest, `core` |
| E04-REQ-10, INV-8 | A fourth triple with `no-listings`, and the prices 0.0001, 5, 5 | No row with scarce rows on | Vitest, `core` |
| E04-REQ-10 | A triple priced at 0.0001 in the leaderboard and the synergy summary | It counts as priced, as before | Vitest, `core` |
| E04-REQ-10 | Two listings in a currency with no rate, through `sync` pricing | The published price equals the shared constant | Vitest, `sync` |
| E04-REQ-11 | Triples with the archetypes AB, AB, AC, A | `archetypeTags` is A. The row matches A. It does not match B or C | Vitest, `core` |
| E04-REQ-11 | Triples with the archetypes A, A, A, B | `archetypeTags` is empty. The row shows with no filter, and not with A, with B or with both | Vitest, `core` |
| E04-REQ-11 | The archetypes B and C chosen, and a row that all four triples share for C | The row shows | Vitest, `core` |
| E04-REQ-11, INV-9 | Shuffled input | An equal result | Vitest, `core` |
| E04-REQ-12 | A file with no `mirror` entry, and a response with Mirror and Divine prices | One new entry. Its rate is the Mirror price divided by the Divine price, with the league and `asOf` of the run | Vitest, `tools/currencies-refresh/` |
| E04-REQ-12 | The same run a second time | One `mirror` entry, refreshed | Vitest, `tools/currencies-refresh/` |
| E04-REQ-12 | A response with no Mirror, or with a Mirror price of null | A warning, no new entry, exit 0. The other rates are refreshed | Vitest, `tools/currencies-refresh/` |
| E04-REQ-12, INV-6 | The rare-jewels profile, one Mirror listing and one Divine listing | The mean of both in Divine, and no `unrated-listing-currency` record for `mirror` | Vitest, `sync` |
| E04-REQ-12, INV-15 | The crafting-bases profile, the same listings, with and without a `mirror` rate in the file | Equal `dataset.json` and equal report records. The Mirror listing counts as 0 | Vitest, `sync` |
| E04-REQ-12 | An `annul` listing in both profiles | It counts as 0, with its report record | Vitest, `sync` |
| E04-REQ-10, E04-REQ-11 | The timed gate of story 4.2 | Passes with no change of its limit | `pnpm test:budget` |

Verify: `pnpm exec vitest run --project core --project sync`, the tests of `tools/currencies-refresh/`, `pnpm test:budget`, then `pnpm check`.

## References

- parent — docs/initiative-rare-jewels/tickets/epic-pure-valuation-core/epic-pure-valuation-core.md, Requirements
- prd — docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md, 4-Mod Jackpot view, Filters, Owner decisions, OQ-54
- prd — docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md, FR-23
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md, AD-48, AD-49
- architecture — docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md, AD-20
- ops — ops/pi/README.md, 3. Operate

## Notes

- Decision: 2026-12-31, the owner hides a jackpot with a price of almost 0, asks for a Mirror rate, and wants a build filter that shows only fully usable jackpots.
- Decision: 2026-12-31, the three entries of `docs/stories/deferred-work.md` that waited for these owner decisions are closed. This story and story 5.3 hold their work.
- Decision: 2026-12-31, the owner settled OQ-54. The Mirror rate is for rare jewels only, and crafting-base prices stay as they are.
- Known limit: one listing in a currency with no rate beside a rated listing halves the price of the triple. That price is above the minimum, so the set still shows.
- Known limit: a real price that rounds to 0.0001 Divine is hidden too. The published data does not tell the two apart.
- The rate takes effect at the next search of each triple. Prices from before it stay as they are until then.
- Live effect to check after the second tick after the merge: `data/currencies.json` holds a `mirror` entry. The first tick refreshes the rates before it pulls this code, so it adds none.
- Before the owner edits the profile line for rare jewels, `data/currencies.json` on the host must hold that entry. Story 3.3 has the step.
- Revert: a revert of the code must also remove the `mirror` entry from `data/currencies.json`, with syncing paused on the host. Without the filter, crafting bases would count Mirror listings at their real value.
- No browser check applies. No page imports the function before story 5.3.
