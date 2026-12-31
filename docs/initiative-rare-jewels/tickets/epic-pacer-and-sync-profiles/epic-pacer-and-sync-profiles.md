---
type: epic
title: "Shared pacer speedup and sync profile plumbing"
parent: initiative-rare-jewels
covers: [CAP-1]
okrs: [OKR-1]
invariants: [INV-3, INV-7, INV-13, INV-14, INV-15]
sources:
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
companions:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - ops/pi/README.md
after: []
refined: true
risk: high
---

# Shared pacer speedup and sync profile plumbing

## Description

Delivers PRD E01 (CAP-1). The sync uses a fixed share of the trade site's allowance, and the one sync host can run either workload. The epic makes the existing chunk runner general, adds the profile setting, and limits the publish tick to the active profile. It adds no rare-jewels pricing.

## Outcome

The operator can point the sync host at one of two workloads, and a trade pause holds across the switch. The sync can price more triples per hour (OKR-1).

## OKRs

OKR-1, as the PRD's *OKRs* section states. This epic supplies the pace. Story 3.3 measures it.

## Invariants

- **INV-3 — One price per triple:** The epic shall obey the PRD's `INV-3`.
- **INV-7 — Trade limits hold across a switch:** The epic shall obey the PRD's `INV-7`.
- **INV-13 — Frozen crafting-base snapshot:** The epic shall obey the PRD's `INV-13`.
- **INV-14 — One sync at a time:** The epic shall obey the PRD's `INV-14`.
- **INV-15 — Crafting Bases and Advisor untouched:** The epic shall obey the PRD's `INV-15`.

The PRD holds the text. `AD-45` and `AD-46` carry them here.

## Requirements

- **E01-REQ-01 (OKR-1) — Target share:** The spread pacer shall use the fixed gap of `AD-45` below the threshold of each bucket.
- **E01-REQ-02 — Room at the top:** The spread pacer shall use the free-slot gap of `AD-45` from the threshold of each bucket up.
- **E01-REQ-03 — Safety unchanged:** The pacer shall keep each present rule for a full bucket, a penalty and a cold start.
- **E01-REQ-04 — Profile selection:** The sync commands shall select the profile from `POE_SYNC_PROFILE` and refuse an unknown value (`AD-46`).
- **E01-REQ-05 — Separate files, one lock:** Each profile shall use its own list, prices, report and progress file, and the shared `data/sync.lock`.
- **E01-REQ-06 — Tick ownership:** The publish tick shall own only the output files of the active profile and the exchange rates.
- **E01-REQ-07 — Drift guard:** IF any other path is dirty, THEN the publish tick shall exit `3` and commit nothing.
- **E01-REQ-08 — One general runner:** The chunk runner shall take a profile descriptor, with no change to a crafting-base run (`AD-46`).
- **E01-REQ-09 — Pause across a switch:** WHEN a run starts, it shall obey the later pause and cookie hold-off of both profiles.
- **E01-REQ-10 — Visible allowance:** `pnpm sync:auth-status` shall print the search limits of the last response.
- **E01-REQ-11 — Runbook:** The sync host runbook shall state the switch procedure and the owned files of each profile.
- **E01-REQ-12 — CI covers operations files:** WHEN a pull request changes a file in `ops/`, CI shall run the complete gate.

## Story Coverage Matrix

| Story | Slice | Requirements covered | Binding invariants | OKRs |
| --- | --- | --- | --- | --- |
| 1.1 | Pacer at its target share | E01-REQ-01, E01-REQ-02, E01-REQ-03 | INV-7, INV-15 | OKR-1 |
| 1.3 | General chunk runner, no behaviour change | E01-REQ-08 | INV-3, INV-13, INV-14, INV-15 | none |
| 1.2 | Profile setting, pause memory, visible allowance | E01-REQ-04, E01-REQ-05, E01-REQ-09, E01-REQ-10 | INV-7, INV-13, INV-14, INV-15 | none |
| 1.4 | Publish tick, runbook and CI trigger | E01-REQ-06, E01-REQ-07, E01-REQ-11, E01-REQ-12 | INV-13, INV-15 | none |

## Done when

- A closed-loop test proves that the pacer never fills a bucket and reaches its target on the six-hour buckets.
- Tests prove that both profiles share one lock, and that a pause of one profile stops the other, in both directions.
- Linux tests prove that the tick commits only the files of the active profile.
- `pnpm check` passes with the Crafting Bases and Advisor suites unchanged.

## Boundaries

- Non-goal: the rare-jewels descriptor, search body and pricing step. Owner: `epic-exact3-trade-sync`.
- Non-goal: a run on the real sync host. Story 3.3 does that with the operator.
- Non-goal: a second service on the sync host (`AD-46`).
- Touch point: the shared pacer, the chunk runner and `ops/pi/` serve the crafting-base sync too. This epic owns the change.

## References

- parent — docs/initiative-rare-jewels/initiative-rare-jewels.md, Capabilities
- prd — docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md, *Epic map* E01, OKR-1, CM-1
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md, AD-44, AD-45, AD-46
- architecture — docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md, AD-3, AD-7, AD-8, AD-12, AD-30
- ops — ops/pi/README.md

## Notes

- Decision: 2026-12-31, the owner lowered the target share of the trade pace from 88% to 65%. `AD-45` holds the reason and the rates.
- Decision: 2026-12-31, story 1.3 comes before story 1.2, because the profile setting has no effect without a general runner.
- Decision: 2026-12-31, the former story 1.2 is now stories 1.2 and 1.4. The two parts share no file, and only the tick needs a Linux result.
- Decision: 2026-12-31, this epic closes on tests. The first run on the host belongs to story 3.3.
- Open question: OQ-49, the search allowance with the session cookie. Story 1.2 makes it visible, and the operator answers it in story 3.3.
