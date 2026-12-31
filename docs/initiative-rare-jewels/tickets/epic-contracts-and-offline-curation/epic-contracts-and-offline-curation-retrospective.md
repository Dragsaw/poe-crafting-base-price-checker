---
epic: epic-contracts-and-offline-curation
date: 2026-12-31
verdict: accepted-with-open-items
criteria: declared
headless: true
---

# Retrospective: rare-jewel contracts, offline curation and workload seeding (E02)

## Epic summary

| Story | Status | PR | First review | Independent review |
| --- | --- | --- | --- | --- |
| 2.1 Contracts, legality check, AI fence | built | #299 | 28 findings, none above low | 4 findings, 2 medium |
| 2.2 Curation tool and list check | built | #302 | 43 findings, 10 medium | 8 findings, 5 medium, then 5 more in a recheck |
| 2.3 Seed promotion | built | #304 | 5 findings, all low | none on record |

- `pending_tickets`: none. All three rows are `built`, and `bmad-agent-po` closes the epic.
- Sources: the epic, stories, plan and result files, the three PRs, their nine CI runs, the merged code, the review report of PR #302 and the initiative review of 2026-12-30. No session transcript was read.

### Criteria check

| *Done when* | Result on 2026-12-31 |
| --- | --- |
| The list equals the seed | Recounted: 3,892 entries, no difference in key, tags, status or reason |
| `pnpm rare-jewels:check` | 0 violations, 48 unvalidated |
| The tool reproduces the seed with no API call | The oracle tests of `tools/jewels-curate/` pass |
| The fences fail on an AI import or name | Tests exist for each route since PR #299 |
| `pnpm check` passes with no root data file changed | Passes. Only the sync ticks changed root data files |

## Lessons

### 1. The first reviews saw many of the gaps, and the triage rejected them

| Gap of the independent review | In the first review |
| --- | --- |
| 2.1 F1, a way around the import fence | Reported by two lenses as "sees direct edges only". Rejected twice, because "the story asks for the direct edge" |
| 2.2 no. 1, the first valid edit fails the gate | Reported twice. The patch marked the test for later removal and left the failure |
| 2.2 no. 3, a hand edit is overwritten | Reported and rejected, because the operator reviews the list in git |
| 2.2 no. 4, one bad answer loses its paid batch | Reported and rejected as cheap |
| 2.2 no. 6, overlapping runs and locked files | Reported as three findings, all rejected |
| 2.2 no. 8, pools that form no triple | Reported and rejected |
| 2.2 no. 2, a stat in the wrong slot | Not found |
| 2.2 no. 5, eight regressions that pass every test | Not found. No lens broke the code to see whether a test fails |
| 2.2 no. 7, the dry run states no limits | Not found |

More lenses would not help much. The cheap change is a stricter triage and one short exercise: break each guard once, and make one normal edit to each file that a person maintains.

### 2. A weights update can stop the deploy of the whole page

The trade-off is acceptable. The pre-push hook and CI refuse such an update before `master`, and the crafting-base list already has the same gate. A page that stays on its last version is better than prices for impossible jewels. The cost is real only when the update passes both, for example with `--no-verify`. The crafting-base prices then stop too.

It was not documented for the person who updates the weights. A trial with a changed copy of the Weights File also showed that a fix of the list alone is not enough: a stat lost from a `complete` pool must leave `pools.json` too.

### 3. The prompts left out one boundary that the gate tests

Two gating cases expect cooldown recovery to be weak with bow modifiers, and no rule said so. The seed supports a narrow rule only. Of 26 triples that join cooldown recovery with a bow, quiver or pierce modifier, none is active, and the highest synergy is 0.44. Another 23 triples that carry the bow tag are active, and 22 of them also fit another build, such as quarterstaff.

### 4. Work was carved out and not recorded

`TYPESAFE_API_KEY` is missing from `.env.example`. The triage log and the PR body say so. The ledger did not, and `deferred-ledger-audit` reported nothing.

### 5. CI on Linux found a real defect that the Windows gate missed

Runs 52886993347 and 52887979885 of PR #302 failed for one reason. On Linux, the cleanup after a failed write threw `ENOTDIR` in `tools/json-files/json-files.ts` and hid the first error. Commit `cde1cd45` fixed it. The sync host also runs that module, through `pnpm currencies:refresh`. The local gate on Windows cannot show such a defect, so a change to code that the host runs needs a green Linux run before it counts as done. The commit between the two runs, `a10dc4e8`, did not address the failure.

