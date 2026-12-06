---
title: 'The Item Text parser reads class, modifiers and stat ids'
type: feature
ticket: '2'
created: '2026-12-06'
status: in-progress
baseline_revision: 'cc743a9c2c8bfc778ecfc17dd3c3ddefafc4f6a4'
route: full
route_source: auto
risk: medium
review: ''
review_source: ''
lenses_ran: []
review_loop_iteration: 0
followup_review_recommended: false
context:
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md
  - docs/domain/game-mechanics.md
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/captures/magic-body-armour.txt
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/captures/magic-jewel.txt
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/captures/magic-crossbow.txt
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/captures/magic-body-armour-hybrid.txt
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/WEIGHTS-FILE-SCHEMA.md
  - packages/contracts/src/class-name.ts
  - packages/contracts/src/trade-catalogue.ts
  - packages/sync/src/pricing/search-body.ts
warnings: [oversized]
deferred: []
---

<intent-contract>

## Intent

**Traces:** E02-REQ-12, E02-REQ-13, INV-4, INV-15, OKR-3

**Problem:** The Advisor copies an Item Text on a tap but cannot read it. The sell rule (story 2.5) needs the item's `(categoryId, className)` and each explicit modifier's stat ids exactly as the trade search reads them (AD-38).

**Approach:** Two pure modules in `packages/advisor/src/domain/`: a parser that turns the text into the AD-38 fields, and a resolver that maps the parsed item to its class (from a given list of class pairs) and each stat line to its `explicit` `statId` (from a stat-text index built once from `catalogue/stats.json`, filtered by tracked entries when a text is shared). Every failure is a typed result, never a partial item.

## Boundaries & Constraints

**Always:** INV-4 (the item is read only from its text). INV-15 (a text the parser does not know is a typed failure, never a guess). `domain/` stays pure: no `node:*`, no npm package, only `import type` from `@poe/contracts` (AD-32). CRLF and LF give the same result.

**Never:** change `contracts` or `core`; ship Matched Tier code (story 3.2; the tier check below lives in a test only); touch `NoVerdictCause`, the tap handler or the Badge (story 2.5); read a corruption mark (OQ-40); invent rune, enchant or unidentified syntax beyond the owner's `Unidentified` line; read `data/` from a test (price checker AD-13).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E02-REQ-12, E02-REQ-13 | body armour | `magic-body-armour.txt` | `armour.chest`/`Body_Armours_dex_int`; base `Hawker's Jacket`; suffix T5 `explicit.stat_3325883026` 14.6 in 13.1–18 | none |
| E02-REQ-12, E02-REQ-13 | jewel | `magic-jewel.txt` | `jewel`/`Sapphire`; suffix T1 `explicit.stat_2023107756` 1 in 1–2; instruction section skipped | none |
| E02-REQ-12, E02-REQ-13 | crossbow | `magic-crossbow.txt` | `weapon.crossbow`/`Crossbows`, base `Twin Crossbow`; prefix T8 `explicit.stat_3336890334` 3 in 1–3, 36 in 31–43; suffix T3 `explicit.stat_821021828` 3 in 3–3; implicit not a modifier | none |
| E02-REQ-12, E02-REQ-13 | hybrid armour | `magic-body-armour-hybrid.txt` | `armour.chest`/`Body_Armours_str_dex`, base `Trailblazer Armour`; prefix T4 two lines `stat_2451402625`, `stat_3299347043`; suffix `explicit.stat_3301100256` -46 in -50 to -46 | none |
| E02-REQ-13 | catalogue `reduced` | `46(46-50)% reduced Ignite Duration on you` | `explicit.stat_986397080`, 46 in 46–50 | none |
| E02-REQ-12 | line endings | each capture as LF and CRLF | equal results | none |
| E02-REQ-12 | unidentified | magic text with an `Unidentified` line, no modifier header | `identified: false`, no modifiers | none |
| E02-REQ-12, INV-15 | no header | magic text, no modifier header, no `Unidentified` | typed failure | `{ ok: false, reason }` |
| E02-REQ-12, INV-15 | unknown text | empty string; rare item; unknown `{ … }` header; unknown section before the modifiers | typed failure | `{ ok: false, reason }` |
| E02-REQ-13 | shared text | `# to Spirit` (two ids), one tracked for the class | the tracked id; both tracked → failure; none tracked → no id | `{ ok: false, reason: 'stat-ambiguous' }` |
| E02-REQ-13, INV-15 | class | no pair matches; two pairs match | typed failure | `class-unmatched` / `class-ambiguous` |
| E02-REQ-13, INV-15 | unknown stat | a line no candidate text matches | typed failure | `stat-unknown` |

</intent-contract>

## Code Map

- `packages/advisor/src/domain/` -- pure layer; existing files are 2.1's Badge content and copy, untouched.
- `packages/contracts/src/class-name.ts` -- reuse `defenceLettersOf`, `DefenceLetter`; never rebuild the grammar.
- `packages/contracts/src/index.ts` -- types `StatCatalogue`, `TrackedEntry`, `CategoryId`, `ClassName`, `StatId`, `ModifierReference` (hybrid `lines[].statId`; banded/valueless `.statId`).
- `packages/advisor/package.json` -- add `"@poe/contracts": "workspace:*"` (as `sync`), then `pnpm install`.
- `packages/advisor/fixtures/` -- the four captures (byte copies from 2.1); add JSON extracts here.
- `depcruise.rules.mjs` `no-advisor-domain-to-npm-package` -- allows `packages/` targets; `@poe/contracts` resolves into `packages/contracts`.
- `knip.json` -- advisor workspace; new modules are reached from tests only until story 2.5 wires them.
- Data facts (2026-12-06): `stats.json` group `explicit` has 3,108 entries, 26 shared texts, 77 two-line texts; `weights.json` `bases[categoryId][className].{prefix,suffix}.entries[]` with `tierLabel` and `lines[{statId, ranges:[[min,max],…]}]`.

