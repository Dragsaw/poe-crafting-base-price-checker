---
title: 'A tap copies the hovered item once and shows an empty Badge in time'
type: feature
ticket: 1
created: '2026-12-06'
status: in-progress
baseline_revision: 'c92692336558d37b2d13204e9f804224dcab9873'
route: full
route_source: auto
risk: high
review: ''
review_source: ''
lenses_ran: []
review_loop_iteration: 0
followup_review_recommended: false
context:
  - docs/initiative-augment-advisor/tickets/epic-sell-or-vendor/tickets/story-a-tap-copies-the-hovered-item-once-and-shows-an-empty-badge-in-time.md
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md
  - docs/initiative-augment-advisor/prd-2026-12-05/prd-augment-advisor.md
  - docs/domain/game-mechanics.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/AGENT-WORKFLOW.md
  - .dependency-cruiser.mjs
  - depcruise.rules.mjs
  - pnpm-workspace.yaml
warnings: [oversized]
deferred: []
---

<intent-contract>

## Intent

**Traces:** E02-REQ-01, E02-REQ-02, E02-REQ-03, E02-REQ-04, E02-REQ-05, E02-REQ-06, E02-REQ-07, E02-REQ-08, E02-REQ-09, E02-REQ-10, E02-REQ-11; INV-1, INV-2, INV-3, INV-4, INV-5, INV-7, INV-8, INV-9, INV-10; OKR-2

**Problem:** The Advisor's riskiest path (passive hook, one synthetic copy, clipboard change, a Badge over the game) is unproven, and the game's copy latency, which decides AD-34's budget split, is unmeasured.

**Approach:** Create `packages/advisor` as an Electron app whose shell wires real Win32/uiohook/Electron adapters behind ports into one tap handler; every rule (edge, gate, one copy, sequence-number wait, pool, log line) lives in port-driven modules tested with fakes, and repo guards (depcruise, ESLint, install isolation) make AD-41 structural. The owner runs it in game and reads the copy latency from the log with a script.

## Boundaries & Constraints

**Always:** INV-1 to INV-5, INV-7 to INV-10. Exactly one synthetic input module (`shell/copy-key.ts`); only the tap handler calls the copy port. Passive `uiohook-napi` hook only. The foreground check reads the window owner's pid and image name without opening the process. The clipboard is read, never written, and read only after the sequence number changes. Badge windows are only ever `showInactive()`-ed. The shell writes only under `app.getPath('userData')`. The hook-to-show path awaits no network and no file. Tap timings use `performance.now()`.

**Never:** no change to `core`, `contracts`, `sync` or `web` source. No Verdict, parser, Local Data, Settings Line or Badge words beyond the one *no item text* cause (stories 2.2 to 2.5). No packager or portable build (story 2.5, AD-43). No `globalShortcut`, `RegisterHotKey`, `desktopCapturer`, screenshot or OCR library, `OpenProcess`, `electron-overlay-window`. No retry of the copy. No Advisor step in root `pnpm build` or the deploy workflow. No Vitest test imports a module that imports `electron`, `uiohook-napi` or `koffi` (loading `electron` downloads its binary).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E02-REQ-04 | Edge and key repeat | fake hook: Ctrl down, A down, A down (repeat), A up, A down | two taps, two copy calls | none |
| E02-REQ-04 | A without Ctrl | fake hook: A down with Ctrl up | no tap, no copy | none |
| E02-REQ-05 | Other app in front | fake foreground: image `Code.exe` | no copy, no Badge, no log line | none |
| E02-REQ-05 | Foreground lookup fails | fake foreground throws or returns no image | no copy, no Badge, no log line | caught, never thrown out of the handler |
| E02-REQ-06, E02-REQ-07 | Clipboard unchanged | fake clipboard: number unchanged for 150 ms (fake clock) | outcome *no item text*; text never read; Badge shown; one log line with `clipboardChange: null` | none |
| E02-REQ-06 | Same text copied twice | fake clipboard: same text, number changed | text read once; outcome empty Badge | none |
| E02-REQ-06 | Number changes, text empty | fake clipboard: number +1 with empty text, then +1 with text | text read twice, once per change; outcome empty Badge | timeout still applies |
| E02-REQ-09, INV-10 | Pool full | 13 taps inside 5 s, pool of 12 | 13th tap reuses the oldest window; no other window hidden before its 5 s | none |
| E02-REQ-09, INV-9 | Lifetime | one Badge, fake timers | hidden at 5 s, not before | none |
| E02-REQ-10, OKR-2 | Tap record | each tap above that passed the gate | one JSON line with `t0`, `copySent`, `clipboardChange`, `badgeShown`, outcome, app version, `localData: null` | a store error is caught; the tap still shows its Badge |
| INV-1 | Copy port throws | fake copy throws | no retry; tap ends *no item text*; one log line | caught |
| E02-REQ-02 | Layer breach | boundary fixture edges and ESLint probes | each new rule reports its violation | `pnpm check` fails |

