---
title: 'Unit filter on the column header and a two-row header bar'
type: feature
ticket: ''
created: '2026-11-30'
status: in-progress
baseline_revision: '3497d8fba99f5b1fd7c4942d005df59f5d0ee552'
route: full
route_source: auto
risk: medium
review: ''
review_source: ''
lenses_ran: []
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
- `packages/web/src/list/RankedList.tsx` -- `Branch` owns `grown` per positional key and clears it when `remaining <= 0`. Lift grown flags into `RankedList`, keyed by branch kind, and clear them on the unfiltered length only.
- `packages/web/src/App.tsx` `ReadyBody` -- owns the filter state (it renders `ListStatement` above `RankedList`); the pick-up filter reads the ranking upstream and stays untouched.
- `packages/web/src/list/list-statement.ts` -- add the empty-`Bases` statement; it replaces any other statement while it holds.
- `packages/web/src/list/display-rows.ts` -- `ListRow.unit` is `'raw'` or the class unit; `toListBranches` returns `[raw, crafted]` under state 35. Unchanged.
- Tests: `App/header-bar.test.tsx`, `App.test.tsx` (title), `App/page-chrome.test.tsx`, `list/ranked-list.test.tsx` (column labels).

## Tasks & Acceptance

**Execution:**
- [ ] `docs/ux-designs/.../EXPERIENCE.md`, `DESIGN.md`, both header mockups, `.memlog.md` -- spine edits per the exploration's *What follows*; retire the rev 26/39 header shift at ready.
- [ ] `HeaderBar.tsx`, `tokens.ts`, header tests -- the two-row header.
- [ ] `ColumnHeader.tsx`, `RankedList.tsx`, `App.tsx`, `list-statement.ts` and new tests -- the unit control and the filtered view.

**Acceptance Criteria:**
- Given the ready page at 1063 and 1000 px, when the header renders, then the league sits alone on the first row, no title renders, the controls fit one row and the slider is 75 px.
- Given each matrix row, when the player acts, then the page behaves as the matrix says, and `pnpm check` passes.

## Implementation Notes

## Plan Change Log

## Review Triage Log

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