## Environment improvements

Ranked by the order of the skill. "Applied" means applied in the pull request of this retrospective.

| # | Improvement | Source | Result |
| --- | --- | --- | --- |
| 1 | `test/hand-listed-coverage.test.ts` fails when a directory of `tools/` is not registered. Before, a split of `tools/jewels-curate/` could lose its tests with a green gate | Finding H4 of the initiative review; the 25-file limit | Applied |
| 2 | The failure of `operator-files.data.test.ts` says that the page does not deploy, and names the procedure | Lesson 2 | Applied |
| 3 | *Review brief* rules 3 and 4 of AGENT-WORKFLOW.md: findings that are never rejected, and guards that are broken once | Lesson 1 | Applied |
| 4 | *A new Weights File* in AGENT-WORKFLOW.md, with a pointer from WEIGHTS-FILE-SCHEMA.md | Lesson 2 | Applied |
| 5 | A cooldown rule in `tools/jewels-curate/questions.ts`, and the groups to compare after the first live run | Lesson 3 | Applied. Only a live run can prove it |
| 6 | `must-discharge-audit` runs only for plans under `docs/stories/`. Initiative epics have no epic context, so it has nothing to read. The records of stories 1.2, 1.3 and 2.1 to 2.3 all show zero findings | Result and plan files | Applied |
| 7 | A ledger entry for `TYPESAFE_API_KEY` in `.env.example` | Lesson 4 | Applied |
| 8 | The path filter of `.github/workflows/test.yml` does not name `tools/**/*.json`. A pull request that changes only `pools.json` or `exceptions.json` skips the gate | The workflow file | Proposed for story 1.4, which owns the file now |
| 9 | The legality message of `packages/sync/src/rare-jewels/tracked.data.test.ts` does not name the procedure of no. 4 | The test file | Proposed, after story 3.1 lands |
| 10 | `_bmad/custom/bmad-agent-dev.toml` has no pointer to the *Review brief* and no project lens. `bmad-build-auto` is deprecated in its favour | The customisation files | Proposed. It needs its own change |

The directory limit of `tools/jewels-curate/` needs no split now. No ticket of epics 3 to 5 adds a file there, the limit test says what to do, and no. 1 catches a split that loses tests.

## Tickets of epics 3 to 5

Each file path and symbol in the tickets of E03 to E05 was compared with the code. The only absent ones are those that a later story creates.

- Stories 4.1 and 4.2 now name the functions of story 2.1. An `unknown` pair verdict keeps a set.
- Story 5.3 now also searches the built script for `rare-jewel-4mod`. The search of story 5.1 finds the contracts only, and the jackpot code does not exist before story 4.2.
- Story 3.2 matches: `CrossFileGateError` and `refusals` exist as its notes describe.
- The bundle of the present page holds no code of `packages/core/src/rare-jewels/`, although `@poe/core` has no `sideEffects` flag.

## Optional code follow-ups

- None beyond the proposed items above.

## Verdict

Accepted with open items. Every declared criterion holds. The open items are proposals 8 to 10 and the owner questions.

## Owner questions

1. Should a weights update that makes a rare-jewel triple illegal stop the deploy of the whole page? The present answer is yes.
2. May a calibration case be retired with a reason, with at least 10 active and 5 pruned cases left, and one active and two pruned for each jewel type (A-11)?
3. Do the 48 `Sapphire` triples of GM-70 stay active while the Weights File cannot judge them (PA-2)?
4. The first run after any pool edit asks all 43 requests again and can change entries that nobody touched. Is that acceptable, or is a mode wanted that applies exceptions without new scores?

## Assumptions

The owner has not decided any of these.

- The skill lets a headless run propose only. The task of the coordinator approves small, clear fixes, so they followed as a second step in the same pull request.
- The coordinator's task also covers the edits of AGENT-WORKFLOW.md and WEIGHTS-FILE-SCHEMA.md, which the architect owns.
- The deploy gate stays as it is, and only its documentation changed.
- The cooldown rule follows the scores of the approved seed. It is prompt text, not a game fact, so `game-mechanics.md` did not change.
- Files of stories 1.4 and 3.1 were not touched, because both are being built.
