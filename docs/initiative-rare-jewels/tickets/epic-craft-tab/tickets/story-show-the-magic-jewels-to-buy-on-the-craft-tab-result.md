---
title: 'Show the magic jewels to buy on the Craft tab'
type: feature
ticket: '2'
created: '2027-01-01'
status: built
baseline_revision: '342002491a6d18e913682034add5ff04abb57918'
route: full
route_source: auto
risk: medium
review: 'thorough'
review_source: 'auto'
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, impeccable-design-review, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: true
context:
  - docs/initiative-rare-jewels/tickets/epic-craft-tab/tickets/story-show-the-magic-jewels-to-buy-on-the-craft-tab.md
  - docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md
  - docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/DESIGN.md
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - packages/core/src/rare-jewels/craft/craft-board.ts
  - packages/web/src/rare-jewels/ModeViews.tsx
  - packages/web/src/rare-jewels/stash-search/build-queue.ts
  - test/pages-build/crafting-bases-bundle.test.ts
warnings: [oversized]
deferred: []
---

<intent-contract>

## Intent

**Traces:** E07-REQ-06, E07-REQ-07, E07-REQ-08, E07-REQ-09, E07-REQ-10, E07-REQ-11, INV-11, INV-15, INV-16, INV-18, INV-21, INV-25, OKR-3

**Problem:** The second view of Rare Jewels shows medians of modifiers. It does not say which magic jewel to buy. `core` can compute the chances, but no page shows them.

**Approach:** Replace the Synergy view with the Craft tab. The chances come from `craftChances` in the existing worker, and the list from `craftBoard` on the page. Remove every part of the synergy summary.

## Boundaries & Constraints

**Always:**

- INV-11, INV-15, INV-16, INV-18, INV-21, INV-25.
- Every string is the string of `EXPERIENCE.md`, *Strings* and *Craft tab*. Every size and colour follows `DESIGN.md`, *Rare Jewels mode*, and the tokens.
- The worker file `stash-search.worker.ts` stays the only import of the pool file. The build has one worker asset. One place in the code creates a `Worker`.
- The Craft tab starts its own worker when it opens and ends it when it closes. The stash strip keeps its own worker.
- Only a click opens a trade search. No prefetch, no preconnect, no fetch.
- The page computes no chance. It only rounds what `core` returns.

**Never:**

- No change in `data/`, `packages/sync`, `packages/advisor`, `packages/web/vite.config.ts` or `openwiki/`.
- No change of the rows of Leaderboard and Jackpots, or of the stash search texts.
- No change to `craftChances` or `craftBoard`. Report a defect there instead.
- No change to finished tickets and retrospectives that speak of synergy, or to the other meaning of the word in `tools/jewels-curate/`.
- No edit of `docs/stories/deferred-work.md`. The parent does that.
- Do not open the trade site.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| REQ-06 | Tabs | The mode opens | `Leaderboard`, `Craft`, `Jackpots`. No worker for the chances yet | |
| REQ-06 | Switch | First open of Craft | `Pairs` is active. `Single modifiers` stands first. The choice stays when the player leaves the tab and returns | |
| REQ-06 | First answer | Not all three types answered | State 71, no list | |
| REQ-06 | New threshold | A list is on screen, the threshold changes | The last list stays, with its own limit in its heading. It changes once, when all three types have an answer for one same new threshold | |
| REQ-06 | Late answer | The threshold changes from A to B and back to A | The list for A stays. An answer for B never shows under a heading for A | |
| REQ-06 | Other filter | Jewel Type, Archetype or modifier changes | The list follows at once. The worker gets no new request | |
| REQ-06 | More rows | More than 20 rows | 20 rows, then the control for the rest | |
| REQ-07 | Text | Any list, state 71 or 55 | The introduction above. With an Archetype, its extra line too | |
| REQ-08, INV-25 | Chance print | `{share, atMost}` | See Design Notes, *Chance text* | |
| REQ-08 | Half priced | Board section with `priced > 0` | Own heading, count, own ranks, below the ranked list | |
| REQ-08 | No price | Board section with `priced = 0` | Heading and sentence of state 74, no list, and no state 55 because of it | |
| REQ-08 | No best third modifier | `completions` empty | The sentence of *Strings*: by list, and by `openCompletions` | |
| REQ-09 | State 53 | No type has a price | Only state 53. It stands before every other state | |
| REQ-09 | Worker | `new Worker` throws, or an `error` event, before or after a list | State 72 in place of the list. The other views and the strip work | No console crash |
| REQ-09 | Three, four, five chosen | Craft | States 61, 62 and 62 with their texts, no list | |
| REQ-09 | Two chosen | `Single modifiers` | State 76 | |
| REQ-09 | Two that exclude each other | `Pairs`, `holdsChosen` false | State 75 | |
| REQ-09 | Two that fit, no chance | `Pairs`, `holdsChosen` true, no row | State 55 | |
| REQ-10, INV-21 | Link | Any row | The address of the sample in Design Notes, in the league of the config. New tab, `rel="noopener"`, its label | |
| REQ-11 | Removal | `packages/` | No match for `synergy` in `packages/*/src` | |
| INV-16 | Crafting Bases | `/` | No worker, no pool, no new file | |
| INV-15 | Leave the mode | Craft open | Both workers end | |

