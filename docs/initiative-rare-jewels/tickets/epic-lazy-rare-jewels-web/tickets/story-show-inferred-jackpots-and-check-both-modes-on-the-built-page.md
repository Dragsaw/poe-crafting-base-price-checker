---
id: 3
type: story
title: "Show inferred jackpots and check both modes on the built page"
parent: epic-lazy-rare-jewels-web
covers: [E05-REQ-08, E05-REQ-09]
okrs: [OKR-3]
invariants: [INV-8, INV-10, INV-12, INV-15, INV-16, INV-18, INV-20, INV-21]
context:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
  - docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md
  - docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/DESIGN.md
  - packages/web/src/shared/ShowMore.tsx
  - packages/web/src/list/trade-link.ts
  - packages/web/src/list/ExpansionPanel.tsx
  - packages/web/src/list/row/trust-words.test.ts
  - tools/prune-pages.mjs
  - _bmad/custom/prompts/agent-browser-checks.md
after: [2, 4, "4.2", "4.3"]
refined: true
hitl: false
risk: medium
---

# Show inferred jackpots and check both modes on the built page

## Description

The last view shows jackpots: sets of four modifiers whose value comes from their four triples.

**Row.** Each row shows the Jackpot Score, the coherence and the text `inferred` with the count of priced triples. No row can look like a real price. A closed row also shows the worst trust mark of its priced triples.

**Open row.** The four triples show their price or state, and a link where one is allowed. The lift of each modifier shows. A lift below 0.5 carries a warning in words.

**Scarce rows.** One control adds the sets with one unlisted triple. Each such row warns that its score can be much too high.

**Final check.** The story ends with a browser check of both modes on the built and pruned page.

## Requirements

- **E05-REQ-08 (OKR-3) — Jackpot rows:** The Jackpots view shall show the rows of `inferFourModJackpots` with the columns of `EXPERIENCE.md`.
- **E05-REQ-08 — Inferred:** Each row shall show `inferred k/4` as plain text.
- **E05-REQ-08 — Statement:** The view shall show the jackpot statement of `EXPERIENCE.md` above its rows.
- **E05-REQ-08 — Open row:** WHEN the player opens a row, it shall show the four triples and the lift of each modifier.
- **E05-REQ-08 — Worst mark:** A closed row shall show the worst trust mark of its priced triples, with the tooltip of `EXPERIENCE.md` (PA-10).
- **E05-REQ-08 — Scarce warning:** A closed or open scarce row shall state that the score leaves out the unlisted triple and can be much too high (PA-11).
- **E05-REQ-08 — Low lift:** IF a lift is below 0.5, THEN the row shall show the warning words of `EXPERIENCE.md`.
- **E05-REQ-08 — Exact bound:** The view shall compare the lift that `core` returns, before it rounds the lift for display.
- **E05-REQ-08 — UX text:** `EXPERIENCE.md` shall hold the text of *Change of EXPERIENCE.md* below.
- **E05-REQ-08 — Scarce rows:** The view shall show scarce rows only after the player turns them on.
- **E05-REQ-08 — Scarce text:** A scarce row shall show `no listings` for its fourth triple and state that no lift exists.
- **E05-REQ-08 — Trust:** Each priced triple in an open row shall show its trust mark, with the words that Crafting Bases uses.
- **E05-REQ-08 — Links:** Each triple shall show a trade link only under the link rule of `AD-51`.
- **E05-REQ-09 — Built page:** The final check shall run on the output of `pnpm build`, not on the dev server.
- **E05-REQ-09 — Both modes:** The final check shall cover UJ-11 to UJ-13 and the mode switch.
- **E05-REQ-09 — Frozen prices:** The final check shall cover Crafting Bases with the frozen label, without it, and after the first new price.

## Invariants & Boundaries

- Binding invariants:
  - `INV-8` (A missing price is never zero)
  - `INV-10` (Inferred is visible)
  - `INV-12` (Active league only)
  - `INV-15` (Crafting Bases and Advisor untouched)
  - `INV-16` (No cost to Crafting Bases)
  - `INV-18` (Never colour alone)
  - `INV-20` (Tracked constituents only)
  - `INV-21` (Links open the active league)
- Touched files: `packages/web/src/rare-jewels/`, and `packages/web/src/list/row/trust-words.test.ts` for the revision only.
- Touched document: `EXPERIENCE.md`, only as *Change of EXPERIENCE.md* states.
- Must not change: `App.tsx`, the views of story 5.2 except the tab that opens this view, `packages/core`, `packages/advisor`, `data/`.
- The page computes no score, ratio, lift or order of its own. It picks the worst mark from the trust results that `core` returns for each triple.
- A fault of Crafting Bases in the final check stops the story. The builder reports it with the story that caused it.

## Change of EXPERIENCE.md

Make these changes in *Rare Jewels mode*. Set the next revision, and change the pin in `trust-words.test.ts` in the same commit.

