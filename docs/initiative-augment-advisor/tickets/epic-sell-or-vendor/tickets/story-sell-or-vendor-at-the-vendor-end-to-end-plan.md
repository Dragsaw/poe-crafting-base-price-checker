---
title: 'Sell or vendor at the vendor, end to end'
type: feature
ticket: '5'
created: '2026-12-07'
status: built
baseline_revision: '2f078f9d710ea02d404d1f289928e414c25f8fb2'
route: full
route_source: auto
risk: high
review: thorough
review_source: auto
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, must-discharge-audit, ocr-delegate]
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

### 2026-12-07 — Review pass
- verdicts: 45 findings — high 0, medium 14, low 17, false 14, maybe-false 0
- findings:
  - Blind Hunter
    - `[medium]` `[patch]` a 3+-value line with `statId` undefined refuses the item — untracked lines are skipped before the arity check; test added.
    - `[low]` `[reject]` the sell index is built on the first tap after a swap or threshold change, not at swap — measured 2.6 ms on the real set against INV-7's 0.2 s; per-class entries and filters are built at swap, only the `counts` pass is memoised per threshold.
    - `[medium]` `[patch]` any clipboard text can go into the log unbounded — `itemText` capped at 4,096 characters; the log stays in `userData` and is never sent (AD-42).
    - `[medium]` `[patch]` a `tap-error` line cannot be diagnosed — a bounded `error` message is recorded on `tap-error` lines only.
    - `[medium]` `[patch]` the tray shows the wrong Local Data version and never updates after a swap — the tray reads the current version when opened.
    - `[low]` `[reject]` with no Weights File every untracked class gives *not parsed* — a degraded mode only when weights.json is absent or invalid, on the safe side of INV-15; the published set carries it.
    - `[false]` `[reject]` the plan Matrix contradicts the code on 0-value lines — a plan-text flaw with no code defect; recorded in the Plan Change Log. The AD-38/AD-40 conflict now has a ledger entry.
    - `[low]` `[reject]` the package script has no checks on its native list or exe count — owner-run; a missing native fails loudly when the exe starts, which the owner gate exercises.
    - `[low]` `[reject]` no automated guard that CI never runs `advisor:package` — no workflow names it; a guard is new tooling with no defect behind it.
    - `[low]` `[reject]` every build logs `appVersion` 0.0.0 — one user, one machine (AD-43); the owner bumps `packages/advisor/package.json` for a new build. Named in the PR.
    - `[low]` `[reject]` domain tests import fixtures from `shell/test-support`, and some fixtures repeat — test files are exempt from the layer rules; no harm named beyond tidiness.
    - `[low]` `[reject]` the OKR-3 base keeps setup causes and `one-modifier` — AD-42's base is taps on magic items with one or two modifiers, which those taps are; the report prints every outcome's count beside the share.
    - `[false]` `[reject]` two modifiers granting one stat are untested — GM-33 sums a stat id across modifiers and core's `areStatFiltersSatisfied` tests pin the sum (story 2.3).
    - `[low]` `[reject]` the trust-mark test is a regex and vendor vs No-Verdict looks are close — the content type has no mark field (INV-14 by structure); the looks differ in border style and colour, provisional until a UX pass (OQ-35).
  - Edge Case Hunter
    - `[medium]` `[patch]` 3+-value untracked line — same entry as the Blind Hunter row above.
    - `[medium]` `[patch]` `tray.update` after quit hits a destroyed tray — the `.then` update is removed with the tray patch.
    - `[medium]` `[patch]` tray says none while taps use the persisted set — same entry as the Blind Hunter tray row.
    - `[low]` `[reject]` a missing tray.png gives an invisible tray with no error — the package listing shows `tray.png` beside `main.cjs`; Quit also comes from ending the process.
    - `[low]` `[reject]` `shell.openPath` failure is silent — `userData` always exists while the app runs (the log and Local Data live there).
    - `[medium]` `[patch]` unbounded `itemText` — same entry as above.
    - `[low]` `[reject]` an all-pruned class with an unknown stat gives *not parsed* — stat-unknown is the real misread signal R-17 wants; rare.
    - `[low]` `[reject]` package rerun with a locked exe gives a raw stack — owner-run tool, message is still clear enough.
    - `[false]` `[reject]` a throw from `localData.current()` logs as no data — that guard is story 2.4's; the Matrix row's "Local Data index" throw (the `indices` read inside the assembly) gives `tap-error`, tested.
    - `[false]` `[reject]` Matrix says 0-value lines are refused — plan-text flaw, recorded in the Plan Change Log.
  - Verification Gap
    - `[medium]` `[patch]` no test keeps a priced raw entry out of the sell rule — test added.
    - `[medium]` `[patch]` no assembly test reaches a `statId: undefined` line — Spirit test added.
    - `[medium]` `[patch]` only 4 of 12 parser reasons pinned — `parse-cause.test.ts` asserts both maps in full.
    - `[medium]` `[patch]` OKR-3 base membership of `tap-error` and the context causes not pinned — latency test extended.
    - `[low]` `[reject]` the renderer's `data-verdict` clear has no test — the advisor project has no DOM environment; the branch is three lines and a regression is unlikely.
    - `[low]` `[patch]` (other) tray not updated on later swaps — same entry as the tray patch.
  - Intent Alignment (descriptive)
    - `[false]` `[reject]` the owner live sort is untested by code — owner step by the story's Verification; ledgered and in the PR.
    - `[false]` `[reject]` class-unmatched is a No-Verdict, not vendor — Design Notes decision, INV-15.
    - `[false]` `[reject]` index rebuild is lazy — see the Blind Hunter row.
    - `[false]` `[reject]` resolve failures sit after cause 3 — they need Local Data; Design Notes.
    - `[false]` `[reject]` the error itself is not logged — patched with the bounded `error` field.
    - `[false]` `[reject]` AUGMENT and the stale mark are not in the copy module — their stories add them; Never list.
    - `[false]` `[reject]` the script may reuse a local Electron — it fetches when absent; the owner's one script.
    - `[false]` `[reject]` `copyOnce` changed shape — the AD-41-reviewed carry of the text; called out in the PR.
    - `[false]` `[reject]` some outcomes are checked only at `decideTap`, not as records — the record path is one formatter for every outcome, tested over several.
  - Deferred Ledger Auditor
    - `[low]` `[patch]` AD-38 vs AD-40 conflict has no ledger entry — entry added.
    - `[low]` `[patch]` the owner live gate has no ledger entry — entry added.
    - `[low]` `[patch]` OQ-37 has no ledger entry — entry added.
  - Must-Discharge Auditor: no findings.
  - OCR Delegate
    - `[medium]` `[patch]` tray created before the hook and unguarded — hook starts first; tray creation guarded.
    - `[medium]` `[patch]` `tap-error` drops the error — same entry as above.
    - `[false]` `[reject]` a valueless line read as `[0]` can meet a banded filter — the tracked schema refuses a banded or summed valueless operand, so only `{}` filters reach it.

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

