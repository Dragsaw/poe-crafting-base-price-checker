---
title: 'Show the 3-Mod Leaderboard and the Mod-Synergy Summary'
type: feature
ticket: '2'
created: '2026-12-31'
status: in-review
baseline_revision: '21d78e99423c528923dc436d08dbc7fc58baab1a'
route: full
route_source: auto
risk: medium
review: 'thorough'
review_source: 'auto'
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, impeccable-design-review, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - docs/initiative-rare-jewels/tickets/epic-lazy-rare-jewels-web/tickets/story-show-the-3-mod-leaderboard-and-the-mod-synergy-summary.md
  - docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md
  - docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/DESIGN.md
  - packages/web/src/shared/ShowMore.tsx
  - packages/web/src/shared/SegmentedGroup.tsx
  - packages/web/src/shared/money.ts
  - packages/web/src/list/trade-link.ts
  - packages/web/src/list/row/trust-words.ts
  - packages/web/src/threshold/threshold-storage.ts
  - packages/web/src/threshold/PayoutThreshold.tsx
  - packages/web/src/list/row/trust-words.test.ts
  - packages/web/src/rare-jewels/RareJewels.tsx
  - packages/web/src/rare-jewels/rare-jewels.test.tsx
  - packages/web/src/test-support/rare-jewels-server.ts
warnings: [oversized]
deferred: []
---

<intent-contract>

## Intent

**Traces:** E05-REQ-05, E05-REQ-06, E05-REQ-12, OKR-3, INV-8, INV-12, INV-18, INV-19, INV-21

**Problem:** The Rare Jewels mode opens, but shows only its header. The player cannot see a price, a modifier that pays, or a filter.

**Approach:** Give the mode two views, Leaderboard and Synergy, with one set of filters, the no-price group, states 53, 54, 55 and 58, and its own footer. `core` filters, orders and computes. The page prints.

## Boundaries & Constraints

**Always:** INV-8 (a missing price is never zero), INV-12 (active league only), INV-18 (never colour alone), INV-19 (pruned is out), INV-21 (links open the active league). Crafting Bases keeps its DOM, words, requests, threshold range, threshold key and script content. The page computes no median, rate, order or filter of its own. PA-1 to PA-11 are open defaults. The *Rare Jewels mode* sections of the UX documents stay marked provisional.