1. In *Strings*, replace the row *Lift, on an open row* with this row:

   ```text
   | Lift, on an open row | `lift N.NN` · below 0.5: `lift 0.NN · worth less with this modifier` · on a `3/4` row: `no lift: one triple has no listing` |
   ```

2. In *States*, replace the row of state 59 with this row:

   ```text
   | 59 | Lift below 0.5 | Jackpots, open row | The words of the lift string, in `{colors.trust-rough}`. A lift from 0.5 up to 1 shows with no words |
   ```

3. In *Regions*, in the table of views, replace the row *Jackpots* with this row:

   ```text
   | Jackpots | rank · Jewel Type · four modifiers · Jackpot Score and mark · coherence · `inferred k/4` | the four triples with price or state and ↗, and the lift of each modifier |
   ```

4. In *Strings*, add these two rows after the row *Jackpot row*:

   ```text
   | Jackpot mark tooltip, when a priced triple is rough | `rough · N of 4 prices are old or thin`, and `N of 3` on a `3/4` row |
   | Scarce row, beside `inferred 3/4` | `score leaves out the unlisted triple · can be much too high` |
   ```

5. In *States*, replace the row of state 60 with this row:

   ```text
   | 60 | Scarce row | Jackpots | It follows the full rows. The closed and the open row show the scarce string. The mark comes from the three priced triples. The fourth triple prints `no listings`, never a figure |
   ```

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E05-REQ-08, INV-10 | Full rows | `inferred 4/4` on each row, and the statement above the list | Vitest, `web` project |
| E05-REQ-08 | An open row with the prices 10, 1, 1, 1 | `lift 0.10` with the warning words, and `lift 2.15` three times without them | Vitest, `web` project |
| E05-REQ-08 | An open row with the prices 6, 5, 4, 3 | Four lifts, two of them below 1 (0.65 and 0.83), and no warning words | Vitest, `web` project |
| E05-REQ-08 | An open row with the prices 2, 1, 1, 1 | `lift 0.50` with no warning words | Vitest, `web` project |
| E05-REQ-08 | An open row with the prices 2.01, 1, 1, 1 | `lift 0.50` with the warning words, because the exact lift is below 0.5 | Vitest, `web` project |
| E05-REQ-08 | One chosen archetype, and a mixed set | The mixed set shows only with no archetype chosen | Vitest, `web` project |
| E05-REQ-08, INV-18 | A closed row with one old price and one price on 2 listings, then a row with four current prices | The mark ◐ with `rough · 2 of 4 prices are old or thin`, then no mark | Vitest, `web` project |
| E05-REQ-08, INV-10 | A closed scarce row, with three current prices, then with one old price | The scarce string both times. No mark, then ◐ with `1 of 3` | Vitest, `web` project |
| E05-REQ-08, INV-18 | An open row with one old price | The trust mark and words at that triple only | Vitest, `web` project |
| E05-REQ-08, INV-18 | The warning | Words, not only a colour | Vitest, `web` project |
| E05-REQ-08, INV-8 | The scarce control off, on, and after a reload | No scarce row, then rows with `inferred 3/4` after the full rows, then off again | Vitest, `web` project |
| E05-REQ-08, INV-8 | An open scarce row | `no listings` for the fourth triple, and the sentence that no lift exists | Vitest, `web` project |
| E05-REQ-08, INV-20 | A set with a pruned fourth triple | No row with the control on or off | Vitest, `web` project |
| E05-REQ-08, INV-12, INV-21 | A triple with a search from another league | No link and no price of that league | Vitest, `web` project |
| E05-REQ-08 | 45 rows, a filter with no match | The 20-row limit, and state 55 | Vitest, `web` project |
| E05-REQ-09, INV-16 | `pnpm build`, then the built page at `/` | No request with `rare-jewels` in its path | `agent-browser` on the built output |
| E05-REQ-09, INV-16 | The script that the built `index.html` names, with each chunk it imports statically | No `rare-jewel-3mod` and no `rare-jewel-4mod` in the text | A text search of the build output |
| E05-REQ-09 | UJ-11, UJ-12, UJ-13 and the mode switch on the built page | Each flow completes with no console error | `agent-browser` on the built output |
| E05-REQ-09, INV-15 | Crafting Bases on the built page: list, Pick-up Filter, Settings Line, frozen label with another league | The same behaviour as before the initiative, apart from the switch bar and the label | `agent-browser` on the built output |
| E05-REQ-09, INV-15 | Crafting Bases on the built page, with another league and one price of that league in the copied dataset | No frozen label. Only the new price ranks, and no old price shows in the list or the Pick-up Filter | `agent-browser` on the built output |
| INV-15 | The Crafting Bases and Advisor suites | Pass | `pnpm check` |

Verify: `pnpm exec vitest run --project web rare-jewels`, `pnpm build`, the browser check on the built output, then `pnpm check`.

