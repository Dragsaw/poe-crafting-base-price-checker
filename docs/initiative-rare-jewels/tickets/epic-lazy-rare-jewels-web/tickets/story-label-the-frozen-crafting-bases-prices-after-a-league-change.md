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
  - packages/web/src/App/header-bar.test.tsx
  - packages/web/src/App/list-statement.test.tsx
  - packages/web/src/frame/header-controls.tsx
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

Both modes read one active league from `data/config.json`. When the owner sets a new league, the present page drops every crafting-base price at once.

This story keeps the prices of the previous league visible and labels them, until the first price of the new league arrives. The rule is the same at every league change. It also covers the prices that are frozen while the host syncs rare jewels. Price checker FR-31 owns the rule, and AD-19 states how `web` chooses the league from the published prices. No constant names a league.

The **old prices show** while the active league has no price and an earlier league has one. Crafting Bases then reads its prices against that earlier league and shows the frozen label. In every other case, it reads its prices against the active league and shows no label.

The Augment Advisor gets no exception. After a league change it gives a No-Verdict, as its own PRD states. Rare Jewels keeps its own rule (INV-12).

## Requirements

- **E05-REQ-10 — Shown league:** Crafting Bases shall choose its league from each loaded set of files, as price checker AD-19 states.
- **E05-REQ-10 — Prices stay:** WHILE the old prices show, Crafting Bases shall keep the prices, order and links of their league.
- **E05-REQ-10 — Label:** WHILE the old prices show, the league row shall show the frozen label of `EXPERIENCE.md`.
- **E05-REQ-10 — Label parts:** The frozen label shall state the league of the old prices and the date of the newest one.
- **E05-REQ-10 — First price:** WHEN the loaded dataset holds a price of the active league, Crafting Bases shall use only that league and show no frozen label.
- **E05-REQ-10 — Pruned entry:** A price of a pruned entry shall neither end the old prices nor set the league or date of the label.
- **E05-REQ-10 — Not a price:** A `no-listings` result in the active league shall not end the old prices.
- **E05-REQ-10 — No view setting:** The Payout Threshold, the Craft Recipe and the Crafting Item Level shall not change which league shows.
- **E05-REQ-10 — Old price only:** After the end, an entry with only an old price shall be `not-yet-synced` with the reason `league-mismatch`, as FR-31 states.
- **E05-REQ-10 — One league:** The list, Craft Cost, trade links and Pick-up Filter shall use that one league.
- **E05-REQ-10 — Later league change:** WHEN the active league changes again, Crafting Bases shall show the newest earlier league under the frozen label, and no price of an older league.
- **E05-REQ-10 — No price at all:** IF no entry that is not pruned has a price, THEN Crafting Bases shall show state 23 and no frozen label.
- **E05-REQ-10 — Same league:** WHILE the active league has a price, Crafting Bases shall look and act as it does now.
- **E05-REQ-10 — Age marks:** The trust marks shall still use the real age of each price.
- **E05-REQ-10 — UX text:** `EXPERIENCE.md` shall hold the text of *Change of EXPERIENCE.md* below.

## Invariants & Boundaries

- Binding invariants:
  - `INV-13` (Frozen crafting-base snapshot)
  - `INV-15` (Crafting Bases and Advisor untouched)
  - `INV-18` (Never colour alone)
  - `INV-22` (Frozen prices carry their label)
- Touched files in `packages/web/src/`: `App.tsx`, `frame/header-controls.tsx`, `shared/time.ts` if the date needs a formatter, one new module for the choice of the league, `list/row/trust-words.test.ts` for the revision, and their tests. Those tests include `App/list-statement.test.tsx`, `App/header-bar.test.tsx` and `App/pick-up-filter-support.tsx`.
- Touched document: `EXPERIENCE.md`, only as *Change of EXPERIENCE.md* states.
- Must not change: `data/config.json` and its schema, `packages/core`, `packages/advisor`, `packages/web/src/rare-jewels/`, the router of story 5.1.
- No league name is in code, in a setting or in browser storage.