</intent-contract>

## Code Map

- `depcruise.rules.mjs` -- single source of depcruise rules; `tools/boundary-check/boundary.test.ts` demands one forbidden-fixture edge per rule (`EXPECTED_VIOLATIONS`, `toHaveLength(rules.length)`) under `tools/boundary-check/fixture/{forbidden,allowed}/packages/*/src/`.
- `.dependency-cruiser.mjs` -- shipped config; unchanged unless the advisor's `dist/` needs excluding (it is already excluded by `^packages/[^/]+/(node_modules|dist)/`).
- `eslint.config.mjs` -- core purity block at ~line 258 (`packages/core/src/**`); type-aware block covers `packages/**`; `test/core-purity-lint.test.ts` + `test/repository-eslint.ts` show how to probe a lint rule with `lintText`.
- `pnpm-workspace.yaml` -- `allowBuilds`; pnpm 12 fails install with `ERR_PNPM_IGNORED_BUILDS` when koffi/uiohook-napi are unnamed (measured), so they are named `false` (already in the working tree).
- `knip.json`, `tsconfig.json`, `tsconfig.tools.json`, `vitest.config.ts` (`packages/*` projects auto-included) -- per-package registration; copy `packages/sync/{tsconfig.json,vitest.config.ts}`.
- `test/setup.ts`, `test/global-setup.ts` -- every package's vitest `setupFiles`/`globalSetup`.
- `test/directory-structure.test.ts`, `test/hand-listed-coverage.test.ts` -- may hand-list packages or tsconfig entries; update if they fail.
- `docs/initiative-augment-advisor/arch-spine-2026-12-06/captures/*.txt` -- the four captures that seed `packages/advisor/fixtures/` (AD-38).
- Verified 2026-12-06 on this PC: `koffi` loads with its install script denied (binary from optional dep `@koromix/koffi-win32-x64`); `uiohook-napi` loads from `prebuilds/win32-x64`; `UiohookKey.A=30, C=46, Alt=56, Ctrl=29, CtrlRight=3613`; `uIOhook.keyTap(key, modifiers?)`, `keyToggle(key,'down'|'up')`; `electron@45.4.1` has no install script and downloads its binary on first load of its `index.js` (`install.js` does it explicitly).

## Tasks & Acceptance

