---
title: 'Show inferred jackpots and check both modes on the built page'
type: feature
ticket: '3'
created: '2026-12-31'
status: built
baseline_revision: '0cddb2d43feb9ec494a407cd9a188e813bdec62f'
route: full
route_source: auto
risk: medium
review: 'thorough'
review_source: 'auto'
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, impeccable-design-review, ocr-delegate]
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
deferred:
  - summary: >-
      UX confirms the choices of the Jackpots view that the owner did not make.
    evidence: |-
      The entry [NOTE FOR UX] of story 5.3 in docs/stories/deferred-work.md lists ten points: the strings of states 63 and 64,
      the place of the scarce string, the scarce rows after all full rows, no column labels, no headings in an open row,
      state 55 when only the scarce control hides the sets, `1 of 4 prices are`, two gaps in DESIGN.md, and the word `score`.
    location: >-
      packages/web/src/rare-jewels/Jackpots.tsx
    severity: low
  - summary: >-
      Count the rows with a lift below 0.5 and with the rough mark on published prices.
    evidence: |-
      Only invented prices exist now. The entry [OWNER DECISION] of story 5.3 in docs/stories/deferred-work.md has the numbers.
    location: >-
      packages/web/src/rare-jewels/Jackpots.tsx
    severity: low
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
- [x] `packages/web/src/rare-jewels/row-cells.tsx`, `opening-row.tsx` (new) -- move the shared parts of Synergy and Leaderboard there, with no change on screen -- the third view needs them, and a copy fails the duplicate check.
- [x] `packages/web/src/rare-jewels/mode-copy.ts` -- add the strings and states 62 and 63.
- [x] `packages/web/src/rare-jewels/Jackpots.tsx` (new) -- the rows, the open row, the statement lines.
- [x] `packages/web/src/rare-jewels/ModeViews.tsx` -- the tab, the scarce control in the view bar, and the three places of the Code Map.
- [x] `docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md`, `.memlog.md` beside it, `packages/web/src/list/row/trust-words.test.ts` -- the five changes of the story word for word, states 62 and 63 with their strings, revision 50 and its pin.
- [x] `packages/web/src/rare-jewels/jackpots.test.tsx`, `jackpot-rows.test.tsx` (new), `mode-states.test.tsx` -- each matrix row, and the words against EXPERIENCE.md.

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
- **The word `worth`:** the lift warning of the story broke the rule of *Voice and Tone* that keeps `worth` for the threshold. The review of PR #331 replaced the words, so the rule has no exception.
- **Shared line of an open row:** the name cell has 4px above and below, so only a name that wraps makes its line higher. No name in Synergy wraps.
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
| State 62 points to Jackpots at five modifiers too | `shows state 62 in both views from the fourth chosen modifier on` |
| State 63 also with a chosen Jewel Type | `gives way to state 55 when the Jewel Type hides a complete set` |
| Jackpot statement without rows | `does not show above an empty list` |

## Plan Change Log

## Review Triage Log

### 2026-12-31 — Review pass

