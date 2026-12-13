---
title: 'Switch to the PoE 2 1.0 league Conquerors of Wraeclast'
type: chore
ticket: ''
created: '2026-12-13'
status: in-progress
baseline_revision: '64a6f32223754004b184ff170a685257b050d6d1'
route: oneshot
route_source: override
risk: medium
review: ''
review_source: ''
lenses_ran: []
review_loop_iteration: 0
followup_review_recommended: false
context:
  - .claude/skills/tracked-json/SKILL.md
  - docs/domain/game-mechanics.md
  - ops/pi/README.md
warnings: [multiple-goals]
deferred: []
---

<intent-contract>

## Intent

**Problem:** PoE 2 1.0 started the league `Conquerors of Wraeclast` and changed the modifier pools. The checker still syncs `Forbidden Rites` with 0.5 weights, and 740 references of `data/tracked.json` name a stat that the 1.0 pool of their class and slot no longer has. The classes Traps, Daggers, One_Hand_Swords and Two_Hand_Swords have no tracked entries.

**Approach:** Take the producer's 1.0 `weights.json` and a live catalogue refresh, set the league in `data/config.json`, add `pnpm tracked:orphans` (stat, slot, class and base existence against the weights file and the trade catalogue), map each orphan to its 1.0 successor or tombstone it, add entries for the four classes, re-band the drifted bands, and log every `tracked.json` change in `docs/stories/1-0-league-tracked-fixes.md`, checked against the git diff. Prove it with one real local sync against the new league.

</intent-contract>

## Verification

**Commands:**
- `pnpm tracked:orphans` -- expected: exit 0, `orphans: []`
- `pnpm tracked:check` -- expected: exit 0, `cross-file` and `recipe-reach` passed, `unreachable` empty
- `pnpm check` -- expected: green
- `pnpm sync:batch` (real, league `Conquerors of Wraeclast`) -- expected: the report has no unknown-stat, unknown-class or catalogue-miss record

**Agent browser checks:**
- Open the app on the dev server with the committed `data/`: the header eyebrow names `Conquerors of Wraeclast`, and the list renders without an error state.

## Implementation Notes

Route override: the step-02 estimate is above 100 lines, which selects `full`, but the Orca worker brief forbids delegating the build, and this session already holds the investigation. Built in the main session.