**Execution:**
- [ ] `packages/advisor/package.json` -- name `@poe/advisor`, `private`, `type: module`; deps `koffi` 3.3.8, `uiohook-napi` 1.5.5; devDep `electron` 45.4.1 (pins: spine *Stack*); scripts `setup` (`node node_modules/electron/install.js`), `bundle` (both Vite builds), `dev` (bundle, then `electron dist/main.cjs`), `latency` (the log reader). Root `package.json` gets `advisor:setup`, `advisor:dev`, `advisor:latency` delegating with `pnpm --filter @poe/advisor run …`. Not in root `build`.
- [ ] `packages/advisor/{tsconfig.json,vitest.config.ts}` + root registrations (`tsconfig.json` reference, `tsconfig.tools.json` include for the vite configs, `knip.json` workspace with the entries below) -- tsconfig like `sync` plus `lib: ["ES2025","DOM"]`.
- [ ] `packages/advisor/vite.main.config.ts`, `vite.badge.config.ts` -- main build: entries `src/shell/main.ts`, `src/shell/preload.ts`, format `cjs`, Node target, external = `electron`, `uiohook-napi`, `koffi` and Node builtins only, so `@poe/*` is inlined (AD-33); badge build: root `src/badge`, `base: './'`, out `dist/badge`.
- [ ] `src/shell/ports/*.ts` -- one interface per effect: `keyboard-hook`, `copy-key`, `clipboard` (`sequenceNumber()`, `readText()`), `foreground-window` (`imageName(): string | undefined`), `clock` (`now()`, `nextPoll(): Promise<void>`, `schedule(ms, fn)`), `badge-display`, `tap-log-store` (`append(line)`). Fakes in `src/shell/test-support/`.
- [ ] `src/shell/tap-edge.ts` -- pure Ctrl+A edge detector over key events (tracks either Ctrl, `A` key-down latch until `A` key-up).
- [ ] `src/shell/game-window.ts` -- `isGameImage(name)`: case-insensitive `^pathofexile[\w-]*\.exe$`.
- [ ] `src/shell/clipboard-wait.ts` -- given the sequence number read before the copy, polls until it changes, reads text once per change, returns `{ text, changedAt }` or `undefined` at the 150 ms timeout (A-1, measured from copy-sent).
- [ ] `src/shell/badge-pool.ts` -- pool of N=12 (A-2) slots over the display port: take free or oldest, `showInactive` at cursor, hide after 5 s, never `focus`/`show`.
- [ ] `src/shell/tap-record.ts` -- the AD-42 line type and its JSON formatter.
- [ ] `src/shell/tap-handler.ts` -- composes edge → gate → read seq → copy once → wait → Badge → log; catches every port error into *no item text*; never throws.
- [ ] `src/domain/no-verdict-cause.ts` -- closed `NoVerdictCause` union, today `'no-item-text'` (AD-40); `src/domain/badge-content.ts` -- the content the renderer paints: `{ kind: 'empty' } | { kind: 'no-verdict', cause }`.
- [ ] Adapters (no tests import them): `copy-key.ts` (the AD-41 input module: Alt down, C tap, Alt up; the player's Ctrl is left alone), `keyboard-hook-uiohook.ts`, `clipboard-win32.ts` (koffi `GetClipboardSequenceNumber`, Electron `clipboard.readText`), `foreground-win32.ts` (koffi `GetForegroundWindow`, `GetWindowThreadProcessId`, Toolhelp `CreateToolhelp32Snapshot`/`Process32FirstW`/`Process32NextW`, pid→name cache of one entry), `badge-display-electron.ts` (BrowserWindow pool: frameless, transparent, `focusable:false`, `skipTaskbar`, `setAlwaysOnTop(true,'screen-saver')`, `setIgnoreMouseEvents(true)`, `backgroundThrottling:false`, cursor from `screen.getCursorScreenPoint()`), `tap-log-file.ts` (append to `userData/taps.jsonl`, rotate to `taps.1.jsonl` above 5 MB), `preload.ts` (contextBridge: receive content, report painted), `main.ts` (composition root; single-instance lock).
- [ ] `src/badge/{index.html,badge.ts,badge.css}` -- paints an empty box; a *no item text* Badge looks different (provisional word from `src/domain/badge-copy.ts`, the one copy module, OQ-35); after two `requestAnimationFrame`s reports painted; the shell stamps `badgeShown` on receipt.
- [ ] `tools/advisor-latency/advisor-latency.ts` (or `packages/advisor/scripts/latency.ts`) + test -- reads the log, prints per-tap copy latency (`clipboardChange − copySent`), tap-to-badge (`badgeShown − t0`), counts of timeouts, and nearest-rank p95 of each.
- [ ] `depcruise.rules.mjs` + boundary fixtures + `EXPECTED_VIOLATIONS` -- add: `advisor` in `no-contracts-to-sibling`; no `contracts|core|sync|web` → `advisor`; no `advisor` → `sync|web`; `advisor/src/domain` and `advisor/src/badge` → no Node builtin, no npm package (`domain` may reach `packages/` only; `badge` reaches only `advisor/src/domain`); only `advisor/src/shell` → `electron`|`koffi`|Node builtin; only `shell/copy-key.ts` and `shell/keyboard-hook-uiohook.ts` → `uiohook-napi`; only `shell/main.ts` → `shell/copy-key.ts`; nothing → screen/OCR packages (`screenshot-desktop`, `node-screenshots`, `tesseract.js`, `electron-overlay-window`). Test files exempt where the core rules exempt them.
- [ ] `eslint.config.mjs` + `test/advisor-input-lint.test.ts` -- advisor block: `no-restricted-properties` on `keyTap`, `keyToggle`, `sendInputEvent` outside `shell/copy-key.ts`; `desktopCapturer`, `capturePage`, `globalShortcut` banned (import names and member access); clipboard writes (`writeText`, `writeHTML`, `writeRTF`, `writeImage`, `writeBookmark`, `writeBuffer`, `write`, `clear` on `clipboard`) banned; core purity globals block extended to `packages/advisor/src/domain/**`. Probes prove each fires and that `copy-key.ts` stays legal.
- [ ] `packages/advisor/fixtures/` -- copies of the four spine captures, byte-identical.
- [ ] Spine edit (`arch-spine-augment-advisor.md`) -- settle three *Explicitly deferred* rows into AD-34: the game's process is identified by the foreground window owner's image name (Toolhelp snapshot, no `OpenProcess`, pattern above); the copy keystroke is synthesized as Alt down, C, Alt up while the player holds Ctrl; the dev run is `pnpm advisor:setup` once, then `pnpm advisor:dev`. Remove those rows from the deferred table. Mark each as confirmed only by the owner gate.
- [ ] Unit tests for every Matrix row, with fakes and fake timers.

**Acceptance Criteria:**
- E02-REQ-03: WHEN `pnpm install --frozen-lockfile` runs in a clean clone, the install shall exit 0, run no install script of `koffi`, `uiohook-napi` or `electron`, and leave no Electron binary (`node_modules/electron/dist`, `path.txt`).
- E02-REQ-02: WHEN a module breaks a new depcruise or ESLint rule, `pnpm check` shall fail naming that rule.
- E02-REQ-01: WHEN `pnpm --filter @poe/advisor run bundle` runs, it shall write `dist/main.cjs`, `dist/preload.cjs` and `dist/badge/index.html`, with `electron`, `uiohook-napi`, `koffi` left as `require` calls.
- E02-REQ-08: WHEN `pnpm advisor:dev` starts on this PC, the app shall start the hook and create 12 hidden Badge windows without an error in its output, and no window shall take focus.
- E02-REQ-11, OKR-2: WHEN the owner has run the twelve-tap gate, `pnpm advisor:latency` shall print the copy-latency p95 and the timeout count that the PR's gate instructions judge.

## Implementation Notes

## Plan Change Log

## Review Triage Log

## Design Notes

- **Copy keystroke.** The player holds Ctrl when A goes down, so `copy-key.ts` sends only Alt down, C down/up, Alt up. A synthetic Ctrl up would clear the held Ctrl in the OS and in uiohook's modifier mask, and the next A of a held-Ctrl sweep would not be a tap. The hook sees the injected Alt/C events; the edge detector ignores keys other than Ctrl and A.
- **Clipboard wait.** Poll on a 1 ms timer (`setTimeout(…, 1)` in the real clock). A game write can bump the number before the text is set; an empty read waits for the next change, so each change gets exactly one read.
- **Times.** `t0` is `performance.now()` at handler entry. The record holds absolute `performance.now()` values plus an ISO `at`; the latency script computes differences.
- **Gate failure is silent today.** A foreground miss writes nothing; the PR tells the owner to check the exe name in Task Manager if no Badge appears.

## Verification

**Commands:**
- `pnpm vitest run --project advisor` -- expected: all Matrix rows pass.
- `pnpm vitest run --project root tools/boundary-check test/advisor-input-lint.test.ts` (or the eslint-config project for the lint probe) -- expected: pass.
- `pnpm --filter @poe/advisor run bundle` -- expected: the three outputs exist.
- `pnpm check` -- expected: exit 0.
- Clean clone (`git clone` of the branch into the scratchpad, `pnpm install --frozen-lockfile`, echo `$?`) -- expected: 0, no `electron/dist`, no `electron/path.txt`.
- `pnpm advisor:setup && pnpm advisor:dev` for ~10 s, then stop -- expected: starts, no error output.

**Manual checks (owner, after merge review):** the twelve-tap live gate in the PR body.