- verdicts: 36 findings — high 0, medium 5, low 24, false 7, maybe-false 0
- order of the lenses: blind-hunter 14, edge-case-hunter 5, verification-gap 1, intent-alignment 9, deferred-ledger-audit 1, impeccable-design-review 4, ocr-delegate 2
- findings:
  - `[medium]` `[patch]` The lines of an open row lost height — the minimum was computed for another box model, so lines were about 25px high, in Synergy too. The minimum is now 32px, measured in the browser.
  - `[low]` `[patch]` The memlog holds one entry twice — merge residue. The old entry is gone.
  - `[low]` `[patch]` A memlog note stands in the wrong entry — merge residue. The note is in the entry of revision 50.
  - `[low]` `[defer]` State 55 shows when only the scarce control hides the sets — true. Point 6 of the UX note in `deferred-work.md`.
  - `[low]` `[reject]` State 63 ends with the first pass, also when no set is complete — unlikely after a full pass, and the coordinator asked only for the first pass.
  - `[false]` `[reject]` State 63 is wrong while the scarce control is on — it shows only when no row exists under the same control, so no set has four usable prices then either.
  - `[low]` `[patch]` State 62 points to Jackpots at five modifiers — no set holds five. The pointer now shows only at four, with a test.
  - `[low]` `[defer]` `1 of 4 prices are` is not good English — the story gives the string. Point 7 of the UX note.
  - `[low]` `[patch]` The width of the figures is a sum made by hand — it is now computed from the columns.
  - `[low]` `[reject]` A second inference runs on a filter change — about 30 ms, and only when the first gives no row.
  - `[low]` `[defer]` `DESIGN.md` does not describe the view — UX owns it. Point 8 of the UX note.
  - `[false]` `[reject]` The ledger leaves out PA-10 and PA-11 — the PRD records them as open assumptions, and the owner entry names PA-10.
  - `[low]` `[reject]` The test of the strings is weaker than one test for each string — the rendered strings also have their own tests.
  - `[low]` `[reject]` Two statement lines can stand above the list — each says a different thing, and the coordinator asked for the second.
  - `[medium]` `[patch]` The lines of an open row lost height — same defect as the first row.
  - `[low]` `[defer]` State 55 when only the scarce control hides the sets — as above.
  - `[low]` `[patch]` State 62 at five modifiers — as above.
  - `[low]` `[patch]` The memlog holds one entry twice — as above.
  - `[low]` `[patch]` The plan says that Synergy keeps its height, and it did not — the fix of the height makes the sentence true.
  - `[medium]` `[patch]` No test holds state 63 against a chosen Jewel Type — test added, and its guard broken once.
  - `[false]` `[reject]` The scarce string is not beside `inferred 3/4` — a correction with its reason in *Implementation Notes*. The warning is still in full.
  - `[false]` `[reject]` Files of story 5.2 changed — the shared parts moved. The story forbids a change of the views, not of the files.
  - `[false]` `[reject]` Files outside the list of the story changed — the memlog and the ledger are the owners of these notes.
  - `[low]` `[defer]` State 55 when all searches are done and only scarce sets exist — as above.
  - `[false]` `[reject]` State 63 with the scarce control on — as above.
  - `[low]` `[reject]` The test that forbids `jackpot` skips the view control — the tab holds the word. The rest of the frame is still tested.
  - `[low]` `[patch]` The memlog has an old entry of revision 49 — as above.
  - `[low]` `[reject]` The contract calls the states 62 and 63 — the notes give the new numbers, and the contract stays as written.
  - `[false]` `[reject]` The counts come from invented prices — the text says so, and the owner entry asks for a new count.
  - `[low]` `[patch]` The count on published prices has no ledger entry — entry added.
  - `[medium]` `[patch]` The lines of an open row lost height — same defect as the first row.
  - `[low]` `[patch]` The mark that joins the names has the wrong colour in the open row — fixed.
  - `[low]` `[reject]` The lines of an open row have no space at the right — the ↗ stands at the row edge, as in the Leaderboard. A change would also move Synergy.
  - `[low]` `[patch]` The memlog holds one entry twice — as above.
  - `[medium]` `[patch]` The lines of an open row lost height — same defect as the first row.
  - `[low]` `[patch]` The memlog holds one entry twice — as above.

## Design Notes

**Closed row.** Grid of `rowStyle`: 32 · 80 · 1fr · figures. The figures are 134 (score, then the mark slot) · 116 (coherence) · 80 (inferred), all from `FIGURE_WIDTHS`. Modifiers in two lines with `CutText`, prefixes before suffixes. The row opens on a click, as a Synergy pair does. A scarce row prints its warning on a second line under the figures, in one line and never clamped. Colour `text-secondary`, no badge.

**Mark.** Take the constituents with `price.state === 'priced'`. If none has a verdict other than `current`, no mark. Else the worst verdict, with the reason `N of <coverage> prices are old or thin`, N being the count of rough ones. It opens above.

