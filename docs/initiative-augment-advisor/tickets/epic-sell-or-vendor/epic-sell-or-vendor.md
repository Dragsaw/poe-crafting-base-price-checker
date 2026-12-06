---
type: epic
title: "Sell or vendor at the vendor"
parent: initiative-augment-advisor
covers: [E02, CAP-1, CAP-2, CAP-3, CAP-4, CAP-5, CAP-6]
okrs: [OKR-1, OKR-2, OKR-3]
invariants: [INV-1, INV-2, INV-3, INV-4, INV-5, INV-6, INV-7, INV-8, INV-9, INV-10, INV-12, INV-13, INV-14, INV-15]
sources:
  - docs/initiative-augment-advisor/prd-2026-12-05/prd-augment-advisor.md
companions:
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/captures/magic-body-armour.txt
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/captures/magic-jewel.txt
  - docs/domain/game-mechanics.md
after: []
refined: true
risk: high
---

# Sell or vendor at the vendor

## Description

The first working Advisor: a new `packages/advisor` Electron app whose tap copies the hovered item once, parses its Item Text, and shows sell, vendor or a No-Verdict for a two-modifier magic item (PRD E02; AD-32 to AD-38, AD-39's sell half, AD-40 to AD-43). It carries the initiative's two critical risks, the Badge over the game and the 0.2 s budget, so its first story is AD-34's timed walking skeleton against the live game.

## Outcome

The player sorts an inventory of two-modifier magic items by Badge alone, within INV-7 (OKR-1, OKR-2, OKR-3).

## OKRs

OKR-1, OKR-2 and OKR-3, as the initiative's table states. OKR-2 is first read at the skeleton gate (story 2.1) and again on the sell slice (story 2.5). OKR-3's counts come from story 2.5. OKR-1 is read after the release.

## Invariants

- Binding: INV-1 to INV-5 (terms of service), through AD-34 and AD-41.
- Binding: INV-6, INV-7 (no network on the tap, 0.2 s), through AD-34, AD-36, AD-39.
- Binding: INV-8 to INV-10 (Badge), through AD-35.
- Binding: INV-12 (sell rule), INV-13 (settings), INV-14 (no trust marks), INV-15 (No-Verdict), through AD-37 to AD-40.

## Requirements

- **E02-REQ-01 — Package:** The Advisor shall live in `packages/advisor` with the `domain/`, `shell/` and `badge/` layers that AD-32 fixes.
- **E02-REQ-02 — Layer rules:** `pnpm check` shall fail on any import that AD-32 or AD-41 forbids, through `dependency-cruiser`.
- **E02-REQ-03 — Install isolation:** `pnpm install` on the sync host and in the deploy workflow shall download no Electron binary and run no native build (AD-32).
- **E02-REQ-04 — One tap, one copy:** WHEN a Ctrl+A key-down edge arrives with the game in the foreground, the shell shall send the game's copy keystroke exactly once (INV-1, INV-3, AD-34).
- **E02-REQ-05 — Foreground gate:** IF the foreground window does not belong to the game's process, THEN the shell shall send nothing and leave the key to its app (AD-34).
- **E02-REQ-06 — Clipboard change only:** The shell shall read the clipboard text only after the clipboard sequence number changes (AD-34).
- **E02-REQ-07 — Clipboard timeout:** IF the sequence number does not change within the clipboard timeout (A-1), THEN the tap shall end in the No-Verdict *no item text* (AD-34, AD-40, GM-48).
- **E02-REQ-08 — Badge pool:** WHEN a tap ends, the shell shall show a Badge from the AD-35 pool at the cursor without taking focus or clicks (INV-8).
- **E02-REQ-09 — Badge lifetime:** The shell shall keep each Badge for 5 s and keep earlier Badges visible (INV-9, INV-10, AD-35).
- **E02-REQ-10 (OKR-2) — Tap record:** WHEN a tap ends, the shell shall append one AD-42 record to the local log.
- **E02-REQ-11 (OKR-2) — Skeleton gate:** WHEN the skeleton runs against the live game, the owner shall read the copy-latency p95 from the log; above 150 ms, the budget returns to the spine (AD-34).
- **E02-REQ-12 — Parse:** WHEN the Item Text arrives, `domain/` shall parse it into the fields AD-38 lists (GM-41, GM-46, GM-49).
- **E02-REQ-13 — Class and stat ids:** `domain/` shall resolve the item's class and each modifier's stat ids as AD-38 fixes.
- **E02-REQ-14 — One counts predicate:** `core` shall export one "counts" predicate that `rank`, `pickUpPurposes` and the Advisor all use (AD-39, INV-13).
- **E02-REQ-15 — One stat-filter derivation:** `core` shall own the stat-filter derivation and a rolled-value evaluator that `sync` and the Advisor both use (AD-39, GM-31, GM-33).
- **E02-REQ-16 — Local Data at start:** WHEN the Advisor starts, the shell shall load the persisted set, then fetch, validate and swap in the AD-36 set.
- **E02-REQ-17 — Settings read:** WHEN a tap arrives and the filter file's modification time changed, the shell shall parse its first line again before deciding (AD-37).
- **E02-REQ-18 — Sell rule:** WHEN the Item Text shows a magic item with two modifiers, `domain/` shall give sell or vendor as INV-12 and AD-39 state.
- **E02-REQ-19 — No-Verdict causes:** IF a tap meets an AD-40 cause that E02 owns, THEN `domain/` shall give that No-Verdict, first in AD-40's order.
- **E02-REQ-20 (OKR-3) — Outcome record:** WHEN a tap ends, the AD-42 record shall carry its Verdict or its one `NoVerdictCause`.
- **E02-REQ-21 — Badge words:** The Badge shall show only words from one copy module, provisional until an Advisor `EXPERIENCE.md` exists, with no trust mark (OQ-35, INV-14).
- **E02-REQ-22 — Build:** The owner's one `pnpm` script shall produce a portable, unsigned Windows x64 executable with no auto-update (AD-43).

## Story Coverage Matrix

| Story | Slice | Requirements covered | Binding invariants | OKRs |
| --- | --- | --- | --- | --- |
| 2.1 | Timed walking skeleton: tap, one copy, clipboard, empty Badge, log | E02-REQ-01 to E02-REQ-11 | INV-1 to INV-5, INV-7 to INV-10 | OKR-2 |
| 2.2 | The Item Text parser over the captures | E02-REQ-12, E02-REQ-13 | INV-4, INV-15 | OKR-3 |
| 2.3 | One counts predicate and one stat-filter evaluator in `core` | E02-REQ-14, E02-REQ-15 | INV-12, INV-13 | OKR-3 |
| 2.4 | Local Data at start and the Settings Line read | E02-REQ-16, E02-REQ-17 | INV-5, INV-6, INV-13 | OKR-2, OKR-3 |
| 2.5 | Sell or vendor end to end, built and used | E02-REQ-18 to E02-REQ-22 | INV-6, INV-7, INV-12, INV-14, INV-15 | OKR-1, OKR-2, OKR-3 |

## Done when

- The owner sorts an inventory of two-modifier magic items by Badge alone in the live game, with the built executable (PRD E02).
- The AD-42 log of that session gives OKR-2's p95 at or under 0.2 s (INV-7).
- Every tap of that session ends in a Verdict or a named cause; none ends silently or in a crash (INV-15).
- `pnpm check` passes, and a clean `pnpm install` with no `allowBuilds` entry for `electron` or `uiohook-napi` runs no install script (AD-32).

## Boundaries

- Non-goal: the augment rule, the Matched Tier and their causes (epic-augment-or-vendor).
- Non-goal: the hourly refresh, the stale mark and the *other league* cause (epic-stays-current).
- Non-goal: exclusive fullscreen (AD-35), a OneDrive-redirected Documents folder (GM-47), restoring the player's clipboard, category condition filters on the sell rule (spine *Explicitly deferred*).
- Touch point: the `SettingsLine` codec; owner: epic-settings-line.

## References

- prd — docs/initiative-augment-advisor/prd-2026-12-05/prd-augment-advisor.md, Epic map E02, Invariants
- architecture — docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md, AD-32 to AD-43, Stack, Structural seed
- domain — docs/domain/game-mechanics.md, GM-31, GM-33, GM-41, GM-43, GM-44, GM-46 to GM-49

## Notes

- Decision: 2026-12-06, five stories, more than BMad's usual one to three. AGENTS.md and the task ask for one build session per story, and the skeleton, the parser, the `core` predicates, the data load and the rule each fail in a different domain.
- Decision: 2026-12-06, stories 2.1 and 2.3 have no `after`. Story 2.3 touches only `core` and `sync` and can run beside the skeleton.
- Decision: 2026-12-06, the owner closed OQ-35: provisional words in one copy module, no UX pass first. Story 2.5 is no longer blocked.
- Decision: 2026-12-06, the owner's crossbow and hybrid body armour captures give two modifiers, prefix headers, a hybrid, a two-number line and an implicit (AD-38, GM-50 to GM-53). Story 2.2 no longer waits on captures from story 2.1.
- Open question: no capture yet shows a rune or enchant line, or an unidentified item (A-7, GM-54).
