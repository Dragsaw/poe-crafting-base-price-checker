---
id: 2
type: story
title: "Implement pure 4-mod jackpot inference core with J, B and lift"
parent: epic-pure-valuation-core
covers: [E04-REQ-05, E04-REQ-06, E04-REQ-07, E04-REQ-08]
okrs: [OKR-3]
invariants: [INV-8, INV-9, INV-10, INV-11, INV-12, INV-15]
context:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
  - docs/domain/game-mechanics.md
  - packages/core/src/index.ts
  - packages/contracts/src/weights-file.ts
  - depcruise.rules.mjs
  - test/directory-structure.test.ts
after: ["2.1"]
refined: true
hitl: false
risk: medium
---

# Implement pure 4-mod jackpot inference core with J, B and lift

## Description

Implements `inferFourModJackpots` (`AD-49`, `OQ-48`) under `packages/core/src/rare-jewels/` and exports it from `packages/core/src/index.ts`. Purely enumerates valid `2P+2S` quadruples from tracked constituent 3-mod triples per `jewelType`, computes Synergy-Adjusted Jackpot Score $J(Q)$, Coherence Ratio $B(Q)$ and per-mod leave-one-out $\text{lift}(m)$, gates scarce `3/4` (`no-listings`-only, `A-5`) candidates behind an explicit toggle, and proves `< 100 ms` total read-time execution across 3,600 triples.

## Requirements

- **E04-REQ-05 — Valid `2P+2S` enumeration:** `inferFourModJackpots` shall intersect tracked non-pruned `2P+1S` and `1P+2S` triples per `jewelType` into quadruples `{p1, p2, s1, s2}` whose four constituent triples are tracked (`AD-49`).
- **E04-REQ-05 — Structural legality without spawn weights:** WHEN `weights` is provided, `inferFourModJackpots` shall enforce `GM-15` distinct `modGroup` and `GM-16` blocking tags while never reading `ModifierWeight.weight` (`AD-49`, INV-11).
- **E04-REQ-06 — `4/4` scoring:** For four active-league positive prices `(v1..v4)`, `inferFourModJackpots` shall compute `jackpotScoreDivine = sqrt(vMin * (v1*v2*v3*v4)**0.25)`, `coherenceRatio = vMin / vMax` and per-mod `lift[m] = G_{+m} / v_{-m}` (`AD-49`, `OQ-48`).
- **E04-REQ-06 — Deterministic ordering:** `inferFourModJackpots` shall order rows by `coverage` desc, `jackpotScoreDivine` desc, `coherenceRatio` desc and canonical quadruple key UTF-8 asc (`AD-49`).
- **E04-REQ-07 — Inferred flag and constituent details:** Every emitted row shall carry `inferred: true`, `coverage`, resolved `archetypeTags` and all four constituent triple details (`AD-49`, INV-10).
- **E04-REQ-07 — Scarce `3/4` gating:** WHEN `includeScarceThreeOfFour` is true, `inferFourModJackpots` shall include 3-priced plus 1-`no-listings` quadruples without substituting `0` (`A-5`, INV-8, INV-12).
- **E04-REQ-08 — Purity and `< 100 ms` budget:** `packages/core/src/rare-jewels/` shall import only `@poe/contracts` and run all three derivations over 3,600 triples under 100 ms (`AD-1`, `AD-49`, INV-9).

## Invariants & Boundaries

- Binding invariants: `INV-8` (never substitute zero for missing constituent), `INV-9` (pure read-time), `INV-10` (`inferred: true` + `coverage`), `INV-11` (no EV, zero reads of `ModifierWeight.weight`), `INV-12` (active-league isolation), `INV-15` (untouched Crafting Bases and `packages/advisor`).
- Touched packages/directories: new files strictly under `packages/core/src/rare-jewels/` (zero nested `index.ts`), plus re-exports in `packages/core/src/index.ts`.
- Dependency boundary: `depcruise` core purity rules pass with zero violations.
- Must not change: any existing crafting-base core module, `packages/advisor/`, `data/*.json`.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E04-REQ-05 | Quadruple with 4 tracked constituents vs 3 tracked vs conflicting `modGroup` (`GM-15`) or blocking tag (`GM-16`) | Admits only legal `2P+2S` quadruples whose 4 constituents are tracked; skips conflicting pairs | Vitest, `core` |
| E04-REQ-06 | Balanced `(4, 4, 4, 4)` vs dead-4th-mod `(10, 1, 1, 1)` | Balanced gives `J=4, B=1, lift=1`; dead-4th-mod collapses `J=sqrt(1 * 10^0.25)≈1.33, B=0.1` and exposes low `lift` on the dead mod | Vitest, `core` |
| E04-REQ-06 | Scale homogeneity property test (`k * v_i` for `k > 0`) | `J(k*v) === k * J(v)`, `B(k*v) === B(v)`, `lift(k*v) === lift(v)` within floating precision | Vitest, `core` |
| E04-REQ-07 | 3 priced + 1 `no-listings` vs 3 priced + 1 `not-yet-synced` vs 3 priced + 1 other-league `priced` | Only `no-listings` enters when `includeScarceThreeOfFour: true`; `lift` undefined for mod omitted by unlisted triple; excluded by default | Vitest, `core` |
| E04-REQ-08 | Synthetic 3,600-triple dataset benchmark (3 jewel types, 1,200 each) | Combined `rankRareJewels` + `summariseModSynergy` + `inferFourModJackpots` completes in `< 100 ms` | Vitest, `core` |

Verify: `pnpm --filter @poe/core exec vitest run src/rare-jewels && pnpm run depcruise && pnpm check`.

## References

- parent — docs/initiative-rare-jewels/tickets/epic-pure-valuation-core/epic-pure-valuation-core.md
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md (`AD-44`, `AD-49`, `A-5`, `OQ-48`)
- domain — docs/domain/game-mechanics.md (`GM-15`, `GM-16`, `GM-66`, `GM-67`)