**Never:** Change `App.tsx`, `frame/`, `packages/core`, `packages/contracts`, `packages/sync`, `packages/advisor`, `ops/`, `data/`, `docs/stories/sprint-status.yaml` or `packages/web/vite.config.ts`. Never read `.env`. Never open the live trade site. No load of `weights.json`. No Jackpots tab, view or string: story 5.3 owns them. No new dependency, no virtual list, no short forms for stat texts. Commit no fixture under `data/`.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E05-REQ-05 | Rows | Priced triples of three jewel types | Rows in the order of `core`: rank, Jewel Type, modifiers with split, Archetypes, price with mark, link | No error expected |
| E05-REQ-05, INV-8, INV-19 | No-price group | Triples in each price state, one pruned | `+ N without a price`, closed. Open: the mark, word and reason of each, no figure, no pruned triple | No error expected |
| E05-REQ-05, INV-21 | Link | `lastSearchLeague` active, another, absent; `lastSearchId` absent | A link only in the first case, also in the no-price group | Empty cell |
| E05-REQ-05, INV-18 | Trust | A price that is old, one that is thin | A visible mark, and `rough` with its reason on hover | No error expected |
| E05-REQ-06 | Order | PRD anchors A and B at 2 Divine | A first with `2 of 40 qualify (5%)` directly beside its median. After `Times it qualifies`, B first | No error expected |
| E05-REQ-06 | State 58 | An anchor with no price; one with none that qualifies | `—` with `no price yet`; `—` with `none qualify` | No error expected |
| E05-REQ-06 | Completions | A click on a pair | Its best third modifiers with price, mark, word and reason. A second click closes it | A pair without one shows state 58 |
| E05-REQ-06 | Two types | One modifier on two types, filter `All` | Two rows, each with its Jewel Type | No error expected |
| E05-REQ-12 | Filters | Two Archetypes and two modifiers | Any Archetype, both modifiers, in both views, at once | No error expected |
| E05-REQ-12, INV-15 | Own threshold | A new value, a reload, then Crafting Bases | The mode keeps its value. The Crafting Bases value does not change | A storage that throws gives the default |
| E05-REQ-12 | Upper end | Slider at its end; a typed `2.5` and a blur | `2.00`, and the views use 2 Divine | Clamp |
| E05-REQ-12 | Stored value | `2`, `2.5`, `abc` | 2.00, then the default twice | Default |
| E05-REQ-12, INV-15 | Crafting Bases control | Stored `3` | 3.00, slider ends at 3 | No error expected |
| E05-REQ-12, INV-12 | State 53 | Every price from another league | `No triple has a price from <league> yet.`, and the group holds every triple | No error expected |
| E05-REQ-12 | State 54 | Some priced, some not searched | `N of M triples have a price from <league> so far.` N and M ignore the filters | No error expected |
| E05-REQ-12 | State 55 | Filters with no match, also while state 54 holds | `Nothing matches these filters at N.NN div.` | No error expected |
| E05-REQ-12 | Narrow filter | Only triples without a price match, during and after the first pass | Never state 53 | No error expected |
| E05-REQ-12 | Complete pass | Some `no-listings`, one `unresolvable` | No statement | No error expected |
| E05-REQ-12 | Unknown stat | No catalogue text | The stat id, no crash | Fallback |
| E05-REQ-12, INV-15 | Footers | The mode, then Crafting Bases | Trust marks and the asking-price sentence only. Then the present items | No error expected |
| E05-REQ-12 | Row limit | 45 rows, in each list and in the no-price group | 20, then all after the control, then 20 again | No error expected |

</intent-contract>

## Code Map

Paths are in `packages/web/src/` unless they start with another root folder.

- `rare-jewels/RareJewels.tsx` -- `ReadyFrame` is the seam. State 52 keeps its present frame: no filter, tab or footer. `now` is read once per load.
- `@poe/core` exports `rankRareJewels`, `summariseModSynergy`, `RareJewelInput`, `RareJewelFilter`, the row types. `counts` is read before the filters.
- `@poe/contracts` exports the tracked file types and `rareJewelCanonicalKey`.
- `frame/HeaderBar.tsx` -- use as it is. Its slots `recipe`, `level` and `threshold` make the controls row; an empty one reserves its width, so fill all three: Jewel Type, the two picker buttons, the threshold. Inner width is 952px at the 1000px minimum.
- `list/combination-text.ts` `statTexts` -- stat id to catalogue text.
- `list/row/MarkSlot.tsx` -- mark with its hover words, for a row. `list/row/trust-words.ts` `lineTrustParts` and `list/row/TrustWords.tsx` -- inline words.
- `list/expansion/ExpansionLine.tsx` -- `ExpansionLine` fits a completion (`odds` and `tradeHref` undefined, `verbatim: false`). `TradeLinkCell` is private: export it.
- `list/RankedList.tsx` -- `expandCopy`, `COLLAPSE_COPY`, `TOP_ROWS`, and the look of the control. `list/RankedRow.tsx` `ChaseCell` -- a cut cell opens its full text on hover. `list/list.css` `fg-row` -- hover tone, only for a row that opens.
- `list/format.ts` `shareText` -- whole percent, with `< 1%`.
- `list/FooterLegend.tsx`, `threshold/PayoutThreshold.tsx`, `threshold/threshold-storage.ts` -- each needs optional parameters. The threshold end is used in the slider, the input and both clamps; the storage key is also fixed today.
- `shared/time.ts`, `shared/text.ts`, `shared/StatementLine.tsx`, `theme/tokens.ts` -- reuse.
- `test/pages-build/crafting-bases-bundle.test.ts` -- its last line lists the packages with rare-jewels code in a lazy chunk. It becomes `contracts`, `core`, `web`. Change no other line.
- `mode/page-router.test.tsx` uses `[data-page-tail]` to recognise Crafting Bases. Do not use that attribute in the mode.
- `packages/core/src/rare-jewels/synergy.test.ts` -- has a fixture shape for the PRD anchors A and B.

