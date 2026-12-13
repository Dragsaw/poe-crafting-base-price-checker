---
title: 'Switch to the PoE 2 1.0 league Conquerors of Wraeclast'
type: chore
ticket: ''
created: '2026-12-13'
status: built
baseline_revision: '64a6f32223754004b184ff170a685257b050d6d1'
route: oneshot
route_source: override
risk: medium
review: quick
review_source: auto
lenses_ran: [quick, deferred-ledger-audit, must-discharge-audit, impeccable-design-review, ocr-delegate]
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

The review diff (since dffcca4) left out the bulk files: `data/tracked.json`, `data/weights.json`, `data/catalogue/*`, `fixtures/trade-*` and `stop-early.frozen.json`. `docs/stories/1-0-league-tracked-fixes.md` tables every `tracked.json` change and was checked against the real diff by script.

## Review Triage Log

### 2026-12-13 — Review pass
- verdicts: 17 findings — high 0, medium 2, low 10, false 5, maybe-false 0
- findings:
  - `[false]` `[reject]` quick: no evidence of the real sync — the real `pnpm sync:batch` ran (see Auto Run Result); its four tick-owned outputs were reverted on purpose so the PR cannot conflict with the Pi tick's rebase.
  - `[medium]` `[patch]` quick: deferred work (raw bases for the new classes, Crest_Shields) is not in the ledger — three entries appended to `docs/stories/deferred-work.md`.
  - `[medium]` `[patch]` quick: the four new classes have only crafted entries and placeholder weights — same root cause as the row above; covered by the same ledger entries.
  - `[low]` `[patch]` quick: the Utility Belt workload entry's item level 1 is unexplained — `fixtures/README.md` now says the workload picks bands and levels so that each search finds listings.
  - `[low]` `[patch]` quick: SKILL.md says the class check covers raw entries — it now says crafted, and that raw entries skip the class check; the "1.0-style" wording was generalised.
  - `[low]` `[patch]` quick: the `TradeIds.statIds` JSDoc says explicit only — corrected to all groups.
  - `[low]` `[patch]` quick: import order in `fixture-port.test.ts` — moved next to the `../test-support` imports.
  - `[low]` `[reject]` quick: the log doc restates GM-60 ids and holds decisions — the brief asks for a log that records every decision with old and new mods; the GM ids are cited.
  - `[low]` `[reject]` quick: `RECORDED_LEAGUE` can go stale at the next switch — `fixture-port.test.ts` already fails when the leagues capture lacks it, and the README names the step.
  - `[false]` `[reject]` deferred-ledger-audit: zero findings.
  - `[false]` `[reject]` must-discharge-audit: zero findings (no epic).
  - `[false]` `[reject]` impeccable-design-review: zero findings.
  - `[low]` `[patch]` ocr: the hand-worked price comment explained two of six values — now derives all six.
  - `[low]` `[patch]` ocr: import order in both pricing tests — same fix as the quick row; lint was already green.
  - `[false]` `[reject]` ocr: `RECORDED_LEAGUE` hardcoding — the suggested guard test already exists (`fixture-port.test.ts`).
  - `[low]` `[reject]` ocr: nested ternary in `craftedOrphans` — readability only; lint passes, no defect.
  - `[low]` `[patch]` ocr: the league-list error does not say which request failed — the message now starts with `league list:`.

## Auto Run Result

Status: built

- **Change:** `data/config.json` now names the league Conquerors of Wraeclast. `data/weights.json` is the producer's 1.0 file, and `data/catalogue/*` came from a live refresh. `data/tracked.json` was migrated (116 mapped, 509 re-banded, 508 tombstoned, 357 added). `pnpm tracked:orphans` was added. Game facts went into GM-55..GM-62. `currencies:refresh` now resolves the poe2scout slug (`conquerors`) from its league list. Fixtures were re-recorded in the new league.
- **Files:** the data files above, `docs/stories/1-0-league-tracked-fixes.md` (the change log, one row per `tracked.json` change), `.claude/skills/tracked-json/*` (the orphan check and the skill text), `tools/currencies-refresh/*` (the slug fix), `packages/web/src/list/short-forms*` (short forms for the new stat ids), the sync tests (`RECORDED_LEAGUE`, the frozen snapshot league, and the live dry-run ignoring a carried old-league mismatch), and `packages/core/src/rank/stop-early-investigation.test.ts` (reads a frozen 0.5 slice).
- **Review:** 8 patches applied, 3 items deferred to `deferred-work.md`, and 5 findings rejected (reasons in the triage log). Follow-up review: false (no high patched, one medium entry).
- **Verification:**
  - `pnpm tracked:orphans`: ok, 3301 checked, 0 orphans.
  - `pnpm tracked:check`: all checks passed, `unreachable` empty.
  - `pnpm check`: green.
  - `pnpm currencies:refresh`: wrote 7 rates for the new league.
  - Real `pnpm sync:batch`: bounded, 4 completed, all priced in the new league; no unknown-stat, unknown-class or catalogue-miss record.
  - Live trade2 searches with the pricing search body, one entry each: Daggers, Traps, One and Two Hand Swords, more-spell Wands, Foci, crit Bows, crit Gloves and a raw Crest shield.
    - All nine answered HTTP 200, so trade knows each id and category.
    - Eight found no listing at their T1 bands. Only the Bows entry found one: a Greatbow whose `stat_2375316951` rolls as suffix S1 57–66, with its prefix in band.
  - Unbanded live probes at item level 80+ checked the slots against real items:
    - Wands `stat_586295982` "more Spell Damage": a prefix (P7, P8), 594 listings.
    - Traps `stat_239953100` "+# to Level of all Trap Skills": a suffix (S3, S4), 627 listings.
    - Daggers `stat_2375316951`: a suffix (S5, S6), 165 listings.
  - `rankableClassCount` rose from 40 to 44.
  - Agent browser: the header shows CONQUERORS OF WRAECLAST and the list renders.
- **Residual risks:**
  - The new classes have placeholder weights and no raw bases.
  - The stats 2910761524 and 1434716233 are untracked (GM-61).
  - The poe2scout fixture is still from Forbidden Rites.

### Agent browser checks (after review)
- 2026-12-13, `pnpm dev` with the committed `data/`: the banner reads "CONQUERORS OF WRAECLAST", and the list renders in canonical order with the note "no tracked unit has a price from Conquerors of Wraeclast yet". There is no error state.
