---
title: 'Label the frozen Crafting Bases prices after a league change'
type: feature
ticket: '4'
created: '2026-12-31'
status: built
baseline_revision: '0ca651ebda0f0a82284849ec6c19812f8919b273'
route: full
route_source: auto
risk: medium
review: thorough
review_source: auto
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, impeccable-design-review, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - docs/initiative-rare-jewels/tickets/epic-lazy-rare-jewels-web/tickets/story-label-the-frozen-crafting-bases-prices-after-a-league-change.md
  - packages/web/src/App.tsx
  - packages/web/src/App/pick-up-filter-support.tsx
  - packages/web/src/App/header-bar.test.tsx
  - packages/web/src/App/list-statement.test.tsx
  - packages/web/src/App/test-support.tsx
  - packages/web/src/frame/header-controls.tsx
  - packages/web/src/shared/time.ts
  - packages/web/src/list/active-ranking.ts
  - packages/web/src/list/row/trust-words.test.ts
  - packages/web/src/recipe/craft-recipe/test-support.tsx
  - packages/web/src/test-support/list-fixtures.ts
warnings: [oversized]
deferred:
  - summary: >-
      Decide the words of the reason for a price that is older than the last league
    evidence: |-
      After two league changes, an entry can hold a price of an older league than the one on the frozen label.
      Its reason still reads "price from last league". EXPERIENCE.md owns the string.
    location: >-
      packages/web/src/list/row/trust-words.ts
    severity: low
---

<intent-contract>

## Intent

**Traces:** E05-REQ-10, INV-13, INV-15, INV-18, INV-22

**Problem:** When the owner sets a new league, Crafting Bases drops every price at once.

**Approach:** `web` chooses the shown league once for each loaded set of files, as AD-19 states, and passes that one league to every reader. While it is not the active league, the league row shows the frozen label.

## Boundaries & Constraints

**Always:** INV-13 (Frozen crafting-base snapshot), INV-15 (Crafting Bases and Advisor untouched), INV-18 (Never colour alone), INV-22 (Frozen prices carry their label). While the active league has a price, the DOM is byte-for-byte as before.

**Never:** Change `data/`, `packages/core`, `packages/contracts`, `packages/advisor`, `packages/sync`, `packages/web/src/rare-jewels/`, `packages/web/src/mode/`, `packages/web/src/threshold/`, `docs/stories/sprint-status.yaml`. No league name in code, a setting or browser storage. No use of `pricedInLeague` for the choice. Stories 5.2 and 5.3 own the Rare Jewels views. An old `no-listings` keeps its present reading.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E05-REQ-10, INV-15 | Same league | The active league has a price, others have old prices | League name alone, no label | No error expected |
| E05-REQ-10, INV-22 | League change | New active league, prices of one earlier league | Label with league and date. Rows, order, EV cells, Craft Cost and links equal those before the change | No error expected |
| E05-REQ-10 | Several dates | Newest price first, last and in the middle of the file; the newest of all on a pruned entry | Date of the newest price that is not pruned | No error expected |
| E05-REQ-10 | Pruned league | The newest price, on a pruned entry, is of a different old league | League and date of the newest price that is not pruned | No error expected |
| E05-REQ-10, INV-22 | First price | One price of the active league, all others old | One priced entry. No label, and no old price in list, open row, link or filter. Others read `league-mismatch` | No error expected |
| E05-REQ-10 | View settings | The same, new price below the threshold; then above the Crafting Item Level | No label and no old price in both cases | No error expected |
| E05-REQ-10 | Not a new price | A new `no-listings` only; then a new price of a pruned entry only | Label and old prices in both cases | No error expected |
| E05-REQ-10 | Third league | Prices of a first league and newer prices of a second, a third active | Label and prices of the second league only | No error expected |
| E05-REQ-10 | No price | No price; then a price of a pruned entry only; then only a price of an entry not in the tracked list | State 23, no label | No error expected |
| E05-REQ-10 | Reload | A frozen page, then files with the first new price | Label and all old prices go together | No error expected |
| E05-REQ-10 | Age | Old prices past the reliable age | Age marks show | No error expected |
| E05-REQ-10 | Filter | Frozen page | Filter text equals the text before the league change | No error expected |
| E05-REQ-10, INV-18 | Label | Frozen page | Plain text `Frozen prices · <league> · <date>` | No error expected |