## Auto Run Result

Status: built

- **Summary:** the Verdict assembly (`decideTap`) gives sell, vendor or a No-Verdict in AD-40's order over a sell index built at swap and memoised per threshold through core's `counts` (no cap) and `areStatFiltersSatisfied`. The tap handler carries the copied text into it, a throw becomes `tap-error` with a Badge and a log line, and the record keeps the outcome, a bounded Item Text for *not parsed* only, and a bounded error for `tap-error`. The copy module holds SELL, VENDOR, one phrase per cause and the tray words. A provisional tray offers the Local Data version, the log folder and Quit. `pnpm advisor:package` builds a portable unsigned x64 exe with electron-builder 26.18.1.
- **Files:** `packages/advisor/src/domain/` (`verdict-assembly.ts`, `sell-index.ts`, `parse-cause.ts`, `verdict.ts`, `no-verdict-cause.ts`, `badge-copy.ts`, `badge-content.ts`, `item-resolve.ts`/`item-text.ts` exports; `context-cause.ts` removed); `src/badge/` looks; `src/shell/tap-handler.ts` (AD-41 review), `tap-record.ts`, `tray/tray.ts`, `main.ts`; `scripts/latency.ts`, `scripts/package.ts`; `assets/tray.png`; tests and fixtures; `package.json`, `pnpm-workspace.yaml` (`electron-winstaller: false`), `.gitignore`, `.dependency-cruiser.mjs`; the spine (packager in Stack and AD-43); `docs/stories/deferred-work.md` (three entries).
- **Review:** 45 findings. Patched 14 medium and 4 low entries, which covered 8 code fixes and 3 ledger entries. 0 deferred to the frontmatter. Every rejection and its reason is in the triage log (14 false, 13 low rejected).
- **Follow-up review recommended:** false. The pass patched no high entry. The medium patches are local and each has a test or a direct read: the untracked-line skip, the bounded log fields, the tray reading the current version, and the guarded tray start. The tray has no automated test, and it is checked when the owner runs the exe.
- **Verification:** `pnpm vitest run --project advisor` and `pnpm check` (8/8) pass after the patches. `pnpm advisor:package` produced `release/augment-advisor-0.0.0-portable-x64.exe` after the patches. Before the patches, the implementer started that exe once: it stayed up, refreshed `%APPDATA%/poe-advisor/local-data.json` and registered a tray icon. After the patches, the permission classifier denied the start, so the patched tray was not seen running.
- **Residual risks:** a pair whose only satisfied entry is priced in the last league gives vendor until story 4.2. The owner's live sort and the p95 and OKR-3 reading are open (ledger). The exe keeps the default Electron icon, and `appVersion` stays 0.0.0 until the owner bumps it. The AD-38 and AD-40 wording conflict on *unidentified* is ledgered for the architect.
