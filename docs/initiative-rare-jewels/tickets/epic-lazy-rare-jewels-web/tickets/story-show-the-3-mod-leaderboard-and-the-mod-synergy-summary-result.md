---
title: 'Show the 3-Mod Leaderboard and the Mod-Synergy Summary'
type: feature
ticket: '2'
created: '2026-12-31'
status: built
baseline_revision: '21d78e99423c528923dc436d08dbc7fc58baab1a'
route: full
route_source: auto
risk: medium
review: 'thorough'
review_source: 'auto'
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, impeccable-design-review, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: true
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
deferred:
  - summary: >-
      Ten open words and controls of the Leaderboard and Synergy views wait for UX.
    evidence: |-
      The entry of story 5.2 in docs/stories/deferred-work.md lists them.
    severity: low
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
- INV-15: Every existing Crafting Bases test shall pass unchanged, except the revision pin and the last line of the bundle test.

## Implementation Notes

**Exception to the Never line: `packages/core/package.json` gets `"sideEffects": false`.** The coordinator approved this one line, and nothing else in `core`. Without it, `crafting-bases-bundle.test.ts` fails, because the bundler keeps `core/src/rare-jewels/` in the entry script. With it, the test passes. The checks:

- *Load effects.* All 35 non-test modules of `core` were parsed. None has a bare import, a top-level statement with an effect, a registration or a prototype change. Six top-level initialisers call something (`Math.max`, `new Set`, three `new WeakMap`, `memoByPool()`), and each only creates a value of its own module. The only package that `core` imports is `@poe/contracts`, which has the flag already.
- *Entry script.* Measured on unminified builds of master `e04d49c` and this branch. The flag itself changes one thing: the unused constant `INITIAL_SCHEMA_VERSION` becomes its literal. The other differences are the optional parameters (`max`, `key`, `items`, `opens`), the two placements of the mark's hover words, and the export names that the lazy chunk uses. No rare-jewels code is in it. Minified, it grows from 640.11 kB to 640.58 kB, and the lazy chunk from 5.38 kB to 26.26 kB.
- *Other bundled consumer.* `packages/advisor` bundles before and after. Its only difference is the same constant. Its 392 tests pass.

**Shared files that got an optional parameter:** `threshold/threshold-storage.ts` (`max`, and a slot of key and upper end), `threshold/PayoutThreshold.tsx` (`max`), `list/FooterLegend.tsx` (`items`), `list/row/MarkSlot.tsx` (`opens`). `list/expansion/ExpansionLine.tsx` exports `TradeLinkCell`, `PriceCell` and `TrustCell`.

**Guard breaks.** The pruned exclusion of the group was tested through a fixture that turned active, because `core` owns it. The runs, on 2026-12-31:

- *Main agent, before the PR: 8 breaks, all caught.* The rule under a closed pair, the tone of an absent figure, `All`, the threshold in state 55, `any` for modifiers, the name of the trade link, the first five ranks, the mono register.
- *Extra review of PR #324: 75 breaks, 52 caught.* Caught: `LB rough mark of price shown for wrong trust: none`, `price reads sampleSize`, `link: own league as active`, `link: wrong label triple`, `link: absent id gives link`, `unpriced: drop noListings`, `unpriced: drop unresolvable`, `unpriced: order swapped`, `unpriced trust: first item only`, `archetypes: first tag only`, `list limit slice +1`, `state53 priced <= 1`, `state54 notYet > 1`, `state54 active minus priced`, `state54 shows notYetSearched as active`, `hasRow > 1`, `state55 order before 53`, `best reads median`, `median reads max`, `absent figure pricedCount<=1`, `hit rate zero treated absent`, `tone zero treated absent`, `completion trust: of first`, `completions: first two only`, `open: toggles only one pair`, `toneOf always strong`, `top rank off by one`, `top rank off by one up`, `split words swapped`, `modifier options include inactive`, `modifier options ignore type`, `type change keeps archetypes`, `type change keeps modifiers`, `type change clears modifiers`, `range max 2.5`, `write to crafting key`, `read crafting key`, `read bound >=`, `read ignores max`, `clamp default max 2`, `write clamps to default`, `control default max 2`, `typed clamp ignores max`, `slider max default`, `input max default`, `view passes no max`, `core threshold off (0)`, `synergy order ignored`, `now = epoch far (never old)`, `footer default rare`, `cut >=`, `type label row swapped heading`.
- *The 23 that no test noticed, and one new break, run again after new tests.* Each row names the test that fails now. Two breaks change nothing, and the list has one break twice.

