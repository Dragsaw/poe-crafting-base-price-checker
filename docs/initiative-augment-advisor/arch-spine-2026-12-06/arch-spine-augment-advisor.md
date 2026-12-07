---
title: "Augment advisor — architecture spine"
template: arch-spine
version: 1.2.0
status: final
created: "2026-12-06"
updated: "2026-12-06"
altitude: initiative
paradigm: "functional core / imperative shell; the Advisor is a second read-side shell over the price checker's core"
binds: [E01, E02, E03, E04]
sources:
  - docs/initiative-augment-advisor/prd-2026-12-05/prd-augment-advisor.md
  - docs/initiative-augment-advisor/forge-augment-advisor/forge-augment-advisor.md
  - docs/initiative-augment-advisor/options-2026-12-04/options-augment-advisor.md
  - docs/initiative-augment-advisor/opportunity-2026-12-04/opportunity-augment-advisor.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md (AD-1, AD-3, AD-4, AD-11, AD-16, AD-17, AD-19, AD-20, AD-24, AD-31)
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/WEIGHTS-FILE-SCHEMA.md (className grammar 5.1.0)
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/AGENT-WORKFLOW.md
  - docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md (FR-1, FR-15, FR-26, FR-31, FR-33 to FR-38)
  - docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md (Pick-up Filter copy deck)
  - docs/domain/game-mechanics.md (GM-1 to GM-54)
  - packages/core/src/probability.ts, packages/core/src/index.ts, packages/sync/src/pricing/search-body.ts, packages/contracts/src/class-name.ts
  - packages/web/src/pick-up-filter/filter-name.ts, packages/web/src/pick-up-filter/filter-text.test.ts, tools/prune-pages.mjs
  - npm registry and releases.electronjs.org, read 2026-12-06 (Stack)
  - captures/magic-body-armour.txt, captures/magic-jewel.txt, captures/magic-crossbow.txt, captures/magic-body-armour-hybrid.txt (owner Ctrl+Alt+C captures, 2026-12-06)
---

# Augment advisor — architecture spine

## Table of Contents

