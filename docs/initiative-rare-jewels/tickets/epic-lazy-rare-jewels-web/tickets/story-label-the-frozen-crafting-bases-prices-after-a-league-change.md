---
id: 4
type: story
title: "Label the frozen Crafting Bases prices after a league change"
parent: epic-lazy-rare-jewels-web
covers: [E05-REQ-10]
okrs: []
invariants: [INV-13, INV-15, INV-18, INV-22]
context:
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md
  - packages/web/src/App.tsx
  - packages/web/src/App/pick-up-filter-support.tsx
  - packages/web/src/App/test-support.tsx
  - packages/web/src/App/header-bar.test.tsx
  - packages/web/src/recipe/craft-recipe/test-support.tsx
  - packages/web/src/frame/header-controls.tsx
  - packages/web/src/shared/product.ts
  - packages/web/src/shared/time.ts
  - packages/web/src/list/active-ranking.ts
  - packages/web/src/list/row/trust-words.test.ts
after: [1]
refined: true
hitl: false
risk: medium
---

# Label the frozen Crafting Bases prices after a league change

## Description

Both modes read one active league from `data/config.json`. The crafting-base prices stay frozen in the league of their snapshot. When the owner sets a new league, the present page would drop every crafting-base price.

This story keeps those prices visible and labels them, until the first price of the new league arrives. One constant in `packages/web` names the league of the snapshot. The exception is **in force** while the PRD's *Frozen Crafting Bases prices* says that the snapshot's prices show under the frozen label. Price checker AD-19 states how `web` decides that. While it is in force, Crafting Bases reads its prices against the snapshot league and shows the frozen label.

In every other case, Crafting Bases reads its prices against the active league and shows no label. Nobody changes the constant to end the frozen prices.

The Augment Advisor gets no exception. After a league change it gives a No-Verdict, as its own PRD states.

## Requirements

- **E05-REQ-10 — Snapshot league:** One constant in `packages/web` shall name the league of the crafting-base snapshot.
- **E05-REQ-10 — Prices stay:** WHILE the exception is in force, Crafting Bases shall keep the prices, order and links of the snapshot.
- **E05-REQ-10 — Label:** WHILE the exception is in force, the league row shall show the frozen label of `EXPERIENCE.md`.
- **E05-REQ-10 — Label parts:** The frozen label shall state the snapshot league and the snapshot date of price checker AD-19.
- **E05-REQ-10 — First price:** WHEN the loaded dataset holds a price of the active league, Crafting Bases shall use only that league and show no frozen label.
- **E05-REQ-10 — Pruned entry:** A price of a pruned entry shall not end the exception.
- **E05-REQ-10 — Not a price:** A `no-listings` result in the active league shall not end the exception.
- **E05-REQ-10 — No view setting:** The Payout Threshold, the Craft Recipe and the Crafting Item Level shall not change whether the exception is in force.
- **E05-REQ-10 — Old price only:** After the end, an entry with only an old price shall be `not-yet-synced` with the reason `league-mismatch`, as FR-31 states.
- **E05-REQ-10 — One league:** The list, Craft Cost, trade links and Pick-up Filter shall use one league, derived once from each loaded set of files.
- **E05-REQ-10 — Next league change:** IF the newest price is from neither the active nor the snapshot league, THEN Crafting Bases shall show no price and no frozen label.
- **E05-REQ-10 — No price at all:** IF the dataset holds no price, THEN Crafting Bases shall show no frozen label.
- **E05-REQ-10 — Same league:** WHILE the snapshot league is active, Crafting Bases shall show no frozen label.
- **E05-REQ-10 — Age marks:** The trust marks shall still use the real age of each price.
- **E05-REQ-10 — UX text:** `EXPERIENCE.md` shall hold the text of *Change of EXPERIENCE.md* below.

## Invariants & Boundaries

- Binding invariants:
  - `INV-13` (Frozen crafting-base snapshot)
  - `INV-15` (Crafting Bases and Advisor untouched)
  - `INV-18` (Never colour alone)
  - `INV-22` (Frozen prices carry their label)
- Touched files in `packages/web/src/`: `App.tsx`, `App/pick-up-filter-support.tsx`, `App/test-support.tsx`, `App/header-bar.test.tsx`, `recipe/craft-recipe/test-support.tsx`, `frame/header-controls.tsx`, `shared/product.ts`, `shared/time.ts` if the date needs a formatter, one new module for that decision, `list/row/trust-words.test.ts` for the revision, and their tests.
- Touched document: `EXPERIENCE.md`, only as *Change of EXPERIENCE.md* states.
- Must not change: `data/config.json` and its schema, `packages/core`, `packages/advisor`, `packages/web/src/rare-jewels/`, the router of story 5.1.
- An installed Advisor refuses a config file with an unknown key. For this reason the constant is in `web` (spine A-6).

## Change of EXPERIENCE.md

Make these changes in *Rare Jewels mode*. Set the next revision, and change the pin in `trust-words.test.ts` in the same commit. The frozen label string does not change.