**Open row.** Four triple lines: three modifiers · price · trust · ↗, on `minmax(0, 1fr) 90px 270px 24px`; names wrap. Then, after a small gap, four lift lines on the same grid: modifier name · lift text from the price column to the end. So the lift stands beside its own modifier name, never beside a triple. On a scarce row one line `no lift: one triple has no listing` replaces them. The lift compares the typical price (geometric mean) of the three triples with the modifier to the price of the one without it. The warning words and their lift are in `trust-rough`. The test is `lift < 0.5` on the value of `core`. Ratios print with two decimals, and `< 0.01` below that, as each figure of the page does.

**Scarce control.** A native checkbox with its label, in the look of a picker option, at the right end of the view bar, where Synergy has its order. Its state lives in `ModeViews`, so it survives a change of view, not a reload.

**Statement lines.** The jackpot statement shows above the rows while there are rows, with `data-list-statement="inferred"`. State 64 shows from three chosen modifiers on, also with no row, with `data-list-statement="chosen-modifiers"`: `Shows the sets that hold all N chosen modifiers. A set has two prefixes and two suffixes.` With five, or with three prefixes, that explains the empty list.

**State 63.** Only in Jackpots, when `counts.notYetSearched > 0` and `inferFourModJackpots` finds no row with the same scarce choice, no filter and a threshold of 0. It shows in place of 55: `N of M triples have a price from <league> so far. No set has four usable prices yet.` "Usable" covers a price of almost 0, which `core` hides. Example: 300 of 2,982 triples priced gives a set a chance of about 1 in 10,000, so 3,628 sets give no row at first. Compute the second call only when the first gives no row. The order is 53, 62, 61, 63, 55, 54.

**Not in the story, defaults of this build:** states 63 and 64, asked for by the coordinator. The owner did not confirm them.

## Verification

**Commands:**
- `pnpm exec vitest run --project web rare-jewels trust-words` -- expected: all pass
- `pnpm exec vitest run --project root crafting-bases-bundle directory-structure` -- expected: all pass
- `pnpm typecheck`, and `pnpm exec eslint` on the changed files -- expected: no error
- `pnpm check` -- by the main agent through the pre-push hook only, because the computer is busy. An implementing subagent runs only the narrow commands above, and never a server, a browser or `.env`.

**Guards to break once, each with a failing test (record the test name):** the lift compared after rounding · `<=` for `<` at 0.5 · the warning on the first modifier only, and on the last only · the worst mark from the first triple only · the worst mark from the `pending` triple · scarce on by default · `N of 4` on a `3/4` row · a link with no `lastSearchId` · a link with another league · the scarce string on the open row only · lift lines in reverse order · state 63 without the first-pass test, and without its no-filter call · state 64 from two modifiers, and from four · statement without rows.

**Agent browser checks:** by the main agent, on a copy of the built and pruned `dist` outside the repository, with the real tracked list and seeded invented prices, at 1080 by 900 and 600 by 900 px. The server sends each file whole. Never follow a trade link.
1. `uj-11` -- pick a Jewel Type and an Archetype, read the first rows, check the address of a link.
2. `uj-12` -- pick two modifiers in Synergy, open the pair, change the order.
3. `uj-13` -- open Jackpots, read the first rows, open a row with a low lift, turn on scarce rows, open one.
4. `jackpot-states` -- states 55 and 62 to 64, the mixed set, the limit of 20 rows.
5. `mode-switch` -- both ways, address and no console error.
6. `isolation` -- `/` requests no `rare-jewels` path, and the entry script holds no `rare-jewel-3mod` and no `rare-jewel-4mod`.
7. `crafting-bases` -- list, Pick-up Filter and Settings Line, with the frozen label, without it, and after the first new price.
8. `glance` -- no cut warning, no overlap, readable at both sizes.

### Agent browser checks (before the review of PR #331)

Sessions `poe-e8eb84d0f179` (1080 by 900) and `poe-e8eb84d0f179-b` (600 by 900), 2026-12-31, 14:18 to 14:22 local time. The code is HEAD `2bd5c5a8b2f557831f87a2cc7e7e30a241d2e70f`, clean tree. The later merge of master brought only `ops/pi/` and `test/pi-tick/`. The built and pruned page ran from copies outside the repository, with the real tracked list (2,982 active triples) and seeded invented prices (2,581 priced, 15% old or thin). The server sent each file whole. No trade link was followed.