</intent-contract>

## Code Map

- `packages/core/src/index.ts` -- already exports `craftChances`, `craftBoard`, `JACKPOT_LIMIT_DIVINE` and the types. Remove the synergy exports.
- `packages/core/src/rare-jewels/synergy.ts`, `synergy.test.ts` -- delete. `budget.data.test.ts` uses the synergy summary in its text, its anchor test and its timed loop: remove these parts only. `priced-triples.ts` names it in a comment.
- `packages/web/src/rare-jewels/ModeViews.tsx` -- view names, switch in `ViewBar`, `useViewRows`, statement input. `useStashTriples` gives the input of both workers: share the object, do not build it twice.
- `packages/web/src/rare-jewels/mode-copy.ts` -- `modeStatement`, strings. `Synergy.tsx`, `synergy.test.tsx` -- delete, with the strings that only they use.
- `packages/web/src/rare-jewels/stash-search/{build-request,build-queue,stash-search.worker,use-stash-searches}.ts` -- make the request and the queue serve two kinds.
- Reuse: `row-cells.tsx` (`RankCell`, `TypeCell`, `TYPE_COLUMN`, `TABULAR`, `statParts`, `ROW_TONES`, `isTopRank`), `BoundedList.tsx`, `opening-row.tsx` (`FIGURE`; `OpenPanel` and `PanelLine` stay for Jackpots), `MarkPartsSlot` with `opens="above"`, `markTooltipParts`, `SegmentedGroup`, `StatementLine`, `formatDivine`, `limitFigure` of `stash-search-copy.ts`, `TRADE_SEARCH_ROOT` of `list/trade-link.ts`, `CombinationText`.
- `packages/web/src/rare-jewels/stash-search/stash-test-support.tsx` -- `worker()` throws with two live workers, so it must find one by kind.
- Tests that name synergy: `filters`, `jackpots`, `mode-states`, `rare-jewels`, `stash-search/strip-in-mode`. Keep what they prove about filters and states, and move it to Craft where it fits.
- `docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md` -- the row *Names* still lists `MIN_SYNERGY_SUPPORT`.

## Tasks & Acceptance

**Execution:**

- [x] `packages/web/src/rare-jewels/stash-search/` -- give a request a `kind` (`searches` or `chances`), and let `startBuilds` serve one kind with typed answers -- one worker file and one queue
- [x] `packages/web/src/rare-jewels/craft/` -- new folder: hook for the chances, tab, row, strings, link function, with their tests -- the folder above is near its limit of 25 files
- [x] `packages/web/src/rare-jewels/ModeViews.tsx`, `mode-copy.ts` -- wire the tab, the switch and the states
- [x] `packages/core/`, `packages/web/` -- remove the synergy summary, its strings and tests
- [x] `arch-spine-rare-jewels.md` -- remove `MIN_SYNERGY_SUPPORT`
- [x] Tests -- one or more for each matrix row