## Change of EXPERIENCE.md

Set the next revision, and change the pin in `trust-words.test.ts` in the same commit. The words of the frozen label do not change. They are true at each league change, because no sync updates the old prices any more.

1. In *Rare Jewels mode*, *Strings*, replace the row of the frozen label with this row:

   ```text
   | Frozen label, in the league row of Crafting Bases (state 51) | `Frozen prices · <league of the old prices> · <date of the newest one>`, in place of the league |
   ```

2. In *Rare Jewels mode*, *States*, replace the row of state 51 with this row:

   ```text
   | 51 | Prices of the previous league, no price from the active league yet | Crafting Bases | The frozen label takes the place of the league. Prices, order and links stay those of the previous league. Age marks still apply, so a price of 3 days or older reads `rough`. The first price of the active league ends this state for the whole page: the league name returns, only prices of that league rank, and each entry with only an old price reads as not yet synced (FR-31, AD-19) |
   ```

3. In *Rare Jewels mode*, *Flows*, replace the first sentence of the UJ-16 item with this text:

   ```text
   after a league change, the mode shows state 53, then state 54. Crafting Bases shows state 51 until its first price of the new league arrives.
   ```

4. In *State Patterns*, state 23, change the name to `Honest empty: no price in any league`. Replace the sentences from `After a pure reset` to `such as no listings found.` with this text:

   ```text
   It needs a dataset in which no entry that is not pruned has a price. A league change alone does not give this state, because state 51 then holds.
   ```

5. In the text after the table of trust reasons, replace the sentence that starts with `After a league reset every row may read pending` with this text:

   ```text
   After the first price of a new league, most rows read pending, and that is honest (state 24).
   ```

6. In the interaction *Open a Combination's trade-site search*, replace `The page does not use an id from a previous league.` with this text:

   ```text
   While state 51 holds, the league on the label takes the place of the active league in this test. At every other time, the page does not use an id from a previous league.
   ```

7. In *UJ-6 — The league reset*, replace steps 2 to 7 with these steps. Keep step 1 and the failure path:

   ```text
   2. They open the page. The league row reads `Frozen prices · <previous league> · <date>`. The list, the order and the links are those of the previous league, and a price of 3 days or older reads `rough` (state 51).
   3. Their bases now drop at item level 79, so they click `79` in `{components.level-toggle}` (FR-38). The list re-ranks at once, still on the old prices.
   4. The first price of the new league is published. The label goes, and all old prices go with it. The list is almost empty: one priced entry, and most other rows read ○ pending (state 24).
   5. Over the next day and a half (longer without the session cookie), rows lose their ○ as the sync rotation reaches them. The ranking takes shape row by row.
   6. **Climax:** the ranking refills in front of the player. At no point does the page serve last league's numbers as this league's.
   ```

