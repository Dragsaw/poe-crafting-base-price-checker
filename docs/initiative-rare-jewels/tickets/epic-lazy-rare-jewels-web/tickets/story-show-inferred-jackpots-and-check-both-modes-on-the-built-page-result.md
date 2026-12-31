---
title: 'Show inferred jackpots and check both modes on the built page'
type: feature
ticket: '3'
created: '2026-12-31'
status: in-review
baseline_revision: '0cddb2d43feb9ec494a407cd9a188e813bdec62f'
route: full
route_source: auto
risk: medium
review: 'thorough'
review_source: 'auto'
lenses_ran: []
review_loop_iteration: 0
followup_review_recommended: false
context:
  - docs/initiative-rare-jewels/tickets/epic-lazy-rare-jewels-web/tickets/story-show-inferred-jackpots-and-check-both-modes-on-the-built-page.md
  - docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md
  - docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/DESIGN.md
  - packages/web/src/shared/ShowMore.tsx
  - packages/web/src/list/trade-link.ts
  - packages/web/src/list/expansion/ExpansionLine.tsx
  - packages/web/src/list/row/trust-words.test.ts
  - packages/web/src/rare-jewels/ModeViews.tsx
  - packages/web/src/rare-jewels/Synergy.tsx
  - packages/web/src/rare-jewels/test-support.tsx
warnings: [oversized]
deferred: []
---

<intent-contract>

## Intent

**Traces:** E05-REQ-08, E05-REQ-09, OKR-3, INV-8, INV-10, INV-12, INV-15, INV-16, INV-18, INV-20, INV-21

**Problem:** `core` values sets of four modifiers from their triples, but the page does not show them. Nobody has checked both modes on the built page.

**Approach:** Add the Jackpots tab to Rare Jewels. It prints the rows of `inferFourModJackpots`, marked as inferred. Then check both modes on the built and pruned page.

## Boundaries & Constraints

**Always:**
- INV-8: a missing price is never zero. INV-10: inferred is visible. INV-12: active league only. INV-15: Crafting Bases and Advisor untouched. INV-16: no cost to Crafting Bases. INV-18: never colour alone. INV-20: tracked constituents only. INV-21: links open the active league.
- `core` filters, orders and computes. The page only picks the worst mark from the trust results of `core`.
- The page compares the lift that `core` returns, before it rounds the lift for display.
- PA-1 to PA-11 are open defaults. No text calls them approved by the owner.

**Never:** change `App.tsx`, `packages/core`, `packages/advisor`, `data/`, or what the views of story 5.2 show, except as the coordinator asks for four chosen modifiers. Load `weights.json`. Open the live trade site. Change the bound of 0.5.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E05-REQ-08, INV-10 | Full rows | Four priced triples | `inferred 4/4` on each row, and the jackpot statement above the list | None |
| E05-REQ-08 | Dead modifier | Prices 10, 1, 1, 1 | `lift 0.10 · worth less with this modifier`, and `lift 2.15` three times without words | None |
| E05-REQ-08 | Ordinary | Prices 6, 5, 4, 3 | Four lifts, two below 1 (0.65 and 0.83), no warning | None |
| E05-REQ-08 | On the bound | Prices 2, 1, 1, 1 | `lift 0.50`, no warning | None |
| E05-REQ-08 | Just below | Prices 2.01, 1, 1, 1 | `lift 0.50` with the warning | None |
| E05-REQ-08 | Mixed set | One chosen Archetype, then none | The row shows only with none chosen | None |
| E05-REQ-08, INV-18 | Worst mark | One old price and one on 2 listings, then four current prices | ◐ with `rough · 2 of 4 prices are old or thin`, then no mark | None |
| E05-REQ-08, INV-10 | Closed scarce row | Three current prices, then one old | The scarce string both times. No mark, then ◐ with `1 of 3` | None |
| E05-REQ-08, INV-18 | Open row | One old price | Mark and words at that triple only | None |
| E05-REQ-08, INV-8 | Scarce control | Off, on, reload | No scarce row, then `inferred 3/4` after the full rows, then off | None |
| E05-REQ-08, INV-8 | Open scarce row | Control on | `no listings` for the fourth triple, no figure, and `no lift: one triple has no listing` | None |
| E05-REQ-08, INV-20 | Pruned fourth | Control off and on | No row | None |
| E05-REQ-08, INV-12, INV-21 | Another league | A triple priced or searched in another league | No price of that league, and no link | None |
| E05-REQ-08 | Limits | 45 rows, then a filter with no match | 20 rows then all, then state 55 | None |
| E05-REQ-08 | First pass, no complete set | Prices exist, some triples not searched, and no set has four usable prices | State 62, not state 55 | None |
| E05-REQ-08 | Three or more chosen modifiers | Jackpots open | State 63 says what the filter does | None |
| E05-REQ-09, INV-16 | Built page at `/` | `pnpm build` | No `rare-jewels` request, no jackpot code in the entry script | Stop and report |

