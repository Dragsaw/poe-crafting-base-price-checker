---
epic: epic-pacer-and-sync-profiles
date: 2026-12-31
verdict: accepted-with-open-items
criteria: declared
headless: true
---

# Retrospective: shared pacer speedup and sync profile plumbing (E01)

## Epic summary

| Story | Status | PR | First review | Independent review |
| --- | --- | --- | --- | --- |
| 1.1 Pacer at its target share | built | #298 | 23 findings, 4 medium | none on record |
| 1.3 General chunk runner | built | #301 | 32 findings | 6 findings, 4 medium. No production defect |
| 1.2 Profile setting and pause memory | built | #303 | 41 findings, 4 medium | 7 findings, 3 medium. Nothing blocking |
| 1.4 Publish tick, runbook, CI trigger | built | #307 | 28 findings, 15 medium | 10 findings, 1 high, then 7 more in a recheck |

- `pending_tickets`: none. All four rows are `built`, and `bmad-agent-po` closes the epic.
- Sources: the epic, stories, plan and result files, the four PRs, their eleven CI runs (all green), the review reports of #301, #303 and #307, the merged code, and the public tick commits. No session transcript was read.

### Criteria check

| *Done when* | Result on 2026-12-31 |
| --- | --- |
| The pacer never fills a bucket and reaches its target on the six-hour buckets | `ledger.closed-loop.test.ts`: 85.9%, 87.0% and 87.5%. Simulation only |
| One lock, and a pause of one profile stops the other, both ways | `cross-profile-pauses.test.ts` |
| Linux tests: the tick commits only the files of the active profile | CI run 52909225449: 79 tick tests passed, none skipped |
| `pnpm check` passes, Crafting Bases and Advisor suites unchanged | Passes. No PR of the epic changed a file in `packages/web` or `packages/advisor`. In `packages/sync`, stories 1.1 and 1.2 changed the expectations that their tickets name |

## Lessons

### 1. Runbook text is code that nobody ran

`ops/pi/tick.sh` was safe to merge in the first round. Of the 17 findings of the two independent rounds on #307, 14 were in the runbook and 3 in its tests. The first review had found and fixed several defects in the same text, and still missed these. Reading does not show them: the reviewer found the worst ones by running a block, stopping it halfway, and running it again (F1, F2, N1, N3, N4, N5). After the last round, a test ran the block from the document and stopped it at seven places.

Rule 5 of the *Review brief* now asks for that exercise before the review. The next section proposes scripts.

### 2. The E02 lessons helped, with one gap

PR #305 merged at 04:58 (+01:00). The triage of story 1.4 came after it, and the triage of story 3.1 came before it.

- **Story 1.4:** rule 3 worked. No rejected finding of its triage loses data. The older loss in `clear_leftovers` went to the ledger instead of being called out of scope. The independent review applied rule 4: nobody had shown the CI skip check red. The throwaway PR #308 then showed it (run 52905228617).
- **Story 3.1:** the triage was checked again under rule 3, and nothing moved from rejected to patched. Six parts were broken once, and a test failed each time.
- **Both:** one finding in each log was marked false and is true. Commits `ab4e311` and `3b1fcbd` corrected the mark, and the finding stayed rejected.
- **The limit:** the rules improve triage. They did not find the runbook defects of lesson 1, because no lens had reported those.
- **The gap:** rule 4 bound only `risk: high`. Both stories have `risk: medium`, and both builders did it by choice. The rule now also binds each change of `ops/`, a CI workflow, or a step that deletes or replaces data.
- **Before the rules:** story 1.2 repeated the E02 mistake. Three lenses reported that a session does not notice a repaired progress file. The triage rejected it, and the independent review then patched it (F1).

### 3. Tests that pass on broken code were the main gap of stories 1.3 and 1.2

Four of the six findings on #301, and two of the seven on #303, were behaviour that no test pinned. Each was found by a mutation. A default parameter hid some of them: an omitted profile compiles and means crafting bases. Story 1.2 removed that risk where it matters, with a required type.

### 4. The live pace can be read without the host

The Pi took the new pacer at the tick of 04:00 on 2026-12-31, and crafting bases use it too. The published `lastAttemptedAt` values therefore show the real pace. Before that tick, with the old pacer:

| Tick windows (+01:00) | Entries per hour, crafting bases |
| --- | --- |
| 2026-12-28 04:00 to 2026-12-29 08:00 | 48 to 53 |
| 2026-12-30 14:28 to 2026-12-31 04:00 | 18 to 37 |

The old pacer settled near half of a limit. The first rate fits a limit of 600 searches in 6 hours, and the last windows fit about 300. That is an inference, because no tick publishes the limits. The cookie hold-off does not explain it: one was also active on 2026-12-28 and 29, at the higher rate. If the limit is 300 now, the new pacer should give about 43 per hour, and OKR-1 is at Passable with a margin of 2.5 h.

No window of the new pacer was published when this document was written.

### 5. Nothing reports a host that stops

A failed tick shows only in the journal of the Pi. The tick commits have a gap from 2026-12-29 08:00 to 2026-12-30 14:28, and the repository has no trace of a report. The last run before the gap started at 09:57, about two hours after the last regular tick, and no tick ran on the four-hour grid until the next day. A message sent by a failed tick would not have shown this. Only a check from outside the Pi would. The cause is not known. It can be a planned stop.

