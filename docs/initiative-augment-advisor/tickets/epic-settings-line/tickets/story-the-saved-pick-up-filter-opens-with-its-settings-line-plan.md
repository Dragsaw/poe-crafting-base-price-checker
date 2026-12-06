---
title: 'The saved Pick-up Filter opens with its Settings Line'
type: feature
ticket: '1'
created: '2026-12-06'
status: built
baseline_revision: 'c92692336558d37b2d13204e9f804224dcab9873'
route: full
route_source: auto
risk: low
review: thorough
review_source: auto
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, must-discharge-audit, impeccable-design-review, ocr-delegate]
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
deferred:
  - summary: >-
      [NOTE FOR ARCHITECT] Retarget the spine's Contract index path of the codec and restate its brownfield fact on the serialiser's allowed lines.
    evidence: |-
      E01-REQ-01 and the advisor spine name packages/contracts/src/settings-line.ts; test/directory-structure.test.ts caps packages/contracts/src at 44 files ("a number only goes down"), so the codec is in settings-line/. Recorded in docs/stories/deferred-work.md.
    location: >-
      docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md
    severity: medium
  - summary: >-
      [NOTE FOR UX] Restate EXPERIENCE.md state 47: the file holds the Settings Line and the Import line.
    evidence: |-
      filterText writes line 1 whenever a recipe is active (AD-31 rev 59, AD-37); filter-text.test.ts "AC 4" pins it. Recorded in docs/stories/deferred-work.md.
    location: >-
      packages/web/src/pick-up-filter/filter-text.ts
    severity: medium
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

- `packages/contracts/src/settings-line/settings-line.ts` -- new: `SettingsLineSchema`, `SETTINGS_LINE_ITEM_LEVELS = [79, 82]`, `SETTINGS_LINE_PREFIX`, `formatSettingsLine`, `parseSettingsLine` and the failure type.
- `packages/contracts/src/index.ts` + `index.test.ts` -- export the codec; add `SettingsLineSchema` to the barrel test.
- `packages/core/src/crafting-item-level.ts` -- `CRAFTING_ITEM_LEVELS`; read only. `core/src/settings-line/crafting-item-levels.test.ts` asserts it equals `SETTINGS_LINE_ITEM_LEVELS` and round-trips the frozen recipe ids; `recipe-ids.data.test.ts` beside it round-trips the live `data/recipes.json`.
- `packages/web/src/pick-up-filter/filter-text.ts` -- `filterText(entries, baseFilterName, settings: SettingsLine | undefined)`; prepends `formatSettingsLine(settings) + '\n'`.
- `packages/web/src/pick-up-filter/PickUpFilter.tsx` -- builds settings from `threshold`, `recipe?.id`, `level` (undefined when no recipe); fix the stale JSDoc on `ranking`, `threshold`, `level`.
- `packages/web/src/pick-up-filter/filter-text-support.ts` -- `blocksOf` must skip line 1, or it drops the first block.
- `packages/web/src/pick-up-filter/filter-text.test.ts`, `filter-text-floors.test.ts` -- pass settings; amend `ALLOWED_LINE` test to line-1-parses + no other `#`.
- `packages/web/src/App/pick-up-filter-support.tsx` -- `expectedFilterText` passes the settings it ranks with.
- `packages/web/src/App/pick-up-filter-download.test.tsx`, `packages/web/src/level/level-toggle.test.tsx` -- their `not.toBe` comparisons now differ trivially by line 1; compare the text after line 1.
- `packages/web/src/threshold/threshold-storage.ts` -- threshold domain [0, 3] at 2 dp; read only.

## Tasks & Acceptance

**Execution:**
- [x] `packages/contracts/src/settings-line/settings-line.ts` + `settings-line.test.ts` -- codec and the I/O matrix rows E01-REQ-01..03 -- AD-37.
- [x] `packages/contracts/src/index.ts`, `index.test.ts` -- barrel export.
- [x] `packages/core/src/settings-line/crafting-item-levels.test.ts`, `recipe-ids.data.test.ts` -- level-set equality and recipe-id round trip.
- [x] `packages/web/src/pick-up-filter/filter-text.ts`, `PickUpFilter.tsx` -- write line 1.
- [x] web tests and support listed in the Code Map -- new argument, allowed-line rule, `blocksOf`, non-vacuous comparisons.