## Tasks & Acceptance

**Execution:**
- [x] `rare-jewels/`, `test/pages-build/crafting-bases-bundle.test.ts` -- tracer: call `rankRareJewels` in the mode, print plain rows, run the bundle test -- isolation is the first risk
- [x] `threshold/threshold-storage.ts`, `threshold/PayoutThreshold.tsx` and their tests -- optional upper end and storage key, defaults as today
- [x] `list/FooterLegend.tsx`, `list/expansion/ExpansionLine.tsx` -- optional items; export of `TradeLinkCell`
- [x] `rare-jewels/` -- filter state, pickers, tabs, statement, Leaderboard, no-price group, Synergy, footer items
- [x] `rare-jewels/*.test.tsx` -- one test or more for each matrix row. In `rare-jewels.test.tsx`, the ready tests that expect no control and no statement change, because this story adds them. The pending and state 52 tests stay
- [x] `EXPERIENCE.md`, `list/row/trust-words.test.ts` -- the text of the story at the end of item 12, revision 47 and its pin
- [x] `docs/stories/deferred-work.md` -- one appended entry: the `[NOTE FOR UX]` points of *Design Notes*

**Acceptance Criteria:**
- E05-REQ-12: WHEN the player changes the view, the filters shall keep their values.
- E05-REQ-12: WHEN the page reloads, every control except the threshold and the mode shall start over: `Leaderboard`, `Median price`, `All`, `any`, `any`.
- E05-REQ-05: The mode shall print no text that says EV, craft cost or expected value.
- INV-15: Every existing Crafting Bases test shall pass unchanged, except the revision pin.

## Implementation Notes

**Exception to the Never line: `packages/core/package.json` gets `"sideEffects": false`.** The coordinator approved this one line, and nothing else in `core`. Without it, `crafting-bases-bundle.test.ts` fails, because the bundler keeps `core/src/rare-jewels/` in the entry script. With it, the test passes. The checks:

- *Load effects.* All 35 non-test modules of `core` were parsed. None has a bare import, a top-level statement with an effect, a registration or a prototype change. Six top-level initialisers call something (`Math.max`, `new Set`, three `new WeakMap`, `memoByPool()`), and each only creates a value of its own module. The only package that `core` imports is `@poe/contracts`, which has the flag already.
- *Entry script.* The flag alone, on the baseline, changes one thing: the unused constant `INITIAL_SCHEMA_VERSION` becomes its literal (640,095 to 640,094 bytes minified). The whole story takes the entry script from 640,095 to 640,464 bytes. The rest of that difference is the optional parameters below. The lazy chunk grows from 5,386 to 25,504 bytes.
- *Other bundled consumer.* `packages/advisor` bundles before and after. Its only difference is the same constant.

**Shared files that got an optional parameter:** `threshold/threshold-storage.ts` (`max`, and a slot of key and upper end), `threshold/PayoutThreshold.tsx` (`max`), `list/FooterLegend.tsx` (`items`), `list/row/MarkSlot.tsx` (`opens`). `list/expansion/ExpansionLine.tsx` exports `TradeLinkCell`, `PriceCell` and `TrustCell`.

**Guards:** each guard of *Verification* was broken once and gave a failing test. The pruned exclusion of the group was tested through a fixture that turned active, because `core` owns it.

**Found in the first browser pass and fixed:** the hover words of a Leaderboard mark covered its price, so they open above the row. A long third modifier ran 53px out of its line at the 1000px minimum, because `ExpansionLine` does not wrap and keeps room for odds and a link. The completions got their own line, which wraps. The label `Jewel Type` touched `Modifiers`, so the column is 80px.

## Plan Change Log

## Review Triage Log

## Design Notes