| Break | Test that fails |
| --- | --- |
| link: priced rows first only | shows only for a search of the active league, on a row with a price |
| list limit: remaining > 1 | has a control for 21 rows only if a row is hidden |
| list limit: remaining >= 0 | has a control for 20 rows only if a row is hidden |
| hasRow synergy: singles only | shows no state 55 in Synergy above the one pair that two modifiers leave |
| figure zero treated absent | No test. The break changes nothing: the contract refuses a price of 0. |
| completion price dimmed | shows its three best third modifiers with price, mark, word and reason, and closes on a second click |
| open style off | shows its three best third modifiers with price, mark, word and reason, and closes on a second click |
| last row keeps rule | draws a rule under each row but the last |
| slide clamp ignores max | No test. The break changes nothing: the slider itself stops at `max`. |
| mark opens default above | opens the words of a mark to its right by default (DESIGN.md `mark-tooltip.anchor`) |
| picker: any clears both | clears two choices of one picker with any |
| league from dataset | takes the league from the config, not from the dataset (INV-12, INV-21) |
| rowcount singles only | shows no state 55 in Synergy above the one pair that two modifiers leave |
| st54 count | counts the priced triples in state 54, not those that wait |
| type change clears archetypes | keeps an Archetype through its own Jewel Type and back |
| mark not on row 1 | stands beside each rough price, the first and the last too // opens its words above the row, off the price |
| mark opens dropped | opens its words above the row, off the price |
| picker text empty | offers a stat without a catalogue text by its id |
| small price | prints a price that rounds to nothing as below 0.01, never as 0.00 |
| small hit rate | prints 1 of 250 without a false 0% or 100% // prints 249 of 250 without a false 0% or 100% |
| synergy rank const | numbers the rows of each list, and offers the order only here |
| order control always | numbers the rows of each list, and offers the order only here |
| qualifies label | numbers the rows of each list, and offers the order only here |
| hit rate 100% with a miss | prints 249 of 250 without a false 0% or 100% |

**Found in the first browser pass and fixed:** the hover words of a Leaderboard mark covered its price, so they open above the row. A long third modifier ran 53px out of its line at the 1000px minimum, because `ExpansionLine` does not wrap and keeps room for odds and a link. The completions got their own line, which wraps. The label `Jewel Type` touched `Modifiers`, so the column is 80px.

## Plan Change Log

## Review Triage Log