**Acceptance Criteria:**

- REQ-06: WHILE the chances are calculated, the page shall answer clicks, because the calculation runs in the worker.
- REQ-06: IF the window is narrower than the list, THEN the tab shall stay inside the window, and the list shall scroll sideways in its own frame.
- OKR-3: WHEN a filter changes, no step on the main thread shall take more than 50 ms with the committed data.

## Implementation Notes

- **Narrow window (coordinator default).** The ticket first asked that the page does not scroll sideways. That was against the older rule of the whole page: its frame is at least `content-min` (1000 px) wide, and a narrower window scrolls sideways (`DESIGN.md`, *The frame*). The older rule stays, because the header needs that width. The tab follows the stash strip instead: it stays inside the window, and the list scrolls in its own frame. The ticket and `DESIGN.md` now say this.

- **One worker file, two kinds of request.** `use-builds.ts` holds the life of a worker for both hooks. `startBuilds` stays the one place that creates a `Worker`, and the bundle test now counts it.
- **State 55 and the headings print the limit of the list on screen,** not the one that the player just typed.
- **The implementing agent used scripts for most edits,** not the Serena tools. `tsc`, ESLint and `knip` cover the references.

### Agent browser checks (before review)

The first walk used `pnpm dev`. It found two points that no reviewer named. (1) With an Emerald build chosen, an empty `Ruby` heading stayed on the page. (2) With a Sapphire build chosen, the page said that nothing matches the filters, but the reason is that Sapphire has no price. Both are fixed: a type that cannot have the choice shows no section and does not count for state 55.

### Agent browser checks (after review)

- **Session:** `poe-934f9176d73e-states`. **Time:** 2027-01-01 22:17 to 22:18 local. **Code:** the same as in the commit of this story. **Page:** the production build (`pnpm build`), served by `vite preview`. The trade site was blocked in the browser.
- **Screenshots:** `C:/Users/ilyal/AppData/Roaming/orca/chat-scratch/d8c1cbd1f2fcb72895dd0c72e7296aea/craft-tab/final/01-leaderboard.png` to `19-crafting-bases.png`, 27 files.

| Check | Result |
|---|---|
| 1. Real prices at 1.00 div | Pass. The first rows are 50%, 42%, 40%, 31%, as in the prototype and the mockup. Ruby (297 of 858) and Sapphire stand below |
| 2. No prices | Pass. State 53 alone. One type: state 74 |
| 3. Half-priced types | Pass, with the real Ruby and with an Emerald that lost half of its prices. `at least`, `above 0%` and `none yet` show |
| 4. Each filter | Pass. Jewel Type, two builds, one and two modifiers, states 61, 62 (twice), 75, 76 and 55 |
| 5. Switch and `show more` | Pass. 995 rows open and close |
| 6. New threshold | Pass. The list of 1.00 div stays for 195 ms under its own heading, then the one of 0.50 div comes. Longest gap between two frames: 46 ms |
| 7. Narrow window | Pass. At 800 and 420 px the tab stays inside the window and the list (860 px) scrolls in its frame. The page keeps 1000 px |
| 8. Keyboard | Pass. Tabs, switch, frame, links, in this order. The arrow key scrolls the frame, Enter changes the switch |
| 9. Network | Pass. No request to the trade site. `/` loads no file of the mode |
| 10. Other views | Pass. 20 Leaderboard rows also without a worker, 20 Jackpot rows, and a copy from the strip |
| OKR-3 | Pass. A click on a type or on the switch paints in 22 to 39 ms, with no long task |

## Plan Change Log

## Review Triage Log

### 2027-01-01 — Review pass

