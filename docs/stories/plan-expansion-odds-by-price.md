---
title: 'Crafted expansion lines by price, with their odds on screen'
type: feature
ticket: ''
created: '2026-11-30'
status: built
baseline_revision: '9e57635'
route: full
route_source: dispatch
context:
  - '{project-root}/docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/explorations/exploration-ev-share-2026-11-30.md'
  - '{project-root}/docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/mockups/ev-share-variants-2026-11-30.html'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The expansion sorts priced lines by contribution to EV and shows no odds, so the player cannot see how rare a line is or what it carries of the payout.

**Approach:** Owner decisions of 2026-11-30: price order (ties by contribution, then key), variant D with `1 in N` on screen and D's tooltip, chase cells as the top three by price, no odds on pending lines. Spines first (PRD FR-2/FR-8, spine AD-17, EXPERIENCE, DESIGN), then `core` and `web`.

**Success signal:** at 1063 and 1000 px every summand line prints `1 in N`, its tooltip gives the share of the payout before Craft Cost, and no expansion cell overflows.

## Boundaries & Constraints

**Always:** `core` owns the order; `web` reorders nothing and only formats `probability` and `contribution / grossPayout` for display (AD-17). Odds only on summands.

**Never:** touch the crafted cost model (issue #227 is in flight elsewhere). Edit `packages/web/vite.config.ts`.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior |
|----------|--------------|---------------------------|
| Price beats contribution | 100 div at 1/16 vs 20 div at 8/16 | 100 div line first |
| Price tie | four lines at 5 div | by contribution, then canonical key |
| Below threshold | three lines under the threshold | after every summand, by price, then contribution, then key; no odds |
| Pending | no price | no odds |
| Odds rounding | p = 1/4237, 1/9950, 1/999,600, 1/1,234,567 | `1 in 4,200`, `1 in 10,000`, `1 in 1M`, `1 in 1.2M` |
| Share | 0.13 of 0.56; 0.004 of 1 | `23%`; `< 1%` |
| ≈ row | uniform-prior | ≈ once on the context line, never on a line |

</frozen-after-approval>

## Code Map

- `packages/core/src/rank-crafted-row.ts` -- `compareSummands`, `compareCombinations` (below-threshold contributions passed in from `scanSummands`). `rank.ts` reuses `compareCombinations` for recipeless classes, so their priced lines also order by price (EXPERIENCE.md *Line order* covers every panel).
- `packages/contracts/src/ranked-row.ts` -- the order descriptions of `summands` and `combinations`.
- `packages/web/src/list/expansion/class-lines.ts`, `display-rows.ts` -- `LineOdds` on summand lines only.
- `packages/web/src/list/expansion/ExpansionLine.tsx` -- `OddsCell` and the odds tooltip.
- `packages/web/src/list/ExpansionPanel.tsx` -- the odds cue under the context line.
- `packages/web/src/list/format.ts` -- `oddsText`, `shareText`, the tooltip and cue copy.
- `packages/web/src/theme/tokens.ts` -- the 80px odds column.

## Tasks & Acceptance

**Execution:**
- [x] PRD rev 45, spine rev 55, EXPERIENCE rev 42, DESIGN rev 29, `.memlog.md`, exploration status.
- [x] `core` order and its tests (`rank/line-order.test.ts`).
- [x] `web` odds cell, tooltip, cue and tests (`list/expansion/odds.test.tsx`, `crafted-lines.test.ts`, `chase-cells.test.tsx`).

**Acceptance Criteria:**
- Given each matrix row, then the page behaves as the matrix says, and `pnpm check` passes.
- Given every crafted panel fully open at 1063 and 1000 px, then no expansion cell overflows.

## Implementation Notes

- Implemented directly in this session: the Orca dispatch forbids helper workers.
- Owner rulings relayed by the coordinator: PRD FR-2 and AD-17 change with decision 3; below-threshold lines get no odds; the last tie-break is the canonical key, because `core` cannot see the rendered text.
- The tooltip opens above the odds: at 455px it cannot open to the right inside the frame, and Mantine's flip put it over its own line.
- The cue sits on its own line: name (154px) + ≈ sentence (638px) + cue (360px) exceeds the 906px context line at 1000px.

### Agent browser checks

- Session `poe-3d82458e7c7d`, `pnpm dev` on port 5173, 2026-11-30, committed data, `perfect`, ilvl 82, 0.25 div.
- All 20 crafted panels open with every group revealed (2,403 lines, 981 with odds). Widest odds `1 in 550,000` at 77.2px in the 80px cell. Combination cell 433px at 1063, 370px at 1000; the synthetic `* pinned T1 Triggered Spell Dmg · T1 Spell Crit Chance` measures 346px. No cell overflows at either frame. Pass.
- Context line: two lines with the cue; three at 1000px on a jewel row with ≈, whose ≈ sentence and jewel clause already wrapped there before this change.
- Tooltip on Wands: `6% of the payout before Craft Cost · 1 in 5,500 · adds 0.04 div per attempt`, above the odds, inside the frame.

## Verification

**Commands:**
- `pnpm check` -- expected: exit 0

## Code Review

### 2026-11-30

**Code review complete.** 0 `decision-needed`, 7 `patch`, 0 `defer`, 14 rejected. Lenses: blind-hunter, edge-case-hunter, verification-gap, intent-alignment, impeccable-design-review (no findings), ocr-delegate. None failed.

- [x] [Review][Patch] Recipeless classes now order priced lines by price through the shared `compareCombinations`; nothing tests or records it (ocr, edge, verification-gap, blind, intent) [packages/core/src/rank.ts:244] — test added in `rank/recipeless.test.ts`; plan Code Map names it; EXPERIENCE *Line order* already covers every panel.
- [x] [Review][Patch] `docs/epics.md` Story 3.5 still requires contribution order and forbids price order (blind) [docs/epics.md:2386] — the ACs now cite FR-2's order and FR-8's odds, following the owner ruling.
- [x] [Review][Patch] AD-17 restated FR-2's predicate instead of citing it (blind) [ARCHITECTURE-SPINE.md AD-17] — now cites FR-2 and keeps only the canonical-key mechanism.
- [x] [Review][Patch] PRD said "odds per craft"; every display string says "per attempt" (blind, intent) [prd.md FR-2, FR-8] — PRD reads "per attempt".
- [x] [Review][Patch] The chase test asserted only that Life's and ES's odds differ (blind) [packages/web/src/recipe/craft-recipe/chase-cells.test.tsx:216] — now asserts Life's N is larger.
- [x] [Review][Patch] No test for empty odds on pruned and not-counted lines, or for a Raw Base panel without the cue (blind) [packages/web/src/list/expansion/odds.test.tsx] — tests added.
- [x] [Review][Patch] `ODDS_CUE` hard-coded the middle dot (blind) [packages/web/src/list/format.ts] — uses `JOINER`.

Rejected:
- false — `oddsText` prints `1 in NaN` at p = 0 (blind, ocr): a summand needs p > 0 (`countedProbability` returns `p` only when `p > 0`), and only summands carry odds.
- false — the odds cell can wrap (blind): the line's `whiteSpace: nowrap` is inherited by every cell.
- false — "any six-digit form is one width" assumes the comma's advance (blind): every six-digit form has exactly one comma, so the comma's advance is the same in all of them.
- false — ≈ shows on a pending `—` row (edge): a pending crafted row has no summand, so no line prints odds and the ≈ sentence stays off.
- false — PRD FR-8 carries display mechanism (blind): the share of the payout is what the player gets; the tooltip, the cue and the strings stay in EXPERIENCE.
- false — FR-2's rationale ignores the collapsed row (blind, intent): FR-2 states the expansion prints the odds; the owner chose price order for the chase cells (decision 3) knowing the row shows no odds.
- false — footer legend and EV tooltip miss the new ≈ case (blind): both say only "some roll odds are estimated", which holds unchanged.
- low — `1 in 1,000,000M` past a billion overflows (edge): p < 1e-9 needs tiers far rarer than any in the weights; a billions form adds spec surface for an unseen case.
- low — the tooltip says "before Craft Cost" on a jewel row (blind): still true, since the jewel's Craft Cost is 0.
- low — the source guard in `display-rows.test.ts` misses destructured reads and pins an ordered list (blind): a stronger parser adds complexity to a test-only guard.
- low — `compareCombinations`' optional map allocates per call and lets a caller drop the contribution tie (blind, edge): only the recipeless caller omits it, and it has no contributions.
- low — Mantine may flip the tooltip under the sticky header; the label sets no typography (blind): the flip only moves it below; the theme's tooltip styles give the `mark-tooltip` shell, as on the row's marks.
- low — the OddsCell inline cursor and underline belong in CSS (ocr): the file's convention is inline token styles.
- rejected by plan — widths have no committed browser test (intent): the plan's acceptance is an agent-browser measurement, recorded above; the widest tooltip at 1000px measured 491px inside the frame (`< 1% of the payout before Craft Cost · 1 in 550,000 · adds < 0.01 div per attempt`).

Screenshots: `C:/Users/ilyal/AppData/Local/Temp/claude/850dc656d1181782/9469939b-fd08-47b7-976b-295e237be1a8/scratchpad/shots/wands-1063-tooltip.png`, `.../shots/bows-1063.png`, `.../shots/bows-1000.png`, `.../shots/widest-odds-1000-tooltip.png` (same folder).
