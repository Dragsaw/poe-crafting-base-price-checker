---
type: epic
title: "Lazy-loaded Rare Jewels web mode and Pages delivery"
parent: initiative-rare-jewels
covers: [CAP-6]
okrs: [OKR-3, OKR-4]
invariants: [INV-8, INV-10, INV-12, INV-15, INV-16]
sources:
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
companions:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/DESIGN.md
after: []
refined: true
risk: medium
---

# Lazy-loaded Rare Jewels web mode and Pages delivery

## Description

Delivers PRD E05 (CAP-6): extends `tools/prune-pages.mjs` with the three optional isolated `rare-jewels/*.json` artifacts (`AD-50`), adds the bookmarkable `?mode=rare-jewels` mode switch with `React.lazy` bundle and fetch isolation (`AD-51`, `OQ-51`), and builds the three interactive views (3-Mod Leaderboard, Mod-Synergy Summary and 4-Mod Jackpot Inference) sharing `DESIGN.md`'s Rarity Dark Mantine theme without modifying Crafting Bases or `packages/advisor`.

## Outcome

The player opens `?mode=rare-jewels`, scans 3-mod leaders, 1- and 2-mod synergy anchors and inferred 4-mod jackpots in seconds, while Crafting Bases makes zero rare-jewels requests and loads zero rare-jewels code on initial load (OKR-3, OKR-4).

## OKRs

OKR-3 and OKR-4, as the initiative table states.

## Invariants

- **INV-8:** This epic shall enforce PRD INV-8 (`AD-9`, `AD-51`).
- **INV-10:** This epic shall enforce PRD INV-10 (`AD-51`).
- **INV-12:** This epic shall enforce PRD INV-12 (`AD-19`, `AD-51`).
- **INV-15:** This epic shall enforce PRD INV-15 (`AD-44`, `AD-50`, `AD-51`).
- **INV-16:** This epic shall enforce PRD INV-16 (`AD-51`).

## Requirements

- **E05-REQ-01 (OKR-4) — Pages allowlist extension:** `tools/prune-pages.mjs` shall keep optional `rare-jewels/{tracked,dataset,sync-report}.json`, keep all seven root artifacts unchanged and exclude `rare-jewels/sync-progress.json` (`AD-50`).
- **E05-REQ-02 (OKR-4) — Lazy isolation:** WHEN the player opens Crafting Bases, `packages/web` shall load zero rare-jewels chunks and issue zero rare-jewels fetches (`AD-51`, INV-16).
- **E05-REQ-03 — Query-param mode switch:** The header mode switch shall read and update `?mode=rare-jewels` without reloading and without editing `packages/web/vite.config.ts` (`OQ-51`, `AD-51`).
- **E05-REQ-04 — Lazy rare-jewels loader:** `RareJewelsApp` shall validate rare-jewels artifacts on mount and handle absent or unpopulated snapshots without failing Crafting Bases (`AD-50`, `AD-51`).
- **E05-REQ-05 (OKR-3) — 3-Mod Leaderboard UI:** The Leaderboard view shall filter by jewel type, archetype tags, modifiers and persisted threshold, showing trust marks, `AD-24` trade links and non-priced status counts (`AD-51`).
- **E05-REQ-06 (OKR-3) — Mod-Synergy Summary UI:** The Mod-Synergy view shall render 1-mod and 2-mod anchor tables with a 1-click `medianDivine` / `qualifyingCount` sort toggle and top completions (`OQ-50`, `AD-51`).
- **E05-REQ-07 — Theme and accessibility floor:** All rare-jewels views shall reuse `DESIGN.md` Rarity Dark tokens and never convey trust marks or inferred status by colour alone (`NFR-10`, INV-10).
- **E05-REQ-08 (OKR-3) — 4-Mod Jackpot Inference UI:** The Jackpot view shall badge rows inferred with coverage, show `J(Q)`, `B(Q)`, `3/4` toggle and constituent `lift` drill-down links (`AD-51`, INV-10).
- **E05-REQ-09 (OKR-4) — Coexistence browser QA:** `agent-browser` QA and automated suites shall confirm zero Crafting Bases regressions, zero `packages/advisor` regressions and zero initial rare-jewels network traffic (`INV-15`, `INV-16`).

## Story Coverage Matrix

| Story | Slice | Requirements covered | Binding invariants | OKRs |
| --- | --- | --- | --- | --- |
| 5.1 | Pages allowlist, `?mode=rare-jewels` switch and lazy shell | E05-REQ-01, E05-REQ-02, E05-REQ-03, E05-REQ-04 | INV-15, INV-16 | OKR-4 |
| 5.2 | 3-Mod Price Leaderboard and Mod-Synergy Summary views | E05-REQ-05, E05-REQ-06, E05-REQ-07 | INV-8, INV-12, INV-15 | OKR-3 |
| 5.3 | 4-Mod Jackpot Inference view and end-to-end coexistence QA | E05-REQ-08, E05-REQ-09 | INV-8, INV-10, INV-12, INV-15, INV-16 | OKR-3, OKR-4 |

## Done when

- `pnpm build` publishes the seven root artifacts plus any present `rare-jewels/{tracked,dataset,sync-report}.json` and prunes `rare-jewels/sync-progress.json`.
- `agent-browser` checks confirm zero rare-jewels fetches on Crafting Bases load, bookmarkable `?mode=rare-jewels` loading, and working Leaderboard, Mod-Synergy and 4-Mod Jackpot views.
- `pnpm check` passes across all workspace packages including Crafting Bases and `packages/advisor`.

## Boundaries

- Non-goal: editing `packages/web/vite.config.ts` or adding a client-side router dependency (`AD-51`).
- Non-goal: modifying Crafting Bases ranking, Pick-up Filter, Settings Line or `packages/advisor` (`INV-15`).
- Touch point: `tools/prune-pages.mjs`, `test/prune-pages.test.ts`, `packages/web/src/App.tsx`, `packages/web/src/rare-jewels/`, `packages/web/src/theme/tokens.ts`, `docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/DESIGN.md`.

## References

- prd — docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md, Epic map E05, UJ-11 to UJ-13
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md, AD-50, AD-51, OQ-50, OQ-51
- design — docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/DESIGN.md

## Notes

- Decision: 2026-12-30, story 5.1 depends only on story 2.1 (`contracts`), so the Pages allowlist and lazy shell can run in parallel with E03 and E04.
- Decision: 2026-12-30, story 5.3 waits on stories 5.2 and 4.2 so its final `agent-browser` QA exercises all three rare-jewels views alongside Crafting Bases end to end.