</intent-contract>

## Code Map

- `packages/web/src/App.tsx` -- `resolveView` computes facts once per load, beside `crossFileFailures`. Four readers use `set.config.league`: `useRanking`, `renderReady` (HeaderBar), and in `ReadyBody` `listStatement` and `RankedList`.
- `packages/web/src/frame/header-controls.tsx` -- `readyControls`: `recipeCostLine` reads `set.config.league`. The Pick-up Filter reads the ranking, so it follows.
- `packages/web/src/frame/HeaderBar.tsx` -- its `league` prop takes the label text. Do not change it.
- `packages/core/src/rank.ts` `hasPricedInLeague` -- the pattern to follow (tracked, not pruned, `canonicalKey` lookup). Read only.
- `packages/web/src/shared/text.ts` `JOINER` -- the ` · ` joiner.
- `packages/web/src/shared/time.ts` -- place for the date formatter.
- Tests: `bodiesWith`, `priced(…, { league, search })`, `unpriced` in `test-support/list-fixtures.ts`; `serveWorld`, `standardWorld`, `ringsWorld` in `recipe/craft-recipe/test-support.tsx`; `downloadedText` in `App/pick-up-filter-support.tsx`. `RATES` are of `TEST_LEAGUE`.

## Tasks & Acceptance

**Execution:**
- [x] `packages/web/src/load/shown-league.ts` (new) -- `shownLeague(set)` returns `{ league, frozenAt }`, where `frozenAt` is the `observedAt` of the newest old price, or `undefined` when no label shows. Walk tracked entries that are not pruned and look up the dataset entry by `canonicalKey`. Count only `state: 'priced'`. Compare instants with `Date.parse`, not as strings. Add `leagueRowText(shown)` for the label or the plain name.
- [x] `packages/web/src/shared/time.ts` -- `calendarDate(iso)`: `20 Dec 2026`, no leading zero, in UTC, with no locale data -- the same text on each computer.
- [x] `packages/web/src/App.tsx`, `packages/web/src/frame/header-controls.tsx` -- hold the choice in the ready view, and pass it to all five readers.
- [x] `packages/web/src/load/shown-league.test.ts`, `packages/web/src/shared/time.test.ts` -- unit tests of the choice and of the date (mixed precision `…08Z` against `…08.500Z`, a day near midnight UTC, one-digit day).
- [x] `packages/web/src/App/frozen-prices.test.tsx` (new) -- the matrix rows on the page. Compare with a render of the same world whose `config.league` is the old league, never with an expectation from `shownLeague`.
- [x] `packages/web/src/App/list-statement.test.tsx` -- change the league-reset and mixed-reset cases to state 51, and cover state 23 with a dataset that holds no price, with all present checks of that state kept.
- [x] `docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md` -- the eight changes of the story, word for word, wrapped as the file wraps. Revision 47, with the pin in `trust-words.test.ts` (title and pattern).

**Acceptance Criteria:**
- E05-REQ-10: WHEN the present data loads, the page shall have the same header, rows, order, EV cells, links and filter text as the build of `baseline_revision`.
- E05-REQ-10: The page shall show the label complete at a width of 1080 px, not over another control.
- INV-13: The story shall change no file in `data/`.
- INV-15: The `advisor` suite shall pass without an edit.

## Implementation Notes

- Changed expectations of present tests:
  - `App/list-statement.test.tsx`: the league-reset and mixed-reset cases now expect state 51. Two new cases cover state 23 with no price, and keep the checks of the old cases. The open row there reads `not checked yet`, not `price from last league`, because no old price exists. `App/frozen-prices.test.tsx` checks `league-mismatch` after the first price.
  - `recipe/craft-recipe/crafted-states.test.tsx`: the state 23 case used old prices of another league. It now uses a dataset with no price. Its expectations did not change.
  - `list/list-statement.test.ts` and `list/display-rows.test.ts` (after the review): the state 23 cases used old-league prices, which the page no longer passes to `rank` in that state. They now hold no price, and the pending reason is `never-synced`. The case "every observation is from another league" is gone, because its input now gives state 51.
- The story needed no correction. Of the files it names, `App/header-bar.test.tsx` stays unchanged, because the label cases are in `App/frozen-prices.test.tsx`.

### Breaks of each new guard (Review brief, rule 4)