**Acceptance Criteria:**
- E01-REQ-04: WHEN the player downloads the Pick-up Filter with an active recipe, the file's line 1 shall parse back to the threshold, recipe and item level on screen.
- E01-REQ-04: WHEN no Craft Recipe is active, the file shall hold no Settings Line.
- E01-REQ-05: The file shall hold exactly one comment line, line 1, and end with the `Import`.
- E01-REQ-06: WHEN the owner loads the downloaded file in the game, the game shall load it and show a known tracked base as before (owner, in game; pending at merge).

## Implementation Notes

- The codec and the core tests sit in `settings-line/` subfolders because of the file caps of `test/directory-structure.test.ts` (Plan Change Log). E01-REQ-01 and the advisor spine's Contract index still name `packages/contracts/src/settings-line.ts`; a `[NOTE FOR ARCHITECT]` in `docs/stories/deferred-work.md` asks the spine owner to retarget it. The ticket file is not edited by this build.
- An uncostable recipe (state 35) still writes the line; only state 43 (no recipe) writes none.
- E01-REQ-06 (the game loads the file) is the owner's step and is pending; exact steps are under Verification.

### Agent browser checks (after review)

- Session `poe-c23f355b0229`, `pnpm dev` on port 5173, run 2026-12-06 22:33 +0100 against `15402c40f4d713e3896c0049c4a03dc9dd839b98`, tree clean, `localStorage` cleared first. The download Blob was captured by wrapping `URL.createObjectURL`; line 1 was parsed with the real `parseSettingsLine`.
- `settings-line-defaults`: PASS. Lead "0.25 div with perfect orbs at ilvl 82"; line 1 `# crafting-bases-settings v1 threshold=0.25 recipe=perfect ilvl=82` parses to {0.25, perfect, 82}; line 2 `Show`; last line `Import "My.filter"`; one `#` line. Screenshot: `C:/Users/ilyal/AppData/Local/Temp/claude/5c87e5923788e076/4c7b7b49-06f6-4cf8-b633-3a72236425de/scratchpad/settings-line-defaults.png`.
- `settings-line-download`: PASS, with all three changed (recipe to greater, level to 79, threshold to 1.20). Lead "1.20 div with greater orbs at ilvl 79"; line 1 `# crafting-bases-settings v1 threshold=1.2 recipe=greater ilvl=79` parses to {1.2, greater, 79}; line 2 `Show`; last line `Import "My.filter"`; one `#` line. Screenshot: `C:/Users/ilyal/AppData/Local/Temp/claude/5c87e5923788e076/4c7b7b49-06f6-4cf8-b633-3a72236425de/scratchpad/settings-line-download.png`.
- `pnpm dev:stop`: port 5173 free; browser session closed.

## Plan Change Log

- `test/directory-structure.test.ts` caps `packages/contracts/src` at 44 and `packages/core/src` at 25 TypeScript files, and both were full. The codec is therefore `packages/contracts/src/settings-line/settings-line.ts` (with its test), and the core tests are in `packages/core/src/settings-line/`. The plan's core command becomes `pnpm --filter @poe/core exec vitest run src/settings-line`.
- The recipe-id round trip split in two. `core/src/settings-line/crafting-item-levels.test.ts` round-trips the ids of `test/fixtures/frozen-data/recipes.json`, because AGENT-WORKFLOW has `pnpm test` read the frozen set, not `data/`. The live `data/recipes.json` round trip is in `core/src/settings-line/recipe-ids.data.test.ts`, which `pnpm test:data` (part of `pnpm check`) runs.
- The schema fields are `threshold`, `recipeId` and `craftingItemLevel`; the line keys stay `threshold`, `recipe` and `ilvl`, and a failure names the line key.

## Review Triage Log