The screenshots are in `C:/Users/ilyal/AppData/Roaming/orca/chat-scratch/8fe8308b1ad3f9b52bd916a510a47007/rj53/shots/`, one for each size, as `<name>-1080.png` and `<name>-600.png`: `cb-full`, `cb-before`, `cb-frozen`, `cb-first-price`, each also with `-filter` before the size, `uj11-leaderboard`, `uj11-picker`, `uj11-filtered`, `uj12-picker`, `uj12-pair`, `uj13-jackpots`, `uj13-open`, `uj13-mark`, `uj13-scarce`, `state55`, `state62`, `state63`, `state64`, `frozen-jackpots`. The main agent looked at each one. `01` to `04` and `debug-600` are older.

| Check | Result, the same at both sizes |
| --- | --- |
| `uj-11` | Pass. Sapphire and one Archetype give only Sapphire rows. The link address is `https://www.pathofexile.com/trade2/search/poe2/Conquerors%20of%20Wraeclast/<id>` |
| `uj-12` | Pass. Two modifiers leave one pair, `3 of 3 qualify (100%)`. It opens to three third modifiers, on lines of 32px. The order control changes |
| `uj-13` | Pass. 20 rows, with `score`, `coherence` and `inferred 4/4`. The open row has four triples with links and four lifts, `lift 0.49 · worth less with this modifier` among them. The mark says `rough · 2 of 4 prices are old or thin`, above the figure. With the scarce control: 1,398 rows, 543 scarce, all after the 855 full ones, no warning cut |
| `jackpot-states` | Pass. 55 in all three views, 62, 63 and 64. 20 rows, all, 20. The scarce control is off after a reload. The mixed set has no row in this data. A test covers it |
| `mode-switch` | Pass. `/?mode=rare-jewels` and back to `/`. No console error |
| `isolation` | Pass. `/` requests no `rare-jewels` path. The entry script has no `rare-jewel-3mod` and no `rare-jewel-4mod` |
| `crafting-bases` | Pass. See below |
| `glance` | Pass. No overlap and no cut warning. At 600px the page scrolls sideways at its minimum of 1000px, as Crafting Bases did before. Some names of four modifiers are cut there, and show in full on hover |

**Crafting Bases, three price cases and the page before the initiative** (commit `31b5c664`, built with the same data):

| Copy | Result |
| --- | --- |
| No frozen label | 44 rows, 1,081 lines, 921 links. Text, links, Settings Line and the generated filter file (60 blocks) are identical to the page before. Positions differ by the 40px of the mode bar |
| Frozen label | `FROZEN PRICES · CONQUERORS OF WRAECLAST · 2026-12-31` and its statement. Same links and same filter file |
| First new price | No label. One priced line, one link, in the new league. The filter file has 18 blocks, all for bases of Two Hand Swords |

To repeat: `make_data.py`, `server.mjs`, `final.sh`, `state55.sh` and `filter.sh` in `C:/Users/ilyal/AppData/Roaming/orca/chat-scratch/8fe8308b1ad3f9b52bd916a510a47007/rj53/`.

## Auto Run Result

Status: built

- **Built:** the Jackpots view with its open rows, its scarce control and states 63 and 64. The state 62 text points to it.
- **Files:** `Jackpots.tsx` and `opening-row.tsx` are new in `packages/web/src/rare-jewels/`. `row-cells.tsx`, `Synergy.tsx`, `Leaderboard.tsx` and `Picker.tsx` share parts. `ModeViews.tsx` has the tab and `mode-copy.ts` the strings. `EXPERIENCE.md` is at revision 51. `deferred-work.md` has three new entries.
- **Review:** no high finding. Patched rows: 5 medium and 12 low. Deferred: 5 rows, all in the UX note. The triage log has the reason for each rejection.
- **Follow-up review:** done as the review of PR #331. It found the new line height sound.
- **Verification:** 194 tests of the mode and the trust words, 12 of the bundle and the directory rule, typecheck and eslint pass. Each guard was broken once, and a test failed each time. The browser record is above. The pre-push hook runs `pnpm check`.
- **Residual risks:** the shares of warned and marked rows come from invented prices. States 62 to 64, the words of *Review of PR #331*, PA-10 and PA-11 are defaults that the owner did not confirm.