**States.** 53: `counts.priced === 0`. 55: not 53, and the open view has no row. 54: `counts.notYetSearched > 0`. In the Leaderboard, "no row" means no priced row, because the statement names a price; the no-price group still shows below it. In Synergy it means both lists are empty: an anchor that none qualifies stays a row. One statement at most, in the order 53, 55, 54.

**Pickers.** A header button prints `Archetype` or `Modifiers`, then `any` or the names, then ▾. Both buttons have one fixed width, so nothing moves; a cut name list shows in full on hover. The button opens one panel in place under the header, as the sync report opens, and brings it into view; the page scrolls, not the panel. One panel is open at a time. It holds `any`, which clears the choice, and native checkboxes in columns. Archetypes come from the tracked file and modifiers from the active triples, both limited to the chosen Jewel Type; under `All`, Archetypes stand under their type. A new Jewel Type drops the choices that this type does not have, because they can match nothing.

**Leaderboard row.** `{spacing.row-height}`, not clickable, no hover tone. Columns: 32 · 72 · 1fr · 66 (split, on two lines) · 150 · 96 with the mark slot · 24. Modifiers and Archetypes take two lines at the chase role; a cut cell opens its full text on hover. Column labels: `#`, `Jewel Type`, `Modifiers`, `Archetypes`, `Price (Divine)`.

**No-price row.** Jewel Type, modifiers, split, then mark, word and reason inline, then the link. Groups in the order that `core` returns them: no listings, not yet synced, unresolvable.

**Synergy row.** rank · Jewel Type · modifiers · `median N.NN div` · `N of M qualify (P%)` · `best N.NN div`. The UX table puts the highest price before the hit rate, but the sentence below it and PA-5 put the hit rate directly beside the median. The sentence wins. Headings: `Single modifiers`, `Pairs`. A list with no row shows no heading. Open pairs stay open through a filter change.

**Lists.** `+ Read the remaining N rows` and `− Show only the top 20`. Each list grows alone. A list that falls to 20 rows or fewer closes again.

**Threshold.** Key `poe-cbpc.rareJewels.payoutThreshold`. Default 0.25 and step 0.05 as in Crafting Bases.

**Footer.** `no mark = current price` · rough `unreliable price` · pending `no price yet` · broken `can no longer be priced` · `Prices are live asking prices, not sales.`

**Notes for UX:** the headings, the column labels, the picker mechanics, the drop of choices on a new Jewel Type, and the two readings of the hit-rate place.

## Verification

**Commands:**
- `pnpm exec vitest run --project web rare-jewels threshold trust-words page-chrome page-router lazy-mode` -- expected: all pass
- `pnpm exec vitest run --project root crafting-bases-bundle directory-structure` -- expected: all pass
- `pnpm typecheck`, and `pnpm exec eslint` on the changed files -- expected: no error
- `pnpm check` -- expected: every step passes. The main agent runs it through the pre-push hook only, because the computer is busy

**Guards to break once, each with a failing test:** the link rule in both lists, the upper end in the slider, the input and the stored value, the own storage key, the order of the states, the filter in each view, the row limit, the stat-id fallback, state 58, the pruned exclusion, the own footer items.

**Agent browser checks:** By the main agent, on a copy of the built and pruned `dist` outside the repository, with the real tracked list (2,982 active triples) and a generated dataset, at 1080 by 900 and 600 by 900 px. Never follow a trade link.
1. `uj-11` -- pick a Jewel Type and an Archetype, read the first rows, check the address of a link.
2. `uj-12` -- pick two modifiers in Synergy, open the pair, read its third modifiers and hit rate, change the order.
3. `states` -- 53, 54, 55 and 58, each on screen.
4. `threshold` -- 0 to 2, typed and dragged, a reload, then Crafting Bases with its own value and its end of 3.
5. `limits` -- each list and the no-price group: 20 rows, all, 20.
6. `speed` -- time a filter change, a slider step, the full list and the open group at 2,982 triples.
7. `glance` -- rough and old prices are easy to see, and text contrast is at least 4.5:1.
8. `isolation` -- `/` requests no rare-jewels file, and Crafting Bases looks as before.
