---
title: 'Unit filter on the column header and a two-row header bar'
type: feature
ticket: ''
created: '2026-11-30'
status: built
baseline_revision: '3497d8fba99f5b1fd7c4942d005df59f5d0ee552'
route: full
route_source: auto
risk: medium
review: thorough
review_source: auto
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, must-discharge-audit, impeccable-design-review, ocr-delegate]
review_loop_iteration: 0
context:
  - '{project-root}/docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/explorations/exploration-crafted-vs-raw-2026-11-30.md'
  - '{project-root}/docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md'
  - '{project-root}/docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/DESIGN.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** On every visit the owner scans every Item Class's EV, but most crafted rows sit behind `+ Read the remaining N rows`, spread among Raw Bases. The header is too dense: the title reads `Worth pic…` and the threshold slider sits at its 24px floor.

**Approach:** Follow the exploration's Decisions 1–3 (owner rulings of 2026-11-30): the column label becomes the segmented `All · Item classes · Bases` control, filtering in the page only, and the header drops its title and puts the league on its own row above the controls. UX spines first, then the build.

**Success signal:** at 1063 px, `Item classes` gathers every crafted row with its global rank numeral, the bound counts the filtered list, and the header shows the league on its own row and the slider at 75 px.

## Boundaries & Constraints

**Always:** rank numerals and top-5 emphasis stay those of the whole list. The grown state, open panels and the filter reset on reload and survive each other's changes. The Pick-up Filter download and the Unrankable appendix ignore the filter. `core` is unchanged. No on-screen word for the unit control says "filter". Owner confirmations: open panels stay open across a filter change; no PRD change; the two-click cost is accepted, and the "keep the title" and "one-line header bar" rulings are reversed.

**Never:** persist the filter. Widen `{spacing.col-name}`. Edit `prd.md` or the architecture spine. Edit `packages/web/vite.config.ts`.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Item classes | committed data, `Item classes` | crafted rows only, global numerals (gaps), top 20 then `+ Read the remaining N rows`, N = crafted rows − 20 | — |
| Grown survives | grow under `All`, pick `Bases` (≤ 20 rows), back to `All` | list still grown | — |
| Panels survive | open a Raw Base panel, pick `Item classes`, back to `All` | the panel shows again, open | — |
| Empty Bases | no Raw Base on the list, `Bases` | one list statement, no rows; the column header stays | — |
| State 35 | uncostable recipe, `Item classes` / `Bases` | that branch alone, its own order and affordance | — |
| Reload | any filter value | `All`, short list, panels closed | — |

</frozen-after-approval>

## Code Map

- `packages/web/src/frame/HeaderBar.tsx` -- `BrandBlock`, `HEADER_TITLE`, `HEADER_TITLE_WIDTH`, `HEADER_EYEBROW_BUDGET_WIDTH`, `THRESHOLD_SLOT_SHRINK`, `slotSize`. Becomes a league row over one controls row; the title, the budget eyebrow and the eyebrow-driven slider shrink retire.
- `packages/web/src/theme/tokens.ts` -- `header-height` (64px) must follow DESIGN's new token.
- `packages/web/src/list/ColumnHeader.tsx` -- `COLUMN_LABELS.name` becomes the unit control; reuse `shared/SegmentedGroup.tsx` (aria-current active span, buttons) in the column-header type role.
- `packages/web/src/list/RankedList.tsx` -- `Branch` owns `grown` per positional key and clears it when `remaining <= 0`. Lift grown flags into `RankedList`, keyed by whole-branch position, and clear them on the unfiltered length only.
- `packages/web/src/App.tsx` `ReadyBody` -- owns the filter state (it renders `ListStatement` above `RankedList`); the pick-up filter reads the ranking upstream and stays untouched.
- `packages/web/src/list/list-statement.ts` -- add the state 50 copy; `ReadyBody` makes it replace any other statement while it holds.
- `packages/web/src/list/display-rows.ts` -- `ListRow.unit` is `'raw'` or the class unit; `toListBranches` returns `[raw, crafted]` under state 35. Unchanged.
- Tests: `App/header-bar.test.tsx`, `App.test.tsx` (title), `App/page-chrome.test.tsx`, `list/ranked-list.test.tsx` (column labels).