## Review of PR #331

The independent review found no wrong number, order, mark or link. Its six findings and what this branch does with them:

| Finding | Action |
| --- | --- |
| 1. 19 guard breaks pass all tests | Fixed. Each break was repeated alone, and each one now fails a test. Eight breaks of the new code do too |
| 2. A triple line has another modifier order than its row | Fixed. The line prints the modifiers of the row without the one left out |
| 3. `coherence < 0.01` is wider than its column | Fixed. The column is 116px, 16px stay free, and `FIGURE_WIDTHS` is the only source. Cut names go from 82 to 103 of 1,398 rows at 1080px, and from 369 to 467 at the 1000px minimum. Hover shows them in full |
| 4. State 62 can point to a view that can have no row | State 64 now says `A set has two prefixes and two suffixes.` |
| 5. Documents | Corrected here, in `EXPERIENCE.md` (revision 51), its memlog and `deferred-work.md`. The contract above stays as written |
| 6. Repeated code of `list/`, the ↗ 16px further right, comments | The comments that only said what the code does are gone. The rest is in `deferred-work.md` |
| A4. The 4px on the name cell only | Done |
| C. Words | Defaults of the coordinator, not confirmed by the owner: the count of scarce sets, the hover words of `lift` and `coherence`, and the low-lift words |

**The low-lift words.** The coordinator proposed `costs less than half with this modifier`. That is not true for each lift below 0.5. With 10 without the modifier and 9, 1 and 1 with it, the lift is 0.21, and one triple with it costs 9. The arithmetic mean can also be above half: 14, 1 and 1 give a lift of 0.24. The page says `typical price less than half with this modifier`, and the hover words of `lift` say that typical means the geometric mean. With that meaning the sentence is exactly true.

**No way without a mouse:** the page has none for any tooltip (Accessibility Floor), so the hover words have none.

### Agent browser checks (after review)

Sessions `poe-e8eb84d0f179` (1080 by 900) and `poe-e8eb84d0f179-b` (600 by 900), 2026-12-31, 15:27 local time. The code is HEAD `92150a465b7ce4b17ed4fa94d13c29806ad908aa`, clean tree. Same test data and server as before. One copy also has a set with a price far below the others. No trade link was followed. The screenshots are in `C:/Users/ilyal/AppData/Roaming/orca/chat-scratch/8fe8308b1ad3f9b52bd916a510a47007/rj53/shots-2/`, as `<name>-1080.png` and `<name>-600.png`: `1-list`, `2-open`, `3-coherence-hover`, `4-lift-hover`, `5-scarce-on`, `6-scarce-row`, `7-state64`, `8-synergy`, `9-tiny`. The main agent looked at each one.

This run repeats the checks that the fixes can change, at both sizes. The full list ran before the review, and the reviewer repeated it.

| Check | Result, the same at both sizes |
| --- | --- |
| Open row | Pass. Each triple line has the order of the row. Lines of 41px where a name wraps, else 32px. The longest warning fits |
| Hover words | Pass. They open above the figure, 340px wide, inside the window. A first run at 600px squeezed them to 70px, and that is fixed |
| Scarce control on | Pass. `543 sets with one unlisted triple follow the 855 full sets.` No figure and no warning is cut |
| State 64 | Pass. Two prefixes, one suffix and a third prefix give state 55 and the new sentence |
| `coherence < 0.01`, `score < 0.01 div` | Pass. Both fit their columns |
| Synergy | Pass. Lines of 32px |
| Crafting Bases | Pass. Text, links and filter window are identical to the page before the initiative |
| Speed | 0.6 s to show all 1,398 rows. The time before these fixes was not measured |
| Console | No message and no error |