</intent-contract>

## Code Map

- `packages/core/src/rare-jewels/jackpots.ts` -- `inferFourModJackpots(input, shouldIncludeScarce = false)`, read only. `constituents` and `lift` share the order p1, p2, s1, s2. `constituents[i]` is the triple WITHOUT the modifier of `lift[i]`. On a scarce row the unlisted triple has `price.state === 'no-listings'` and a `pending` trust.
- `packages/web/src/rare-jewels/ModeViews.tsx` -- tabs, filters, statement. Three places treat each view that is not `synergy` as the Leaderboard: `onChange` of the view control, `rowCount`, and the last choice of the view.
- `packages/web/src/rare-jewels/Synergy.tsx` -- the look of an opening row: `openStyle`, `MarkedFigure`, `FIGURE`, `Completions`, and the open set of keys.
- `packages/web/src/rare-jewels/Leaderboard.tsx` -- `TripleLink` holds the link rule, `RowContext` its input.
- `packages/web/src/rare-jewels/row-cells.tsx`, `BoundedList.tsx`, `CutText.tsx` -- reuse as they are. `mode-copy.ts` holds each string and `modeStatement`.
- `packages/web/src/list/expansion/ExpansionLine.tsx` -- `PriceCell` (`—` without a price) and `TrustCell`. Reuse, no change.
- `packages/web/src/rare-jewels/mode-states.test.tsx` -- one test forbids the word `jackpot` in the frame. The tab breaks it: leave the view control out of the text it reads.
- `packages/web/src/rare-jewels/test-support.tsx` -- `openMode`, `triple`, `published`, `pricedAt`, `choose`, `pick`.
- `test/directory-structure.test.ts` -- 25 files at most in a directory. `rare-jewels/` holds 19.

## Tasks & Acceptance

**Execution:**
- [ ] `packages/web/src/rare-jewels/row-cells.tsx`, `opening-row.tsx` (new) -- move the shared parts of Synergy and Leaderboard there, with no change on screen -- the third view needs them, and a copy fails the duplicate check.
- [ ] `packages/web/src/rare-jewels/mode-copy.ts` -- add the strings and states 62 and 63.
- [ ] `packages/web/src/rare-jewels/Jackpots.tsx` (new) -- the rows, the open row, the statement lines.
- [ ] `packages/web/src/rare-jewels/ModeViews.tsx` -- the tab, the scarce control in the view bar, and the three places of the Code Map.
- [ ] `docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md`, `.memlog.md` beside it, `packages/web/src/list/row/trust-words.test.ts` -- the five changes of the story word for word, states 62 and 63 with their strings, revision 50 and its pin.
- [ ] `packages/web/src/rare-jewels/jackpots.test.tsx`, `jackpot-rows.test.tsx` (new), `mode-states.test.tsx` -- each matrix row, and the words against EXPERIENCE.md.

