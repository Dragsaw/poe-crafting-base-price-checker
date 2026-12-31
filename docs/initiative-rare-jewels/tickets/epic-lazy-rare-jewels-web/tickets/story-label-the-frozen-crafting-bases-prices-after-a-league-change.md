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
after: []
refined: true
hitl: false
risk: medium
---

# Label the frozen Crafting Bases prices after a league change

## Description

Both modes read one active league from `data/config.json`. The crafting-base prices stay frozen in the league of their snapshot. When the owner sets a new league, the present page would drop every crafting-base price.

This story keeps those prices visible and labels them. One constant in `packages/web` names the league of the snapshot. When the active league is different, Crafting Bases reads its prices against the snapshot league and shows the frozen label.

The Augment Advisor gets no exception. After a league change it gives a No-Verdict, as its own PRD states.

## Requirements

- **E05-REQ-10 — Snapshot league:** One constant in `packages/web` shall name the league of the crafting-base snapshot.
- **E05-REQ-10 — When frozen:** The page shall treat the snapshot as frozen only while the dataset holds no price of the active league.
- **E05-REQ-10 — Prices stay:** WHILE the snapshot is frozen, Crafting Bases shall keep the prices, order and links of the snapshot.
- **E05-REQ-10 — Label:** WHILE the snapshot is frozen, the league row shall show the frozen label of `EXPERIENCE.md`.
- **E05-REQ-10 — Label parts:** The frozen label shall state the snapshot league and the date of the newest price from that league.
- **E05-REQ-10 — No date:** IF no price comes from the snapshot league, THEN the label shall state only the league.
- **E05-REQ-10 — Same league:** WHILE the snapshot league is active, Crafting Bases shall show no frozen label.
- **E05-REQ-10 — Age marks:** The trust marks shall still use the real age of each price.
- **E05-REQ-10 — Pick-up Filter:** The Pick-up Filter shall use the same league as the Crafting Bases list.

## Invariants & Boundaries

- Binding invariants:
  - `INV-13` (Frozen crafting-base snapshot)
  - `INV-15` (Crafting Bases and Advisor untouched)
  - `INV-18` (Never colour alone)
  - `INV-22` (Frozen prices carry their label)
- Touched files in `packages/web/src/`: `App.tsx`, `App/pick-up-filter-support.tsx`, `App/test-support.tsx`, `App/header-bar.test.tsx`, `recipe/craft-recipe/test-support.tsx`, `frame/header-controls.tsx`, `shared/product.ts`, `shared/time.ts` if the date needs a formatter, and their tests.
- Must not change: `data/config.json` and its schema, `packages/core`, `packages/advisor`, `packages/web/src/rare-jewels/`, the router of story 5.1.
- An installed Advisor refuses a config file with an unknown key. For this reason the constant is in `web` (spine A-6).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E05-REQ-10, INV-15 | The active league equals the snapshot league | The present page, with no label | Vitest, `web` project |
| E05-REQ-10, INV-22 | Another active league, with snapshot prices | The label with league and date. The same rows, order, prices and links as before | Vitest, `web` project |
| E05-REQ-10 | Another active league, with one new price from it | No label. The present page for the active league | Vitest, `web` project |
| E05-REQ-10 | Prices of several dates and of an older third league. Then no price of the snapshot league | The newest date of the snapshot league. Then the label with no date | Vitest, `web` project |
| E05-REQ-10 | Snapshot prices older than the reliable age | The age marks show | Vitest, `web` project |
| E05-REQ-10 | The Pick-up Filter with another active league | The filter text equals the text before the change | Vitest, `web` project |
| E05-REQ-10, INV-18 | The label | Plain text, not only a colour | Vitest, `web` project |
| E05-REQ-10 | The label at a width of 1080 px, the target of `EXPERIENCE.md` | Complete text, not cut and not over another control | `agent-browser`, by the repository's check list |
| INV-15 | The Advisor suite | Passes without an edit | Vitest, `advisor` project |
| INV-13 | `git status` after the story | No file in `data/` changed | Git |

Verify: `pnpm exec vitest run --project web --project advisor`, the browser check, then `pnpm check`.

## References

- parent — docs/initiative-rare-jewels/tickets/epic-lazy-rare-jewels-web/epic-lazy-rare-jewels-web.md, Requirements
- prd — docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md, INV-22, UJ-16, R-26
- prd — docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md, FR-31
- architecture — docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md, AD-19
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md, A-6
- ux — docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md, Rare Jewels mode, state 51

## Notes

- Decision: 2026-12-31, this is its own story. It changes only Crafting Bases and waits for nothing.
- Assumption: PA-4. Frozen prices stay visible after a league change. If the owner changes PA-4, this story is dropped, and Crafting Bases is empty after a league change.
- Assumption: `App` takes the snapshot league as an optional property with the constant as its default, because existing tests use other league names. Both mount helpers and `header-bar.test.tsx` pass the league of their test data. No expectation of an existing test changes.
- Assumption: a price of the active league ends the frozen state. If the host later syncs crafting bases again, the new prices must show.
- Assumption: the constant is `Conquerors of Wraeclast`, the active league of `data/config.json` when the snapshot froze. `data/dataset.json` also holds older prices of `Forbidden Rites`, which stay out as they do now.
- Assumption: the label prints the date as day, short month and year, because `EXPERIENCE.md` gives no form.
