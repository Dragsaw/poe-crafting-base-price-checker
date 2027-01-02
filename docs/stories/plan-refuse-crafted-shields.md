---
title: 'Refuse crafted shields that would share one price'
type: bugfix
ticket: ''
created: '2027-01-02'
status: built
baseline_revision: '236284402b2150f8a10af535fea77cb12037e878'
route: oneshot
route_source: auto
risk: medium
review: quick
review_source: auto
lenses_ran: [quick, deferred-ledger-audit, must-discharge-audit, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - docs/domain/game-mechanics.md
warnings: []
deferred:
  - summary: >-
      A weights file that holds only one shield class would let a crafted shield pass the check.
    evidence: |-
      classDiscriminability passes a category with one class. Recorded in docs/stories/deferred-work.md with the entry
      about the shield search.
    location: >-
      packages/core/src/cross-file/class-discriminability.ts
    severity: low
---

<intent-contract>

## Intent

**Problem:** The search body of a crafted `Targes` entry is the same as that of a crafted `Tower_Shields` entry with the same modifiers. It names only the category `armour.shield`. Both entries would get one shared, wrong price, and `classDiscriminability` passes them, because it passes each category whose classes are all plain. No crafted shield is tracked today.

**Approach:** A category with only plain classes passes only when it is `jewel`, because a jewel class name is a base type name (GM-22) and the search sends it. Each other category of this shape fails the check. Correct GM-21 and GM-58. Cancel the ledger entry that plans crafted shields on old facts, and append a correct one.

**Out of scope:** the weights schema (the rule there would refuse today's whole file), the architecture spine and its companions, and a search that can separate shields.

</intent-contract>

## Implementation Notes

- **Why oneshot:** one condition in one function, its tests, two game facts and one ledger entry.
- **Why risk medium:** the check runs at the start of each sync run and can stop it. No tracked entry fails today.
- **Files:** `packages/core/src/cross-file/class-discriminability.ts`, `scope-and-marks.test.ts` beside it, `docs/domain/game-mechanics.md`, `docs/stories/deferred-work.md`.
- **Simpler than planned:** a plain class with a sibling passes only in `jewel`. The test "all classes are plain" goes, because the weights schema refuses a mixed category and the search separates a plain jewel class in each case.
- **Proof on the real files:** a one-off script ran the `main` of `pnpm tracked:check` on the real list plus one crafted entry (T1 life, T1 cold resistance, item level 82), held in memory. Before the change, `Targes` and `Tower_Shields` each gave exit 0. After it, each gives exit 1, and the only issue is `class-discriminability`. The real list gives exit 0 before and after. `data/tracked.json` did not change.

### Documents, after the review

The coordinator asked for the document change in the same pull request, after step 4 merged. `bmad-agent-architect` corrected the statements about the check in AD-16, AD-17 and `WEIGHTS-FILE-SCHEMA.md`. No decision changed. The spine keeps revision 76, because step 5 takes the next number. The ledger note for the architect is gone, because its work is done here.

An independent review of the documents gave three findings, all fixed: the rebase had removed the `retry_when` line of another ledger entry, and two sentences were wider than the code.

### Breaks of the guard

| Break | Tests that failed |
|---|---|
| The refusal is disabled | 5 |
| The jewel exception is dropped | 8, one for each jewel class |
| Only `armour.shield` is refused | 3 |
| The jewel exception leaves out `Time-Lost` | 4 |
| The bound of one class becomes two | 3 |
| The bound of one class becomes zero | 5 |
| The check reads the siblings and not the entry | 2 |

## Plan Change Log

## Review Triage Log

### 2027-01-02 — Review pass
- verdicts: 7 findings — high 0, medium 3, low 4, false 0, maybe-false 0
- findings:
  - `[low]` `[patch]` quick: the comment says that the search sends each plain class as a base type — real: for a shield it sends the category alone. Comment corrected.
  - `[medium]` `[defer]` quick: `WEIGHTS-FILE-SCHEMA.md` no longer matches the check — real. The architect owns it, so the ledger has a note for the architect.
  - `[low]` `[patch]` quick: GM-21 speaks of all shield classes, and the source holds two — real. The sentence now names `Targes` and `Tower_Shields`.
  - `[low]` `[defer]` quick: a weights file with one shield class would let a crafted shield pass — real, and not reachable with today's file. The bound of one class is older than this change. Recorded in the ledger entry about the shield search.
  - `[medium]` `[defer]` deferred-ledger-audit: no entry covers the spine and companion corrections — real, the same cause as the second finding. The same note covers it, with the two sentences that step 4 adds to AD-16 and AD-17.
  - `[low]` `[patch]` ocr-delegate: the comment states the wrong search behaviour — the same as the first finding. Comment corrected.
  - `[medium]` `[defer]` ocr-delegate: the contract documents contradict the check — the same as the second finding.
- must-discharge-audit: no findings. impeccable-design-review: skipped, no web source or mockup in the diff.

## Verification

**Commands:**
- `pnpm vitest run packages/core/src/cross-file packages/sync/src/curation` -- expected: pass
- `pnpm tracked:check` on the real list -- expected: exit 0
- `tracked:check` on the real list plus one crafted `Targes` entry, held in memory -- expected: exit 1, and the only issue is `class-discriminability`
- `pnpm check` -- expected: pass

**Agent browser checks:** none. The page cannot change: it runs this check on the committed tracked list, and the check gives the same result for each committed entry before and after. No component, text or data file changes.

## Auto Run Result

Status: built

- **Summary:** a crafted `Targes` or `Tower_Shields` entry fails the class check, and so `pnpm tracked:check` and the gate at the start of a sync run. Jewels pass as before.
- **Files:** the check, its tests, GM-21 and GM-58, and the ledger (one entry cancelled, one added), and the statements about the check in the spine and `WEIGHTS-FILE-SCHEMA.md`.
- **Review:** 7 findings. Patched: 3 low, in two places. Deferred: 4. One is in the ledger entry about the shield search. The other three are one document conflict, which this pull request then corrected. Rejected: none.
- **Follow-up review:** not recommended.
- **Verification:** the commands in *Verification*, and the breaks in *Implementation Notes*.
- **Residual risk:** the single-class case in the triage log.
