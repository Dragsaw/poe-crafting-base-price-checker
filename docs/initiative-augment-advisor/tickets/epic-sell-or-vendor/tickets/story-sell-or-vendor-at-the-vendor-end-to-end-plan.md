---
title: 'Sell or vendor at the vendor, end to end'
type: feature
ticket: '5'
created: '2026-12-07'
status: in-progress
baseline_revision: '2f078f9d710ea02d404d1f289928e414c25f8fb2'
route: full
route_source: auto
risk: high
review: ''
review_source: ''
lenses_ran: []
review_loop_iteration: 0
followup_review_recommended: false
context:
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md
  - docs/initiative-augment-advisor/prd-2026-12-05/prd-augment-advisor.md
  - docs/domain/game-mechanics.md
warnings: [oversized]
deferred: []
---

<intent-contract>

## Intent

**Traces:** E02-REQ-18, E02-REQ-19, E02-REQ-20, E02-REQ-21, E02-REQ-22; INV-6, INV-7, INV-12, INV-14, INV-15; OKR-1, OKR-2, OKR-3

**Problem:** A tap copies the Item Text and checks Local Data and the Settings Line, but nothing turns the text into sell, vendor or a parse No-Verdict, the Badge has no Verdict words, and there is no build the owner can run in the game.

**Approach:** A pure Verdict assembly in `advisor/src/domain/` composes the 2.2 parser, the 2.3 `core` predicates and the 2.4 inputs in AD-40's order over a sell index built at swap time and memoised per threshold. The tap handler carries the copied text into it, the copy module gets the Verdict words and a provisional tray, the log keeps the outcome, and one `pnpm advisor:package` script builds a portable unsigned x64 executable with electron-builder.

## Boundaries & Constraints