## Tasks & Acceptance

**Execution:**
- [x] `packages/advisor/package.json` -- add `@poe/contracts` workspace dependency -- types for the resolver.
- [x] `packages/advisor/src/domain/item-text.ts` -- `parseItemText(text)` → `{ ok: true, item } | { ok: false, reason, detail }`: sections, header, defence letters, item level, `Unidentified`, implicit skip by header, explicit modifiers with slot/name/tier/stat lines (raw text + parsed number tokens), base type -- E02-REQ-12.
- [x] `packages/advisor/src/domain/stat-index.ts` -- `buildStatIndex(catalogue)`: `explicit` text → `StatId[]` -- built once at swap time (AD-39 indices).
- [x] `packages/advisor/src/domain/item-resolve.ts` -- `resolveItem(item, { classes, stats, tracked })` → class pair + modifiers whose lines carry `statId` and `values[{ value, range }]`, or a typed failure -- E02-REQ-13.
- [x] `packages/advisor/fixtures/stats.extract.json`, `tracked.extract.json`, `weights.extract.json` -- literal extracts of the 2026-12-06 data: the capture texts, the near-miss texts (implicit bolt, Ignite `reduced`, `# to Spirit`, a `+#` text, a literal-number text), the tracked entries the shared-text test needs, and every tier with the captures' tier numbers in the captures' slots.
- [x] `packages/advisor/src/domain/item-text.test.ts`, `item-resolve.test.ts` -- every Matrix row; the fixture test also asserts that each resolved modifier selects exactly one tier of `weights.extract.json` (same slot, `T<n>`, same lines one for one, same ranges), so the four captures resolve as AD-38's table states.

**Acceptance Criteria:**
- E02-REQ-12, E02-REQ-13: WHEN `pnpm --filter @poe/advisor test` (or `pnpm vitest run --project advisor`) runs, every committed capture shall resolve to the class, base type and stat ids of AD-38's table, and each modifier shall select exactly one tier of the weights extract.
- INV-15: WHEN any parse or resolve step meets a text it does not know, the result shall be `{ ok: false }` with a named reason and no item.
- AD-32: WHEN `pnpm check` runs, it shall pass with `domain/` importing nothing outside `domain/`, `@poe/contracts` types and `@poe/core`.

## Implementation Notes

- `item-resolve.ts` takes one value import from `@poe/contracts`, `defenceLettersOf`, so the `className` grammar is not rebuilt (Code Map); every other `@poe/contracts` import in `domain/` is `import type`. The Boundaries line asks for types only; the two lines conflict, and AD-32 allows the edge.
- `packages/advisor/tsconfig.json` references `../contracts`, since `@poe/contracts` publishes its types from `dist`.
- The weights extract keeps both slots of each class, the unused slot with no entries, so `WeightsFileSchema` parses it in the test.

## Plan Change Log

## Review Triage Log

## Design Notes

- **Sections, by position.** Split on lines equal to `--------`. Section 1 is the header (`Item Class:`, `Rarity:`, name line); only `Rarity: Magic` parses, so a rare's two name lines never arise. Before `Item Level:`: sections of `Label: value` lines (defences read by label: `Armour`→`str`, `Evasion Rating`→`dex`, `Energy Shield`→`int`; others skipped) and the `Requires:` section. After `Item Level:`: a section led by `{ Implicit Modifier` is skipped; sections led by `{ Prefix|Suffix Modifier "…" (Tier: n)` hold explicit modifiers (several per section allowed); any section after the first explicit section is trailing and skipped. A non-brace section between `Item Level` and the modifiers is `unknown-section` unless it is the `Unidentified` line. Any other `{ … }` header fails. Headers match up to `(Tier: n)`, not the tags.
- **Value tokens.** `[+-]?n(a-b)` is always a value, range `[a, b]` in printed order. A bare `[+-]?n` may be a value (range `[n, n]`) or literal text (`Every 10 seconds …`). Candidates: each token as `#`, as `+#` where it had `+`, or (bare only) literal. Collect the distinct candidate texts present in the index; more than one distinct text → `stat-ambiguous`, none → retry with `reduced`→`increased` and negate value and range (`46(50-46)` → -46 in `[-50, -46]`), else `stat-unknown`.
- **Shared text.** Keep the ids named by a crafted tracked entry with the item's `(categoryId, className)` (banded/valueless `statId`, hybrid `lines[].statId`). One → it; more → `stat-ambiguous`; none → `statId: undefined` (AD-38 drops untracked ids; a stat no entry tracks cannot change the sell rule).
- **Class.** `classes` is a parameter (story 2.5 passes the pairs of tracked and weights). Defence-suffixed pair: family equals the Item Class line with `_`, and letter set equals the shown set. Plain pair: equals the family, or, in a category whose pairs are all plain, equals the base type with `_`. A plain armour class (`Bucklers`) may show defences.
- **Two-line catalogue texts** do not match a single line, so they fail `stat-unknown` (INV-15); recorded, not solved.
- **Unidentified:** a whole line `Unidentified` (owner, GM-54); tested with an inline text, A-7 stays open.

## Verification

**Commands:**
- `pnpm vitest run --project advisor` -- expected: all pass.
- `pnpm check` -- expected: exit 0.
