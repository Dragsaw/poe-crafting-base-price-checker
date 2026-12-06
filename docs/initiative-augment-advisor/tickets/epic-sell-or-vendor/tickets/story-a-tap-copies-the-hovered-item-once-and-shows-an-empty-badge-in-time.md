---
id: 1
type: story
title: "A tap copies the hovered item once and shows an empty Badge in time"
parent: epic-sell-or-vendor
covers: [E02-REQ-01, E02-REQ-02, E02-REQ-03, E02-REQ-04, E02-REQ-05, E02-REQ-06, E02-REQ-07, E02-REQ-08, E02-REQ-09, E02-REQ-10, E02-REQ-11]
okrs: [OKR-2]
invariants: [INV-1, INV-2, INV-3, INV-4, INV-5, INV-7, INV-8, INV-9, INV-10]
context:
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md
  - docs/initiative-augment-advisor/prd-2026-12-05/prd-augment-advisor.md
  - docs/domain/game-mechanics.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/AGENT-WORKFLOW.md
  - .dependency-cruiser.mjs
  - depcruise.rules.mjs
  - pnpm-workspace.yaml
after: []
refined: true
hitl: true
risk: high
---

# A tap copies the hovered item once and shows an empty Badge in time

## Description

AD-34's first gate of E02: a timed walking skeleton that proves the riskiest path (hook, copy, clipboard, Badge) against the live game before any Verdict code exists. It creates `packages/advisor` and its structural guards, so every later Advisor story builds on a measured path. **Touches shared repo tooling** (`depcruise.rules.mjs`, root scripts, `pnpm-workspace.yaml`), not price checker package code. A person runs it in the game and saves Item Texts (Notes).

## Requirements

- **E02-REQ-01 — Package:** The story shall add `packages/advisor` with `src/domain/`, `src/shell/`, `src/shell/ports/`, `src/badge/` and `fixtures/`, per the spine's *Directory scaffold* (AD-32).
- **E02-REQ-01 — Stack:** The package shall pin Electron, `uiohook-napi` and `koffi` at the spine's *Stack* versions, and Vite shall build the main bundle with `core` and `contracts` inlined (AD-33).
- **E02-REQ-02 — Layer rules:** `depcruise.rules.mjs` shall add the `advisor` rules of AD-1 (revision 59), AD-32 and AD-41, and `pnpm check` shall fail on a violation.
- **E02-REQ-02 — One input module:** Only `advisor/src/shell/copy-key.ts` shall import a synthetic-input function, and only the tap handler shall call it (AD-41).
- **E02-REQ-02 — No screen:** IF any module imports `desktopCapturer`, a screenshot API or an OCR library, THEN `pnpm check` shall fail (AD-41, INV-4).
- **E02-REQ-03 — Install isolation:** `pnpm install` without the Advisor's own setup script shall run no install script of `electron` or `uiohook-napi` (AD-32, *Structural seed*).
- **E02-REQ-04 — Edge:** WHEN the key-down of A arrives while Ctrl is down, the tap handler shall start one tap and ignore further key-downs of A until the key-up of A (AD-34, INV-3).
- **E02-REQ-04 — One copy:** WHEN a tap starts, the shell shall send the game's copy keystroke (GM-41) exactly once, with no retry (INV-1, INV-2).
- **E02-REQ-04 — Passive hook:** The shell shall listen through a passive `uiohook-napi` hook and shall not use `globalShortcut` or `RegisterHotKey` (AD-34).
- **E02-REQ-05 — Foreground gate:** IF the foreground window's process is not the game's, THEN the tap handler shall send nothing and show nothing (AD-34, AD-41).
- **E02-REQ-06 — Clipboard change only:** The shell shall read the clipboard sequence number before the copy and read the text only after the number changes (AD-34).
- **E02-REQ-07 — Clipboard timeout:** IF the number does not change within the clipboard timeout (A-1), THEN the tap shall end with the cause *no item text* (AD-34, GM-48).
- **E02-REQ-07 — No clipboard write:** The shell shall never write the clipboard (AD-34).
- **E02-REQ-08 — Badge pool:** At start the shell shall create the AD-35 window pool (A-2), and each tap shall show one window with `showInactive()` at the cursor.
- **E02-REQ-08 — Never in the way:** The shell shall never call `focus()` or `show()` on a Badge window (INV-8, AD-35).
- **E02-REQ-09 — Lifetime and stacking:** The shell shall hide each Badge after 5 s, keep earlier Badges visible, and reuse the oldest when the pool is full (INV-9, INV-10).
- **E02-REQ-10 (OKR-2) — Tap record:** WHEN a tap ends, the shell shall append one AD-42 JSON line with the key-down, copy-sent, clipboard-change and Badge-shown times.
- **E02-REQ-10 — Write scope:** The shell shall write only inside Electron's `userData` folder (AD-41, INV-5).
- **E02-REQ-05 — No game process access:** The foreground check shall read only the window owner's process id and image name, and never open the game's process (AD-41).
- **E02-REQ-04 — Main process only:** The path from the hook event to the Badge show call shall run in the main process and await no network request (AD-34, INV-6).
- **E02-REQ-11 (OKR-2) — Skeleton gate:** WHEN the owner has run the skeleton in the live game, the owner shall read the copy-latency p95 from the log.
- **E02-REQ-11 — Captures:** The owner shall commit Item Texts made with the game's copy (GM-41) into `packages/advisor/fixtures/` for the kinds the four spine captures lack: a rune or enchant line, and an unidentified item if one drops (A-7).
- **E02-REQ-11 — Budget return:** IF that p95 exceeds 150 ms, THEN the story shall end with an escalation to the spine's owner instead of a done state (AD-34).

