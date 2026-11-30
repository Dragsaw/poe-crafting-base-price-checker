---
title: 'Copy Deck notes for the pool empty and augment exhausted appendix rows'
type: feature
ticket: ''
created: '2026-11-30'
status: built
baseline_revision: '86089e895005ae32fadf4663270cbe52dfe5250b'
route: oneshot
route_source: auto
risk: low
review: quick
review_source: auto
lenses_ran: [quick, deferred-ledger-audit, must-discharge-audit, impeccable-design-review, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - '{project-root}/docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md'
warnings: []
deferred: []
---

<intent-contract>

## Intent

**Problem:** FR-4 (PRD rev 41) names `pool empty` and `augment exhausted`, and says a cause under one Craft Recipe reads differently from a class-wide one. The EXPERIENCE.md Copy Deck (rev 36) gives the state-15b note (`ranks once the weights file gives each slot a mod that rolls`) and the state-15c note (`with <recipe> orbs at ilvl <level> only · may rank under another recipe`). `APPENDIX_NOTES` in `packages/web/src/list/UnrankableAppendix.tsx` has no note for either reason, prints a row with `recipeId` like a class-wide one, and its comment and the JSDoc of `UnrankableReason` in `packages/core/src/rank.ts` still say FR-4 names no words for them.

**Approach:** Add the state-15b note to `APPENDIX_NOTES` for a class-wide `pool empty` row. A row with `recipeId` (`pool empty` or `augment exhausted`) prints the state-15c note built from the active recipe's option word and the Crafting Item Level, which `App.tsx` passes to `UnrankableAppendix`. The state-16 note still follows. Both comments cite FR-4 and the Copy Deck. Web tests cover the three cases.

</intent-contract>

## Tasks & Acceptance

**Execution:**
- [x] `packages/web/src/list/UnrankableAppendix.tsx` -- add the 15b note to `APPENDIX_NOTES`; add `recipeScopedNote(recipeWord, level)`; take `recipeWord` and `itemLevel` props; a row with `recipeId` takes the 15c note in place of the reason note; fix the `APPENDIX_NOTES` comment.
- [x] `packages/web/src/App.tsx` -- pass `recipeWord={recipe?.word}` and `itemLevel={level}` to `UnrankableAppendix`.
- [x] `packages/core/src/rank.ts` -- `UnrankableReason` JSDoc: FR-4's five causes; the Copy Deck owns their words.
- [x] `packages/web/src/list/unrankable-appendix.test.tsx` -- replace the "no reason note" pair-failure test with: class-wide `pool empty` prints the 15b note; a `recipeId` row (`pool empty`, `augment exhausted`) prints the 15c note with the recipe word and level; state-16 note follows in each.

**Acceptance Criteria:**
- Given a class-wide `pool empty` row, when the appendix renders, then its note is `ranks once the weights file gives each slot a mod that rolls`.
- Given a `pool empty` or `augment exhausted` row with `recipeId` while the `greater` recipe and ilvl 82 are active, when the appendix renders, then its note is `with greater orbs at ilvl 82 only · may rank under another recipe`.
- Given either row whose class has a ranking Raw Base, when the appendix renders, then `some of its bases still rank, sold as is` follows the reason note after the joiner.

## Implementation Notes

Oneshot: about 40 changed lines in four files, one component and its tests.

- `recipeScopedNote` stays module-private: knip rejects an export that only the module uses.
- Review patch: `appendixNote` branches on `recipeId` alone. A recipe-scoped row with no recipe word gets no reason note, never the class-wide 15b note.
- Added `packages/web/src/App/pool-empty-appendix.test.tsx`: the class-wide 15b note and the state-16 note through the whole page.
- Surprise: no fixture of valid data reaches a recipe-scoped pair failure through the page. Every try (a shared modGroup for `augment exhausted`, a suffix tier above the level with the entry floor at or below it, weight-0 tiers under the perfect floor) gave `class disagrees with weights file` or a class-wide `pool empty`. The cross-file checks (AD-17) catch these first. So the 15c note is covered at component level only.

### Agent browser checks (after review)

- Session `poe-4f9a90ee8c61`, `pnpm dev --port 5191`, run at 2026-11-30 10:09 local against HEAD `86089e895005ae32fadf4663270cbe52dfe5250b` with the tree dirty (the uncommitted change under review).
- `appendix-notes`: pass. The published data has no Unrankable class under perfect/82, perfect/79, greater/79 or greater/82: the appendix reads `Appendix: Unrankable — 0 Item Classes` in each. No old-reason row exists to compare, and no `pool empty` or `augment exhausted` row exists to read. The component and page tests carry the new notes. Screenshot: `C:/Users/ilyal/AppData/Local/Temp/claude/80d15ba38483e1de/2c335374-e124-480b-bb65-522f9618295d/scratchpad/shots/appendix-notes.png`.
- `pnpm dev:stop --port 5191` freed the port.

## Plan Change Log

## Review Triage Log

### 2026-11-30 — Review pass
- verdicts: 7 findings — high 0, medium 0, low 5, false 0, maybe-false 0 (two lenses had zero findings)
- findings:
  - `[low]` `patch` (ocr-delegate) A `recipeId` row with `recipeWord` undefined falls back to the class-wide 15b note — unreachable today (`forRecipe` drops recipe rows when no recipe is active), but the props allow it; `appendixNote` now branches on `recipeId` alone and gives no reason note without a word; a component test covers it.
  - `[low]` `patch` (impeccable-design-review) Same root cause as above — same fix.
  - `[low]` `patch` (quick) Same root cause as above — same fix.
  - `[low]` `reject` (quick) App wiring of `recipeWord` and `itemLevel` has no page-level test — both props are required in the type, so a missing prop fails typecheck; no valid-data fixture reaches a recipe-scoped pair failure through the page (cross-file checks catch it first, see Implementation Notes), so the test would need a mocked ranking. A page test of the class-wide 15b note was added instead.
  - `[low]` `reject` (quick) Tests do not tie the 15c text to the row's own `recipeId` — `forRecipe` keeps only the active recipe's scoped rows (ADV-13 narrowing), so the active word is the row's recipe; guarding a future change of that narrowing adds a branch for a case nobody meets.
  - `[low]` `patch` (quick) The describe label still names retired state 36 — renamed to `the note cell (states 14 to 16)`.
  - (deferred-ledger-audit, must-discharge-audit) zero findings.

## Verification

**Commands:**
- `pnpm vitest run packages/web/src/list/unrankable-appendix.test.tsx packages/web/src/App` -- expected: all pass, including `packages/web/src/App/pool-empty-appendix.test.tsx`.
- `pnpm check` -- expected: 8 passed, 0 failed.

**Agent browser checks:**
- `appendix-notes`: with `pnpm dev`, open the page, scroll to the Unrankable appendix and read each row's reason and note. Expected: every `pool partial`, `class absent from weights file` and `class disagrees with weights file` row keeps its old note; any `pool empty` or `augment exhausted` row prints the 15b or 15c note as the ACs state, with the recipe word and ilvl shown in the header; the note cell wraps without cutting. Screenshot the appendix.

## Auto Run Result

Status: built

**Summary:** The Unrankable appendix now prints the FR-4 and Copy Deck notes for the two pair failures. A class-wide `pool empty` row prints the state-15b note. A row with `recipeId` (`pool empty` or `augment exhausted`) prints the state-15c note with the active recipe's option word and the Crafting Item Level, which `App.tsx` passes in. The state-16 note still follows. The comments on `UnrankableReason` and `APPENDIX_NOTES` cite FR-4 and the Copy Deck.

**Files changed:**
- `packages/web/src/list/UnrankableAppendix.tsx` -- the 15b note, the 15c note builder, the `recipeWord` and `itemLevel` props.
- `packages/web/src/App.tsx` -- passes the active recipe word and level to the appendix.
- `packages/core/src/rank.ts` -- `UnrankableReason` JSDoc.
- `packages/web/src/list/unrankable-appendix.test.tsx` -- 15b, 15c (both reasons), state 16 after each, and no class-wide note on a scoped row.
- `packages/web/src/App/pool-empty-appendix.test.tsx` -- the 15b and state-16 notes through the page.

**Review:** quick set, 5 lenses, 7 findings. Patched: 1 root cause found by 3 lenses (scoped row fallback) and the stale describe label. Rejected: 2 lows (page-level 15c wiring test; tying the 15c word to the row's `recipeId`), reasons in the triage log. Deferred: none.

**Follow-up review recommended:** false. Patched: high 0, medium 0, low 4 (2 entries).

**Verification:** `pnpm vitest run` of the appendix tests passed (20 tests). `pnpm check` passed after the patches: 8 passed, 0 failed. Agent browser check `appendix-notes` passed on the published data, which has no Unrankable class.

**Residual risks:** the 15c note is not shown end to end on a page: no valid published data reaches a recipe-scoped pair failure past the cross-file checks, so only component tests cover it.