### 2026-12-31 — Review pass
- verdicts: 39 findings — high 0, medium 16, low 20, false 3, maybe-false 0
- order of the lenses: blind-hunter 13, edge-case-hunter 5, verification-gap 5, intent-alignment 7, deferred-ledger-audit 0, impeccable-design-review 7, ocr-delegate 2
- the main agent applied the patches itself, and did not continue the implementation subagent
- findings:
  - `[medium]` `[patch]` Ledger: the story 4.3 entry lost its `retry_when` — the merge of master moved the last line of the story 4.3 entry. The line is back, and the new entry has its own.
  - `[medium]` `[patch]` A closed pair keeps a bright rule — React clears a lone `borderBottomColor` to the text colour. The open style now sets the shorthand. A test compares the rule before and after.
  - `[low]` `[defer]` Three chosen modifiers always empty Synergy — true, and it follows from AD-49 and PA-6, which `core` implements. added to the UX note in `deferred-work.md`.
  - `[low]` `[defer]` The picker accepts a choice that can match nothing — true. State 55 says so. added to the UX note in `deferred-work.md`.
  - `[low]` `[defer]` The modifier list is long and has no search — 105 options in two columns, seen in the browser. added to the UX note in `deferred-work.md`.
  - `[medium]` `[patch]` The hover text of cut modifiers loses its colours — `chase-cell.cutHover` states them. `CutText` takes a node, and the modifiers pass `CombinationText`.
  - `[low]` `[defer]` `opens="above"` is not in DESIGN.md — the place to the right covers the price. added to the UX note in `deferred-work.md`.
  - `[low]` `[defer]` State 55 stands above a group that matches — the plan chose this, because the sentence names a price. added to the UX note in `deferred-work.md`.
  - `[low]` `[patch]` A comment credits `core` with the order of the no-price group — `core` orders each of three lists, and the page prints them one after the other. The comment says so now.
  - `[low]` `[reject]` `BoundedList` repeats a part of `RankedList` — the strings and the row count are shared. A shared shell needs a change to Crafting Bases, which this story avoids. `Set.prototype.union` is in every current browser.
  - `[low]` `[defer]` A change of view closes open rows and grown lists — true. added to the UX note in `deferred-work.md`.
  - `[low]` `[reject]` Footer strings are copied — the two footers have different items by requirement, and tests pin the words of both.
  - `[low]` `[patch]` The filter test of an open pair does not cover a pair that stays — a test now changes the threshold with the pair open.
  - `[medium]` `[patch]` A closed pair keeps a bright rule — React clears a lone `borderBottomColor` to the text colour. The open style now sets the shorthand. A test compares the rule before and after.
  - `[low]` `[patch]` 199 of 200 prints as 100% — it can happen: the largest anchor of the fixture has 225 prices. Rejected at first. After the extra review of PR #324, the rate stops at 99% while one triple fails.
  - `[medium]` `[patch]` Ledger: the story 4.3 entry lost its `retry_when` — the merge of master moved the last line of the story 4.3 entry. The line is back, and the new entry has its own.
  - `[medium]` `[patch]` Ledger: the entry was not appended — the merge of master moved the last line of the story 4.3 entry. The line is back, and the new entry has its own.
  - `[low]` `[reject]` The bundle test changed too, and the acceptance text does not say so — the Code Map states that one line. It is a fact about the plan, not a defect in the code.
  - `[medium]` `[patch]` No test goes back to `All` — a test does now.
  - `[medium]` `[patch]` State 55 is tested only at the default threshold — a test now sets 2.00.
  - `[medium]` `[patch]` The name of the trade link has no test — a test does now.
  - `[medium]` `[patch]` `any` is tested for one picker — the test runs for both, and checks that the other choice stays.
  - `[medium]` `[patch]` Ledger: the story 4.3 entry lost its `retry_when` — the merge of master moved the last line of the story 4.3 entry. The line is back, and the new entry has its own.
  - `[false]` `[reject]` The Leaderboard shows the words of a mark only on hover — a Crafting Bases row does the same, and the story asks for its words.
  - `[false]` `[reject]` The tests use two rough prices, and none is "unreliable" — unreliable is the reason of a rough mark. An old and a thin price are its two causes.
  - `[low]` `[reject]` `best` and the median can rest on a rough price without a mark — true, but `core` returns no trust for them, and no requirement asks for one. It is now an entry in `deferred-work.md`.
  - `[low]` `[defer]` State 55 differs between the views — same as the row above. added to the UX note in `deferred-work.md`.
  - `[low]` `[reject]` Files outside the list of the story changed — each is in *Implementation Notes*.
  - `[medium]` `[patch]` Ledger: the story 4.3 entry lost its `retry_when` — the merge of master moved the last line of the story 4.3 entry. The line is back, and the new entry has its own.
  - `[false]` `[reject]` No browser evidence — the check ran after this review. See below.
  - `[medium]` `[patch]` The hover text of cut modifiers loses its colours — as above.
  - `[low]` `[patch]` Labels and headings use `text-secondary` — `column-header.color` is `text-tertiary`. Changed in three places.
  - `[medium]` `[patch]` A missing Synergy figure looks as strong as a real one — it is `text-tertiary` now, with a test.
  - `[low]` `[patch]` Ranks 1 to 5 have no emphasis — they have it now, with a test.
  - `[low]` `[patch]` A raw stat id is not in the mono register — it is now, in rows, third modifiers and the picker.
  - `[low]` `[defer]` `opens="above"` is not in DESIGN.md — as above. added to the UX note in `deferred-work.md`.
  - `[low]` `[defer]` A picker button cuts its names — two UX rules conflict at 1000px. added to the UX note in `deferred-work.md`.
  - `[medium]` `[patch]` A closed pair keeps a bright rule — React clears a lone `borderBottomColor` to the text colour. The open style now sets the shorthand. A test compares the rule before and after.
  - `[medium]` `[patch]` Ledger: the story 4.3 entry lost its `retry_when` — the merge of master moved the last line of the story 4.3 entry. The line is back, and the new entry has its own.

## Design Notes

**States.** 53: `counts.priced === 0`. 55: not 53, and the open view has no row. 54: `counts.notYetSearched > 0`. In the Leaderboard, "no row" means no priced row, because the statement names a price; the no-price group still shows below it. In Synergy it means both lists are empty: an anchor that none qualifies stays a row. One statement at most, in the order 53, 55, 54.

