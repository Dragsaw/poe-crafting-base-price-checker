---
type: epic
title: "Stays current unattended"
parent: initiative-augment-advisor
covers: [E04, CAP-5]
okrs: [OKR-3]
invariants: [INV-6, INV-15, INV-16, INV-17]
sources:
  - docs/initiative-augment-advisor/prd-2026-12-05/prd-augment-advisor.md
companions:
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md
  - docs/domain/game-mechanics.md
after: []
refined: true
risk: medium
---

# Stays current unattended

## Description

Local Data stays current while the Advisor runs, a Badge says when it rests on old data, and a league change never turns into a vendor (PRD E04; AD-36's cadence and staleness clock; AD-40's *other league* cause and OQ-45's guard). Advisor code only. Part of the first release (OQ-38).

## Outcome

A day of running needs no restart, and a league change shows the *other league* cause instead of vendor (OKR-3).

## OKRs

OKR-3, as the initiative's table states.

## Invariants

- Binding: INV-16 (refresh interval), INV-17 (stale mark), INV-6 (no network on the tap), INV-15 (No-Verdict, never a guess), through AD-36 and AD-40.

## Requirements

- **E04-REQ-01 — Hourly refresh:** WHILE the Advisor runs, the shell shall fetch the AD-36 set on its own timer every hour, with conditional `GET`s (INV-16).
- **E04-REQ-02 — Failure keeps data:** IF a refresh fails, THEN the shell shall keep the current Local Data and retry with backoff (AD-36).
- **E04-REQ-03 — Staleness clock:** WHEN a whole set validates, `304`s included, the shell shall set the last-successful-fetch time (AD-36).
- **E04-REQ-04 — Stale mark:** IF that time is more than 24 h old at a tap, THEN the Badge shall carry the stale mark (INV-17, OQ-34).
- **E04-REQ-05 — Other league:** IF Local Data holds no `priced` observation in `config.json`'s league, THEN the assembly shall give *other league* at AD-40's step 4.
- **E04-REQ-06 — Vendor on full grounds:** IF a vendor would rest on an entry excluded only by another league's price, THEN the assembly shall give *other league* instead (OQ-45, AD-40).
- **E04-REQ-07 — Day run:** WHEN the Advisor runs for a day, the owner shall see no restart needed and refreshed Local Data in the log.

## Story Coverage Matrix

| Story | Slice | Requirements covered | Binding invariants | OKRs |
| --- | --- | --- | --- | --- |
| 4.1 | Hourly refresh and the 24 h stale mark | E04-REQ-01 to E04-REQ-04, E04-REQ-07 | INV-6, INV-16, INV-17 | OKR-3 |
| 4.2 | A league change gives *other league*, never vendor | E04-REQ-05, E04-REQ-06 | INV-15 | OKR-3 |

## Done when

- A day of running needs no restart, and the log shows an hourly Local Data check (E04-REQ-07).
- A Local Data set whose last fetch is older than 24 h marks every Badge stale (INV-17).
- A Local Data set from another league gives *other league* on a pair and a transmute that would otherwise be vendor (OQ-45).

## Boundaries

- Non-goal: fetching again on resume from sleep (spine *Explicitly deferred*).
- Non-goal: detecting a game league that differs from `config.json`'s (A-6).
- Touch point: the start-up fetch, swap and persistence; owner: epic-sell-or-vendor (story 2.4).

## References

- prd — docs/initiative-augment-advisor/prd-2026-12-05/prd-augment-advisor.md, Epic map E04, INV-16, INV-17, OQ-34, OQ-45
- architecture — docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md, AD-36, AD-40, A-6
- architecture — docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md, AD-7, AD-19
- domain — docs/domain/game-mechanics.md, GM-38

## Notes

- Decision: 2026-12-06, two stories. The refresh is a shell timer, and the league guard changes both Verdict rules in `domain/`; they fail in different places and need different fixtures.