## Tasks & Acceptance

**Execution:**
- [x] `docs/ux-designs/.../EXPERIENCE.md`, `DESIGN.md`, both header mockups, `.memlog.md` -- spine edits per the exploration's *What follows*; retire the rev 26/39 header shift at ready.
- [x] `HeaderBar.tsx`, `tokens.ts`, header tests -- the two-row header.
- [x] `ColumnHeader.tsx`, `RankedList.tsx`, `App.tsx`, `list-statement.ts` and new tests -- the unit control and the filtered view.

**Acceptance Criteria:**
- Given the ready page at 1063 and 1000 px, when the header renders, then the league sits alone on the first row, no title renders, the controls fit one row and the slider is 75 px.
- Given each matrix row, when the player acts, then the page behaves as the matrix says, and `pnpm check` passes.

## Implementation Notes

- Implemented directly in this session, not by a coding subagent: the Orca dispatch forbids helper workers unless the task asks, and the spine edits needed the same context. The review lenses ran as subagents, as the task's bmad-build asks.
- Owner addition mid-build (relayed by the coordinator, 2026-11-30): `Filter ▾` and the sync button move onto the league row; the controls row holds recipe, level and threshold. Spines, mockups, build and tests carry it. The sync slot widens to 137px, closing DESIGN's `[OPEN]` on `Synced 365d ago ▾`.
- Measured in Inter in the browser (frame inner 1015px at 1063, 952px at 1000): controls row 657–682px across Craft Cost forms, league-row actions 224px, slider 75px at both frames.
- `unit-view.ts` lives in `list/ranked-list/` because `list/` hit its 25-file cap (`test/directory-structure.test.ts`).
- State 50's `Bases` copy names the settings and no cause (`No base is on the list at your Payout Threshold of N.NN div and ilvl <level>.`), after review showed the first wording blamed the threshold when no base is tracked.

### Agent browser checks (after review)

- Session `poe-a69e1cc0936b`, `pnpm dev` on port 5173, run 2026-11-30 12:53 local, against `35957a8028fe8494a665c49f080d9e76ca74886e` with a clean tree.
- 1063 px frame (1015 px inner) and 1000 px frame (952 px inner): header 80 px; league row = league, Filter, Synced; controls row = recipe, level, threshold; slider 75 px; unit control 204 px inside the 220 px name column. Pass.
- `Item classes`: crafted rows only; numerals 1, 11 (Bows), 14 (Gloves (Int)), 17, 19, 20; `+ Read the remaining 20 rows`. Pass at both frames.
- Grow under `All` (56 rows) with a Raw Base panel open; `Bases` 16 rows, panel shown; `Item classes` 40 rows, still grown, panel hidden; `All` 56 rows, panel open again. Pass.
- Reload: `All`, 20 rows, `+ Read the remaining 36 rows`, no panel, localStorage empty. Pass.
- Screenshots: `C:/Users/ilyal/AppData/Local/Temp/claude/ddd6ff51b08695ad/774332c2-753b-4c3a-a149-8283e9d1a409/scratchpad/shots/ready-all-1063.png`, `C:/Users/ilyal/AppData/Local/Temp/claude/ddd6ff51b08695ad/774332c2-753b-4c3a-a149-8283e9d1a409/scratchpad/shots/ready-all-1000.png`, `C:/Users/ilyal/AppData/Local/Temp/claude/ddd6ff51b08695ad/774332c2-753b-4c3a-a149-8283e9d1a409/scratchpad/shots/item-classes-1063.png`, `C:/Users/ilyal/AppData/Local/Temp/claude/ddd6ff51b08695ad/774332c2-753b-4c3a-a149-8283e9d1a409/scratchpad/shots/item-classes-1000.png`, `C:/Users/ilyal/AppData/Local/Temp/claude/ddd6ff51b08695ad/774332c2-753b-4c3a-a149-8283e9d1a409/scratchpad/shots/bases-1063.png`.

