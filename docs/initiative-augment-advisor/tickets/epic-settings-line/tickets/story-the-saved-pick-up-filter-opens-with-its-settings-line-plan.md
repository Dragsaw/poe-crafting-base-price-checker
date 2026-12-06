---
title: 'The saved Pick-up Filter opens with its Settings Line'
type: feature
ticket: '1'
created: '2026-12-06'
status: in-progress
baseline_revision: 'c92692336558d37b2d13204e9f804224dcab9873'
route: full
route_source: auto
risk: low
review: ''
review_source: ''
lenses_ran: []
review_loop_iteration: 0
followup_review_recommended: false
context:
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md
  - docs/domain/game-mechanics.md
  - packages/web/src/pick-up-filter/filter-text.ts
  - packages/web/src/pick-up-filter/filter-text.test.ts
  - packages/web/src/App/pick-up-filter-support.tsx
  - packages/contracts/src/craft-recipe.ts
  - packages/core/src/crafting-item-level.ts
warnings: []
deferred: []
---

<intent-contract>

## Intent

**Traces:** E01-REQ-01, E01-REQ-02, E01-REQ-03, E01-REQ-04, E01-REQ-05, E01-REQ-06; INV-13; OKR-3

**Problem:** The Advisor (epic 2) needs the Payout Threshold, Craft Recipe and Crafting Item Level a saved Pick-up Filter was made with, and the generated file carries none of them.

**Approach:** Add AD-37's `SettingsLine` codec to `contracts`, and make `filterText` write its formatted line as line 1 from the settings on screen (price checker AD-31 rev 59, FR-35).

## Boundaries & Constraints