### 2026-12-06 — Review pass
- verdicts: 29 findings — high 0, medium 3, low 13, false 9, maybe-false 0, plan-only 4 (rejected as naming no code defect)
- findings:
  - `[reject]` blind: plan body names stale paths and commands — plan-only; updated the Code Map, Tasks and Verification anyway.
  - `[medium]` `[defer]` blind: the codec path differs from E01-REQ-01 and the spine's Contract index — forced by the `contracts/src` file cap; the spine edit that made the doc match the code was reverted (AGENT-WORKFLOW Review brief 2) and a `[NOTE FOR ARCHITECT]` added to `docs/stories/deferred-work.md`.
  - `[medium]` `[defer]` blind: the spine's brownfield fact on allowed serialiser lines is now stale — architect-owned; same `[NOTE FOR ARCHITECT]` entry.
  - `[false]` `[reject]` blind: `# crafting-bases-settings` without the trailing space gives `no-prefix` — AD-37 defines the prefix with its trailing space, so this is per spec.
  - `[low]` `[patch]` blind: a trailing `\r` fails the line — parse now strips one trailing `\r`; test added.
  - `[low]` `[reject]` blind: a UTF-8 BOM gives `no-prefix` — the generator writes no BOM; line splitting is the reader's job (story 2.4).
  - `[low]` `[reject]` blind: non-ASCII recipe ids and upper-case keys — ids come from `recipes.json`; AD-37 fixes lower-case keys, and an upper-case key reads as unknown, giving `missing-key`, which is acceptable.
  - `[low]` `[reject]` blind: no upper bound on the threshold; `1.50` and `00.5` accepted while `ilvl=082` is refused — AD-37 sets no bound or canonical form; the parsed value is correct; adding bounds is new contract.
  - `[false]` `[reject]` blind: the cast of `issues[0].path[0]` can yield `undefined` — the strict object always receives exactly the three fields, so every issue has a field path; Zod reports in schema order, so the named key is deterministic.
  - `[low]` `[reject]` blind: the settings derivation is repeated in the test oracle `expectedFilterText` — the download test also asserts line 1 explicitly, and state 43 asserts no line.
  - `[false]` `[reject]` blind: no component test checks line 1 for non-default settings — the threshold, recipe and level download tests compare the whole text, line 1 included, with `expectedFilterText(0.35 | perfect | 79)`.
  - `[low]` `[reject]` blind: `blocksOf` strips any leading `#` line — line 1 is asserted separately by `disallowedLines` and the download test.
  - `[reject]` blind: the plan has no Implementation Notes, triage or status — plan-only; filled at finalize.
  - `[low]` `[patch]` edge: CRLF trailing `\r` — same patch as above.
  - `[low]` `[reject]` edge: a recipe id with a space or `=` makes the download throw — reachable only by a hand-edited `recipes.json`, which `recipe-ids.data.test.ts` catches under `pnpm check`.
  - `[low]` `[reject]` edge: a parsed threshold outside [0, 3] — as the blind finding above.
  - `[false]` `[reject]` edge: `afterSettingsLine` on text without a newline — test-only helper; `filterText` always ends with the `Import` line.
  - `[reject]` edge: plan tasks name missing files — plan-only; updated.
  - `[low]` `[patch]` ocr: CRLF trailing `\r` — same patch.
  - `[low]` `[reject]` ocr: threshold leniency differs from `ilvl` — as above.
  - `[low]` `[patch]` ocr: the redundant `startsWith('#')` in `disallowedLines` — deleted.
  - `[medium]` `[defer]` impeccable: EXPERIENCE.md state 47 says the file holds only the `Import` — the code follows AD-31 rev 59 and INV-13; `[NOTE FOR UX]` added to `docs/stories/deferred-work.md`.
  - `[low]` `[patch]` verification-gap: two test titles describe the old file — retitled.
  - `[reject]` verification-gap: plan command names a missing file — plan-only; updated.
  - `[false]` `[reject]` intent-alignment: R2 (the downloaded file and the game) not exercised — the agent browser checks exercise the real download; the game load is the owner's step (E01-REQ-06), pending.
  - `[false]` `[reject]` intent-alignment: the recipe-id round trip is in `core`, not `contracts` — `contracts` imports nothing (AD-1); the story's Notes place this check in `core` or `web`.
  - `[false]` `[reject]` intent-alignment: `disallowedLines` is applied to three texts, not every fixture — the floors texts are block-level checks of the same generator; the rule is a property of `filterText`, covered with entries, without entries and on the golden file.
  - `[false]` `[reject]` deferred-ledger: zero findings; E01-REQ-06 is an owner check, carried in the PR, not agent work.
  - `[false]` `[reject]` must-discharge: zero findings; no epic context exists for this epic.