**Pickers.** A header button prints `Archetype` or `Modifiers`, then `any` or the names, then ▾. Both buttons have one fixed width, so nothing moves; a cut name list shows in full on hover. The button opens one panel in place under the header, as the sync report opens, and brings it into view; the page scrolls, not the panel. One panel is open at a time. It holds `any`, which clears the choice, and native checkboxes in columns. Archetypes come from the tracked file and modifiers from the active triples, both limited to the chosen Jewel Type; under `All`, Archetypes stand under their type. A new Jewel Type drops the choices that this type does not have, because they can match nothing.

**Leaderboard row.** `{spacing.row-height}`, not clickable, no hover tone. Columns: 32 · 80 · 1fr · 66 (split, on two lines) · 150 · 96 with the mark slot · 24. Modifiers and Archetypes take two lines at the chase role; a cut cell opens its full text on hover. Column labels: `#`, `Jewel Type`, `Modifiers`, `Archetypes`, `Price (Divine)`.

**No-price row.** Jewel Type, modifiers, split, then mark, word and reason inline, then the link. Groups in the order that `core` returns them: no listings, not yet synced, unresolvable.

**Synergy row.** rank · Jewel Type · modifiers · `median N.NN div` · `N of M qualify (P%)` · `best N.NN div`. The UX table puts the highest price before the hit rate, but the sentence below it and PA-5 put the hit rate directly beside the median. The sentence wins. Headings: `Single modifiers`, `Pairs`. A list with no row shows no heading. Open pairs stay open through a filter change.

**Lists.** `+ Read the remaining N rows` and `− Show only the top 20`. Each list grows alone. A list that falls to 20 rows or fewer closes again.

**Threshold.** Key `poe-cbpc.rareJewels.payoutThreshold`. Default 0.25 and step 0.05 as in Crafting Bases.

**Footer.** `no mark = current price` · rough `unreliable price` · pending `no price yet` · broken `can no longer be priced` · `Prices are live asking prices, not sales.`

**Notes for UX:** the headings, the column labels, the picker mechanics, the drop of choices on a new Jewel Type, and the two readings of the hit-rate place. The review added five more. The entry of story 5.2 in `deferred-work.md` lists all ten.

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

### Agent browser checks (after review)

Session `poe-04d853eba846-52`, finished 2026-12-31 11:29 local time. The code is HEAD `d6ea7de`, clean tree. That commit changed only the sideways position of an open picker. The first checks ran on the code before it, and the slider, 600 by 900, picker and Crafting Bases checks ran again after it. The built and pruned page ran from a copy outside the repository, with the real tracked list (2,982 active triples) and generated prices. The screenshots are in `C:/Users/ilyal/AppData/Roaming/orca/chat-scratch/c3e31474d06c986632fb7c321b5cd77e/rj52/shots/`, `30` to `47`. Those from `01` to `16` show the page before the fixes. No trade link was followed.

| Check | Result |
| --- | --- |
| `uj-11` | Pass. Sapphire and two Archetypes give only Sapphire rows. The link address is `https://www.pathofexile.com/trade2/search/poe2/Conquerors%20of%20Wraeclast/<id>` |
| `uj-12` | Pass. Two modifiers leave one pair, with `5 of 5 qualify (100%)` beside its median. It opens to three third modifiers, one with `rough · priced 4 days ago`. The order control changes the first row |
| `states` | Pass. 53, 54, 55, and both texts of 58 |
| `threshold` | Pass. A typed 2.5 gives 2.00, and a reload keeps it. The slider, dragged past its end, gives 2.00. In Crafting Bases it ends at 3 |
| `limits` | Pass. 20, all, 20 for the Leaderboard (1,479), the no-price group (391), single modifiers (124) and pairs (1,020) |
| `speed` | A filter change takes 21 to 28 ms. A slider step takes 10 to 25 ms, and 109 to 306 ms with all rows shown. The open group takes 11 ms. To show all 1,479 rows takes about 0.6 s, and a filter change back to all of them the same |
| `glance` | Pass. The lowest text contrast is 4.61:1. The gold text of the active segment stands on a see-through fill, and has about 5.2:1 on the mixed colour (calculated). The words of a mark no longer cover the price. 7 of 1,479 modifier cells are cut, and show in full on hover |
| `isolation` | Pass. See below |
| 600 by 900 | Pass. UJ-11, UJ-12 and the limits pass here too. The page scrolls sideways at its minimum of 1000px, as Crafting Bases does. A picker that opens keeps the sideways position. None of 2,195 third modifiers overflows |

