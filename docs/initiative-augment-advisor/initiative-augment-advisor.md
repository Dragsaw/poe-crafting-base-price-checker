---
type: initiative
title: "Augment advisor"
parent: none
okrs: [OKR-1, OKR-2, OKR-3]
sources:
  - docs/initiative-augment-advisor/prd-2026-12-05/prd-augment-advisor.md
  - docs/initiative-augment-advisor/forge-augment-advisor/forge-augment-advisor.md
  - docs/initiative-augment-advisor/options-2026-12-04/options-augment-advisor.md
  - docs/initiative-augment-advisor/opportunity-2026-12-04/opportunity-augment-advisor.md
companions:
  - docs/initiative-augment-advisor/prd-2026-12-05/prd-augment-advisor.md
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/captures/magic-body-armour.txt
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/captures/magic-jewel.txt
  - docs/domain/game-mechanics.md
risk: high
---

# Augment advisor

## Description

A Windows desktop app that shows a one-word Verdict over a hovered magic item when the player taps one hotkey at the vendor. The [PRD](prd-2026-12-05/prd-augment-advisor.md) owns what the player gets. The [architecture spine](arch-spine-2026-12-06/arch-spine-augment-advisor.md) owns how (AD-32 to AD-43). Game facts are cited by `GM-n` from [game-mechanics.md](../domain/game-mechanics.md). This file holds only the contract that the epics and stories below build against. It cites its owners by id and never restates them.

## Outcome

The player sorts a full inventory at the vendor from the Badge alone, without recall and without checking the stats (OKR-1 to OKR-3).

## OKRs

The bands, baselines and measurement rules are the PRD's *OKRs* table. This table maps each one to its owning children.

| ID | Measure | Owning children | Measured by |
| --- | --- | --- | --- |
| OKR-1 | Inventory sort time | E02, E03 | The owner's stopwatch, first week of use (after the release) |
| OKR-2 | Tap to Badge, p95 | E02 (first read at the AD-34 skeleton gate), E03 | AD-42 log |
| OKR-3 | Verdict coverage | E02, E03, E04 | AD-42 log |

## Capabilities

| ID | Capability | Owning children | OKRs moved |
| --- | --- | --- | --- |
| CAP-1 | Tap to read | E02, E03 (Matched Tier) | OKR-2, OKR-3 |
| CAP-2 | Badge | E02 | OKR-1, OKR-2 |
| CAP-3 | Verdict rules | E02 (sell rule), E03 (augment rule) | OKR-1, OKR-3 |
| CAP-4 | Settings handoff | E01 (write), E02 (read) | OKR-3 |
| CAP-5 | Local Data and freshness | E02 (fetch at start), E04 (refresh, stale, league) | OKR-2, OKR-3 |
| CAP-6 | Self-measurement | E02 | OKR-2, OKR-3 |

## Invariants

Every child is bound by the PRD's INV-1 to INV-17. Their text is the PRD's *Invariants* section. The spine's *Context and inherited invariants* maps each one to its ADs.

- **INV-1 to INV-5 — Terms of service:** one tap, one copy; no other game action; no copy without a tap; Item Text only; read-only toward the game.
- **INV-6, INV-7 — Speed:** no network on the tap path; Badge within OKR-2's Passable band.
- **INV-8 to INV-10 — Badge:** never in the way; 5 s; Badges stack.
- **INV-11, INV-12 — Verdict rules:** augment rule; sell rule.
- **INV-13, INV-14 — Settings and marks:** settings from the Settings Line only; no trust marks.
- **INV-15 — No-Verdict, never a guess.**
- **INV-16, INV-17 — Freshness:** refresh interval; stale mark.

## Done when

- The owner sorts a full inventory of one- and two-modifier magic items by Badge alone, in the live game (E02, E03).
- The AD-42 log of the first session gives OKR-2 at or under its Passable band (INV-7).
- The AD-42 log of the first week gives OKR-3 at or above its Passable band.
- A day of running needs no restart, and a league change shows the *other league* cause (E04).
- `pnpm check` passes with the `advisor` package in the workspace, and the sync host and deploy workflow install no Electron binary (AD-32).
- CM-2 holds: no warning or action from GGG on the player's account.

## Boundaries

The PRD's *Scope and non-goals* owns the full list. These are the lines that a story builder is most likely to cross.

- Non-goal: rare items (GM-10) and corrupted magic items (OQ-40).
- Non-goal: any in-game action other than the one copy (INV-2), a screen read (INV-4), or a write into the game's folders (INV-5).
- Non-goal: a live trade query, a third Verdict for untracked pairs, settings kept in the Advisor, platforms other than Windows.
- Touch point: the Pick-up Filter serialiser in `packages/web` and the `SettingsLine` codec in `packages/contracts`; owner: epic-settings-line (price checker AD-31, revision 59).
- Touch point: the "counts" predicate and the stat-filter derivation in `packages/core`, adopted by `rank`, `pickUpPurposes` and `sync`; owner: epic-sell-or-vendor (AD-39).
- Touch point: the useful-transmute test in `packages/core`; owner: epic-augment-or-vendor (AD-39).
- Touch point: the six published artifacts of price checker AD-24, read only; owner: epic-sell-or-vendor, epic-stays-current (AD-36).

## References

- prd — docs/initiative-augment-advisor/prd-2026-12-05/prd-augment-advisor.md, sections Capabilities Matrix, Epic map, Invariants, Owner decisions
- architecture — docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md, AD-32 to AD-43, Capability map, Cross-initiative changes
- architecture — docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md, AD-1, AD-3, AD-24, AD-31 (revision 59)
- prd — docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md, FR-1, FR-26, FR-35, FR-36, FR-38 (revision 48)
- domain — docs/domain/game-mechanics.md, GM-3 to GM-49
- fixture — docs/initiative-augment-advisor/arch-spine-2026-12-06/captures/

## Notes

- Decision: 2026-12-06, the epic split is the PRD's Epic map, taken verbatim: E01, E02, E03, E04, all in the first release (OQ-38).
- Decision: 2026-12-06, AGENTS.md outranks the BMad templates' "copy invariants verbatim". This tree cites INV, AD, FR and GM ids with a short handle and never restates the owner's sentence.
- Decision: 2026-12-06, the stories were sliced headless, without the owner. Merging the stories PR is the approval of every story marked `refined: true`.
- Decision: 2026-12-06, the AD-34 walking skeleton (story 2.1) and the `core` predicates (story 2.3) wait on nothing in E01. They may start beside story 1.1, so the riskiest path (hook, copy, clipboard, 0.2 s) is proven first.
- Decision: 2026-12-06, the owner closed OQ-35: provisional Badge words, cause wording, stale mark and tray icon in one copy module, with no UX pass first. Story 2.5 is not blocked.
- Open question: OQ-37, the price checker's §2.2, §6 and FR-26 statements and `PRODUCT.md` cite the Advisor PRD when E02 lands. Owner: the price checker PRD owner. Not in any story's scope.