## Design Notes

- Threshold: `z.number().nonnegative()` plus a refine that `String(value)` matches `^\d+(\.\d+)?$`, so format never writes an exponent. Not `DivineAmountSchema` (strictly positive; the threshold may be 0). Parse matches the same regex before `Number()`.
- Recipe id: `^[^\s=]+$` in the schema, so it cannot break the space-separated line. `formatSettingsLine` validates with the schema and throws on an invalid input (a programming error; on-screen values always pass).
- Parse: exact prefix `# crafting-bases-settings `, then the version token, then tokens split on one space, read by key. A token with no `key=` form is ignored as an unknown key. A repeated known key is `malformed-key`. Failures: `{ ok: false, reason: 'no-prefix' | 'unknown-version' | 'missing-key' | 'malformed-key', key? }`; success `{ ok: true, settings }`. `no-prefix` stays apart from the others because AD-40 maps it to *no Settings Line* and the rest to *Settings Line unreadable*.
- Line 1 is followed directly by the first `Show` (or the `Import`), with no blank line.

## Verification

**Commands:**
- `pnpm exec vitest run --project contracts` -- expected: green, includes `settings-line.test.ts`.
- `pnpm --filter @poe/core exec vitest run src/settings-line` -- expected: green (the `.data.test.ts` runs under `pnpm test:data`).
- `pnpm --filter @poe/web exec vitest run src/pick-up-filter src/App/pick-up-filter-download.test.tsx src/level/level-toggle.test.tsx` -- expected: green.
- `pnpm check` -- expected: exit 0.

**Agent browser checks:**
- `settings-line-download`: on `pnpm dev`, set the threshold to 1.2, change the recipe and set the level to 79, download the filter; line 1 of the file parses with `parseSettingsLine` to those three; the last line is the `Import`.
- `settings-line-defaults`: reload with defaults, download; line 1 parses to the on-screen defaults.

**Manual checks (owner, in game — E01-REQ-06):**
- Copy the downloaded `crafting-bases.filter` to `Documents\My Games\Path of Exile 2` (GM-47), select it in Options → Game → Item Filter, reload; the game loads it without an error and a known tracked base still shows its treatment.

## Auto Run Result

Status: built

- **Change:** `contracts` exports AD-37's Settings Line codec (`SettingsLineSchema`, `formatSettingsLine`, `parseSettingsLine`, typed failures `no-prefix`, `unknown-version`, `missing-key`, `malformed-key`). `filterText` writes the line first when a Craft Recipe is active, from the threshold, recipe and level on screen.
- **Files:** `packages/contracts/src/settings-line/settings-line.ts` (+test) codec; `packages/contracts/src/index.ts` (+test) exports; `packages/core/src/settings-line/*.test.ts` level-set equality and recipe-id round trips (frozen and live data); `packages/web/src/pick-up-filter/filter-text.ts`, `PickUpFilter.tsx` write line 1; web tests and helpers updated for line 1; `docs/stories/deferred-work.md` two owner notes.
- **Review:** thorough, 8 lenses. Patched 4 low (CRLF `
`, redundant clause, two test titles). Deferred 3 medium as owner notes (spine path and brownfield fact to the architect, state 47 to UX). Rejected the rest with reasons in the Review Triage Log.
- **Follow-up review recommended:** false (no high, fewer than two medium patched).
- **Verification:** `pnpm check` exit 0 (8 of 8) after the review fixes; agent browser checks pass (record above).
- **Residual risks:** E01-REQ-06 needs the owner to load the file in the game. The codec path differs from E01-REQ-01's literal path until the architect retargets it.