Run on 2026-12-31 against the `frozen-prices`, `list-statement` (App), `shown-league` and `time` tests, each break alone, then restored.

| Break | Result |
|---|---|
| The choice off: always the active league | caught |
| The oldest date in place of the newest | caught |
| The first priced entry wins; the last priced entry wins | caught, caught |
| Dates compared as text | caught |
| Pruned entries counted for the end, the league and the date | caught |
| Prices of untracked entries counted | caught |
| The first price ends nothing; the end read from the first entry only; from the last entry only | caught, caught, caught |
| The label never; always; without its league | caught, caught, caught |
| The ranking (and with it the Pick-up Filter), the links, the header or the Craft Cost left on `config.league` | caught, 4 of 4 |
| The date in local time | caught |
| The list statement left on `config.league` | not caught, and no visible effect: the statement names a league only in state 23, where both leagues are equal |
| `>` to `>=` for two prices of the same instant | not tried: AD-19 gives no order for equal instants, and within one league the label is the same |

**Second round**, after the independent review of PR #327. Each break ran alone, and the files were then restored.

| Break | Result |
|---|---|
| a: old prices ranked at item level 79 after the first price; the frozen page empty at 79 | caught, caught |
| b: new-league rates end the old prices | caught |
| c: date from the rate's `asOf`; choice and date from `lastAttemptedAt`; end, or shown league, from the rate's league | caught, 4 of 4 |
| d: a first price needs 3 listings | caught |
| e: the label stays after the first price | caught |
| f: a tracked entry that is absent from the dataset ends the old prices | caught |
| g: a wider sync slot, with its pinned sum changed too | caught |
| The frozen statement: never; always; with the shown league named twice; in place of the ranking's statement; below it | caught, 5 of 5 |
| 4a: the link stays after a search of the new league gave no price | caught |
| Again: oldest date, pruned entries, no end, and the ranking, links, header or cost on `config.league`, and local date | caught, 8 of 8 |

The reviewer's own break scripts also ran on this branch. The nine breaks that no test caught before are now caught. Two still pass: `>` to `>=`, and the list statement on `config.league`. Neither has a visible effect. The two breaks of `getUTCDate()` no longer apply, because that code is gone; the local-date break above replaces them.

Empty and absent values: no price, a price of a pruned entry only, and a price of an untracked entry only each give state 23. The story adds no file that a person maintains.

### Agent browser checks (after review)

- Session `poe-379cd40b3ed7`, 2026-12-31, 13:15 to 13:20 local time, HEAD `c44a1a2` (with master and story 5.2 merged), clean tree. The commits after it change no page code. Copies of the built and pruned page, served on loopback. "Before" is the build of `baseline_revision` on the same data files. No trade link was opened.
- Screenshots: `C:/Users/ilyal/AppData/Roaming/orca/chat-scratch/97c3e0a8983b619674c6cc8570ed40d9/rj54/run4/shots/`, as `before`, `after`, `frozen`, `rates`, `first`, `typo`, `long` and `frozen-rare-jewels`, each `-1080.png` and `-600.png`. The builder looked at the top 420 px of each one, except `before`, which equals `after`.
- The results are the same at 1080x900 and 600x900, except the room for the label: 786 px and 706 px. The page scrolls sideways under 1000 px, as before.

| Check | Result |
|---|---|
| Present data | pass: 44 rows, order, EV cells, marks, open rows, 1081 links, cost line and 191 filter blocks equal; the screenshots are equal byte for byte |
| Another league | pass: `Frozen prices · Conquerors of Wraeclast · 2026-12-31`, 380 px, and `No prices from Third Test League yet. These are the last prices from Conquerors of Wraeclast.` All else equal to the present data |
| The same, with rates of the new league only | pass: label and statement stay, and the statement of state 35 stands below on its own line. The Craft Cost has no figure and 7 rows keep one (known limit of the story) |
| First price of the new league | pass: no label, no statement, one priced row, one link, one filter block |
| Mistyped league | pass: `No prices from Conqerors of Wraeclast yet. …` shows the wrong name |
| Long names (71 and 65 characters) | pass: label 696 px, not cut. The statement wraps to a second line and is not cut |
| Rare Jewels on the frozen page | pass: the active league in the header, no label, no frozen statement |

## Plan Change Log

