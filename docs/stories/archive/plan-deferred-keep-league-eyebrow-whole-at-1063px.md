---
title: 'Keep the league eyebrow whole at the 1063px target: the slider gives width'
type: bugfix
ticket: ''
created: '2026-11-30'
status: built
baseline_revision: 'dd9e4b19e93c3aa43f35ce5339f7b0787781f2b8'
route: oneshot
route_source: auto
risk: low
review: quick
review_source: auto
lenses_ran: [quick, deferred-ledger-audit, must-discharge-audit, impeccable-design-review, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - '{project-root}/docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/DESIGN.md'
warnings: []
deferred:
  - summary: >-
      Decide whether the header may move at ready when the league eyebrow is not as wide as the 111px budget eyebrow (EXPERIENCE.md state 22 against DESIGN.md *The header's width budget*).
    evidence: |-
      In the cold load the brand block reserves the budget eyebrow (HEADER_EYEBROW_BUDGET_WIDTH, 111px) because the league is unknown. At ready its flex base becomes the real eyebrow. For Forbidden Rites nothing moves. For a league narrower or wider than 111px, and only on a frame short of width, the slider width changes at ready and the recipe, level and threshold label move by the difference (at most 51px). State 22 says the page never jumps; the width budget makes the slider depend on the eyebrow, which is known only at ready. A UX owner decides which document gives way.
    location: >-
      packages/web/src/frame/HeaderBar.tsx BrandBlock
    severity: low
---

<intent-contract>

## Intent

**Problem:** DESIGN.md rev 25 (`header-bar.layout`, `threshold-control.slider`, *The header's width budget*) orders three give-ways: the title cuts to the eyebrow's width, then the threshold slider shrinks from 75px to a 24px floor, then the eyebrow cuts. Today only the brand block yields (`minWidth: 0`) and the slider is fixed at 75px, so `Forbidden Rites` cuts at the 1063px target frame (deferred-work entry from spec-7-4).

**Approach:** Express the order in flex only. The title gets `contain: inline-size`, so the brand block's flex base is the eyebrow's full width, and the brand block grows into free space (the title cuts below its width). The threshold slot shrinks with a weight that dwarfs the brand block's, so on a deficit the slider (flex-basis 75px, min-width 24px) gives way first. Once the slot is at its min-content (slider at the floor), the brand block shrinks and the eyebrow cuts. The budget test in `App/header-bar.test.tsx` checks both frames against the reserved slot widths.

</intent-contract>

## Tasks & Acceptance

**Execution:**
- [x] `packages/web/src/theme/tokens.ts` -- add `sliderMinWidth: 24` to `headerControls`.
- [x] `packages/web/src/threshold/PayoutThreshold.tsx` -- the control row becomes a grid whose slider track is `minmax(24px, 75px)`; the slider has no fixed `width`.
- [x] `packages/web/src/frame/HeaderBar.tsx` -- `contain: inline-size` on the title. A filled threshold slot shrinks with a large weight. Export the shrink weight; the test holds the eyebrow width (111px in Inter).
- [x] `packages/web/src/App/header-bar.test.tsx`, `packages/web/src/threshold/payout-threshold.test.tsx` -- replace the overrun assertion with the budget: whole eyebrow at the target with the slider between floor and 75px (about 28px); slider at the floor and eyebrow cut at content-min. Assert the new styles.

**Acceptance Criteria:**
- Given the 1063px frame with the reserved slot widths, when the budget is computed, then the eyebrow (111px) fits whole and the slider is about 28px, above its 24px floor.
- Given the 1000px content-min frame, when the budget is computed, then the slider is at 24px and the eyebrow room is under 111px (cut with an ellipsis).
- Given the app in the browser at 1063px with league `Forbidden Rites`, then the eyebrow prints whole and the slider is between 24px and 75px; at 1000px the slider is 24px and the eyebrow cuts.

## Implementation Notes

Oneshot: about 40 changed lines in four source files and two tests; the design order is fully specified by DESIGN.md rev 25.

- Mechanism: the title has `contain: inline-size`, so the brand block (`flex: 1 1 auto`, `minWidth: 0`) has the full eyebrow as its flex base and grows into free space (the title cuts first). A filled threshold slot has flex-shrink `THRESHOLD_SLOT_SHRINK` (1,000,000) against the brand block's 1, so a deficit goes to the threshold slot until it reaches its min-content, then to the brand block (the eyebrow cuts).
- Surprise, found in the browser: a slider with `flex: 0 1 75px` and no width has a max-content of about 31.5px (Mantine's content), so the slot sized itself to that and the slider was 31.5px even on a wide frame. With `width: 75px` the min-content would be 75px and the slot could not shrink. The fix is a grid row (`auto auto minmax(24px, 75px)`): its min-content holds the slider at 24px and its max-content at 75px, so the flex chain sees both.
- In the cold load (state 22) the eyebrow is a blank. Review found that the slider then sat at 75px and jumped to about 44px at ready. The patch makes the brand block reserve the budget eyebrow (`HEADER_EYEBROW_BUDGET_WIDTH`, 111px) while the league is unknown, so the budget league does not move. The residual case for other league widths is in `deferred`.
- The brand block became its own `BrandBlock` component to keep `HeaderBar` under the 60-line lint limit.
- Browser measurement before review (session `poe-c791486ed0f1`, Inter loaded, dev data league `Forbidden Rites`, eyebrow text 110.56px): 1600px viewport (frame max 1072px): slider 75px, eyebrow whole. 1063px: slider 44.41px, brand 110.56px, eyebrow whole. 1059px: slider 40.41px, eyebrow whole. 1000px: slider 24px, brand 75.5px, eyebrow cut. One line at 64px each time, and no slot leaves the bar.

### Agent browser checks (after review)

Session `poe-c791486ed0f1`, dev server `pnpm dev --port 5191` (stopped with `pnpm dev:stop --port 5191`), run at 2026-11-30 10:37 +0100 against `git rev-parse HEAD` = `dd9e4b19e93c3aa43f35ce5339f7b0787781f2b8` with a dirty tree (the uncommitted reviewed diff, after the last review fix). Inter loaded, league `Forbidden Rites` (eyebrow text 110.56px).

1. Target frame, viewport 1063px (bar 1015px): pass. Brand 110.56px, eyebrow whole (client 111, scroll 111), title cut (111 of 148px), slider 44.41px, threshold slot 217.89px, bar 64px tall, nothing leaves the bar. Screenshot: `C:/Users/ilyal/AppData/Local/Temp/claude/2b8241d3fce499d0/f26a26dc-8a12-4b1f-bc82-ecb417d3b074/scratchpad/after-review-header-1063.png`
2. Content-min, viewport 1000px (bar 952px): pass. Slider 24px, brand 75.5px, eyebrow cut with an ellipsis (76 of 111px), one line, nothing leaves the bar. Screenshot: `C:/Users/ilyal/AppData/Local/Temp/claude/2b8241d3fce499d0/f26a26dc-8a12-4b1f-bc82-ecb417d3b074/scratchpad/after-review-header-1000.png`
3. Wide frame, viewport 1600px (frame max 1072px): pass. Slider 75px, eyebrow whole. The title cuts at 137px; that is the frame's maximum width, and this change did not alter it. Screenshot: `C:/Users/ilyal/AppData/Local/Temp/claude/2b8241d3fce499d0/f26a26dc-8a12-4b1f-bc82-ecb417d3b074/scratchpad/after-review-header-1600.png`

## Plan Change Log

## Review Triage Log

### 2026-11-30 — Review pass
- verdicts: 10 findings — high 0, medium 2, low 5, false 3, maybe-false 0
- findings:
  - `[medium]` `patch` (quick) The controls jump at ready: the blank cold-load eyebrow leaves the slider at 75px, then it shrinks when the league arrives (state 22). — Verified: `contain` makes the brand's flex base the blank eyebrow. Fixed: while `league === undefined` the brand block's flex base is `HEADER_EYEBROW_BUDGET_WIDTH` (111px); the cold-load test asserts it. Other league widths are in `deferred`.
  - `[low]` `patch` (quick) The budget test does not pin about 28px, and the eyebrow check is true by construction. — Fixed: asserts `{ slider: 28, eyebrow: 111 }` at the target and an eyebrow of 52px at content-min, the DESIGN.md table values.
  - `[low]` `patch` (quick) The payout test does not assert `display: grid` or an empty slider `width`. — Fixed: both asserted.
  - `[low]` `patch` (quick) `gridAutoFlow: 'column'` is redundant. — Fixed: removed.
  - `[false]` `reject` (quick) AC3 browser evidence is missing from the diff. — The agent-browser rule records it after review; the record is under *Agent browser checks (after review)*.
  - `[low]` `patch` (ocr-delegate) The budget test re-implements the arithmetic and never reads the shrink weight or the grid. — Same root cause as the budget-test row. The style wiring is asserted in the slot, brand and payout tests; the layout is measured in the browser record.
  - `[false]` `reject` (ocr-delegate) `THRESHOLD_SLOT_SHRINK` has an unstated coupling to the brand block. — Its JSDoc says that it dwarfs the brand block's 1.
  - `[false]` `reject` (ocr-delegate) `gridAutoFlow` nit. — Duplicate of the quick row; removed there.
  - `[medium]` `patch` (impeccable-design-review) The controls jump at ready (state 22). — Same root cause and fix as the first row.
  - `[low]` `patch` (impeccable-design-review) The grid row relies on `nowrap` inherited from the header. — Fixed: the row sets `whiteSpace: 'nowrap'` itself, and the test asserts it.
  - deferred-ledger-audit: 0 findings. must-discharge-audit: 0 findings (no epic).

## Verification

**Commands:**
- `pnpm --filter @poe/web exec vitest run src/App/header-bar.test.tsx src/threshold/payout-threshold.test.tsx src/theme/tokens.test.ts` -- expected: pass
- `pnpm check` -- expected: pass

**Agent browser checks:**
1. Header at the target frame (viewport 1063px), dev server with the dev data: measure the brand block, the eyebrow (scrollWidth vs clientWidth) and the slider. Expected: eyebrow whole, slider between 24px and 75px, one line, title cut. Screenshot.
2. Header at content-min (viewport 1000px): slider 24px, eyebrow cut with an ellipsis, one line, nothing leaves the bar. Screenshot.
3. Header at a wide frame (viewport 1400px): slider 75px, eyebrow and title whole. Screenshot.

## Auto Run Result

Status: built

- **Change:** the header now gives way in the order DESIGN.md rev 25 sets. The title cuts first, then the threshold slider shrinks from 75px to a 24px floor, then the league eyebrow cuts. At the 1063px target `Forbidden Rites` prints whole (slider 44.41px in the browser, 28px in the reserved-width budget). At the 1000px content-min the slider is at 24px and the eyebrow cuts.
- **Files:**
  - `packages/web/src/frame/HeaderBar.tsx`: the title has `contain: inline-size`; a `BrandBlock` component reserves the budget eyebrow (111px) in the cold load; a filled threshold slot has a large flex-shrink (`THRESHOLD_SLOT_SHRINK`); a `slotSize` helper.
  - `packages/web/src/threshold/PayoutThreshold.tsx`: the control row is a grid `auto auto minmax(24px, 75px)` with `nowrap`; the slider has no fixed width.
  - `packages/web/src/theme/tokens.ts`: `headerControls.sliderMinWidth` = 24.
  - `packages/web/src/App/header-bar.test.tsx`: the budget test pins slider 28px with the eyebrow whole at the target, and an eyebrow of 52px at content-min; it asserts the slot, title and cold-load brand styles.
  - `packages/web/src/threshold/payout-threshold.test.tsx` and `packages/web/src/theme/tokens.test.ts`: the grid row, no fixed slider width, and the floor in DESIGN.md.
- **Review (quick set, 5 lenses, 10 findings):** 7 patch rows in 5 entries (one medium entry: the cold-load jump; four low entries: the budget test pin, the payout test asserts, the redundant `gridAutoFlow`, the row's own `nowrap`). 3 rejected as false: AC3 evidence is in the after-review browser record; the shrink weight's JSDoc already names the brand block's 1; a duplicate nit. 1 deferred item: the slider still moves at ready for a league whose eyebrow is not 111px wide (a UX decision between state 22 and the width budget).
- **Follow-up review recommended:** false. One medium entry was patched and no high.
- **Verification:**
  - `vitest run` on `src/App src/threshold src/theme src/App.test.tsx`: 171 tests pass.
  - `pnpm check`: 8 of 8 pass.
  - The after-review agent browser record above passes at 1063px, 1000px and 1600px.
- **Residual risk:** the cold-load browser state was not captured live; the unit test asserts the brand block's cold-load flex base.