**Acceptance Criteria:**
- E05-REQ-08: the closed row shall show rank, Jewel Type, four modifiers, `score N.NN div` with its mark slot, `coherence 0.NN` and `inferred k/4`.
- E05-REQ-08: the closed scarce row shall show its warning in full, with no cut, at a page width of 1000px.
- E05-REQ-08: WHEN the player opens a row, it shall show four triples with price or state and link, then the four modifiers each with its lift.
- E05-REQ-09: the final check shall complete UJ-11 to UJ-13, the mode switch and the three price cases of Crafting Bases on the built page with no console error.
- INV-15: the Crafting Bases and Advisor suites shall pass.

## Implementation Notes

- **State numbers.** PR #330 took state 62 for four chosen modifiers. The two states of this build are 63 (first pass, no complete set) and 64 (what the modifier filter does). The contract above still says 62 and 63.
- **State 62** now ends with `For four, see Jackpots.`, on request of the coordinator. Its sentence and that of state 61 are true with this view present.
- **Correction to the story:** the scarce string stands under the figures, not beside `inferred 3/4`. Beside it, a column wide enough for the string cut the names of 1,047 of 1,398 rows at 1080px, and of 1,392 at the 1000px minimum. Under the figures it is 82 and 369. `EXPERIENCE.md` says so.
- **Files outside the task list:** `Picker.tsx` shares its checkbox as `CheckOption`. `rare-jewels.test.tsx` now expects three tabs. `mode-states.test.tsx` leaves the view control out of the text in which it forbids the word `jackpot`.
- **Shared line of an open row:** a name that wraps has 4px above and below. A line of one row keeps its height, so Synergy changes only where a third modifier wraps.
- **AGENTS.md tool rule:** most code edits used scripts, not Serena.
- **Counts for the owner** (invented prices, see *Agent browser checks*): 855 full rows at 0.25 Divine. 579 of them (68%) have a lift below 0.5, and 443 (52%) carry the rough mark, with 15% of the prices old or thin.

**Guard breaks.** Each was made once, and the named test failed.

| Break | Test that fails |
|---|---|
| Lift compared after rounding | `prints a lift just below the bound` |
| `<=` for `<` at 0.5 | `prints a lift on the bound` |
| Warning on the first modifier only, and on the last only | `warns beside the dead modifier alone, at place N` |
| Worst mark from the first triple only | `finds the one rough price at place N` |
| Worst mark from the `pending` triple; `N of 4` on a `3/4` row | `ignores the unlisted triple of a scarce row, and counts out of three` |
| Scarce on by default | `is off at first, adds the scarce rows after the full ones, and is off again after a reload` |
| Link with no `lastSearchId`; link with another league | `links a triple only to a search of the active league` |
| Scarce string on the open row only | `warns in full while closed and while open` |
| Lift lines in reverse order | `warns beside the dead modifier alone, at place N` |
| State 63 without the first-pass test | `gives way to state 55 after the first pass` |
| State 63 with the filters, with the threshold | `gives way to state 55 when a filter hides a complete set`, `when the threshold hides a complete set` |
| State 63 without the scarce choice | `reads the sets under the same scarce choice` |
| State 64 from two, and from four modifiers | `shows from the third chosen modifier on` |
| State 62 also in Jackpots | `shows from the third chosen modifier on` |
| Jackpot statement without rows | `does not show above an empty list` |

## Plan Change Log

## Review Triage Log

## Design Notes

**Closed row.** Grid of `rowStyle`: 32 · 80 · 1fr · 134 (score, then the mark slot) · 104 (coherence) · 80 (inferred). Modifiers in two lines with `CutText`, prefixes before suffixes. The row opens on a click, as a Synergy pair does. While the scarce control is on, the last column is 236px on every row, so figures still align. There a scarce row prints `inferred 3/4 · score leaves out the unlisted triple · can be much too high`, wrapped to two lines and never clamped. Colour `text-secondary`, no badge.