## References

- parent — docs/initiative-rare-jewels/tickets/epic-lazy-rare-jewels-web/epic-lazy-rare-jewels-web.md, Requirements
- prd — docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md, Price and view rules, UJ-13, OKR-3, CM-2, R-22
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md, AD-49, AD-50, AD-51
- ux — docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md, Rare Jewels mode, states 59 and 60, Interaction 14
- ux — docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/DESIGN.md, Rare Jewels mode
- workflow — _bmad/custom/prompts/agent-browser-checks.md

## Notes

- Decision: 2026-12-31, this story follows story 5.4, so that the final check sees the frozen label.
- Decision: 2026-12-31, the owner set the warning bound to a lift below 0.5. This settles PA-7.
- Decision: 2026-12-31, this story also follows story 4.3, which changes the rows and the archetype filter of a jackpot.
- Stories 5.2, 5.4 and 5.3 each set the next revision of `EXPERIENCE.md`.
- Assumption: PA-10 and PA-11. The coordinator set the worst mark on a closed row and the warning on a scarce row, after the review of pull request #316. The owner did not decide them.
- Assumption: PA-3 and PA-6 are working defaults that the owner can change. They set which sets are rows, and the filters.
- Assumption: PA-1. The owner times OKR-3 after this story and story 3.3. That check is an owner step in the epic's *Done when*, and it does not keep this story open.
- Assumption: the UX section *Rare Jewels mode* is provisional. The owner can change its words and layout.
- The final check copies `packages/web/dist` to a temporary folder and adds sample files there, with the three rare-jewels files. For the frozen label, it changes the league in the copied `config.json`. For the first new price, it also gives one entry of the copied `dataset.json` a price with that league and a newer date, and gives that league to the exchange rates. It never edits `data/`.
- Serve the copy with `pnpm exec vite preview --config packages/web/vite.config.ts --outDir <absolute path of the copy> --port 4391 --strictPort`. Stop it with `pnpm dev:stop --port 4391`.
- Story 5.2 built the frame for this view. Add the Jackpots tab to VIEW_SEGMENTS in packages/web/src/rare-jewels/ModeViews.tsx. BoundedList, row-cells and CutText are ready to reuse. The bundle test already allows core in the lazy chunk. Three places in `ModeViews.tsx` treat each view that is not `synergy` as the Leaderboard, and the type check does not complain: the `onChange` of the view control, `rowCount`, and the last choice between `Leaderboard` and `Synergy`. Change all three.
- From the E04 retrospective, the names of the merged code (`packages/core/src/rare-jewels/jackpots.ts`). They add no requirement:
  - `inferFourModJackpots(input, shouldIncludeScarce = false)`. The second argument is the scarce control. Pass it by position.
  - `constituents` and `lift` have the same order: p1, p2, s1, s2. The constituent at an index is the triple that leaves out the modifier of `lift` at that index (`leftOutStatId`).
  - On a scarce row, the trust of the unlisted triple is `pending`. Leave that triple out before you pick the worst mark, or each scarce row shows ○.
  - The verification row *A triple with a search from another league* has two parts. A price of another league gives no jackpot row at all. A row whose triple has an active price and a `lastSearchLeague` of another league needs a made-up dataset, and tests the link rule only.
- Open question, for the architect: does this view read `data/weights.json`? AD-49 makes it optional and AD-51 lets the first view that needs it add it. The file is 5.9 MB. On the committed list the rows are the same with and without it, and `pnpm test:data` already refuses an active triple that is illegal. Working default: do not load it.
- Open question, for UX: what does an empty Jackpots view say while the first pass runs? State 55 blames the filters, but the cause can be that no set has four prices yet. In a trial with a random tenth of the triples priced, no set was complete. Working default: keep the order of story 5.2, where state 55 wins over state 54.
- Open question, for the owner, when published prices exist: how many rows carry the low-lift warning and the rough mark? In a trial with invented prices that differ by a factor of about 1.65 (one standard deviation), 44% of the rows had a lift below 0.5. At a factor of 2 it was 68%. Without the session cookie, a pass takes about 92 h, so prices pass 72 h, and 26% to 63% of the rows carried the rough mark. With the cookie, none did. After the host goes back to crafting bases, every rare-jewel price is older than 72 h within three days, so then every row carries it. The bound of 0.5 is an owner decision, so do not change it here. Report the counts.
- Breaks to try under rule 4 of the *Review brief*: the lift compared after rounding, `<=` in place of `<` at 0.5, the warning on the first modifier only, the worst mark from the first triple only, the worst mark from the `pending` triple, the scarce control on by default, the count `N of 4` on a `3/4` row, and the link shown when `lastSearchId` is absent.
- Before scarce rows are trusted, the ledger entry of story 4.2 on a `no-listings` after a search that found jewels must land. PR #319 repairs the case of a league change only.