1. In *States*, replace the row of state 51 with this row:

   ```text
   | 51 | Frozen snapshot, other league active, no price from that league yet | Crafting Bases | The frozen label takes the place of the league. Prices, order and links stay those of the snapshot. Age marks still apply, so old prices read `rough`. The first price of the active league ends this state for the whole page: the league name returns, only prices of that league rank, and each entry with only an old price reads as not yet synced (AD-19) |
   ```

2. In *Flows*, replace the first sentence of the UJ-16 item with this text:

   ```text
   after a league change, the mode shows state 53, then state 54. Crafting Bases shows state 51 until its first price of the new league arrives.
   ```

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E05-REQ-10, INV-15 | The active league equals the snapshot league | The present page, with no label | Vitest, `web` project |
| E05-REQ-10, INV-22 | Another active league, with snapshot prices only | The label with league and date. The same rows, order, prices and links as before | Vitest, `web` project |
| E05-REQ-10 | Prices of several dates | The label with the newest date | Vitest, `web` project |
| E05-REQ-10, INV-22 | Another active league. One entry has a price of that league, and all others have snapshot prices | One priced entry. No label and no snapshot price in the list, an open row, a link or the filter. The other entries read `league-mismatch` | Vitest, `web` project |
| E05-REQ-10 | The same dataset, with the new price below the threshold, then above the Crafting Item Level | No label and no snapshot price in both cases | Vitest, `web` project |
| E05-REQ-10 | Another active league, with a new `no-listings` result only, then a new price of a pruned entry only | The frozen label and the snapshot prices in both cases | Vitest, `web` project |
| E05-REQ-10 | A third active league, with prices of the snapshot league and newer prices of a second league | No label and no price. The page is empty as FR-31 states | Vitest, `web` project |
| E05-REQ-10 | Another active league and a dataset with no price | No label. The page is empty as FR-31 states | Vitest, `web` project |
| E05-REQ-10 | A frozen page, then a reload of the files that brings the first new price | The label and all snapshot prices go together | Vitest, `web` project |
| E05-REQ-10 | Snapshot prices older than the reliable age | The age marks show | Vitest, `web` project |
| E05-REQ-10 | The Pick-up Filter while the exception is in force | The filter text equals the text before the change | Vitest, `web` project |
| E05-REQ-10, INV-18 | The label | Plain text, not only a colour | Vitest, `web` project |
| E05-REQ-10 | The label at a width of 1080 px, the target of `EXPERIENCE.md` | Complete text, not cut and not over another control | `agent-browser`, by the repository's check list |
| INV-15 | The Advisor suite | Passes without an edit | Vitest, `advisor` project |
| INV-13 | `git status` after the story | No file in `data/` changed | Git |

Verify: `pnpm exec vitest run --project web --project advisor`, the browser check, then `pnpm check`.

## References

- parent — docs/initiative-rare-jewels/tickets/epic-lazy-rare-jewels-web/epic-lazy-rare-jewels-web.md, Requirements
- prd — docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md, *Frozen Crafting Bases prices*, INV-22, UJ-16, R-26, OQ-53
- prd — docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md, FR-31
- architecture — docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md, AD-19
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md, A-6
- ux — docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md, Rare Jewels mode, state 51 and UJ-16

## Notes

- Decision: 2026-12-31, this is its own story. It changes only Crafting Bases. It follows story 5.1, because both change `EXPERIENCE.md`.
- Assumption: PA-4. Frozen prices stay visible after a league change. Only their end is decided. If the owner changes PA-4, this story is dropped, and Crafting Bases is empty after a league change.
- Assumption: `App` takes the snapshot league as an optional property with the constant as its default, because existing tests use other league names. Both mount helpers and `header-bar.test.tsx` pass the league of their test data. No expectation of an existing test changes.
- Decision: 2026-12-31, the owner decided that the first price of the active league ends the frozen prices, without a code change.
- Open question: OQ-53, what Crafting Bases shows at a league change after that end. This story builds the default, which is an empty page.
- The first new price replaces about 3,300 frozen prices with one. The list and the Pick-up Filter are then almost empty, and they grow with each publish. This is the owner's rule, not a defect.
- Known limit: after the end, an old `no-listings` result still reads as `no-listings`, because `core` checks the league of a price only. An entry in `docs/stories/deferred-work.md` holds that question. This story does not change it.
- Known limit: a crafting-base sync in the new league can publish its exchange rates before its first price. The frozen Craft Cost is then unknown, and state 35 shows.
- Stories 5.2 and 5.4 both set the next revision of `EXPERIENCE.md`. The one that merges second takes the revision after it.
- For the browser check, change the league in `config.json` of a copy of the built page, as the notes of story 5.3 describe.
- Assumption: the constant is `Conquerors of Wraeclast`, the active league of `data/config.json` when the snapshot froze. `data/dataset.json` also holds older prices of `Forbidden Rites`, which stay out as they do now.
- Assumption: the label prints the date as day, short month and year, because `EXPERIENCE.md` gives no form.