- Five test files outside the task list changed in the first round: `recipe/craft-recipe/crafted-states.test.tsx`, `list/list-statement.test.ts` and `list/display-rows.test.ts` (see *Implementation Notes*), `recipe/craft-recipe/test-support.tsx`, where a world can now set the active league, and `App/pick-up-filter-support.tsx`, which ranks on the shown league.
- The independent review of PR #327 added work, on the coordinator's order:
  - State 51 has a statement above the list (`frozenStatement` in `load/shown-league.ts`). A list statement can now wrap (`shared/StatementLine.tsx`).
  - The date is `YYYY-MM-DD` in UTC, the form of the sync report. This replaces the story's assumption of day, short month and year. `calendarDate` is gone, and `utcDate` moved to `shared/time.ts`.
  - More files outside the task list: `App/header-bar.test.tsx`, `frame/header-facts.ts` and its test, `theme/tokens.test.ts`, comments in `list/RankedList.tsx`, `list/list-statement.ts` and `packages/core/src/rank.ts`, `DESIGN.md` (revision 33) and the UX `.memlog.md`. The change in `core` is comments only, although the contract above says never to change `core`; the coordinator allowed it.
  - `EXPERIENCE.md` is at revision 48, because story 5.2 also took 47.

## Review Triage Log

### 2026-12-31 — Review pass
- verdicts: 29 findings — high 0, medium 1, low 15, false 13, maybe-false 0
- findings:
  - Blind hunter
  - `[low]` `[defer]` After a second league change, an entry of the first league still reads `price from last league` — real, but the string is older than this change and `EXPERIENCE.md` owns it. Entry in `deferred-work.md`.
  - `[low]` `[reject]` New rates before the first new price remove the Craft Cost (state 35) — the story names this as a known limit and changes nothing for it.
  - `[low]` `[reject]` The two view-setting cases do not read the filter and the Craft Cost — both take the one league, and the first-price case and the breaks cover them.
  - `[false]` `[reject]` The first-price case does not assert the Craft Cost — `recipeCostLine` throws when its league differs from the ranking's, so the case would fail.
  - `[false]` `[reject]` A list with only a price above the Crafting Item Level has no statement — the present page does the same, and each row gives its reason.
  - `[low]` `[reject]` Equal timestamps of two old leagues follow the file order — two leagues do not share the newest millisecond in practice, and AD-19 gives no order.
  - `[low]` `[reject]` `countedObservations` repeats the predicate of `hasPricedInLeague` — AD-19 rules that `web` does not read that flag for the choice. The page tests of state 23 and 51 fail when the two differ.
  - `[low]` `[patch]` `expectedFilterText` ranks on `config.league`, although its comment says "as the page ranks them" — it now uses `shownLeague`. The equality tests do not use it.
  - `[false]` `[reject]` `calendarDate` hides an invalid instant — `IsoTimestampSchema` refuses it before the page reads it.
  - `[low]` `[reject]` No lasting guard for the width at 1080 px — the browser check measures it, and the row had an ellipsis for a very long name before.
  - `[false]` `[reject]` The result file does not list `pnpm check` — about the plan file, no defect in the code. The pre-push hook runs it.
  - `[false]` `[reject]` The review record was empty — the review was still running.
  - Edge case hunter
  - `[low]` `[defer]` `price from last league` for an older league — the same entry as above.
  - `[low]` `[reject]` New rates before the first new price — the known limit of the story.
  - `[low]` `[reject]` The claim "Craft Cost equal" ends when new rates arrive — the same known limit.
  - Verification gap
  - `[medium]` `[patch]` The UTC rule of `calendarDate` is not tested on CI, which runs in UTC — two cases now run in a zone on each side of UTC.
  - `[low]` `[patch]` The unit tests of state 23 still use a league reset — fixtures and names changed to no price.
  - `[low]` `[patch]` The `perfect` case compares the filter of `greater` — it now passes the recipe to the download.
  - `[low]` `[patch]` The comment on `expectedFilterText` is not true on a frozen page — the same fix as above.
  - Intent alignment (descriptive)
  - `[low]` `[patch]` The filter is compared under `greater` only — the same fix as above.
  - `[low]` `[patch]` No test changes the threshold or the level on a frozen page — one new case does both.
  - `[false]` `[reject]` The present page is compared as a whole by the browser check only — the present suite also covers it.
  - `[false]` `[reject]` No unit test can show a cut label — the browser check measures it.
  - `[false]` `[reject]` The label shows in capitals — the league row always did.
  - `[false]` `[reject]` The reload is a new mount — the page has no reload from a ready state.
  - `[false]` `[reject]` No test can see a wrong league in the list statement — it has no visible effect.
  - `[false]` `[reject]` Frozen worlds carry old rates only — the known limit of the story.
  - `[false]` `[reject]` Two files of the story's list are unchanged — one is changed now, and the other needs no change.
  - `[false]` `[reject]` Two test files outside the story's list changed — the story asks the builder to name them, and the notes do.
  - Deferred ledger audit, Impeccable design review and OCR delegate: no finding. The must-discharge audit did not run, because an initiative ticket has no epic context.