## Plan Change Log

## Review Triage Log

Pass 1: 8 lenses. Verdicts: high 0, medium 3, low 6, false 3, rejected by ruling 2.

| Finding | Verdict | Route | Evidence / action |
|---|---|---|---|
| Grown flags keyed `single`/`raw`/`crafted` lose the first branch's flag entering state 35, and an inactive key's flag is never cleared (blind, edge, ocr, verification-gap) | medium | patch | Real: old positional key kept it. Flags now keyed by whole-branch index; stale check runs over every set flag, so a missing branch clears |
| State 50 `Bases` copy blames the threshold when no base is tracked or the level hides it (blind, edge) | medium | patch | Real for `tracked: [bows, staves]`. Copy now names the settings, no cause; spine, memlog and test updated |
| Skeleton segments look clickable but do nothing (impeccable, edge) | low | patch | `SegmentedGroup` gains `isInert`; skeleton buttons are `disabled`, CSS gives no pointer, hover or press |
| No test: state 50 replacing state 25, the class copy, emphasis under a filter, active weight (verification-gap, blind) | medium | patch | Tests added in `App/unit-control.test.tsx` |
| *What survives a reload* rule contradicts the persisted filter file name (blind) | low | patch | Rule restated: settings live on the controls row; the modal's file name is the one persisted value outside it |
| DESIGN comment on the `title` role names the header; header prose carries rationale (blind) | low | patch | Comment and prose rewritten |
| Sync slot `[OPEN]` (136.1px in a 134px slot) now cheap to close (blind) | low | patch | Slot 137px; DESIGN updated |
| Mockups lack the level toggle and filter button; stale state 25 sample (blind) | low | patch | Added in both mockups with the owner's row split; sample uses the Copy Deck string |
| Third recipe would overflow the controls row (blind, edge) | low | patch | After the row split the controls row has about 270px spare at 952px; DESIGN states a third segment adds about 70px |
| Empty-string league collapses the league row (ocr, edge, blind) | false | reject | `LeagueIdSchema` is `z.string().min(1)`; an empty league is refused at load |
| `unit-empty` hides `honest-empty` on a list with no rows (ocr) | false | reject | State 23 requires rows (`isHonestEmpty` counts > 0), so the list is not empty while it holds |
| Unit control may overflow the 220px name column (edge) | false | reject | Measured about 187px uppercase in the browser at 1063 and 1000 |
| Removed `h1` leaves no heading for assistive technology (blind, edge) | rejected | ruling | EXPERIENCE.md *Accessibility Floor* specifies no screen-reader behaviour (AGENT-WORKFLOW.md *Review brief* rule 1) |
| `SegmentedGroup` look shapes differ (ocr) | low | reject | Maintainability only, no named harm; the column look is used once |
| No test that the download and the appendix ignore the control (intent, blind) | low | reject | They take no `unit` input: `unit` lives in `ReadyBody` below the download's ranking and is not passed to `UnrankableAppendix` |

## Design Notes

The filter state lives in `ReadyBody`, because the statement above the column header depends on it. `RankedList` receives `unit` and filters each branch by `row.unit`; under state 35 the hidden branch is dropped, and the grown flag of each branch is stored by kind (`single`, `raw`, `crafted`), so dropping one never hands its flag to the other. The grown flag clears only when the unfiltered branch drops to 20 rows or fewer. The open set is already keyed by row key, so panels survive a filter change as they survive a threshold change.

## Verification

**Commands:**
- `pnpm --filter @poe/web test` -- expected: all pass
- `pnpm check` -- expected: exit 0

**Agent browser checks:**
- At a 1063 px frame and at a 1000 px frame: the header shows the league on its own row, no title, the controls on one row, slider width 75 px; screenshot.
- `Item classes`: crafted rows only, numerals with gaps (Bows 11), `+ Read the remaining N rows` with N = crafted − 20; screenshot.
- Grow under `All`, switch `Bases`, back to `All`: still grown. Open a panel, switch away and back: still open.
- Reload: `All`, short list.