## Procedures as scripts

A proposal, not built. The owner decides, and the ledger holds the entry. A script can be tested on Linux in CI as `tick.sh` is, it can refuse a wrong state, and it cannot be pasted in part.

| Order | Script | Replaces in *3. Operate* and *4. Recovery* | Findings it answers |
| --- | --- | --- | --- |
| 1 | Recover from a rebase conflict, and finish a stopped recovery | *Rebase conflict*, *Finish a stopped recovery*, *Copy the sync files aside* | F1, N1, N4, N5, N6 |
| 2 | Report on the files of the other profile: last publish, age of the log, runs since then. It changes nothing | Steps 2 to 4 of *Files of the other profile* | F4, N2 |
| 3 | Restore or move aside the three files of a profile, after a check of the pause times | *Restore a sync file*, *Untracked sync file*, *Check the pause times* | F3, F6, F10, N3 |
| 4 | Pause, and the switch up to the edit of `.env` | *Pause syncing*, steps 1, 2 and 4 of *Switch the profile* | F2, and the `deactivating` entry of the ledger |

- The decision in *Files of the other profile*, the edit of `.env` and each push from the PC stay with a person.
- Provisioning, the first-run checklist, the dead SD card and the measurements stay text. They are rare and need judgement.
- Scripts 1 and 2 give the most before the first switch in story 3.3. Script 1 is already tested as a pasted block, so it is mostly a move.

## Environment improvements

Ranked by the order of the skill. "Applied" means applied in the pull request of this retrospective.

| # | Improvement | Source | Result |
| --- | --- | --- | --- |
| 1 | Review brief rule 5: run each written procedure, stop it, and run it again | Lesson 1 | Applied |
| 2 | Review brief rule 4 also binds changes of `ops/`, CI and data-deleting steps | Lesson 2 | Applied |
| 3 | `_bmad/custom/bmad-agent-dev.toml` points to the Review brief. `bmad-build-auto` had the pointer and is deprecated | Proposal 10 of the E02 retrospective | Applied. It renders in 7.3.0 and 7.2.1. The project lenses are still not there |
| 4 | Story acceptance and the ledger format say that an initiative ticket has no key in `sprint-status.yaml`. Ticket 1.4 matches an older `1-4-` key, and an unattended run could accept the wrong story | The records of stories 1.2, 1.3, 1.4 and 3.1 each work around it by hand | Applied |
| 5 | Notes in story 3.3 on the live pace, the limits in force, the age of the log and the cookie | Lesson 4 | Applied |
| 6 | Recovery procedures as scripts | Lesson 1 | Proposed, in the ledger |
| 7 | An alert when the host stops publishing | Lesson 5 | Declined by the owner on 2026-12-31. No alert |
| 8 | A test that compares the log patterns of the runbook with the lines of `packages/sync/src/sync.ts` | *Files of the other profile*, step 4 | Proposed with script 2. Others change both files now |

## Tickets of epics 3 to 5

A script compared each file path in the tickets of E03 to E05 with `master`. The named symbols of merged stories, the `pnpm` commands, the UX states 51 to 60 and the cited runbook section were looked up. This does not prove each sentence.

- Everything exists except `data/rare-jewels/dataset.json`, which the first live pass creates.
- Story 3.3: the journal text `the trade API answered 429` and the switch procedure match the code and the runbook. Notes added, no requirement changed.
- Story 3.2 merged as #309 while this document was written, and corrected its own file list. It also gave story 3.3 an ordered list of checks. The notes of this retrospective fit beside that list.
- Before story 3.3, the ledger entry of story 3.2 on the lost pause of a `429` must land, as that ticket now says.
- Stories 4.1, 4.2 and 5.1 to 5.4 need no change from E01.

## Optional code follow-ups

- None beyond the ledger.

## Verdict

Accepted with open items. Every declared criterion holds. The open items are the live pace, which story 3.3 measures, proposals 6 and 8, and owner questions 2 to 4.

## Owner questions

1. Do you want an alert when the host stops publishing? Recommended: yes, before the first switch, from outside the Pi. **Answer, 2026-12-31:** no. The owner gets no alert when the host stops publishing or its trade login fails.
2. Which of the four procedures become scripts, and must scripts 1 and 2 land before story 3.3? Recommended: all four, and yes.
3. Was the stop from 2026-12-29 08:00 to 2026-12-30 14:28 planned?
4. Which search limits does `pnpm sync:auth-status` print on the Pi now? The published pace suggests about 300 in 6 hours (OQ-49).

## Assumptions

The owner has not decided any of these.

- The skill lets a headless run propose only. The task of the coordinator approves small, clear fixes, so they followed as a second step in the same pull request.
- That task also covers the edits of `AGENT-WORKFLOW.md`, which the architect owns.
- The notes in story 3.3 say how to measure. They add no requirement and no gate.
- One entry counts as about one search. A retried entry costs more.
- `ops/pi/`, the tick tests, `packages/sync`, `packages/core/src/rare-jewels` and stories 3.2 and 4.1 were not touched, because others change them now.