8. In *Coverage Self-Check*, replace `UJ-6's honest-empty landing` with `UJ-6's labelled old prices`.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E05-REQ-10, INV-15 | The active league has prices | The present page, with no label | Vitest, `web` project |
| E05-REQ-10, INV-22 | A new active league, with prices of one earlier league only | The label with league and date. The same rows, order, prices and links as before the change | Vitest, `web` project |
| E05-REQ-10 | Prices of several dates, the newest on a pruned entry | The label with the newest date of an entry that is not pruned | Vitest, `web` project |
| E05-REQ-10, INV-22 | A new active league. One entry has a price of that league, and all others have old prices | One priced entry. No label and no old price in the list, an open row, a link or the filter. The other entries read `league-mismatch` | Vitest, `web` project |
| E05-REQ-10 | The same dataset, with the new price below the threshold, then above the Crafting Item Level | No label and no old price in both cases | Vitest, `web` project |
| E05-REQ-10 | A new active league, with a new `no-listings` result only, then a new price of a pruned entry only | The frozen label and the old prices in both cases | Vitest, `web` project |
| E05-REQ-10 | A third active league, with prices of a first league and newer prices of a second league | The label and the prices of the second league only | Vitest, `web` project |
| E05-REQ-10 | A dataset with no price, then with a price of a pruned entry only | No label, and state 23 in both cases | Vitest, `web` project |
| E05-REQ-10 | A frozen page, then a reload of the files that brings the first new price | The label and all old prices go together | Vitest, `web` project |
| E05-REQ-10 | Old prices past the reliable age | The age marks show | Vitest, `web` project |
| E05-REQ-10 | The Pick-up Filter while the old prices show | The filter text equals the text before the league change | Vitest, `web` project |
| E05-REQ-10, INV-18 | The label | Plain text, not only a colour | Vitest, `web` project |
| E05-REQ-10 | The label at a width of 1080 px, the target of `EXPERIENCE.md` | Complete text, not cut and not over another control | `agent-browser`, by the repository's check list |
| INV-15 | The Advisor suite | Passes without an edit | Vitest, `advisor` project |
| INV-13 | `git status` after the story | No file in `data/` changed | Git |

Verify: `pnpm exec vitest run --project web --project advisor`, the browser check, then `pnpm check`.

## References

- parent — docs/initiative-rare-jewels/tickets/epic-lazy-rare-jewels-web/epic-lazy-rare-jewels-web.md, Requirements
- prd — docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md, *Frozen Crafting Bases prices*, INV-22, UJ-16, R-26
- prd — docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md, FR-31
- architecture — docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md, AD-19
- ux — docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md, states 23, 24 and 51, UJ-6 and UJ-16

## Notes

- Decision: 2026-12-31, this is its own story. It changes only Crafting Bases. It follows story 5.1, because both change `EXPERIENCE.md`.
- Decision: 2026-12-31, the owner decided that each later league change also shows the previous league under a label. This replaces the empty page (OQ-53, PA-4). The league comes from the published prices, so the constant of the earlier design is gone.
- Two cases of `App/list-statement.test.tsx` (league reset, mixed reset) expect the empty page. Change them to state 51, and cover state 23 with a dataset that holds no price. The builder names each other changed expectation in the result.
- Decision: 2026-12-31, the owner decided that the first price of the active league ends the frozen prices, without a code change.
- When the host syncs crafting bases, the first price of a new league usually comes in the first chunk. The old prices then last only until that data is published. They last longer while the host syncs rare jewels.
- The first new price replaces about 3,300 frozen prices with one. The list and the Pick-up Filter are then almost empty, and they grow with each publish. The owner confirmed this rule after reading the number. It is not a defect.
- Known limit: after the end, an old `no-listings` result still reads as `no-listings`, because `core` checks the league of a price only. An entry in `docs/stories/deferred-work.md` holds that question. This story does not change it.
- Known limit: a crafting-base sync in the new league can publish its exchange rates before its first price. The Craft Cost of the old league is then unknown, and state 35 shows.
- Stories 5.2, 5.4 and 5.3 each set the next revision of `EXPERIENCE.md`. The one that merges later takes the revision after it.
- For the browser check, change the league in `config.json` of a copy of the built page, as the notes of story 5.3 describe.
- `data/dataset.json` also holds older prices of `Forbidden Rites`. They stay out as they do now, because only the newest earlier league shows.
- Assumption: the label prints the date as day, short month and year, because `EXPERIENCE.md` gives no form.
- From the E04 retrospective, breaks to try under rule 4 of the *Review brief*: the label with the oldest date in place of the newest, the league of the first priced entry in place of the newest one, a pruned entry counted for the end, for the league and for the date, the newest price first and then last in the file, and one of the list, Craft Cost, links and Pick-up Filter left on the league of `config.json`.
- The E04 retrospective looked for rules that are still open here and found no new one. The two known limits above stay.