**Crafting Bases before and after.** Master `e04d49c` and this branch were built with the same data. With every row open there are 44 rows, 1,125 row and price lines and 921 links. The text, the order, the links, the HTML and the position of each element are identical, and so is the list of requests. None is for a rare-jewels file.

**A fault of the test server.** In some loads one file never arrived and the page stayed on its skeleton, on master (6 of 70) and on this branch (3 of 70). With a server that sends each file whole, 60 of 60 loads were complete. The cause is the streaming test server, not the page.

## Auto Run Result

Status: built

- **Built:** the Leaderboard with its no-price group, the Synergy view with its order and its open pairs, the filters, the mode's own threshold (0 to 2 Divine), states 53, 54, 55 and 58, and the footer.
- **Files:** `packages/web/src/rare-jewels/` holds the views. *Implementation Notes* lists the shared files. `packages/core/package.json` has the approved flag. `EXPERIENCE.md` has the text of the story, as revision 47.
- **Review:** no high finding. The patches, the deferred points and the reason for each rejection are in the triage log.
- **Patched findings:** 16 medium and 6 low rows. Some rows are the same defect from more than one lens.
- **Matrix audit:** each row of the matrix has a test in `rare-jewels/` or `threshold/` that ran and passed.
- **Follow-up review:** recommended, because more than one medium entry was patched. The risk is that no second reader saw the patches to the row styles.
- **Verification:** the mode's 62 tests, the bundle test, typecheck and eslint pass. The implementation subagent reports that it broke each guard of the plan once, and that a test failed each time. The main agent did the same for the eight guards that this review added. The pre-push hook runs `pnpm check`.
- **Residual risks:** `best` and the median can rest on a rough price without a mark. All rows shown at once make a filter change take up to about 0.6 s and a slider step up to about 0.3 s. Both are in `deferred-work.md`. A rank of four digits is 2px wider than its column, inside a gap of 14px.

## Readability follow-up (PR #330)

The points C1 to C4 and the median rule are defaults of the coordinator. The owner did not
confirm them. They settle the first of the residual risks above, and the hit-rate column now
holds its longest text.

- **C1:** `modifierTexts` in `mode-filters.ts` changes the names once, where the mode reads the catalogue.
  `modifier-texts.data.test.ts` proves on the live files that all 106 tracked modifiers get different
  names, and that only the leading value goes.
- **C2:** the modifier list has the field `Find`. The count and `clear choices` are on both filters, because they share one component.
- **C3:** state 61 at three choices, state 62 from four on.
- **C4:** `maxTrust` and `isMedianRough` in `synergy.ts` (AD-49), and one mark slot beside each figure.

**Review of PR #330.** The independent review found 15 points. In the code: three names with `of`
keep their value, the search reads the trade texts, a rough middle price marks the median, and state
62 is new. The other points are tests, words and documents. One stays in `deferred-work.md`, for the PM.

**Guard breaks.** Each was made once, and the tests of its area ran. 63 of 63 fail a
test. Five failed none in a first run, and their tests were added or corrected. The 13 breaks that the
review found are among them.

| Area | Breaks |
|---|---|
| C1 | no strip of `to`, of a bare `#`; strip of `of`, of a middle `#`, of `to` before a second value; no space needed after `to`; no capital; raw catalogue in the mode; `faster` cut too |
| C2, search | any word is enough; case of the query, of the name; words not split; printed names only; trade texts only; a lone value counts as a word; field on the archetypes; query kept over a panel change; query emptied by a choice, by a new Jewel Type; list in the order of the ids; other label |
| C2, list | empty words always, never, without a query; count at 0; no count at 1; `clear choices` always, never |
| C3 | state 61 from 2 on, only from 4 on, in the Leaderboard, before state 53, after state 55; state 62 from 3 on, from 5 on, at 4 only, in Synergy only, before state 53 |
| C4 in `core` | median rough with any rough price, only when all are, by the lower or the upper middle price alone, only when both are, or with no price; a rough price wins at a tie; best takes the trust of another price; no rule for a current price at a tie, last key wins; best of 0 without trust; median of a single never rough |
| C4 on the page | no mark on best; median always marked, marked by the trust of best, with the words of best; words open to the right; the sign for pending; marks on pairs only, on the first row only (both figures) |
