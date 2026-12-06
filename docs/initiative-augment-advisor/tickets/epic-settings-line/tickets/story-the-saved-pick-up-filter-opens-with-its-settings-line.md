---
id: 1
type: story
title: "The saved Pick-up Filter opens with its Settings Line"
parent: epic-settings-line
covers: [E01-REQ-01, E01-REQ-02, E01-REQ-03, E01-REQ-04, E01-REQ-05, E01-REQ-06]
okrs: [OKR-3]
invariants: [INV-13]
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
after: []
refined: true
hitl: true
risk: low
---

# The saved Pick-up Filter opens with its Settings Line

## Description

`contracts` gains the `SettingsLine` codec of AD-37, and the web view's Pick-up Filter generator writes its line as the file's first line (price checker AD-31, revision 59). **Touches price checker code: `contracts`, `web`.** A person loads the saved file in the game once (E01-REQ-06).

## Requirements

- **E01-REQ-01 — One codec:** `packages/contracts/src/settings-line.ts` shall export a `SettingsLine` schema, a format function and a parse function, all exported from the package index (AD-37, Contract index).
- **E01-REQ-01 — Format:** WHEN given a Payout Threshold, a Craft Recipe id and a Crafting Item Level, the format function shall return the AD-37 version 1 line.
- **E01-REQ-01 — Units and grammar:** The format function shall write the threshold in divine (price checker AD-20) with the decimal form, key case and token spacing that AD-37 fixes.
- **E01-REQ-01 — Round trip:** WHEN the parse function reads a line that the format function wrote, the parse function shall return the same three settings.
- **E01-REQ-02 — Typed failure:** IF the line lacks the AD-37 prefix, names a version other than 1, or lacks or malforms `threshold`, `recipe` or `ilvl`, THEN the parse function shall return a typed failure that names which case.
- **E01-REQ-02 — Item level domain:** IF `ilvl` is not a level that AD-37's grammar admits, THEN the parse function shall return the malformed-key failure.
- **E01-REQ-03 — Unknown key:** WHEN a version 1 line carries a key the codec does not know, the parse function shall ignore that key and parse the rest.
- **E01-REQ-04 — First line:** WHEN the web view generates the Pick-up Filter, the generator shall write the formatted Settings Line as line 1, from the threshold, recipe and item level on screen (AD-31, FR-35).
- **E01-REQ-04 — No hand-written syntax:** The web package shall produce the line only through the `contracts` format function (AD-37).
- **E01-REQ-05 — Allowed lines:** The serialiser test's allowed-line rule shall admit the Settings Line exactly once, as line 1, and the `Import` line stays last (AD-31).
- **E01-REQ-06 — Game loads it:** WHEN the owner loads a generated filter in the game, the game shall load it and show the same items as before this change (GM-43).

## Invariants & Boundaries

- Binding invariants: `INV-13` (the line is the Advisor's only source of the three settings); price checker AD-31 and FR-35.
- Must not change: which bases the filter names, their blocks, their order, or the `Import`-last rule (FR-36, AD-31).
- Must not change: the filter's file name (`filter-name.ts`) or the download flow.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-01 | threshold 1.5, recipe `perfect`, ilvl 82 | the AD-37 line; parse returns the same three values | Vitest, `contracts` |
| E01-REQ-01 | a threshold with a fraction and one without, each Crafting Item Level, each recipe id in `data/recipes.json` | parse of format is the identity | Vitest table, `contracts` |
| E01-REQ-02 | no prefix; `v2`; `threshold=` empty; `threshold=1,5`; `ilvl=80`; `recipe` missing | a typed failure naming each case; no settings | Vitest, `contracts` |
| E01-REQ-03 | a `v1` line plus `foo=bar` | the three settings | Vitest, `contracts` |
| E01-REQ-04 | `filterText` with settings; `filterText` with no entries | line 1 is the Settings Line, last line is the `Import` | Vitest, `web` (`filter-text.test.ts`) |
| E01-REQ-05 | every generated test fixture | no line fails the amended allowed-line rule; one Settings Line, line 1 | Vitest, `web` |
| E01-REQ-04 | the web view at a threshold, recipe and level the owner changes | the downloaded file's line 1 parses back to those three | agent-browser on `pnpm dev` |
| E01-REQ-06 | the downloaded file in `Documents\My Games\Path of Exile 2` (GM-47) | the game loads it; a known tracked base still shows | owner, in game |

Verify: generate a filter in the deployed web view, read line 1 with the `contracts` parse function, and load the file in the game.

## References

- parent — docs/initiative-augment-advisor/tickets/epic-settings-line/epic-settings-line.md, Requirements
- architecture — docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md (AD-37)
- architecture — docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md (AD-20, AD-31)
- prd — docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md (FR-35, FR-38)
- domain — docs/domain/game-mechanics.md (GM-43, GM-47)

## Notes

- Assumption: with no active Craft Recipe (`recipes.json` lists none, so `activeRecipe` returns `undefined`), the generator writes no Settings Line. The Advisor then shows *no Settings Line* (AD-40). AD-37's grammar has no empty recipe, and the Advisor refuses a set without `recipes.json` anyway (AD-36).
- Assumption: `contracts` imports nothing (price checker AD-1), so the codec holds AD-37's item level set itself. A test in `core` or `web` asserts that it equals `core`'s `CRAFTING_ITEM_LEVELS`.
- Assumption: the generator takes the three settings as a new argument of `filterText`; its existing tests keep their expectations after line 1.
- Decision: 2026-12-06, the Advisor fixture of a Pick-up Filter with a Settings Line (spine *Directory scaffold*) is written by story 2.4, from this codec, not here: `packages/advisor` does not exist yet.