**Always:** INV-13 (the line is the Advisor's only source of the three settings). Price checker AD-31: one Settings Line, first; only `Show` blocks after it; `Import` last. FR-35: no price but the Payout Threshold. AD-37 version 1 grammar, one codec, typed failures as values (never a throw from parse). `contracts` imports nothing (AD-1).

**Never:** change which bases the filter names, their blocks, their order or the `Import`-last rule (FR-36, AD-31); change `filter-name.ts` or the download flow; write the line syntax by hand in `web`; build the Advisor's reader or its fixture (story 2.4); add a blank line or any other comment line.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E01-REQ-01 | format | threshold 1.5, recipe `perfect`, ilvl 82 | `# crafting-bases-settings v1 threshold=1.5 recipe=perfect ilvl=82` | none |
| E01-REQ-01 | round trip | thresholds 0, 0.25, 1, 3; each of 79, 82; each recipe id in `data/recipes.json` | parse(format(s)) equals s | none |
| E01-REQ-02 | no prefix | `crafting-bases-settings v1 …`, `Show`, `` | failure `no-prefix` | value, no throw |
| E01-REQ-02 | version | `v2`, missing version token | failure `unknown-version` | value |
| E01-REQ-02 | missing key | no `recipe=` token | failure `missing-key`, key `recipe` | value |
| E01-REQ-02 | malformed | `threshold=` empty, `threshold=1,5`, `1e3`, `.5`, `-1`; `ilvl=80`; duplicate known key | failure `malformed-key` naming the key | value |
| E01-REQ-03 | unknown key | v1 line plus `foo=bar` | the three settings | ignored |
| E01-REQ-04 | generator | `filterText` with settings | line 1 = formatted line; blocks as before; `Import` last | none |
| E01-REQ-04 | no recipe | `filterText` with `undefined` settings | no Settings Line; text as before this change | none |
| E01-REQ-05 | allowed lines | every generated fixture | line 1 parses; no later line starts with `#` | test fails |

</intent-contract>

## Code Map

- `packages/contracts/src/settings-line.ts` -- new: `SettingsLineSchema`, `SETTINGS_LINE_ITEM_LEVELS = [79, 82]`, `SETTINGS_LINE_PREFIX`, `formatSettingsLine`, `parseSettingsLine` and the failure type.
- `packages/contracts/src/index.ts` + `index.test.ts` -- export the codec; add `SettingsLineSchema` to the barrel test.
- `packages/core/src/crafting-item-level.ts` -- `CRAFTING_ITEM_LEVELS`; read only. A new `crafting-item-level.test.ts` asserts it equals `SETTINGS_LINE_ITEM_LEVELS` and round-trips every recipe id in `data/recipes.json` (core tests may read `data/`; contracts imports nothing).
- `packages/web/src/pick-up-filter/filter-text.ts` -- `filterText(entries, baseFilterName, settings: SettingsLine | undefined)`; prepends `formatSettingsLine(settings) + '\n'`.
- `packages/web/src/pick-up-filter/PickUpFilter.tsx` -- builds settings from `threshold`, `recipe?.id`, `level` (undefined when no recipe); fix the stale JSDoc on `ranking`, `threshold`, `level`.
- `packages/web/src/pick-up-filter/filter-text-support.ts` -- `blocksOf` must skip line 1, or it drops the first block.
- `packages/web/src/pick-up-filter/filter-text.test.ts`, `filter-text-floors.test.ts` -- pass settings; amend `ALLOWED_LINE` test to line-1-parses + no other `#`.
- `packages/web/src/App/pick-up-filter-support.tsx` -- `expectedFilterText` passes the settings it ranks with.
- `packages/web/src/App/pick-up-filter-download.test.tsx`, `packages/web/src/level/level-toggle.test.tsx` -- their `not.toBe` comparisons now differ trivially by line 1; compare the text after line 1.
- `packages/web/src/threshold/threshold-storage.ts` -- threshold domain [0, 3] at 2 dp; read only.

## Tasks & Acceptance

**Execution:**
- [x] `packages/contracts/src/settings-line.ts` + `settings-line.test.ts` -- codec and the I/O matrix rows E01-REQ-01..03 -- AD-37.
- [x] `packages/contracts/src/index.ts`, `index.test.ts` -- barrel export.
- [x] `packages/core/src/crafting-item-level.test.ts` -- level-set equality and recipe-id round trip.
- [x] `packages/web/src/pick-up-filter/filter-text.ts`, `PickUpFilter.tsx` -- write line 1.
- [x] web tests and support listed in the Code Map -- new argument, allowed-line rule, `blocksOf`, non-vacuous comparisons.

**Acceptance Criteria:**
- E01-REQ-04: WHEN the player downloads the Pick-up Filter with an active recipe, the file's line 1 shall parse back to the threshold, recipe and item level on screen.
- E01-REQ-04: WHEN no Craft Recipe is active, the file shall hold no Settings Line.
- E01-REQ-05: The file shall hold exactly one comment line, line 1, and end with the `Import`.
- E01-REQ-06: WHEN the owner loads the downloaded file in the game, the game shall load it and show a known tracked base as before (owner, in game; pending at merge).

## Implementation Notes

## Plan Change Log

- `test/directory-structure.test.ts` caps `packages/contracts/src` at 44 and `packages/core/src` at 25 TypeScript files, and both were full. The codec is therefore `packages/contracts/src/settings-line/settings-line.ts` (with its test), and the core tests are in `packages/core/src/settings-line/`. The plan's core command becomes `pnpm --filter @poe/core exec vitest run src/settings-line`.
- The recipe-id round trip split in two. `core/src/settings-line/crafting-item-levels.test.ts` round-trips the ids of `test/fixtures/frozen-data/recipes.json`, because AGENT-WORKFLOW has `pnpm test` read the frozen set, not `data/`. The live `data/recipes.json` round trip is in `core/src/settings-line/recipe-ids.data.test.ts`, which `pnpm test:data` (part of `pnpm check`) runs.
- The schema fields are `threshold`, `recipeId` and `craftingItemLevel`; the line keys stay `threshold`, `recipe` and `ilvl`, and a failure names the line key.

## Review Triage Log

## Design Notes

- Threshold: `z.number().nonnegative()` plus a refine that `String(value)` matches `^\d+(\.\d+)?$`, so format never writes an exponent. Not `DivineAmountSchema` (strictly positive; the threshold may be 0). Parse matches the same regex before `Number()`.
- Recipe id: `^[^\s=]+$` in the schema, so it cannot break the space-separated line. `formatSettingsLine` validates with the schema and throws on an invalid input (a programming error; on-screen values always pass).
- Parse: exact prefix `# crafting-bases-settings `, then the version token, then tokens split on one space, read by key. A token with no `key=` form is ignored as an unknown key. A repeated known key is `malformed-key`. Failures: `{ ok: false, reason: 'no-prefix' | 'unknown-version' | 'missing-key' | 'malformed-key', key? }`; success `{ ok: true, settings }`. `no-prefix` stays apart from the others because AD-40 maps it to *no Settings Line* and the rest to *Settings Line unreadable*.
- Line 1 is followed directly by the first `Show` (or the `Import`), with no blank line.

## Verification

**Commands:**
- `pnpm --filter @poe/contracts test` -- expected: green, includes `settings-line.test.ts`.
- `pnpm --filter @poe/core exec vitest run src/crafting-item-level.test.ts` -- expected: green.
- `pnpm --filter @poe/web exec vitest run src/pick-up-filter src/App/pick-up-filter-download.test.tsx src/level/level-toggle.test.tsx` -- expected: green.
- `pnpm check` -- expected: exit 0.

**Agent browser checks:**
- `settings-line-download`: on `pnpm dev`, set the threshold to 1.2, the recipe to `perfect` and the level to 79, download the filter; line 1 of the file parses with `parseSettingsLine` to those three; the last line is the `Import`.
- `settings-line-defaults`: reload with defaults, download; line 1 parses to the on-screen defaults.

**Manual checks (owner, in game — E01-REQ-06):**
- Copy the downloaded `crafting-bases.filter` to `Documents\My Games\Path of Exile 2` (GM-47), select it in Options → Game → Item Filter, reload; the game loads it without an error and a known tracked base still shows its treatment.