### 2026-12-31 — Independent review of PR #327
- Each finding was checked against the code before a change.
  - 1 and 5 `[medium]` `[patch]` A mistyped league is hidden, and the label is easy to miss: the statement of state 51. The `league-mismatch` record in Problems is deferred.
  - 2 a to g `[medium]` `[patch]` Test gaps: see the second table of breaks.
  - 3 `[medium]` `[defer]` Sync can replace old prices one by one: entry for the architect, to do before the next league change.
  - 4a `[low]` `[patch]` An old price can lose its link: a page test and a sentence in state 51.
  - 4b `[low]` `[patch]` Two ledger entries for one string: the newer one cites the older one.
  - 6a, 6b, 6d, 6e `[low]` `[patch]` One date form, true comments, the text on trade links, and the file list above.
  - 6c `[low]` `[defer]` `docs/epics.md` still describes the empty page: entry for the PM.

## Design Notes

The choice is one value in the ready view, so no reader can choose again. The date had no form in `EXPERIENCE.md`. Its Copy Deck now owns one, `YYYY-MM-DD` in UTC. `expectedFilterText` in `pick-up-filter-support.tsx` ranks on `config.league`; the review changed it to the shown league. The new filter tests compare two real downloads and do not use it.

## Verification

**Commands:**
- `pnpm exec vitest run --project web --project advisor` -- expected: all pass
- `pnpm check:fast` -- expected: pass
- `git status --short data` -- expected: empty

**Agent browser checks:** On copies of the built and pruned `dist` outside the repository, at 1080x900 and 600x900, by the main agent. No click on a trade link.
1. `present-data` -- the build before and the build after, on the same data files: equal league row, rows, order, EV cells, marks, open rows, links, cost line and filter text.
2. `league-change` -- another league in the copied `config.json`: the label, complete at 1080, and prices, order and links equal to check 1.
3. `first-price` -- the same, with one price and the rates of the new league: no label, one priced row, no old price and no old link.
4. `second-change` -- copy 3 with a third league: the label of the second league, and only its one price.

## Auto Run Result

Status: built

- **Change:** after a league change, Crafting Bases keeps the prices, order and links of the newest earlier league under the frozen label, with a statement above the list. The first price of the active league ends them.
- **Files:**
  - `packages/web/src/load/shown-league.ts` (new): the choice of the league, and the text of the league row.
  - `packages/web/src/App.tsx`, `frame/header-controls.tsx`: one choice for each load, passed to the ranking, header, statement, links and Craft Cost.
  - `packages/web/src/shared/time.ts`: the one date form of the page.
  - `EXPERIENCE.md`: revision 48, with its pin in `trust-words.test.ts`.
  - Tests: `App/frozen-prices.test.tsx` and `load/shown-league.test.ts` are new. *Implementation Notes* names each changed expectation.
  - `docs/stories/deferred-work.md`: four entries, for UX (two), the architect and the PM.
- **Review:** 29 findings. One medium and six low were patched, two low were deferred as one entry, and 20 were rejected with the reasons in the log. The independent review of the PR then gave six findings, all patched or deferred.
- **Follow-up review:** not recommended. No high and one medium entry was patched.
- **Verification:** `vitest --project web` 820 of 820 passed after the merge with master. The browser checks passed. `data/` has no change of this story. The pre-push hook runs `pnpm check`.
- **Residual risks:** the two known limits of the story stay. The owner did not yet confirm the statement or the date form. Until the deferred sync entry is done, a sync can remove old prices under the label.