**Mark.** Take the constituents with `price.state === 'priced'`. If none has a verdict other than `current`, no mark. Else the worst verdict, with the reason `N of <coverage> prices are old or thin`, N being the count of rough ones. It opens above.

**Open row.** Four triple lines: three modifiers · price · trust · ↗, on `minmax(0, 1fr) 90px 270px 24px`; names wrap. Then, after a small gap, four lift lines on the same grid: modifier name · lift text from the price column to the end. So the lift stands beside its own modifier name, never beside a triple. On a scarce row one line `no lift: one triple has no listing` replaces them. The warning words and their lift are in `trust-rough`. The test is `lift < 0.5` on the value of `core`. Ratios print with two decimals, and `< 0.01` below that, as each figure of the page does.

**Scarce control.** A native checkbox with its label, in the look of a picker option, at the right end of the view bar, where Synergy has its order. Its state lives in `ModeViews`, so it survives a change of view, not a reload.

**Statement lines.** The jackpot statement shows above the rows while there are rows, with `data-list-statement="inferred"`. State 63 shows from three chosen modifiers on, also with no row, with `data-list-statement="chosen-modifiers"`: `Shows the sets that hold all N chosen modifiers. A set has four.` With five, that explains the empty list.

**State 62.** Only in Jackpots, when `counts.notYetSearched > 0` and `inferFourModJackpots` finds no row with the same scarce choice, no filter and a threshold of 0. It shows in place of 55: `N of M triples have a price from <league> so far. No set has four usable prices yet.` "Usable" covers a price of almost 0, which `core` hides. Example: 300 of 2,982 triples priced gives a set a chance of about 1 in 10,000, so 3,628 sets give no row at first. Compute the second call only when the first gives no row. The order is 53, 61, 62, 55, 54.

**Not in the story, defaults of this build:** states 62 and 63, asked for by the coordinator. The owner did not confirm them.

## Verification

**Commands:**
- `pnpm exec vitest run --project web rare-jewels trust-words` -- expected: all pass
- `pnpm exec vitest run --project root crafting-bases-bundle directory-structure` -- expected: all pass
- `pnpm typecheck`, and `pnpm exec eslint` on the changed files -- expected: no error
- `pnpm check` -- by the main agent through the pre-push hook only, because the computer is busy. An implementing subagent runs only the narrow commands above, and never a server, a browser or `.env`.

**Guards to break once, each with a failing test (record the test name):** the lift compared after rounding · `<=` for `<` at 0.5 · the warning on the first modifier only, and on the last only · the worst mark from the first triple only · the worst mark from the `pending` triple · scarce on by default · `N of 4` on a `3/4` row · a link with no `lastSearchId` · a link with another league · the scarce string on the open row only · lift lines in reverse order · state 62 without the first-pass test, and without its no-filter call · state 63 from two modifiers, and from four · statement without rows.

**Agent browser checks:** by the main agent, on a copy of the built and pruned `dist` outside the repository, with the real tracked list and seeded invented prices, at 1080 by 900 and 600 by 900 px. The server sends each file whole. Never follow a trade link.
1. `uj-11` -- pick a Jewel Type and an Archetype, read the first rows, check the address of a link.
2. `uj-12` -- pick two modifiers in Synergy, open the pair, change the order.
3. `uj-13` -- open Jackpots, read the first rows, open a row with a low lift, turn on scarce rows, open one.
4. `jackpot-states` -- states 55, 62 and 63, the mixed set, the limit of 20 rows.
5. `mode-switch` -- both ways, address and no console error.
6. `isolation` -- `/` requests no `rare-jewels` path, and the entry script holds no `rare-jewel-3mod` and no `rare-jewel-4mod`.
7. `crafting-bases` -- list, Pick-up Filter and Settings Line, with the frozen label, without it, and after the first new price.
8. `glance` -- no cut warning, no overlap, readable at both sizes.