**Always:** INV-6 (no network on the tap path), INV-7 (no work on the tap beyond lookups; the index is built at swap or per threshold change), INV-12 (sell iff a crafted tracked entry of the item's exact `(categoryId, className)` that `counts` without the cap is satisfied by `areStatFiltersSatisfied`; else vendor), INV-14 (no FR-10 to FR-12 mark on any Badge), INV-15 (an unknown text or a step that throws is a named No-Verdict, never a guess or a silent drop). `domain/` stays pure (AD-32): `@poe/core` and `@poe/contracts` only. Every Badge and tray string lives in `domain/badge-copy.ts` (OQ-35). The valuation terms come only from `core` (AD-39): no local `>=` on a price.

**Never:** change `core` or `contracts`; touch `copy-key.ts` or `keyboard-hook-uiohook.ts`; change the gate, send or clipboard-section code in `tap-handler.ts` beyond carrying the text out of `copyOnce` (AD-41 review gate); build the *other league* cause or OQ-45's guard (story 4.2: until it lands, a pair whose only satisfied entry is priced last league gives vendor), the stale mark or the hourly refresh (story 4.1), the augment rule or the Matched Tier (stories 3.1, 3.2); add an auto-updater, signing, or any packaging step to `deploy.yml`, `test.yml` or the sync host (AD-43); add the AUGMENT word or the stale mark to code before their stories (they are named in Implementation Notes only).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E02-REQ-18 | sell | two-modifier capture whose rolls sit in a counting crafted entry's bands | `sell` | none |
| E02-REQ-18 | under threshold | same pair, entry priced below the Payout Threshold | `vendor` | none |
| E02-REQ-18 | OQ-33 | only satisfied entry is `not-yet-synced` (no observation) or `unresolvable` | `vendor` | none |
| E02-REQ-18 | OQ-32 | satisfied entry's floor above the Settings Line's item level | `sell` | none |
| E02-REQ-18 | same class | satisfied entry of a sibling class (other defence letters) | `vendor` | none |
| E02-REQ-18 | no tracked class | class resolves (weights pair) but has no crafted tracked entry | `vendor`, without stat resolution | none |
| E02-REQ-18 | index | Local Data swap, then a threshold change | the next tap reads the rebuilt index | none |
| E02-REQ-19 | cause 1 | clipboard never changed | `no-item-text` | none |
| E02-REQ-19 | cause 2 | parse failure / rarity not magic / `Unidentified` line or no modifier header | `item-text-not-parsed` / `not-magic` / `unidentified` | none |
| E02-REQ-19 | cause 2 (resolve) | `class-unmatched`, `class-ambiguous`, `stat-unknown`, `stat-ambiguous`, a line with 0 or 3+ values | `item-text-not-parsed` | none |
| E02-REQ-19 | cause 3, 5 | no Local Data; no line; bad line; `recipeId` not in `recipes.json`; read timed out | `no-local-data`; `no-settings-line`; `settings-line-unreadable` (last three) | none |
| E02-REQ-19 | two at once | parse failure + no Local Data; no Local Data + no line; resolve failure + no line | the earlier in AD-40's order | none |
| E02-REQ-19 | one modifier | a parsed, resolved magic item with one modifier | `one-modifier` (provisional; 3.2 removes it) | none |
| E02-REQ-19 | throw | the assembly or the Local Data index throws during a tap | a `tap-error` Badge and one log line | caught in `finishTap` |
| E02-REQ-20 | record | each case above | one line: outcome, `appVersion`, `localData`; `itemText` only for `item-text-not-parsed` | old `empty` lines still parse |
| E02-REQ-21, INV-14 | words | every Verdict and cause | a non-empty string from the copy module, no trust mark | none |

</intent-contract>

## Code Map

- `packages/advisor/src/domain/item-text.ts` -- `parseItemText`; failure union `ItemTextFailureReason` (export it). `identified: false` only with the `Unidentified` line; no header without it is `no-modifier-header`.
- `packages/advisor/src/domain/item-resolve.ts` -- `resolveItem(item, { classes, stats, tracked })`; `resolveClass` (export for the class-first step); `ItemResolveFailureReason` (export). `statId: undefined` = shared text no tracked entry of the class names: skip the line.
- `packages/advisor/src/domain/stat-index.ts` -- `buildStatIndex`, built at swap.
- `packages/advisor/src/domain/local-data.ts` -- `IndexBuilder<I>`, `buildNoIndices` (replace in `main.ts`, then delete if unused), `localDataOf`.
- `packages/advisor/src/domain/context-cause.ts` (+ test) -- causes 3 and 5 from state; fold into the assembly (resolve sits between 3 and 5) and delete.
- `packages/advisor/src/domain/no-verdict-cause.ts`, `badge-copy.ts`, `badge-content.ts` -- union, words, Badge content (`empty` kind goes away once every tap decides).
- `@poe/core` -- `counts(entry, published, { activeLeague, threshold })` (no `craftingItemLevel`), `statFiltersOf`, `areStatFiltersSatisfied`, `RolledLine` (`[n] | [n, m]`), `StatFilter`. `@poe/contracts` `canonicalKey` for the dataset lookup. Add `"@poe/core": "workspace:*"` to `packages/advisor/package.json` and a `../core` tsconfig reference.
- `packages/advisor/src/shell/tap-handler.ts` -- AD-41 review file. `copyOnce` drops `change.text`; `finishTap` computes the outcome and swallows everything.
- `packages/advisor/src/shell/tap-record.ts` -- `TapRecordSchema` (`scripts/latency.ts` parses old lines with it).
- `packages/advisor/src/shell/test-support/tap-rig.ts`, `local-data-fixtures.ts` -- the tap rig and Local Data fixtures; `tap-handler.test.ts` is near the 300-line lint cap.
- `packages/advisor/src/badge/badge.ts`, `badge.css` -- renderer; Badge-shown after paint is 2.1's and stays.
- `packages/advisor/src/shell/main.ts` -- composition root. `shell/` holds 24 of 25 files: new shell files go in a subfolder.
- `packages/advisor/fixtures/*.extract.json` + captures -- reuse for domain tests; add a small dataset/config/recipes fixture.
- `pnpm-workspace.yaml` `allowBuilds`, `minimumReleaseAge` -- packager install must add no install script.

## Tasks & Acceptance

**Execution:**
- [x] `packages/advisor/package.json`, `tsconfig.json`, lockfile -- `@poe/core` workspace dep; `electron-builder` 26.18.1 devDep; script `package`; root `advisor:package`.
- [x] `src/domain/no-verdict-cause.ts` -- union in AD-40 order: `no-item-text`, `item-text-not-parsed`, `not-magic`, `unidentified`, `no-local-data`, `no-settings-line`, `settings-line-unreadable`, `one-modifier`, then `tap-error`.
- [x] `src/domain/verdict.ts` -- `Verdict = 'sell' | 'vendor'`, `TapOutcome = Verdict | NoVerdictCause`.
- [x] `src/domain/parse-cause.ts` -- exhaustive `Record<ItemTextFailureReason, NoVerdictCause>` and `Record<ItemResolveFailureReason, NoVerdictCause>`.
- [x] `src/domain/sell-index.ts` -- `buildAdvisorIndices(set)` (stat index, class pairs = tracked ∪ weights, recipe ids, per-class crafted entries with filters and dataset entry) and `sellIndexOf(localData, settings)` memoised on (LocalData object, threshold), keeping each entry's `counts` result.
- [x] `src/domain/verdict-assembly.ts` -- `decideTap({ text, localData, settings })` in AD-40 order; `sell`/`vendor` rule; delete `context-cause.ts`.
- [x] `src/domain/badge-content.ts`, `badge-copy.ts` -- Verdict and No-Verdict content; words for every outcome; tray words.
- [x] `src/badge/badge.ts`, `badge.css` -- paint `data-kind` and `data-verdict`; distinct sell, vendor, No-Verdict looks.
- [x] `src/shell/tap-handler.ts` -- carry `text`; one guarded `decideTap` call; a throw gives `tap-error` with a Badge and a line.
- [x] `src/shell/tap-record.ts` -- outcome enum = `empty` (old lines) + Verdicts + causes; optional `itemText`.
- [x] `src/shell/tray/tray.ts` + `assets/tray.png` -- provisional tray: tooltip, Local Data version, open log folder, quit.
- [x] `src/shell/main.ts` -- `buildAdvisorIndices`, tray.
- [x] `scripts/latency.ts` (+ test) -- outcome counts and the OKR-3 share.
- [x] `scripts/package.ts` -- stage `dist/` + native packages into `release/app`, run electron-builder portable x64, `npmRebuild: false`, `publish: null`, `.node` files unpacked.
- [x] Tests -- every Matrix row (domain Vitest over captures and extracts; tap rig for throw and record).
- [x] `docs/.../arch-spine-augment-advisor.md` -- record the packager (Stack, AD-43) and drop its *Explicitly deferred* row.

**Acceptance Criteria:**
- E02-REQ-18, E02-REQ-19, E02-REQ-20, E02-REQ-21: WHEN `pnpm vitest run --project advisor` runs, every Matrix row shall pass.
- E02-REQ-22: WHEN the owner runs `pnpm advisor:package` on the Windows PC, one portable unsigned x64 `.exe` shall appear under `packages/advisor/release/`, and it shall start, show the tray and fetch Local Data.
- E02-REQ-22: WHEN `pnpm install --frozen-lockfile` runs, it shall run no install script of the packager, and no workflow shall call `advisor:package`.
- AD-32: WHEN `pnpm check` runs, it shall pass.
- E02-REQ-18, OKR-2, OKR-3: WHEN the owner sorts an inventory of two-modifier magic items with the built executable, `pnpm advisor:latency` shall print the tap-to-badge p95 and the outcome counts (owner step, after merge).

## Implementation Notes

- `pnpm install` stopped on `electron-winstaller`'s install script (pulled in by electron-builder); `allowBuilds` names it `false`, so the packager adds no install script.
- electron-builder finds no pnpm tree for `release/app` and falls back to traversing its flat `node_modules`; the asar holds `koffi`, `@koromix/koffi-win32-x64`, `uiohook-napi` and `node-gyp-build`, with every `.node` unpacked. `win.signAndEditExecutable: false` skips winCodeSign, so the exe keeps the default Electron icon and metadata.
- The tray icon is copied beside `main.cjs` by the main build's `publicDir` (`assets/`).
- OKR-3's base in `pnpm advisor:latency` leaves out `empty`, `no-item-text`, `not-magic` and `unidentified`; `item-text-not-parsed` and `tap-error` stay in, so a parser break shows as a drop (R-17).

## Plan Change Log

- Matrix row *cause 2 (resolve)* lists "a line with 0 or 3+ values" as `item-text-not-parsed`; Design Notes map a valueless line to `[0]`. Under the Matrix reading a tracked `valueless` reference could never give sell (INV-12), so the build keeps `[0]` and refuses only 3+ values.
- Matrix row *cause 2* maps `no-modifier-header` to `unidentified` (AD-40 step 2). AD-38's sentence that such a text is *Item Text not parsed* disagrees; AD-38 is left for its owner.

## Review Triage Log

## Design Notes

- **Order.** parse (cause 1 if no text; cause 2 from the parse) → cause 3 → class (`class-unmatched`/`class-ambiguous` = cause 2) → no crafted tracked entry of the class: hold `vendor` → else resolve stats (failure = cause 2) → cause 5 (incl. recipe id) → one modifier → rule. A held `vendor` still yields to causes 5 and 6, since a Verdict is AD-40's step 7.
- **`class-unmatched` is a No-Verdict, not vendor.** The resolver cannot tell an untracked class from a misread tracked one; a wrong vendor is the failure INV-15 forbids, and the log keeps the text (R-17).
- **Rolled lines.** One value → `[v]`, two → `[v1, v2]`; a valueless line → `[0]`, which a `{}` filter reads as presence only (a valueless stat is never banded: the tracked schema refuses it); three or more → `item-text-not-parsed`.
- **`tap-error`.** AD-40's list has no member for a thrown step; the spine's *Errors* convention asks for a No-Verdict. Copy-port throws stay *no item text* (2.1).
- **Packager.** electron-builder `portable` target over a staged app folder: the Vite bundle inlines `@poe/*` and `zod`, so the staged `package.json` names only `koffi` (+ its win32-x64 optional package) and `uiohook-napi` (+ `node-gyp-build`), copied flat; both ship N-API prebuilds.
- **Provisional words.** SELL, VENDOR; causes `no item`, `not parsed`, `not magic`, `unidentified`, `no data`, `no settings`, `bad settings`, `1 mod`, `error`. Later stories: AUGMENT, stale mark `old data`. Tray icon: a 32 px gold-ringed dark disc.

## Verification

**Commands:**
- `pnpm vitest run --project advisor` -- expected: all pass.
- `pnpm check` -- expected: exit 0.
- `pnpm advisor:package` -- expected: one `.exe` under `packages/advisor/release/`; started once here, tray shown, dev-free start, then quit.