- verdicts: 34 findings — high 0, medium 14, low 18, false 2, maybe-false 0
- deferred-ledger-audit: no finding
- findings:
  - `[medium]` `[patch]` blind-hunter: A partly priced type without a row leaves the page without a word — Real. `EXPERIENCE.md`, state 73, gives it a section and a count. The section now stays. It goes only when the type cannot have the choice.
  - `[low]` `[reject]` blind-hunter: The sentence of state 73 speaks of chances when the section has no list — The count still explains the missing rows, and the next price can bring one. A third sentence for a rare case is not worth a new string.
  - `[medium]` `[patch]` blind-hunter: Nothing times `craftBoard` on the real pools — `craft-budget.data.test.ts` now has a gate of 50 ms for the three types. First sample: 35 ms on a loaded PC.
  - `[low]` `[reject]` blind-hunter: A new threshold makes the board twice — Real, 10 to 15 ms each. To split the memo from the input needs a second input object.
  - `[medium]` `[patch]` blind-hunter: The deleted test also proved that `rankRareJewels` ignores the Weights File — The test moved to `leaderboard.test.ts`.
  - `[low]` `[patch]` blind-hunter: The threshold test in `filters.test.tsx` checks only the request — It now reads the heading of the list.
  - `[medium]` `[patch]` blind-hunter: Three behaviours of `BoundedList` and the id of a modifier without a text lost their tests — Tests added in `craft-tab.test.tsx`.
  - `[medium]` `[patch]` blind-hunter: State 75 is tested for two prefixes only — Test added for an excluded pair and for two Jewel Types.
  - `[low]` `[reject]` blind-hunter: The list has no table roles — `EXPERIENCE.md`, *Accessibility Floor*, rules roles out. The other lists have none.
  - `[low]` `[patch]` blind-hunter: `Search ↗` has no hover look — It now has an underline on hover.
  - `[low]` `[reject]` blind-hunter: The control for more rows scrolls sideways with the list — Real under 860 px. The player scrolls back. A fix changes `BoundedList` for every view.
  - `[low]` `[patch]` blind-hunter: The test of the link word does not use the constant, and no test sees the arrow — Both fixed.
  - `[low]` `[patch]` blind-hunter: The plan names a private scratch path — Replaced by the test that holds the address.
  - `[low]` `[reject]` blind-hunter: The plan does not record the work yet — A finding about the plan file. Finalize writes it.
  - `[false]` `[reject]` edge-case-hunter: `completeSet` does not compare the prices of the requests — The files load once for each mount, so `triples` never changes while the hook lives. The lens says the same.
  - `[false]` `[reject]` edge-case-hunter: A change of `kind` on a mounted hook gets no request — Each caller passes a constant.
  - `[low]` `[reject]` edge-case-hunter: `mode-states` reads the absence of state 54 on a Craft tab without a worker — `craft-states.test.tsx` lists every statement of the tab with real chances, so state 54 would show there.
  - `[medium]` `[patch]` edge-case-hunter: The test of forbidden words reads only state 72 — It now answers the chances and reads rows.
  - `[low]` `[reject]` edge-case-hunter: A list with all its rows open can take more than 50 ms on a change of type — Same for the Leaderboard. The ledger has this point, with `useDeferredValue` as the way (review of PR #324).
  - `[low]` `[reject]` edge-case-hunter: No test searches the packages for `synergy` — A search shows none. `knip` and `tsc` find a leftover export.
  - `[medium]` `[patch]` verification-gap: No test holds the tab inside a narrow window — The test of the frame now reads `maxWidth` of the tab and of the view bar.
  - `[medium]` `[patch]` verification-gap: The test of forbidden words reads only state 72 — As above.
  - `[medium]` `[patch]` verification-gap: No test closes a grown list that falls to 20 rows — As above.
  - `[medium]` `[patch]` verification-gap: No test shows that each list grows alone — As above.
  - `[medium]` `[patch]` verification-gap: The test of the mark does not read its position — Added.
  - `[low]` `[reject]` intent-alignment: The ticket changed in this diff (narrow window) — True and recorded in Implementation Notes as a coordinator default. The older page rule wins.
  - `[medium]` `[patch]` intent-alignment: The count of a type without matching rows is hidden — As the first finding.
  - `[low]` `[reject]` intent-alignment: The introduction does not show in states 53, 61, 62, 72, 75 and 76 — `EXPERIENCE.md` puts it above the list. These states show no list.
  - `[low]` `[reject]` intent-alignment: Small gaps get no words, a type with few missing searches has no count, the wording of state 62 changed in the Leaderboard — Each follows `EXPERIENCE.md`, PA-15 or INV-25.
  - `[low]` `[reject]` intent-alignment: Files outside *Touched files* changed — The ticket names the bundle test in its context. The others are documents that the change needs.
  - `[low]` `[reject]` intent-alignment: Responsiveness, narrow layout, network and UJ-18 live in a real browser — The browser checks cover the first three. UJ-18 is the step of the owner.
  - `[low]` `[patch]` impeccable-design-review: The column header is 35 px high, not 30 px — Padding removed. Measured 30 px.
  - `[medium]` `[patch]` impeccable-design-review: A type that is still being priced can disappear — As the first finding.
  - `[medium]` `[patch]` ocr-delegate: The test of forbidden words no longer sees the list — As above.

### Guards broken once (review brief, rule 4)

An agent that did not write the code named 24 mistakes, most of them chosen because the tests looked blind to them. The first run found one of 24. New tests cover the rest, and the second run found all 24.

## Design Notes

**Order of the states in Craft** (coordinator default): 53, 62, 61, 76, 72, 71, 75, 55. The impossible choices come before 72 and 71, because they need no chances. State 54 does not show in Craft: the count of each section says it.

**What shows with what.** States 53, 61, 62, 72, 75 and 76 show alone. State 71 shows under the introduction. State 55 shows under the introduction when no list has a row. It does not show when every type on the board has no price, because then the filters are not the reason. A section always shows its heading and its count or sentence, also without a row (EXPERIENCE.md, state 73). The review changed this: the first plan hid a section with prices and no row, so a half-priced type left the page without a word. The browser walk then showed an empty `Ruby` heading for an Emerald build. So a section goes only when its type cannot have the choice.

**Chance text.** `printed(x)` is the nearest whole percent, at most 99 unless `x` is 1 (with a tolerance of 1e-9).

| Case | Text |
|---|---|
| `printed(atMost) = printed(share)`, `share = 0` | `0%` |
| same, `0 < share < 0.5%` | `< 1%` |
| same, else | `printed(share)%` |
| `printed(atMost) > printed(share)`, `share = 0` | `none yet` |
| same, `share < 1%` | `above 0%` |
| same, else | `at least N%`, `N` rounded down, with the same tolerance |

`at least` stands on the line of the figure in `text-secondary`. A figure of 0 or `none yet` recedes to `text-tertiary`.

**Layout.** One column grid for headings and rows: rank, Jewel Type, modifiers to buy (one on each line), two chances (right-aligned, the first larger and bolder), best third modifiers, link. Every cell aligns at the top, and the first lines of a row share one baseline as well as the sizes allow. `row-height` is the minimum. In the column of the best third modifiers each line holds the name, the price and the mark slot. A pair to add (single modifiers) prints both names joined as elsewhere. Names wrap and are never cut. The list frame has a minimum width, `overflow-x: auto`, `tabIndex={0}`, `role="region"` and a label. Each list (ranked, and each section) has its own headings and its own frame, so the headings stand near their rows. The heading and the count of a section stand outside the frame.

**Hook.** `useCraftChances(triples, threshold)` returns `{ isUnavailable, chances }`. `chances` is the last set of three answers with one same threshold, or undefined. `craftBoard` runs in a `useMemo` on the input and `chances`.

**Link.** The function makes `<TRADE_SEARCH_ROOT>/<encoded league>?q=<encodeURIComponent(JSON.stringify(body))>`. The sample that the coordinator opened (GM-88), league `Conquerors of Wraeclast`, Emerald, `explicit.stat_1303248024` and `explicit.stat_2250533757`, has this body, with this order of keys:

```json
{"query":{"status":{"option":"securable"},"type":"Emerald","stats":[{"type":"and","filters":[{"id":"explicit.stat_1303248024","value":{},"disabled":false},{"id":"explicit.stat_2250533757","value":{},"disabled":false}]}],"filters":{"type_filters":{"filters":{"category":{"option":"jewel"},"rarity":{"option":"magic"}}},"misc_filters":{"filters":{"corrupted":{"option":"false"}}}}},"sort":{"price":"asc"}}
```

`magic-search-link.test.ts` holds the complete sample address as a literal.

**Tests of the tab.** Let the fake worker answer with the real `craftChances` on a small pool of the test modifiers, so the tests show real figures. Use a hand-made answer only for a figure that a small pool cannot give.

## Verification

**Commands:**

- `pnpm typecheck` -- no error
- `pnpm vitest run packages/web/src/rare-jewels packages/core/src/rare-jewels test/pages-build` -- all pass
- `pnpm eslint packages/web/src/rare-jewels packages/core/src` -- no finding

Keep the load on this PC modest: the owner is playing. Do not run `pnpm check`. The parent runs it at the push.

**Agent browser checks:** (the parent runs them, after the review)

1. Real prices, 1.00 div: tabs, switch, introduction, first rows of Emerald against the prototype, sections of half-priced types.
2. No prices of the league: state 53. One type without a price: state 74.
3. Half-priced type: `at least`, `none yet`, its count and its place below the ranked list.
4. Each filter: Jewel Type, Archetype with its line, one and two modifiers, an impossible pair, three, four and five modifiers, threshold. Each once with an empty result.
5. Both positions of the switch, and `show more`.
6. A new threshold keeps the last list and its heading. The page answers clicks meanwhile.
7. Window of 420 px and 800 px: the tab stays inside the window, and the list scrolls in its frame. The page keeps its minimum width of 1000 px, as in every view.
8. Keyboard: Tab to the tabs, the switch, the frame and the links. Arrow keys scroll the frame. Read the address of a link, and do not open it.
9. The network log holds no request to the trade site. `/` loads no worker and no pool.
10. Leaderboard, Jackpots and the stash strip look and work as before.

## Auto Run Result

Status: built

- **Change:** the Craft tab replaces the Synergy view. `core` and `web` hold no synergy summary any more.
- **Files:** `packages/web/src/rare-jewels/craft/` (tab, row, texts, states, link, hook, tests), `stash-search/` (two kinds of request), `ModeViews.tsx` and `mode-copy.ts` (tab, switch, states), `packages/core/src/rare-jewels/` (removal, and a gate of 50 ms for `craftBoard`), `DESIGN.md`, `EXPERIENCE.md`, the spine of the initiative.
- **Review:** 34 findings. 19 patched (14 medium, 5 low), 15 rejected with a reason in the log, none deferred.
- **Follow-up review:** recommended, because more than one medium finding was patched. The risk: the rule for a type without rows is new and came after the review. The separate review of the page that the coordinator planned covers it.
- **Verification:** the commands above pass. The full `pnpm check` runs in the pre-push hook and in CI. The browser list passes after the last change of code.
- **Residual risks:** the link was opened by the coordinator for one Emerald pair, signed in. A visitor who is not signed in, a single modifier, Ruby and Sapphire are not tested. UJ-18 is a step of the owner.

## Page review of PR #343 (2027-01-01)

A separate agent reviewed the page and found no wrong chance and no wrong link. The coordinator decided the points F1 to F14. `EXPERIENCE.md`, *Craft tab*, holds the rules and the words that changed, as defaults of the coordinator. They replace what the sections above say about a type without rows, about states 75 and 76, and about the introduction.

- **Fixed:** F1 to F4, F6 to F14, and the words of F5. The filter of F5 is in `deferred-work.md`.
- **Guards:** each fixed behaviour was broken once, 18 breaks in total. A test failed on each.
- **One word differs from the decision:** the introduction says `three modifiers at this price`, not `worth this price`. `EXPERIENCE.md`, *Voice and Tone*, keeps `worth` for the threshold, and a test refuses it elsewhere.
- **Time gates:** 235 ms of 1000 for the chances, 30 ms of 50 for the list.

### Agent browser checks (after the page review)

- **Sessions:** `poe-934f9176d73e-rev1400` and `poe-934f9176d73e-rev420`. **Time:** 2027-01-01 23:11 to 23:12 local. **Code:** the same as in the commit that fixes the review, clean tree. **Page:** the production build, served by `vite preview`, at 1400 and at 420 px. The trade site was blocked.
- **Screenshots:** `C:/Users/ilyal/AppData/Roaming/orca/chat-scratch/d8c1cbd1f2fcb72895dd0c72e7296aea/craft-tab/after-review/`, 28 files. Each name ends with the width.

| Check | Result |
|---|---|
| F1, `Increased Damage with Plant Skills` | Pass. Ruby shows its nine pairs, the first with `at least 1%` |
| F2, Mace Slam with `Increased amount of Life Leeched` | Pass. State 55, and no Ruby section |
| F3, `Increased Armour` with `Increased Life Regeneration rate` | Pass. The Ruby section gives the reason, with no state 55 above it |
| F7, two suffixes, and a pair that one jewel can hold | Pass. The refusal in both lists, and state 76 for the other |
| A marked chance | Pass. Rank 1, `10%`: `Without them it is 9%` |
| Both introductions, and the line above the ranked list | Pass. Ruby and Sapphire each have their own words |
| A chosen build | Pass |
| Keyboard, and the two other views | Pass. At 420 px the arrow key scrolls the list, and Tab goes to its first link |
| Network | Pass. No request to the trade site |

Not walked again: a new limit while the old list stays, and the page without a worker. Component tests cover both.

### Recheck: a type without rows (N1, 2027-01-01)

The recheck closed F1 to F14 and found one defect, N1. The rule for F2 hid a type when no triple held both chosen modifiers. But the craft adds two modifiers, so a missing price can still give such a pair a chance. `EXPERIENCE.md`, *Type still being priced*, holds the new rule, a default of the coordinator.

A one-off count compared the page with a second calculation: each missing price set to 1000 div, and the filters written out again. It used the committed data at 1 div.

| Choice | Type | Choices | A missing price can give a row | The type shows | Wrong | Wrong before |
|---|---|---|---|---|---|---|
| One modifier | Ruby | 41 | 41 | 41 | 0 | 0 |
| One modifier | Sapphire | 46 | 46 | 46 | 0 | 3 |
| Two modifiers that one magic jewel can hold | Ruby | 414 | 414 | 414 | 0 | 82 |
| Two modifiers that one magic jewel can hold | Sapphire | 525 | 523 | 523 | 0 | 328 |
| One build with one modifier | Ruby | 1025 | 88 | 88 | 0 | 0 |
| One build with one modifier | Sapphire | 1150 | 106 | 106 | 0 | 0 |

- **Other limits:** 0 wrong at 0.25 and at 10 div too, and at 1 div for all modifiers of the pool.
- **Old rule and new rule:** for a build with a modifier they agree in each choice, at each limit.
- **State 55** now reads if a magic jewel of a complete type passes the filters, with or without a chance. It does not read the bound: a complete type with low prices would else lose state 55 beside a type without a price.
- **Guards:** five rules were broken once each. A test failed on each.
- **Browser:** session `poe-934f9176d73e-rev1400`, 2027-01-01 23:45 local, the production build of the code in this commit, 1400 px, the trade site blocked and no request to it. Screenshots: `C:/Users/ilyal/AppData/Roaming/orca/chat-scratch/d8c1cbd1f2fcb72895dd0c72e7296aea/craft-tab/n1/`, 4 files.

| Check | Result |
|---|---|
| `Increased maximum Energy Shield` with `Increased Freeze Buildup with Quarterstaves` | Pass. `Sapphire has no prices yet.`, and no state 55 |
| `Increased Damage with Warcries` with `Increased Life Regeneration rate` | Pass. The Ruby section says that no price so far reaches 1.00 div, and no state 55 |
| Mace Slam with `Increased amount of Life Leeched` | Pass. State 55, and no Ruby section |
| No filter | Pass. The ranked list, the Ruby section and the Sapphire section |
