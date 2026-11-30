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

- `packages/core/src/rank-crafted-row.ts` -- `compareSummands`, `compareCombinations` (below-threshold contributions passed in from `scanSummands`).
- `packages/contracts/src/ranked-row.ts` -- the order descriptions of `summands` and `combinations`.
- `packages/web/src/list/expansion/class-lines.ts`, `display-rows.ts` -- `LineOdds` on summand lines only.
- `packages/web/src/list/expansion/ExpansionLine.tsx` -- `OddsCell` and the odds tooltip.
- `packages/web/src/list/ExpansionPanel.tsx` -- the odds cue under the context line.
- `packages/web/src/list/format.ts` -- `oddsText`, `shareText`, the tooltip and cue copy.
- `packages/web/src/theme/tokens.ts` -- the 80px odds column.

## Tasks & Acceptance

**Execution:**
- [x] PRD rev 44, spine rev 54, EXPERIENCE rev 41, DESIGN rev 28, `.memlog.md`, exploration status.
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
