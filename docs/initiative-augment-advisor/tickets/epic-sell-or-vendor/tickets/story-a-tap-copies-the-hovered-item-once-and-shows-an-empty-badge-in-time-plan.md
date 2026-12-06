---
title: 'A tap copies the hovered item once and shows an empty Badge in time'
type: feature
ticket: 1
created: '2026-12-06'
status: built
baseline_revision: 'c92692336558d37b2d13204e9f804224dcab9873'
route: full
route_source: auto
risk: high
review: thorough
review_source: auto
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, must-discharge-audit, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: true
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
deferred:
  - summary: >-
      The Ctrl+A edge detector can keep Ctrl down after a lost key-up, so a plain A in game would send a stray Alt+C (INV-2).
    evidence: |-
      tap-edge.ts tracks Ctrl from hook events only; a key-up on the secure desktop (Win+L, UAC) never reaches the hook. Resolved in code by the send-time Ctrl check (GetAsyncKeyState); the owner's Win+L step confirms it: expect a no-item Badge, no copy, and copySkipped ctrl-released.
    location: >-
      packages/advisor/src/shell/tap-edge.ts
    severity: medium (unverified)
  - summary: >-
      The game's process image name is a game fact that belongs in game-mechanics.md once the owner gate confirms it.
    evidence: |-
      AD-34 and game-window.ts use the pattern ^pathofexile[\w-]*\.exe$, unconfirmed against the live game. After the gate, add a GM entry with the observed exe name and cite it from AD-34.
    location: >-
      docs/domain/game-mechanics.md
    severity: low
  - summary: >-
      Copy latency is stamped at the poll that sees the change, and a 1 ms Windows timer may fire on ~15.6 ms steps.
    evidence: |-
      clock-performance.ts polls with setTimeout(1). Unverified: settled by the owner log; copy latencies clustered on ~15.6 ms steps mean a coarse timer. A passing gate stands, since the figures are upper bounds.
    location: >-
      packages/advisor/src/shell/clipboard-wait.ts
    severity: medium (unverified)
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
- [x] `packages/advisor/package.json` -- name `@poe/advisor`, `private`, `type: module`; deps `koffi` 3.3.8, `uiohook-napi` 1.5.5; devDep `electron` 45.4.1 (pins: spine *Stack*); scripts `setup` (`node node_modules/electron/install.js`), `bundle` (both Vite builds), `dev` (bundle, then `electron dist/main.cjs`), `latency` (the log reader). Root `package.json` gets `advisor:setup`, `advisor:dev`, `advisor:latency` delegating with `pnpm --filter @poe/advisor run …`. Not in root `build`.
- [x] `packages/advisor/{tsconfig.json,vitest.config.ts}` + root registrations (`tsconfig.json` reference, `tsconfig.tools.json` include for the vite configs, `knip.json` workspace with the entries below) -- tsconfig like `sync` plus `lib: ["ES2025","DOM"]`.
- [x] `packages/advisor/vite.main.config.ts`, `vite.badge.config.ts` -- main build: entries `src/shell/main.ts`, `src/shell/preload.ts`, format `cjs`, Node target, external = `electron`, `uiohook-napi`, `koffi` and Node builtins only, so `@poe/*` is inlined (AD-33); badge build: root `src/badge`, `base: './'`, out `dist/badge`.
- [x] `src/shell/ports/*.ts` -- one interface per effect: `keyboard-hook`, `copy-key`, `clipboard` (`sequenceNumber()`, `readText()`), `foreground-window` (`imageName(): string | undefined`), `clock` (`now()`, `nextPoll(): Promise<void>`, `schedule(ms, fn)`), `badge-display`, `tap-log-store` (`append(line)`). Fakes in `src/shell/test-support/`.
- [x] `src/shell/tap-edge.ts` -- pure Ctrl+A edge detector over key events (tracks either Ctrl, `A` key-down latch until `A` key-up).
- [x] `src/shell/game-window.ts` -- `isGameImage(name)`: case-insensitive `^pathofexile[\w-]*\.exe$`.
- [x] `src/shell/clipboard-wait.ts` -- given the sequence number read before the copy, polls until it changes, reads text once per change, returns `{ text, changedAt }` or `undefined` at the 150 ms timeout (A-1, measured from copy-sent).
- [x] `src/shell/badge-pool.ts` -- pool of N=12 (A-2) slots over the display port: take free or oldest, `showInactive` at cursor, hide after 5 s, never `focus`/`show`.
- [x] `src/shell/tap-record.ts` -- the AD-42 line type and its JSON formatter.
- [x] `src/shell/tap-handler.ts` -- composes edge → gate → read seq → copy once → wait → Badge → log; catches every port error into *no item text*; never throws.
- [x] `src/domain/no-verdict-cause.ts` -- closed `NoVerdictCause` union, today `'no-item-text'` (AD-40); `src/domain/badge-content.ts` -- the content the renderer paints: `{ kind: 'empty' } | { kind: 'no-verdict', cause }`.
- [x] Adapters (no tests import them): `copy-key.ts` (the AD-41 input module: Alt down, C tap, Alt up; the player's Ctrl is left alone), `keyboard-hook-uiohook.ts`, `clipboard-win32.ts` (koffi `GetClipboardSequenceNumber`, Electron `clipboard.readText`), `foreground-win32.ts` (koffi `GetForegroundWindow`, `GetWindowThreadProcessId`, Toolhelp `CreateToolhelp32Snapshot`/`Process32FirstW`/`Process32NextW`, pid→name cache of one entry), `badge-display-electron.ts` (BrowserWindow pool: frameless, transparent, `focusable:false`, `skipTaskbar`, `setAlwaysOnTop(true,'screen-saver')`, `setIgnoreMouseEvents(true)`, `backgroundThrottling:false`, cursor from `screen.getCursorScreenPoint()`), `tap-log-file.ts` (append to `userData/taps.jsonl`, rotate to `taps.1.jsonl` above 5 MB), `preload.ts` (contextBridge: receive content, report painted), `main.ts` (composition root; single-instance lock).
- [x] `src/badge/{index.html,badge.ts,badge.css}` -- paints an empty box; a *no item text* Badge looks different (provisional word from `src/domain/badge-copy.ts`, the one copy module, OQ-35); after two `requestAnimationFrame`s reports painted; the shell stamps `badgeShown` on receipt.
- [x] `tools/advisor-latency/advisor-latency.ts` (or `packages/advisor/scripts/latency.ts`) + test -- reads the log, prints per-tap copy latency (`clipboardChange − copySent`), tap-to-badge (`badgeShown − t0`), counts of timeouts, and nearest-rank p95 of each.
- [x] `depcruise.rules.mjs` + boundary fixtures + `EXPECTED_VIOLATIONS` -- add: `advisor` in `no-contracts-to-sibling`; no `contracts|core|sync|web` → `advisor`; no `advisor` → `sync|web`; `advisor/src/domain` and `advisor/src/badge` → no Node builtin, no npm package (`domain` may reach `packages/` only; `badge` reaches only `advisor/src/domain`); only `advisor/src/shell` → `electron`|`koffi`|Node builtin; only `shell/copy-key.ts` and `shell/keyboard-hook-uiohook.ts` → `uiohook-napi`; only `shell/main.ts` → `shell/copy-key.ts`; nothing → screen/OCR packages (`screenshot-desktop`, `node-screenshots`, `tesseract.js`, `electron-overlay-window`). Test files exempt where the core rules exempt them.
- [x] `eslint.config.mjs` + `test/advisor-input-lint.test.ts` -- advisor block: `no-restricted-properties` on `keyTap`, `keyToggle`, `sendInputEvent` outside `shell/copy-key.ts`; `desktopCapturer`, `capturePage`, `globalShortcut` banned (import names and member access); clipboard writes (`writeText`, `writeHTML`, `writeRTF`, `writeImage`, `writeBookmark`, `writeBuffer`, `write`, `clear` on `clipboard`) banned; core purity globals block extended to `packages/advisor/src/domain/**`. Probes prove each fires and that `copy-key.ts` stays legal.
- [x] `packages/advisor/fixtures/` -- copies of the four spine captures, byte-identical.
- [x] Spine edit (`arch-spine-augment-advisor.md`) -- settle three *Explicitly deferred* rows into AD-34: the game's process is identified by the foreground window owner's image name (Toolhelp snapshot, no `OpenProcess`, pattern above); the copy keystroke is synthesized as Alt down, C, Alt up while the player holds Ctrl; the dev run is `pnpm advisor:setup` once, then `pnpm advisor:dev`. Remove those rows from the deferred table. Mark each as confirmed only by the owner gate.
- [x] Unit tests for every Matrix row, with fakes and fake timers.

**Acceptance Criteria:**
- E02-REQ-03: WHEN `pnpm install --frozen-lockfile` runs in a clean clone, the install shall exit 0, run no install script of `koffi`, `uiohook-napi` or `electron`, and leave no Electron binary (`node_modules/electron/dist`, `path.txt`).
- E02-REQ-02: WHEN a module breaks a new depcruise or ESLint rule, `pnpm check` shall fail naming that rule.
- E02-REQ-01: WHEN `pnpm --filter @poe/advisor run bundle` runs, it shall write `dist/main.cjs`, `dist/preload.cjs` and `dist/badge/index.html`, with `electron`, `uiohook-napi`, `koffi` left as `require` calls.
- E02-REQ-08: WHEN `pnpm advisor:dev` starts on this PC, the app shall start the hook and create 12 hidden Badge windows without an error in its output, and no window shall take focus.
- E02-REQ-11, OKR-2: WHEN the owner has run the twelve-tap gate, `pnpm advisor:latency` shall print the copy-latency p95 and the timeout count that the PR's gate instructions judge.

## Implementation Notes

- Implemented as planned. Deviations: Electron 45's `clipboard.readText()` returns a Promise (`electron.d.ts:7476`), so `ClipboardPort.readText()` is async; `zod` added for the tap-record schema shared by the shell and the latency script; the preload is a third Vite build; the advisor tsconfig is `noEmit` (as `web`); the lint probe lives at `test/lint-probes/advisor-input-lint.test.ts` (the `test/` folder has a file cap); the latency script is `packages/advisor/scripts/latency.ts`; an extra depcruise rule `no-advisor-test-reaches-native` keeps tests away from native modules; `test/contracts-isolation.test.ts` and the root `knip.json` workspace were edited.
- `uiohook-napi`'s second importer (`keyboard-hook-uiohook.ts`) is allowed by depcruise; `keyTap`/`keyToggle`/`sendInputEvent`, `desktopCapturer`, `globalShortcut` and clipboard writes are banned by ESLint, because depcruise sees modules, not named imports. This differs from the story's "depcruise fails" verification row.
- `allowBuilds` names `koffi` and `uiohook-napi` as `false`: without an entry pnpm 12 fails the install with `ERR_PNPM_IGNORED_BUILDS` (measured). The epic's "no `allowBuilds` entry" wording and the spine's *Install isolation* paragraph ("the repo does not name them") need the spine owner's update. Electron 45.4.1 has no install script; it downloads its binary on first load, so `advisor:setup` runs its `install.js`.
- Clean-clone `pnpm install --frozen-lockfile` exited 0 with no `electron/dist`, no `path.txt`; `pnpm advisor:setup && pnpm advisor:dev` started 12 Badge windows with no focus change; a paint probe showed a first show at about 80 ms.
- AD-41 owner review (delegated, 2026-12-06): a queued tap could send Alt+C up to the clipboard timeout after its key-down, when the game may have left the front or Ctrl may be up. `copyOnce` now re-checks the foreground and Ctrl in the OS key state (new port `modifier-state`, adapter `modifier-state-win32.ts` with `GetAsyncKeyState`) right before the send; a failed check sends nothing, ends *no item text*, and logs `copySkipped` (`game-not-in-front` or `ctrl-released`), which `pnpm advisor:latency` counts apart. The same check resolves the stuck-Ctrl deferred item in code; its ledger entry stays until the owner's Win+L step confirms it.

## Plan Change Log

## Review Triage Log

### 2026-12-06 — Review pass
- verdicts: 48 findings — high 0, medium 20, low 20, false 5, maybe-false 3
- findings:
  - Blind Hunter
    - `[medium]` `[patch]` overlapping taps credit one clipboard change to two taps — taps serialised in `createTapHandler`, overlap test added.
    - `[medium]` `[patch]` an undefined image name is cached per pid and gates the game out — only a found name is cached.
    - `[false]` `[reject]` `clipboard.readText()` does not match an async port — Electron 45 declares `readText(): Promise<string>` (`electron.d.ts:7476`); typecheck passes.
    - `[medium]` `[patch]` a show before the Badge page loaded loses its message — send and `showInactive` wait for the window's load.
    - `[low]` `[reject]` a reused window can flash its old content for a frame — transient and cosmetic; the fix adds a hide-time renderer round trip.
    - `[medium]` `[patch]` the latency report counts a failed copy nowhere — separate copy-failure count added.
    - `[low]` `[patch]` with 12 taps the nearest-rank p95 is the maximum, unstated — the report prints the sample size beside each p95.
    - `[maybe-false]` `[defer]` the edge detector's Ctrl flag can stick after a lost key-up (secure desktop), so a plain A in game sends a stray Alt+C (INV-2) — settled by an owner test: Ctrl down, Win+L, unlock, then A in game; if true, medium.
    - `[medium]` `[patch]` Win32 input/process/clipboard-write entry points bindable through koffi from any shell file, input packages not banned — string-literal ban and `robotjs`/`@nut-tree` package ban added with probes.
    - `[low]` `[reject]` the clipboard-write ESLint ban misses aliased imports — unlikely in practice; the Win32 literal ban covers the native path.
    - `[medium]` `[patch]` `tap-log-file.ts` has no test — temp-dir test of newline, rotation and order added.
    - `[low]` `[defer]` the game's image-name pattern is a game fact not in `game-mechanics.md` — it is unconfirmed until the owner gate; add a GM entry after the gate reports the exe name.
    - `[false]` `[reject]` the deferred rows were removed before the gate confirms them — the AD-34 bullets that replace them state each is confirmed only by the owner's skeleton gate.
    - `[low]` `[reject]` the plan file does not match the work — plan bookkeeping, finalised below; no code defect.
    - `[low]` `[reject]` the fixtures have no drift check against the spine captures — AD-38 says the captures seed the fixtures; later edits are not a defect.
    - `[low]` `[reject]` E02-REQ-03 has no automated check — CI's `pnpm install --frozen-lockfile` fails loudly on an unnamed build script; the clean-clone run is recorded above.
    - `[low]` `[reject]` a foreground miss gives the owner nothing — accepted by the plan; the PR names the Task Manager check.
    - `[medium]` `[patch]` the Badge is not clamped to the display, so inventory items near the right edge put it off-screen — clamped to the nearest display's work area.
  - Edge Case Hunter
    - `[medium]` `[patch]` show before page load — same entry as above.
    - `[low]` `[reject]` a crashed Badge renderer is not re-armed — rare; re-arming adds lifecycle code.
    - `[medium]` `[patch]` off-screen Badge — same entry as above.
    - `[maybe-false]` `[defer]` stuck Ctrl or A flag after a missed key-up — same deferred entry as above.
    - `[medium]` `[patch]` overlapping taps — same entry as above.
    - `[medium]` `[patch]` failed lookup cached — same entry as above; pid reuse while the game runs rejected as negligible.
    - `[low]` `[patch]` a failed rotation rename drops every later line — rotation wrapped in try/catch.
    - `[low]` `[reject]` another app's non-item text inside the 150 ms window yields `empty` — needs a write inside 150 ms of a tap; story 2.2's parser gives it a cause.
    - `[low]` `[patch]` `start()` failure leaves a headless app — `.catch` writes stderr and exits 1.
    - `[low]` `[patch]` a relative log path to `advisor:latency` resolves against `packages/advisor` — resolved against `INIT_CWD`.
  - Verification Gap
    - `[medium]` `[patch]` no test proves the sequence number is read before `send()` — fake copy key writes the clipboard on send; immediate-copy test added.
    - `[medium]` `[patch]` `tap-log-file.ts` untested — same entry as above.
    - `[medium]` `[patch]` nothing bans `show()`/`focus()` on a Badge window (INV-8) — ESLint ban in `badge-display-electron.ts` with probes.
    - `[medium]` `[patch]` overlapping taps — same entry as above.
    - `[false]` `[reject]` Electron's install script may fail the install — `electron@45.4.1` has no `scripts`; the clean-clone install exited 0.
  - Intent Alignment (descriptive; each divergence logged)
    - `[low]` `[reject]` the live-game surface is exercised only by the owner — by design (`hitl: true`, E02-REQ-11); the PR carries the gate.
    - `[medium]` `[patch]` `focus()`/`show()` not structurally banned — same entry as above.
    - `[low]` `[reject]` depcruise vs ESLint for `desktopCapturer` and the second `uiohook-napi` importer — depcruise cannot see named imports; recorded in Implementation Notes and the PR.
    - `[medium]` `[patch]` 13 taps through the handler / overlapping taps untested — overlap test added; pool reuse stays tested on the pool.
    - `[false]` `[reject]` no clean-clone evidence — run and recorded in Implementation Notes.
    - `[false]` `[reject]` E02-REQ-11 not exercised — owner step by the story's own terms; the reader's arithmetic is tested.
    - `[low]` `[reject]` `t0` is handler entry, not the hook's native timestamp — the native `time` uses another clock; sub-millisecond dispatch lag.
    - `[low]` `[reject]` `@poe/*` inlining is vacuous — nothing imports them yet; `ssr.noExternal: true` covers story 2.2 on.
  - Deferred Ledger audit: no findings.
  - Must-Discharge audit: no findings.
  - OCR Delegate
    - `[medium]` `[patch]` failed lookup cached — same entry as above.
    - `[medium]` `[patch]` show before page load — same entry as above.
    - `[medium]` `[patch]` overlapping taps — same entry as above.
    - `[low]` `[patch]` `start()` failure — same entry as above.
    - `[low]` `[patch]` rotation rename failure — same entry as above.
    - `[low]` `[reject]` `hide()` on a destroyed window throws — windows are never closed.
    - `[maybe-false]` `[defer]` `changedAt` is the poll time, and a Windows 1 ms timer may fire every ~15.6 ms, inflating copy latency — settled by the owner's log: copy latencies clustered on ~15.6 ms steps mean the timer is coarse; a passing gate stands regardless (figures are upper bounds).

### 2026-12-06 — Review pass (follow-up on the serialisation patch)
- verdicts: 1 finding — high 0, medium 1, low 0, false 0, maybe-false 0
- findings:
  - `[medium]` `[patch]` the first serialisation patch chained whole taps, so tap 2's foreground gate and copy waited for tap 1's Badge paint (up to the 1 s paint fallback) and log write; Ctrl could be released by then, sending a bare Alt+C, and AD-34 allows no file await before the Badge — the gate now runs at key-down and only the clipboard section (sequence read, send, wait) is chained; test "sends tap 2's copy without waiting for tap 1's paint or log line" fails under the old chaining. A tap can still wait up to 150 ms behind a tap that times out; raised for the spine owner in the PR.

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

## Auto Run Result

Status: built

- **Summary:** new `packages/advisor` Electron walking skeleton: passive `uiohook-napi` Ctrl+A hook with a key-down edge, a foreground gate on the game's image name (Toolhelp snapshot, no `OpenProcess`), one Alt+C copy while the player holds Ctrl, a clipboard sequence-number wait with the 150 ms timeout, a pool of 12 non-focusable Badge windows shown with `showInactive()` for 5 s, and one AD-42 JSON line per tap in `userData/taps.jsonl`; `pnpm advisor:setup`, `advisor:dev` and `advisor:latency` for the owner gate.
- **Files:** `packages/advisor/**` (domain union and Badge copy, shell ports, pure tap modules, Win32/uiohook/Electron adapters, Badge renderer, Vite configs, latency script, fixtures); `depcruise.rules.mjs` and `tools/boundary-check/**` (advisor layer, native-module, copy-key and screen/input rules with fixtures); `eslint.config.mjs` and `test/lint-probes/advisor-input-lint.test.ts` (input, screen, hotkey, clipboard-write, Win32-literal and show/focus bans, domain purity); `pnpm-workspace.yaml` (`koffi`, `uiohook-napi` builds denied); root `package.json`, `tsconfig*.json`, `knip.json`, `vitest.config.ts`, `test/contracts-isolation.test.ts`; spine AD-34 (three settled rows).
- **Review:** 48 findings in the first pass and 1 in the follow-up — patched 13 entries (11 medium-graded, 2 low-only), deferred 3, each also in `docs/stories/deferred-work.md` (stuck Ctrl flag, unverified medium; GM entry for the exe name, low; poll granularity, unverified medium), rejected the rest with reasons in the triage log (5 false).
- **Follow-up review recommended:** true. More than two medium entries were patched; the specific unverified risk is the patched Electron adapter paths (load-gated show, display clamp, serialized taps under real hook timing), which no unit test can load and only the owner's live run exercises.
- **Verification:** `pnpm check` 8/8 pass after all patches; advisor tests 45 pass; clean-clone `pnpm install --frozen-lockfile` exit 0 with no Electron binary; on the final build, `electron dist/main.cjs` for 10 s printed only its start line (12 Badge windows, log in `%APPDATA%\poe-advisor`) and left no process, and the paint probe painted a *no item* Badge 69 ms after its first `showInactive()` without focus.
- **Residual risks:** the owner's live twelve-tap gate (copy keystroke, exe-name match, Badge over the game, copy-latency p95 at or under 150 ms) and the AD-41 owner review of `copy-key.ts`, `keyboard-hook-uiohook.ts` and `tap-handler.ts` are open; the rune/enchant capture is the owner's; the spine's *Install isolation* paragraph and the epic's "no `allowBuilds` entry" wording need the spine owner's update for the `false` entries.