## Invariants & Boundaries

- Binding invariants: `INV-1` to `INV-5` (terms of service), `INV-7` (budget), `INV-8` to `INV-10` (Badge).
- Must not change: any `core`, `contracts`, `sync` or `web` source. Ports and fakes for every effect follow the spine's *Consistency conventions*.
- AD-41's review gate: the owner reviews `copy-key.ts` and the hook handler before merge.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E02-REQ-04 | fake hook: Ctrl down, A down, A down (repeat), A up, A down | two taps, two copy calls | Vitest, fake ports |
| E02-REQ-05 | fake foreground: another process | no copy call, no Badge, no log line | Vitest, fake ports |
| E02-REQ-06, E02-REQ-07 | fake clipboard: number unchanged for 150 ms | cause *no item text*; text never read | Vitest, fake clock |
| E02-REQ-06 | fake clipboard: same text, number changed | text read once | Vitest |
| E02-REQ-09 | 13 taps inside 5 s with a pool of 12 | the oldest Badge reused; none hidden early | Vitest, fake Badge display |
| E02-REQ-10 | each tap above | one JSON line with all four times | Vitest, fake store |
| E02-REQ-02 | a fixture module that imports `uiohook-napi` input outside `copy-key.ts`, or `desktopCapturer` | `depcruise` fails | `pnpm check` on a scratch branch |
| E02-REQ-03 | a clean clone, `pnpm install --frozen-lockfile` | no Electron download, no native build | shell, logged in the PR |
| E02-REQ-08, E02-REQ-11 | the live game, borderless window: ten taps on items, two on empty space | ten empty Badges, two *no item text* Badges; the game keeps focus; the next click lands | owner, in game; log read by a script |
| E02-REQ-11 | `packages/advisor/fixtures/` after the live run | a rune or enchant capture beside the four spine captures, and an unidentified one only if one dropped | review of the PR |

Verify: the owner taps twelve times in the live game and reports the copy-latency p95 from the log.

## References

- parent — docs/initiative-augment-advisor/tickets/epic-sell-or-vendor/epic-sell-or-vendor.md, Requirements
- architecture — docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md (AD-32 to AD-35, AD-41, AD-42, Stack, Structural seed, Explicitly deferred)
- domain — docs/domain/game-mechanics.md (GM-41, GM-44, GM-48)

## Notes

- Decision: 2026-12-06, this story settles three rows the spine defers to the skeleton gate: how the shell identifies the game's process, the copy keystroke as synthetic input while the player still holds Ctrl, and a dev run command for the owner. The builder records each answer in the spine's owner document through a spine edit, not in this story.
- Decision: 2026-12-06, the Badge here is empty. Its words wait on OQ-35 (story 2.5).
- Decision: 2026-12-06, the captures need no Advisor: the owner can save them with the game's own copy before this story starts. The crossbow and hybrid body armour captures already cover two modifiers, a prefix, a hybrid, a two-number line and an implicit; story 2.2 does not wait on the rest.
- Assumption: the story adds `packages/advisor` to `knip.json`'s workspaces, so `pnpm check` covers it.
