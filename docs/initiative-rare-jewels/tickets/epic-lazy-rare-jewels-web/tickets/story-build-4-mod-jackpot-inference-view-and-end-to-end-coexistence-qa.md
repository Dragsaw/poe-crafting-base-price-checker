---
id: 3
type: story
title: "Build 4-Mod Jackpot Inference view and end-to-end coexistence QA"
parent: epic-lazy-rare-jewels-web
covers: [E05-REQ-08, E05-REQ-09]
okrs: [OKR-3, OKR-4]
invariants: [INV-8, INV-10, INV-12, INV-15, INV-16]
context:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
  - docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/DESIGN.md
  - packages/web/src/App.tsx
  - test/directory-structure.test.ts
after: [2, "4.2"]
refined: true
hitl: false
risk: medium
---

# Build 4-Mod Jackpot Inference view and end-to-end coexistence QA

## Description

Completes PRD E05 (`AD-51`, UJ-13): implements `JackpotView.tsx` inside `packages/web/src/rare-jewels/` wired to `inferFourModJackpots`, rendering `4/4` default rows ranked by $J(Q)$, Coherence Ratio $B(Q)$, explicit structural **"Inferred from 3-mod prices"** and `$k/4$` coverage badges (INV-10), the separate `3/4` scarce-subset toggle (`OQ-48`), and constituent row drill-down displaying all four constituent 3-mod triples, prices/states, per-mod leave-one-out $\text{lift}(m)$ values and `AD-24` trade links. Runs full `agent-browser` coexistence QA across Crafting Bases and all three Rare Jewels views.

## Requirements

- **E05-REQ-08 — Inferred 4-mod rows:** `JackpotView` shall render `inferFourModJackpots` rows displaying Jewel Type, the four human-readable modifiers, `J(Q)` in Divines, `B(Q)`, an explicit inferred badge and `$k/4$` coverage (`AD-51`, INV-10).
- **E05-REQ-08 — Scarce `3/4` toggle:** `JackpotView` shall default to `4/4` rows and toggle `3/4` scarce-subset rows badged `3/4` without showing `0 div` (`OQ-48`, INV-8).
- **E05-REQ-08 — Constituent drill-down:** Expanding a 4-mod row shall show all four constituent triples, prices or states, per-mod `lift(m)` and active-league `AD-24` trade links (`AD-51`, INV-12).
- **E05-REQ-08 — Non-colour distinction:** The inferred label, coverage badge and low-lift warning shall carry visible text labels and never rely on colour alone (`NFR-10`, INV-10).
- **E05-REQ-09 — End-to-end coexistence QA:** `agent-browser` checks shall confirm zero rare-jewels network traffic on initial Crafting Bases load, bookmarkable `?mode=rare-jewels` opening, and working Leaderboard, Mod-Synergy and 4-Mod Jackpot tabs (`INV-16`).
- **E05-REQ-09 — Workspace regression gate:** `pnpm check` shall pass across `contracts`, `core`, `sync`, `web` and untouched `packages/advisor` with root `data/*.json` unchanged (`INV-15`).

## Invariants & Boundaries

- Binding invariants: `INV-8` (four-state honesty), `INV-10` (inferred jackpots marked clearly), `INV-12` (active-league isolation), `INV-15` (untouched Crafting Bases and `packages/advisor`), `INV-16` (lazy web isolation).
- Touched packages/directories: strictly inside `packages/web/src/rare-jewels/` (keeping file count `<= 25` and zero nested `index.ts` per `test/directory-structure.test.ts`).
- Must not change: Crafting Bases ranking/Pick-up Filter/Settings Line, `packages/web/vite.config.ts`, `packages/advisor/`, root `data/*.json`.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E05-REQ-08 | `JackpotView` with `4/4` and `3/4` quadruples | Default shows only `4/4` rows with visible "Inferred from 3-mod prices" and `4/4` badges; toggling `3/4` appends `3/4` rows showing `no-listings` (never `0 div`) | Vitest + `agent-browser` |
| E05-REQ-08 | Expand a 4-mod row in `JackpotView` | Shows all 4 constituent triples, individual prices/states, per-mod `lift(m)` and active-league `trade2` links | Vitest + `agent-browser` |
| E05-REQ-09 | `agent-browser` named session opens `/` -> checks network -> switches to `?mode=rare-jewels` -> exercises all 3 tabs -> reloads `?mode=rare-jewels` | Zero `rare-jewels/*` requests on `/`; all 3 tabs interactive and legible under Rarity Dark theme; bookmark restores Rare Jewels | `agent-browser` (`pnpm dev` / `pnpm dev:stop`) |
| E05-REQ-09 | Full workspace gate `pnpm check` | All 8 steps pass; `packages/advisor` and Crafting Bases suites green; zero diff in root `data/*.json` | `pnpm check` |

Verify: `pnpm --filter @poe/web exec vitest run && pnpm check` plus `agent-browser` named-session coexistence checks (`pnpm dev` / `pnpm dev:stop`).

## References

- parent — docs/initiative-rare-jewels/tickets/epic-lazy-rare-jewels-web/epic-lazy-rare-jewels-web.md
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md (`AD-49`, `AD-51`, `OQ-48`)
- design — docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/DESIGN.md