- [Context and inherited invariants](#context-and-inherited-invariants): PRD, OKR bounds, price checker ADs this spine reads
- [Coupling radar](#coupling-radar): the cross-epic signals from the PRD's saved notes
- [Design paradigm and boundaries](#design-paradigm-and-boundaries): a fifth package, `advisor`; what is pure and what is I/O
- [AI and probabilistic boundaries](#ai-and-probabilistic-boundaries): not applicable
- [Invariants and decisions](#invariants-and-decisions): AD-32 to AD-43 — shell, tap path, Badge, Local Data, Settings Line, parsing, Verdict rules, No-Verdict, terms of service
- [Consistency conventions](#consistency-conventions)
- [Stack](#stack): Electron 45, uiohook-napi, koffi
- [Structural seed and operations](#structural-seed-and-operations): install isolation, packaging, the measurement log
- [Contract index](#contract-index)
- [Capability map](#capability-map): E01 to E04 against ADs
- [Cross-initiative changes to the price checker](#cross-initiative-changes-to-the-price-checker): accepted by the owner, applied in spine revision 59 and PRD revision 48
- [Explicitly deferred decisions](#explicitly-deferred-decisions)
- [Assumptions](#assumptions)
- [Open questions](#open-questions): none owner-only; OQ-45 to OQ-47 answered

## Context and inherited invariants

**Driving documents.** [PRD: Augment advisor](../prd-2026-12-05/prd-augment-advisor.md) (final), its [forge](../forge-augment-advisor/forge-augment-advisor.md) and [options doc](../options-2026-12-04/options-augment-advisor.md). The Advisor reads the price checker's data and reuses its `core`. The price checker's [architecture spine](../../architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md) stays the owner of every AD it holds. This spine cites them by id and never restates them. Game facts are cited from [game-mechanics.md](../../domain/game-mechanics.md) by `GM-n`.

**Id ranges.** This spine allocates `AD-32` to `AD-43`. The price checker spine's highest id is AD-31. Both spines share one AD id space, so the price checker spine allocates its next AD from AD-44 (see [Cross-initiative changes](#cross-initiative-changes-to-the-price-checker)). Open questions continue the shared `OQ-n` numbering from OQ-45.

**Numeric bounds every AD clears.**

| OKR | Passable | Good | What binds it here |
| --- | --- | --- | --- |
| OKR-2 — Tap to badge, p95 | 0.2 s | 0.1 s | AD-34, AD-35, AD-36, AD-39 |
| OKR-3 — Verdict coverage | 90% | 98% | AD-36, AD-38, AD-40 |
| OKR-1 — Inventory sort time | under 30 s | about 5 s | follows from OKR-2 and OKR-3; no AD of its own |

**PRD invariants this spine turns into structure.** INV-1 to INV-5 (terms of service) → AD-34, AD-41. INV-6, INV-7 (no network, 0.2 s) → AD-34, AD-36. INV-8 to INV-10 (Badge) → AD-35. INV-11, INV-12 (Verdict rules) → AD-38, AD-39. INV-13 (settings from the Settings Line only) → AD-37, AD-39. INV-14 (no trust marks) → AD-39. INV-15 (No-Verdict) → AD-40. INV-16, INV-17 (refresh, stale) → AD-36.

**Price checker ADs this spine binds to, read-only.**

| AD | Short title | How the Advisor is bound |
| --- | --- | --- |
| AD-1 | Valuation is pure; dependencies run one way | `core` stays pure. AD-1 (revision 59) lists `advisor` as the desktop read-side shell, importing `contracts` and `core` (AD-32). |
| AD-3 | One channel, one writer, one schema | The Advisor is a reader only. AD-3's table (revision 59) names it as a reader, never a writer. The Settings Line codec lives in `contracts` (AD-37). |
| AD-4 | Ranking at read time | The Advisor computes no valuation term itself. Every term comes from a `core` function (AD-39). |
| AD-11, AD-17 | Weights containment; valuation | The augment rule reuses AD-17's eligible pool, floor, exclusions and whole-tier containment (AD-39). |
| AD-16 | Price estimate and the search body | The sell rule evaluates the same stat filters that AD-16 sends (AD-39). |
| AD-19 | League in every observation | The reference league is `config.json`'s (AD-40). |
| AD-20 | One currency unit | The Payout Threshold in the Settings Line is in divine (AD-37). |
| AD-24 | Dataset delivery | The Advisor fetches six of AD-24's seven artifacts from the same Pages copy (AD-36), as AD-24 (revision 59) records. It never adds an artifact. |
| AD-31 | The Pick-up Filter | AD-31 (revision 59) lets the file open with the Settings Line (AD-37). FR-35 (PRD revision 48) allows the Payout Threshold in that line. |

**Brownfield facts ratified from the code.** `core` exports TypeScript source (`"default": "./src/index.ts"`) with `.ts` specifiers. The Pages build serves AD-24's seven artifacts at the site root (`tools/prune-pages.mjs`), each with an `ETag` and `Cache-Control: max-age=600` (measured 2026-12-06). The Pick-up Filter's fixed name is `crafting-bases.filter` (`packages/web/src/pick-up-filter/filter-name.ts`). The filter serialiser test admits only `Show`, `Import "…"`, blank lines and indented conditions (`ALLOWED_LINE` in `filter-text.test.ts`).

## Coupling radar

Swept from every *Saved for this epic* note of the PRD's epic map.

| Signal | Epics | Settled by |
| --- | --- | --- |
| One Settings Line format, written by `web`, read by the Advisor | E01, E02 | AD-37 |
| One tap path (hook, copy, clipboard, parse) that E03 extends with the Matched Tier | E02, E03 | AD-34, AD-38 |
| One Local Data set: fetched in E02, refreshed and aged in E04 | E02, E04 | AD-36 |
| One "Combinations that count" definition, shared with FR-1 and FR-36 | E02, E03, price checker | AD-39 |
| One No-Verdict cause list, grown by E03 and E04 | E02, E03, E04 | AD-40 |
| The Badge as small non-focusable windows, several at once | E02, E03, E04 (stale mark) | AD-35 |
| Self-measurement for OKR-2 and OKR-3 | E02 | AD-42 |
| A borderless game window; Ctrl+A unbound in the game (GM-44) | E02 | AD-34 |
| Precedent tools copy with the game's keystroke | E02 | AD-33, AD-34 |

No signal calls for a shared queue, an event bus, a server or authentication. The Advisor is one process on one machine.

## Design paradigm and boundaries

**Paradigm.** The price checker's paradigm carries over unchanged: a functional core with an imperative shell. The Advisor is a **second read-side shell** beside `web`. It reads published artifacts, runs `core` over them, and renders. It adds I/O that `web` does not have: a global keyboard hook, a synthetic keystroke, the clipboard, a local file read, and always-on-top windows.

**Packages.**

| Paradigm role | Package | May import |
| --- | --- | --- |
| Contract | `contracts` | nothing |
| Functional core | `core` | `contracts` |
| Imperative shell (write side) | `sync` | `contracts`, `core` |
| Imperative shell (read side, browser) | `web` | `contracts`, `core` |
| **Imperative shell (read side, desktop)** | **`advisor`** | `contracts`, `core` |

```mermaid
flowchart LR
  contracts[contracts<br/>schemas, ports,<br/>Settings Line codec]
  core[core<br/>pure valuation +<br/>Verdict predicates]
  sync[sync]
  web[web]
  subgraph advisor[advisor]
    domain[domain/<br/>pure: Item Text parser,<br/>Verdict assembly, indices]
    shell[shell/<br/>Electron main: hook, copy,<br/>clipboard, fetch, file read]
    badge[badge/<br/>renderer: paints one Badge]
  end
  core --> contracts
  sync --> contracts
  sync --> core
  web --> contracts
  web --> core
  domain --> core
  domain --> contracts
  shell --> domain
  shell --> contracts
  shell -. Badge content over IPC .-> badge
```

**Inside `advisor`.** Three layers, enforced by `dependency-cruiser` (AD-32):

- `domain/` is pure, in the AD-1 sense. It holds the Item Text parser, the Item Class resolution, the Verdict assembly and the precomputed indices. It imports `core` and `contracts` only.
- `shell/` runs in Electron's main process. It owns every effect: the keyboard hook, the copy keystroke, the clipboard, the foreground-window check, the HTTP fetch, the file reads, the app-data store and the Badge windows. Only `shell/` imports `electron`, `uiohook-napi`, `koffi` or `node:*`.
- `badge/` runs in each Badge window's renderer. It receives a finished Badge (words, stale flag) and paints it. It computes nothing.

**Core entities, and who holds them.** The price checker's entities keep their owners (its AD-3). The Advisor adds only runtime nouns from the PRD's shared-noun table: Item Text and Matched Tier (per tap, never stored), Verdict and No-Verdict (per tap, logged by AD-42), Badge (a window), Settings Line (in the player's filter file), Local Data (in the Advisor's app-data folder).

**Telemetry hooks.** AD-42 records each tap's timings and outcome on the player's machine. That record is the only source of OKR-2 and OKR-3.

## AI and probabilistic boundaries

Not applicable. The Advisor has no LLM, no model and no probabilistic step. AD-17's odds enter only through `core`'s deterministic functions.

## Invariants and decisions

### AD-32 — The Advisor is a fifth workspace package, and only its shell touches the machine

- **Binds:** all
- **Prevents:** a second repository with a copied `core` that drifts from the price checker's; Electron or native code reaching into `domain/` and making the Verdict rules untestable offline; an Advisor dependency breaking the price checker's deploy gate or the sync host.
- **Rule:**
  - The Advisor lives in `packages/advisor` in this monorepo. It imports `@poe/core` and `@poe/contracts` as workspace packages. No other package imports `advisor`.
  - `advisor/domain/` follows the price checker's AD-1: no I/O, no clock, no randomness, no environment. The shell passes time in as a value.
  - Only `advisor/shell/` imports `electron`, `uiohook-napi`, `koffi` or a `node:` module. `dependency-cruiser` fails `pnpm check` on any other import of them.
  - A pure function that both `advisor` and another package need moves **down** into `core` or `contracts`, as the price checker's AD-1 says.
  - Vitest tests every `domain/` module and every `shell/` adapter through ports with fakes. No test needs the Electron binary, a keyboard hook or a game client.
  - Installing the workspace on the sync host or in the deploy workflow downloads no Electron binary and runs no native build (*Structural seed*).
- **Why:** one repo gives the Advisor today's `core` on every commit with no publish step. The price checker's tests then guard the rules that the Advisor reuses.

### AD-33 — The desktop shell is Electron (closes OQ-29)

- **Binds:** E02, E03, E04
- **Prevents:** two builders choosing different shells, or a shell that needs a second language for the hook and the copy.
- **Rule:** The Advisor is an Electron app for Windows x64. `core`, the parser and the Verdict rules run in the **main process**, under Electron's own Node. The main process is bundled at build time with `core` and `contracts` inlined, because Node refuses to strip types from a file under `node_modules` in a packaged app.
- **Why:** the precedent tools do exactly this job on Electron. Exiled Exchange 2's `package.json` names `electron` 40, `uiohook-napi` 1.5 and `electron-overlay-window` (read 2026-12-06). Electron 45.4.1 embeds Node 24.22.3, the repo's own Node line, so `core` runs as it does in `sync`. The whole stack stays TypeScript.

| Option | For | Against | Verdict |
| --- | --- | --- | --- |
| **Electron** | Proven by the precedent tools for this exact pattern. `core` runs in the main process with no IPC on the tap path. `focusable: false`, `showInactive()`, `setIgnoreMouseEvents` and `setAlwaysOnTop` cover INV-8. One language. | About 100 MB on disk, about 100 MB of memory. | **Chosen** |
| Tauri 2 | A small binary and low memory. | The hook, the synthetic keystroke and the clipboard sequence number need Rust or plugins: a second language and toolchain in a pure-TypeScript repo. `core` must run in the webview, so each tap crosses Rust and JS. No precedent tool for this game. | Rejected. Disk and memory do not move an OKR. |
| A native Win32 or .NET helper with a Node sidecar | The lowest latency for the hook. | Two processes and an IPC hop on the tap path. A second language. | Rejected |

OKR-2 check: the decision part of the tap is an in-process function call over memory (AD-36, AD-39). Showing an already-created window is an IPC send plus a paint. Neither is close to 0.2 s. The unknown is the game's own copy latency, which AD-34 measures first.

### AD-34 — One tap is one key-down edge, gives exactly one copy, and reads only the clipboard change it caused

- **Binds:** E02, E03
- **Prevents:** a held key or a key repeat sending several copies (INV-3); a retry that sends a second copy (INV-1); a Verdict from the previous item's text still on the clipboard; Ctrl+A stops working in every other app on the machine.
- **Rule:**
  - **Hook.** The shell listens to Ctrl+A with a **passive** global keyboard hook (`uiohook-napi`). The hook does not consume the key. The shell does not use `globalShortcut` or `RegisterHotKey`, because both consume Ctrl+A system-wide.
  - **Foreground gate.** A Ctrl+A acts only when the foreground window belongs to the game's process. In any other case the shell does nothing, and the key reaches its app unchanged. The shell reads the foreground window and its process (Win32 through `koffi`) at the moment of the key-down.
  - **The game's process.** The shell reads the foreground window owner's process id (`GetWindowThreadProcessId`) and finds that id's image name in a Toolhelp process snapshot (`CreateToolhelp32Snapshot`, `Process32FirstW`, `Process32NextW`). It never calls `OpenProcess` (AD-41). The game is an image name that matches `^pathofexile[\w-]*\.exe$`, case-insensitive. Only the owner's skeleton gate confirms that the game's image name matches.
  - **Edge.** A tap is the key-down of A while Ctrl is down. The shell ignores every further key-down of A until it sees the key-up of A. A held key is one tap (INV-3).
  - **Copy.** For each tap the shell sends the game's copy keystroke (GM-41) **exactly once**, as synthetic input. It never retries, never sends it on a timer, and sends no other input (INV-1, INV-2, AD-41).
  - **The keystroke as input.** The player still holds Ctrl from Ctrl+A, so the shell sends Alt down, C down and up, then Alt up, and the game sees Ctrl+Alt+C. The shell sends no Ctrl event: a synthetic Ctrl up would release the held Ctrl, and the next A of a held-Ctrl sweep would not be a tap. Only the owner's skeleton gate confirms that the game copies on this input.
  - **Send-time check.** Taps share one clipboard, so a tap can send its copy up to the clipboard timeout after its key-down. Right before the send, the shell checks again that the game's process owns the foreground window, and that Ctrl is down in the OS's own key state (`GetAsyncKeyState`), not in the hook's tracked flag. If either fails, it sends nothing and the tap ends as *no item text*; the AD-42 line names the reason (`copySkipped`). The check keeps a bare Alt+C from the game and keeps the copy from reaching another app (INV-1, INV-2), and it also covers a Ctrl key-up the hook missed, as after Win+L. Only the owner's skeleton gate confirms the Win+L case.
  - **Clipboard.** Before it sends the copy, the shell reads the Windows clipboard sequence number. After the copy it polls the sequence number. It reads the clipboard text only when the number has changed. If the number has not changed within the **clipboard timeout**, the tap ends in a No-Verdict, cause *no item text* (AD-40). A copy with no item under the cursor ends this way (GM-48). The shell never writes the clipboard.
  - **Budget.** The clipboard timeout is 150 ms `[ASSUMPTION: A-1]`, so a failed tap still shows its No-Verdict inside INV-7's 0.2 s. Parse, decide and show take the rest.
  - **Where it runs.** The whole path from the hook event to the Badge show call runs in the main process, with no `await` on the network or on a file other than AD-37's settings check.
  - **First gate of E02.** A timed walking skeleton (hook, copy, clipboard, an empty Badge) runs against the live game before any Verdict code. It records the game's copy latency into AD-42's log. If its p95 alone exceeds 150 ms, the budget split comes back to this spine.
  - **Dev run.** On the owner's PC, `pnpm advisor:setup` runs once and fetches the Electron binary. `pnpm advisor:dev` then bundles and starts the Advisor. Only the owner's skeleton gate confirms this run.
- **Why:** a passive hook gives both edges (key-down and key-up), which INV-3 needs and a registered hotkey does not give. The sequence number tells a new copy from an old one even when the same item is copied twice.

### AD-35 — The Badge is a pool of small pre-created windows that never take focus and never take a click

- **Binds:** E02, E03, E04
- **Prevents:** a window created per tap, which costs tens of milliseconds and can steal focus while it is created; a full-screen overlay, which the forge rejected; a Badge that blocks the next click (INV-8).
- **Rule:**
  - At start the shell creates a pool of **N** frameless, transparent windows, each with `focusable: false`, `skipTaskbar: true`, always on top at the `screen-saver` level, and mouse events ignored. N is 12 `[ASSUMPTION: A-2]`, more than the Badges one inventory pass keeps visible inside INV-9's 5 s.
  - A tap takes a free window, places it at the cursor position in DIP (`screen.getCursorScreenPoint()`, which handles per-monitor scaling), and shows it with `showInactive()`. The shell never calls `focus()` or `show()` on a Badge window.
  - Each Badge stays for 5 s (INV-9). A new Badge never hides an earlier one (INV-10). When every window is in use, the oldest Badge is reused.
  - The renderer gets only the finished Badge content and paints it. The words, the stale mark and the placement relative to the cursor are provisional in the copy module until a UX pass replaces them (OQ-35).
  - The Advisor supports the game in a **borderless window** (forge). Exclusive fullscreen is not supported.
  - The shell does not use `electron-overlay-window`. That library makes one overlay over the whole target window.
- **Why:** showing a window that already exists is the cheapest path to the screen. It keeps the Badge inside OKR-2's Good band.

### AD-36 — Local Data is a validated set of six published artifacts, swapped whole, and never fetched on the tap path

- **Binds:** E02, E04
- **Prevents:** a tap that waits on the network (INV-6); a Verdict from a mixed set of old and new files; a fetch failure that wipes good data; two builders choosing different sources, intervals or staleness clocks.
- **Rule:**
  - **What.** The Advisor fetches exactly six artifacts: `dataset.json`, `tracked.json`, `config.json`, `catalogue/stats.json`, `recipes.json` and `weights.json`. That set is a subset of the price checker's AD-24 set, so no change to the Pages build is needed. The Advisor never fetches `sync-report.json`.
  - **From where.** The deployed Pages site, `https://dragsaw.github.io/poe-crafting-base-price-checker/` plus the artifact path. The base URL is one constant in `shell/`. The Advisor never reads a local checkout of `data/`.
  - **Validation.** Each artifact goes through its `contracts` schema, as in the price checker's AD-3, and a major `schemaVersion` the Advisor does not know is refused.
  - **Required and optional.** `dataset.json`, `tracked.json`, `config.json`, `catalogue/stats.json` and `recipes.json` are required. `weights.json` is optional: without it every one-modifier tap is a No-Verdict, and the sell rule still works (AD-40). A set that lacks a required artifact, or holds an invalid one, does not replace the current Local Data.
  - **Swap.** After the whole set validates, the shell builds the indices of AD-39 from it. It then replaces the in-memory Local Data and the indices in one assignment. A tap sees the old set or the new set, never a mix.
  - **Persistence.** The shell writes the last good set and its fetch time to the Advisor's app-data folder. At start it loads that copy first, then fetches. A restart with no network therefore still has Local Data.
  - **Cadence.** The shell fetches at start and then every **1 h** (INV-16 says at least every 4 h). A failed fetch retries with backoff and keeps the current set. Each request is a conditional `GET` (`If-None-Match`), so an unchanged file costs a `304`.
  - **Staleness clock.** "Last successful fetch" is the time the last whole set validated, a set of `304`s included. A Badge is stale-marked when that time is more than 24 h old (INV-17, OQ-34).
  - **Tap path.** A tap reads only the in-memory Local Data, the indices and the cached Settings Line. It never awaits a fetch.
- **Why:** hourly conditional fetches cost almost nothing and keep the lag under about 70 min (1 h plus the Pages CDN's 10 min). The 24 h bound then measures a real outage, not the timer.

### AD-37 — The Settings Line is one versioned line, defined once in `contracts`, read from a fixed file (closes OQ-30 and OQ-36)

- **Binds:** E01, E02, E03
- **Prevents:** `web` writing one syntax and the Advisor reading another; the line placed after the `Import` that the price checker's AD-31 requires last; a filter found by guessing or by reading the game's own configuration (INV-4, R-16); settings that lag the saved file (UJ-9).
- **Rule:**
  - **One codec.** `contracts` owns a `SettingsLine` schema with two functions: one to format a line, and one to parse a line into settings or a typed failure. `web` formats with it. The Advisor parses with it. Neither package writes or reads the syntax by hand.
  - **Syntax, version 1.** One ASCII line:

    ```text
    # crafting-bases-settings v1 threshold=<divine> recipe=<recipe id> ilvl=<79|82>
    ```

    - `threshold` is the Payout Threshold in divine (AD-20), as a decimal with `.` and no thousands separator.
    - `recipe` is a `CraftRecipe` `id` from `recipes.json` (today `greater` or `perfect`).
    - `ilvl` is the Crafting Item Level (FR-38).
    - Tokens are separated by one space. Keys are lower case. The parser ignores an unknown key inside `v1`, and refuses an unknown version.
  - **Position.** The Settings Line is the **first line** of the file. The game treats it as a comment (GM-43). The `Import` stays last (price checker AD-31).
  - **Recognition.** The Advisor recognises the line by its prefix `# crafting-bases-settings `. It reads only the first line of the file. No line, or a line that does not parse, gives the No-Verdict cause *no Settings Line* or *Settings Line unreadable* (AD-40).
  - **The file.** The Advisor reads `<Documents>\My Games\Path of Exile 2\crafting-bases.filter` (GM-47). `<Documents>` is the Windows Documents known folder (Electron `app.getPath('documents')`), which follows a redirection to OneDrive. The owner's Documents folder is not redirected; a redirected folder is untested (GM-47). A path override in the Advisor's own settings file is allowed for a non-standard install `[ASSUMPTION: A-3]`.
  - **Which filter is active.** The Advisor does not find the game's active filter. It reads the fixed file name only. It never reads the game's configuration files (INV-4, R-16). R-18 (a saved file that the game has not reloaded) is accepted.
  - **Freshness.** On each tap the shell checks the file's modification time, a local `stat`. When the time has changed, it reads the first line again before it decides. A tap therefore uses the settings of the last save (UJ-9). The Advisor never writes the file (INV-5).
  - **Cross-initiative.** The price checker's AD-31 (revision 59) and FR-35 (PRD revision 48) admit the line.
- **Why:** a fixed file name already exists (`EXPERIENCE.md` copy deck), so the Advisor needs no search and no game file. A first-line position makes recognition a constant-time read and keeps AD-31's `Import`-last rule.

### AD-38 — The Item Text parser resolves the item's class and stats as the trade search reads them

- **Binds:** E02, E03
- **Prevents:** the Advisor naming a different Item Class or stat than the one the price was taken for; a tier matched by its number alone (GM-42); a text-to-stat lookup that picks one of two stat ids with the same text at random.
- **Rule:**
  - **Parser.** One pure parser in `advisor/domain/` turns the Item Text (GM-41) into: rarity, item level, identified or not, the Item Class line, the defence property lines, and each **explicit** modifier with its slot, tier number and stat lines (rolled value and range). Implicit, rune and enchant lines do not count as modifiers.
  - **Item Class.** The parser resolves `(categoryId, className)` with the `className` grammar (WEIGHTS-FILE-SCHEMA `5.1.0`; `packages/contracts/src/class-name.ts`), the way the price checker's AD-16 discriminates a class on the trade site:
    - A defence-suffixed family takes its letters from the defence properties the item shows (GM-46): armour → `str`, evasion → `dex`, energy shield → `int`.
    - A plain class under an all-plain category (jewels) is the item's base type with spaces written as underscores.
    - The family name is the Item Class line with spaces written as underscores.
    - No match, or more than one, is a No-Verdict, cause *Item Text not parsed*.
  - **Stat ids, for the sell rule.** A stat line maps to a `statId` through `catalogue/stats.json`: the line with its numbers replaced by `#` must equal an `explicit` entry's text. When two or more `statId`s share that text (26 texts do in the 2026-12-06 catalogue), the parser keeps only those named by a tracked entry of the item's class. If more than one remains, the tap is a No-Verdict. The sell rule needs no Weights File, as the PRD's E02 notes say.
  - **Matched Tier, for the augment rule.** The one tier of the class's pool in the modifier's slot whose `tierLabel` equals the tier number, and whose lines are the modifier's stat lines one for one: the same number of lines, each with the same `statId` and the same ranges (GM-42). No match, or more than one, is a No-Verdict, cause *modifier matches no tier* or *several tiers* (INV-15).
  - **Format, from the owner's captures** ([body armour](captures/magic-body-armour.txt), [jewel](captures/magic-jewel.txt), [crossbow](captures/magic-crossbow.txt), [hybrid body armour](captures/magic-body-armour-hybrid.txt); GM-49 to GM-53). These four files seed `packages/advisor/fixtures/`.
    - The parser splits the text on `--------` lines. It reads the header section, the defence properties and the modifier sections. It skips the `Requires:` section, other property lines such as a weapon's damage, and any section after the modifiers, such as the jewel's instruction text.
    - A property line's value can end with a bracketed word, such as `(augmented)` (GM-52). The parser reads the defence type from the line's label only.
    - The parser skips the implicit section by its `Implicit Modifier` header, never by its text, because an implicit's text can equal an explicit stat's text (GM-50).
    - The parser accepts CRLF and LF line endings.
    - A value and its range can be decimals (`14.6(13.1-18)`). The parser reads both as numbers and compares the range with the tier's `ranges` exactly.
    - A line with two values carries one range for each (`Adds 3(1-3) to 36(31-43)`), and each value maps to one entry of the tier line's `ranges`, in order (GM-51).
    - A value with no range in brackets has the range of that one number: `Grants 3 Life per Enemy Hit` is 3 in 3–3 (GM-51).
    - For the `stats.json` lookup, the parser replaces each value with its sign and range by `#`. `+20(17-20) to Intelligence` becomes `# to Intelligence`, and `+22(20-25) to maximum Life` becomes `# to maximum Life`, which are the catalogue's texts (checked 2026-12-06).
    - **`reduced` lines (GM-53).** The parser first looks up the line's own text. When no `explicit` entry has it and the line says `reduced`, the parser looks up the text with `increased` in its place, and negates the value and the range. `46(50-46)% reduced Poison Duration on you` becomes `#% increased Poison Duration on you` at -46 in -50 to -46. A text the catalogue itself writes as `reduced`, such as `#% reduced Ignite Duration on you`, keeps its positive value.
    - The base type is the name line with the names from the item's own modifier headers removed. The parser never strips a word because it looks like an affix: `Hawker's Jacket` is a base type (GM-49).
    - The tier number `n` in `(Tier: n)` matches the `tierLabel` `Tn`.
    - An item whose text says it is unidentified is unidentified (GM-54) `[ASSUMPTION: A-7]`. A magic item whose text neither says so nor has an explicit-modifier header is *Item Text not parsed* (INV-15). No unidentified capture exists; the first one fixes the line the parser reads and changes only the parser.
  - **The captures, checked against the 2026-12-06 data.**

    | Capture | Class resolved | Stat id | Matched Tier |
    | --- | --- | --- | --- |
    | Body armour, `Evasion Rating` and `Energy Shield`, suffix T5 `14.6(13.1-18) Life Regeneration per second` | `armour.chest` / `Body_Armours_dex_int` | `explicit.stat_3325883026` (one catalogue entry) | suffix T5 `LifeRegeneration`, 13.1–18: one tier. Three other T5 suffixes share the tier number and differ by stat id. |
    | Jewel, base `Sapphire`, suffix T1 `Recover 1(1-2)% of maximum Life on Kill` | `jewel` / `Sapphire` | `explicit.stat_2023107756` (one catalogue entry) | suffix T1 `MaximumLifeOnKillPercent`, 1–2: one tier. `ManaGainedOnKillPercentage` has the same range and differs by stat id. |
    | Crossbow, implicit `Loads an additional bolt`, prefix T8 `Adds 3(1-3) to 36(31-43) Lightning Damage`, suffix T3 `Grants 3 Life per Enemy Hit` | `weapon.crossbow` / `Crossbows`; base `Twin Crossbow` | prefix `explicit.stat_3336890334`; suffix `explicit.stat_821021828`; the implicit is skipped, though its text is also `explicit.stat_1967051901`'s | prefix T8 `LightningDamage`, 1–3 and 31–43: one tier of seven T8 prefixes. Suffix T3 `LifeGainPerTarget`, 3–3: one tier. |
    | Body armour, `Armour` and `Evasion Rating` with `(augmented)`, hybrid prefix T4 `25(21-26)% increased Armour and Evasion` and `+22(20-25) to maximum Life`, suffix T3 `46(50-46)% reduced Poison Duration on you` | `armour.chest` / `Body_Armours_str_dex`; base `Trailblazer Armour` | prefix `explicit.stat_2451402625` and `explicit.stat_3299347043`; suffix `explicit.stat_3301100256` at -46, through the `reduced` rule | prefix T4 `BaseLocalDefencesAndLife`: one tier. `BaseLocalDefencesAndDefencePercent` T4 shares the 21–26 line and has three lines. Suffix T3 `ReducedAilmentDuration` on `stat_3301100256`, -50 to -46: one tier; two other T3 tiers of that group differ by stat id. |

  - **Corrupted items** are out of scope (PRD *Scope*, OQ-40). The parser does not read a corruption mark, and the Advisor has no corrupted-item rule.
  - **Patch drift (R-17).** A text the parser does not know is a No-Verdict, never a guess. AD-42 keeps the text of such taps so a fix can be written.
- **Why:** the price behind a sell is the trade site's price for a class and a set of stat filters (price checker AD-16). The parser must therefore reach the same class and the same stat ids.

### AD-39 — The Verdict rules are `core` functions over indices built at swap time; the Advisor composes them

- **Binds:** E02, E03, price checker `core`
- **Prevents:** the Advisor and the Pick-up Filter counting different Combinations under the same settings (INV-13); a sell rule that reads a stat band differently from the trade search; the augment rule applying the recipe's floor to a modifier the item already has; a computation over the whole Tracked List on each tap.
- **Rule:**
  - **No valuation term in `advisor`.** As the price checker's AD-4 says of `web`, the Advisor computes no valuation term itself. The predicates below are new pure `core` functions, tested in `core`.
  - **One "counts" predicate.** `core` exports one predicate for "a Combination counts". The predicate covers: not pruned (FR-15), Price State `priced` in the active league (FR-31), and price at or above the Payout Threshold (FR-1). An option adds FR-38's Crafting Item Level cap. `rank` and `pickUpPurposes` use the same predicate, so INV-13 holds by construction. The sell rule calls it without the cap (OQ-32). The augment rule calls it with the cap (INV-11).
  - **One stat-filter derivation.** The derivation of a tracked entry's stat filters, today `statFiltersOf` in `packages/sync/src/pricing/search-body.ts`, moves down into `core`. `sync` builds its search body from it. A `core` evaluator applies the same filters to an item's rolled values, as the trade site reads them: the average of a two-number line (GM-31), the sum of one stat id across the item's modifiers (GM-33), and inclusive edges. The sell rule is this evaluator with the item's `(categoryId, className)` equal to the entry's.
  - **Useful transmute.** `core` exports a test for one given first modifier (the Matched Tier), at the item's own item level and the recipe's Minimum Modifier Level, over the Combinations that count. The test reuses `eligible`, `secondDraw` and `isContaining` from `probability.ts`:
    - The Matched Tier is whole-tier contained in its slot's reference of a counting Combination (`isContaining`).
    - At least one tier of the other slot is in the eligible set at the item's level and the recipe's floor, survives the exclusions of the Matched Tier (GM-15, GM-16), and is contained in that Combination's other reference.
    - The recipe's floor applies to the **augment's** slot only. The first modifier is already on the item, from any source.
    - `combinationSplit`'s `useful` list is not this test, because it floors both slots.
  - **Indices.** At each Local Data swap or Settings Line change, `advisor/domain/` builds the per-class indices: the counting entries for sell, the counting entries for augment, and a memo of the useful-transmute results keyed by class, item level and Matched Tier. A tap is then a lookup plus at most one memo fill for one class.
  - **No trust marks.** The Verdict carries no FR-10 to FR-12 mark (INV-14). Only AD-36's stale mark reaches the Badge.
- **Why:** containment by whole tier is the model's own definition (price checker AD-11, AD-17). The cross-file edge-alignment check aligns tracked bands to tier edges, so for a one-number line the tier test and a rolled-value test agree. The residual is a two-number line, where tier ranges overlap (GM-19) `[ASSUMPTION: A-4]`.

### AD-40 — A No-Verdict has one cause, chosen in a fixed order, and vendor never rests on missing grounds

- **Binds:** E02, E03, E04
- **Prevents:** two builders showing different causes for the same tap; a vendor Badge at league start, when every price is from the last league; a guess (INV-15).
- **Rule:**
  - The Verdict assembly in `advisor/domain/` checks the causes in this order and stops at the first that holds:
    1. *no item text*: the clipboard sequence number did not change, as when no item is under the cursor (AD-34, GM-48).
    2. *Item Text not parsed*, *not magic* or *unidentified*, where *unidentified* is an item with no explicit-modifier header (INV-15, AD-38).
    3. *no Local Data* (AD-36).
    4. *other league*: Local Data holds no `priced` observation in `config.json`'s league.
    5. *no Settings Line* or *Settings Line unreadable* (AD-37), including a `recipe` id that is not in `recipes.json`.
    6. One modifier only:
       - *Unrankable class* (FR-4; OQ-42).
       - *no Weights File*.
       - *modifier matches no tier* or *several tiers* (AD-38).
    7. Otherwise, the Verdict rule.
  - **Vendor only on full grounds.** The rule gives sell or augment when a counting Combination supports it. It gives vendor only when no tracked entry that is excluded **only** because its observation is from another league could support it. Otherwise the tap is a No-Verdict, cause *other league* (owner decision OQ-45, 2026-12-06).
  - An entry with no price in the active league that is not from another league (`not-yet-synced` from no observation, or `unresolvable`) does not block vendor (OQ-33).
  - **The reference league** is `config.json`'s league. The Item Text names no league, and the Advisor reads no game file. A game league that differs from `config.json`'s league is not detected `[ASSUMPTION: A-6]`.
  - An Item Class with no tracked Combination gives vendor, not a No-Verdict (INV-15).
  - Each cause is one member of one closed `NoVerdictCause` union in `advisor/domain/`. The copy module holds its words (OQ-35).
- **Why:** after a league change the price checker re-syncs over days (price checker AD-7). In that time OQ-33's "vendor for a pair with no price" would throw away every pair. The league is the one cause the data can name.

### AD-41 — The terms-of-service invariants are structural, not habits

- **Binds:** all
- **Prevents:** a later change adding a second synthetic input, a screen read or a write into the game's folders, each of which would break INV-1 to INV-5 and risk the account (CM-2, R-14).
- **Rule:**
  - **One input module.** Exactly one module, `advisor/shell/copy-key.ts`, may call a synthetic-input API. It exports one function that sends the game's copy keystroke once. `dependency-cruiser` forbids every other module from importing `uiohook-napi`'s input functions. Only the tap handler of AD-34 calls the copy function.
  - **No screen.** No module imports `desktopCapturer`, a screenshot API or an OCR library (INV-4).
  - **Read-only toward the game.** The shell writes only inside Electron's `userData` folder. The only file it reads outside that folder is the Settings Line file of AD-37 (INV-4, INV-5).
  - **No game process access.** The shell never opens the game's process, reads its memory or injects into it. The foreground check reads the window owner's process id and image name only. The send-time Ctrl check reads only the OS key state (AD-34).
  - **No network on the tap path** (INV-6). The only network code is AD-36's fetcher, and it runs on its own timer.
  - **Review gate.** A change to `copy-key.ts`, the hook handler or this AD needs the owner's review.
- **Why:** these limits stand on tolerated practice, not on a GGG statement (R-14). Code structure keeps them true without a reviewer's memory.

### AD-42 — The Advisor measures itself into a local log, and sends nothing

- **Binds:** E02, E03, E04
- **Prevents:** OKR-2 measured from a point that hides the game's copy latency or the paint; OKR-3 counted with causes that differ between epics; telemetry that leaves the machine.
- **Rule:**
  - For each tap the shell appends one JSON line to a log file in `userData`. The line holds:
    - `t0`: the hook's key-down time.
    - The copy-sent time, the clipboard-change time and the Badge-shown time. The renderer reports Badge-shown after its first paint.
    - The outcome: a Verdict or a `NoVerdictCause`.
    - The app version, and the version of the Local Data in use.
  - OKR-2 is `Badge-shown − t0`, at p95. OKR-3 is the share of Verdicts among taps on magic items with one or two modifiers.
  - The log keeps the Item Text only for taps that end in *Item Text not parsed* or a tier cause, for R-17 fixes. It keeps no other item data.
  - The log rotates at a fixed size. Reading it is the owner's step, with a script or by hand. The Advisor sends no telemetry.
- **Why:** CAP-6 asks for measurement on the player's machine. One record per tap serves both OKRs and the E02 skeleton gate (AD-34).

### AD-43 — The Advisor ships as an unsigned Windows build made by the owner

- **Binds:** E02, E04
- **Prevents:** release tooling in the deploy workflow; an auto-updater that adds a network call and a code path nobody asked for.
- **Rule:**
  - The owner builds the Advisor on the Windows PC with one `pnpm` script, `pnpm advisor:package`, which runs electron-builder's `portable` target.
  - The build gives a portable Windows x64 executable. It is not signed and it has no auto-update.
  - The deploy workflow and the sync host never build or package the Advisor.
  - A new version is a new build that the owner runs.
- **Why:** one user, one machine (PRD *Who it serves*). Signing and updates cost more than they save here.

## Consistency conventions

| Concern | Convention |
| --- | --- |
| Inherited | Every row of the price checker spine's *Consistency Conventions* holds in `advisor`: naming, ids, dates, units (divine), encoding, the error shape (`core` returns typed results), validation with Zod at every trust boundary, and schema versioning. |
| Files | kebab-case. `advisor/src/domain/`, `advisor/src/shell/`, `advisor/src/badge/`. Adapters are named `<port>-<impl>`, as in the price checker (`clipboard-win32`, `clipboard-fake`). |
| Ports | Every effect the shell uses is a port with a fake: keyboard hook, copy key, clipboard, foreground window, clock, HTTP, file system, app-data store, Badge display. Advisor-only ports live in `advisor/shell/ports/`. A port that a second package needs moves to `contracts`. |
| Errors | `domain/` returns a Verdict or a No-Verdict and never throws for an expected condition. `shell/` catches every effect error. A tap error becomes a No-Verdict, never a crash and never a silent drop. |
| Time | The shell reads the clock and passes it in. Tap timings use a monotonic clock (`performance.now()`). Persisted times are ISO-8601 UTC. |
| Logging | AD-42's JSON-lines log only. There is no free-text console output in a packaged build. |
| Settings | The Payout Threshold, Craft Recipe and Crafting Item Level come only from the Settings Line (INV-13). The Advisor's own settings file holds only machine facts: the filter path override (A-3). |
| Words on screen | No string on a Badge lives in code outside one copy module. The module holds provisional words until an `EXPERIENCE.md` for the Advisor exists, then follows it (OQ-35). |

## Stack

The price checker spine's *Stack* holds for everything the two share: Node 24.21.0, TypeScript 6.0.3, pnpm 12.5.1, Zod 4.6.5, Vitest 5.0.1, ESLint, dependency-cruiser 18.4.0, Vite 8.3.0. The Advisor adds:

| Name | Version | Verified |
| --- | --- | --- |
| Electron | 45.4.1 (embeds Node 24.22.3) | npm registry and releases.electronjs.org, 2026-12-06; published 2026-11-19 |
| uiohook-napi (keyboard hook, synthetic copy keystroke) | 1.5.5 | npm registry, 2026-12-06; published 2026-03-21 |
| koffi (Win32 calls: foreground window, clipboard sequence number) | 3.3.8 | npm registry, 2026-12-06; published 2026-11-13 |
| electron-builder (packager, AD-43) | 26.18.1 | npm registry, 2026-12-07; published 2026-10-26 |

Each pin is at least 14 days old on the day it was read. pnpm's minimum-release-age gate stays on. Vite builds the main-process bundle and the Badge renderer. electron-builder packages them (AD-43).

## Structural seed and operations

**Deployment.** One environment: the owner's Windows PC. The Advisor runs while the game runs. The published data comes from the price checker's Pages site, which the operator's publish job keeps current (`ops/pi/README.md`). Nothing new runs on the sync host or in GitHub Actions.

**Install isolation (AD-32).**

- The `electron` and `uiohook-napi` packages download a binary or run a native build in install scripts. pnpm 12 runs no dependency install script unless `allowBuilds` names it, and the repo does not name them.
- `pnpm install` on the sync host and in the deploy workflow therefore downloads the packages and runs nothing.
- The Advisor's own `pnpm` setup script, run only on the owner's PC, fetches the Electron binary and the native prebuilds.
- `pnpm check` runs the Advisor's Vitest suite, lint and dependency rules, none of which loads the binaries.

**Operational envelope.**

| Concern | Bound |
| --- | --- |
| Network | One set of six conditional `GET`s per hour to GitHub Pages. No other outbound traffic. No metered dependency, so no spend cap. |
| Disk | The last good set (about 13 MB today) plus the rotating log in `userData`. |
| Memory | The parsed set and its indices. This is bounded by the Tracked List, as in the web view. |
| Failure | A failed fetch keeps the last good set. A crash loses only Badges in flight. The next start loads the persisted set. |
| Verification gates before use | E02's timed skeleton against the live game (AD-34). The `core` predicates tested with literal inputs. The parser tested against captured Item Texts, committed under `packages/advisor/fixtures/` as AD-13's offline rule wants. |

**Directory scaffold.**

```text
packages/advisor/
  src/
    domain/     # pure: Item Text parser, class resolution, indices, Verdict assembly
    shell/      # Electron main: hook, copy key, clipboard, foreground, fetch, files, Badge pool
      ports/
    badge/      # renderer: paints one Badge
  fixtures/     # captured Item Texts and a Pick-up Filter with a Settings Line
```

**Entities (names and relationships only).**

```mermaid
erDiagram
  Tap ||--|| ItemText : "copies once"
  ItemText ||--o{ ParsedModifier : "explicit modifiers, 1 or 2"
  ParsedModifier }o--o| ModifierWeight : "Matched Tier (augment only)"
  ItemText }o--|| ItemClass : "resolves to"
  Tap ||--|| Outcome : "Verdict or No-Verdict"
  Outcome }o--o{ TrackedEntry : "supported by, counting"
  LocalData ||--|{ TrackedEntry : holds
  LocalData ||--|| SettingsLine : "read beside"
  Outcome ||--|| Badge : "shown as"
```

## Contract index

| Contract | Status | Owning epic | Canonical path |
| --- | --- | --- | --- |
| Settings Line codec (`SettingsLine`, format, parse) | proposed (AD-37) | E01 | `packages/contracts/src/settings-line.ts` |
| "Counts" predicate | proposed (AD-39) | E02 | `packages/core/src/` (one module, exported from `core/index.ts`) |
| Stat-filter derivation and the rolled-value evaluator | proposed; derivation moves from `sync` | E02 | `packages/core/src/` |
| Useful-transmute test | proposed (AD-39) | E03 | `packages/core/src/` |
| Local Data artifacts | existing | price checker | `contracts` schemas of the six artifacts (price checker AD-3, AD-24) |
| `NoVerdictCause` union | proposed (AD-40) | E02, grown by E03, E04 | `packages/advisor/src/domain/` |

## Capability map

| Epic | Capability | Lives in | Governed by |
| --- | --- | --- | --- |
| E01 — Settings Line | CAP-4 write | `contracts` codec, `web` serialiser | AD-37; price checker AD-31 amended |
| E02 — Sell or vendor | CAP-1, CAP-2 | `advisor/shell`, `advisor/badge` | AD-33, AD-34, AD-35, AD-41 |
| E02 | CAP-3 sell rule, CAP-4 read | `core` predicates, `advisor/domain` | AD-37, AD-38, AD-39, AD-40 |
| E02 | CAP-5 fetch at start | `advisor/shell` | AD-36 |
| E02 | CAP-6 | `advisor/shell` log | AD-42 |
| E03 — Augment or vendor | CAP-1 Matched Tier, CAP-3 augment rule | `advisor/domain`, `core` | AD-38, AD-39, AD-40 |
| E04 — Stays current | CAP-5 refresh, stale, league | `advisor/shell`, `advisor/domain` | AD-36, AD-40 |
| All | Packaging | owner's PC | AD-32, AD-43 |

## Cross-initiative changes to the price checker

The owner accepted these on 2026-12-06. The price checker's documents own the text.

| Change | Where it lives now | Code still to follow |
| --- | --- | --- |
| The file opens with one Settings Line | AD-31, spine revision 59 | E01: the `web` serialiser and its allowed-line test |
| `advisor` joins the package graph | AD-1, spine revision 59 | E02: an `advisor` rule in `.dependency-cruiser.mjs` |
| `advisor` reads six artifacts | AD-3 and AD-24, spine revision 59 | none |
| The Payout Threshold may appear in the Settings Line | FR-35, PRD revision 48 | none |
| AD-32 to AD-43 belong to this spine | the *Retired AD map*, spine revision 59 | none |
| One "counts" predicate, the stat-filter derivation moved to `core`, the useful-transmute test | AD-39 here; code only | E02, E03 |
| The §2.2, §6 and FR-26 citations of the advisor PRD | OQ-37, PRD owner | when E02 lands |

## Explicitly deferred decisions

| Deferred | Owner | Revisit when |
| --- | --- | --- |
| A tray icon or status window (data age, quit, log location) | E02, provisional (OQ-35) | a UX pass writes `EXPERIENCE.md` for the Advisor |
| Restoring the player's previous clipboard after a tap | UX | a player complaint |
| The exact unidentified line in the Item Text (GM-54, A-7) | E02 | the first unidentified capture |
| How a rune or enchant line shows in the Item Text | E02 | the first capture with one |
| A Documents folder redirected to OneDrive (GM-47) | E02 | a player with a redirected Documents folder |
| Category condition filters (today only `map.tablet`) on the sell rule | E02 | a tracked category with a condition filter is in play at the vendor |
| Fetching again on resume from sleep | E04 | a stale mark seen after a wake |
| Behaviour in exclusive fullscreen | not supported | the owner plays in exclusive fullscreen |
| Platforms other than Windows | PRD *Later* | the player moves platform |

## Assumptions

Each is the spine's best answer, open until the owner or a measurement confirms it.

- **A-1 — Clipboard timeout 150 ms.** It keeps a failed tap inside INV-7. Confirmed or changed by the E02 skeleton's copy-latency record (AD-34).
- **A-2 — Badge pool of 12.** It covers one inventory pass inside 5 s. Changed if the log shows reuse of a visible Badge.
- **A-3 — A filter path override in the Advisor's settings file.** This is a machine fact, not a valuation setting, so INV-13 does not forbid it.
- **A-4 — Tier containment for the augment rule agrees with a rolled-value test,** except on two-number lines (GM-19). Accepted as the model's own definition (price checker AD-11).
- **A-6 — `config.json`'s league is the game's league.** The operator updates it at league start (price checker AD-19). A mismatch is not detected.
- **A-7 — An unidentified item's copy says it is unidentified** (AD-38, GM-54). The owner says so; no capture shows the line or its place yet.

## Open questions

None remain for the owner. The owner answered on 2026-12-06:

- **OQ-45:** a pair or a transmute that only a price from another league could support gets a No-Verdict, cause *other league* (AD-40; advisor PRD INV-12, INV-15).
- **OQ-46:** the body armour and jewel captures confirm GM-46 and GM-49 (AD-38). With no item under the cursor, the clipboard does not change (GM-48), and AD-34 gives the No-Verdict *no item text*. Corrupted items are out of scope. No unidentified sample exists (A-7). The crossbow and hybrid body armour captures add GM-50 to GM-53 (AD-38).
- **OQ-47:** the owner's Documents folder is not on OneDrive. The known-folder path stays; a redirected folder is untested (GM-47).
