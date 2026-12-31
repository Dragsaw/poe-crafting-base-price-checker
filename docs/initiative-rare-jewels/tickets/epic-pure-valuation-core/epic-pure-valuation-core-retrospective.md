---
epic: epic-pure-valuation-core
date: 2026-12-31
verdict: accepted-with-open-items
criteria: declared
headless: true
---

# Retrospective: pure valuation core for leaderboard, synergy and jackpots (E04)

## Epic summary

| Story | Status | PR | First review | Independent review |
| --- | --- | --- | --- | --- |
| 4.1 Leaderboard and synergy | built | #311 | 24 findings, 3 medium | none on record |
| 4.2 Jackpots and the time budget | built | #316 | 24 findings, 3 medium | 10 findings, 7 medium. No defect in the formulas |
| 4.3 Near-zero prices, build filter, Mirror rate | built | #321 | 21 findings, 1 medium | 6 findings, 1 medium. No defect in the code |

- `pending_tickets`: none. All three rows are `built`, and `bmad-agent-po` closes the epic.
- Sources: the epic, stories and result files, the three PRs, their five CI runs (all green), the review reports of #316 and #321, the retrospectives of E01 and E02, the merged code, and the local session logs of stories 1.4, 3.2, 4.2 and 5.1. The logs were searched for failed tests only.

### Criteria check

| *Done when* | Result on 2026-12-31 |
| --- | --- |
| Tests reproduce both worked examples of the PRD | `synergy.test.ts` (*the PRD example*) and `jackpots.test.ts` (*figures*) pass |
| An equal result for shuffled input and for a changed `weight` | *one result for any order* in the tests of all three functions, and the INV-11 cases of `synergy.test.ts` and `jackpot-sets.test.ts`, pass |
| All rules work with no Weights File | *equal rows with and without a Weights File* in `jackpot-sets.test.ts`, and the same case in `synergy.test.ts`, pass. The committed list gives 3,628 jackpots without it |
| The timed gate passes in `pnpm test:budget` | CI run 52943248518: 84 to 99 ms against 250 ms |
| No jackpot holds 0.0001 Divine, and a mixed set matches no chosen archetype | The E04-REQ-10 cases of `jackpots.test.ts` and the E04-REQ-11 cases of `jackpot-sets.test.ts` pass, at each position since PR #321 |
| The crafting-bases profile publishes the same with and without a `mirror` rate | `mirror-rate.test.ts` passes |

## Lessons

### 1. "Break each guard once" was read as "switch each guard off once"

The formulas were correct each time. The missing tests were for breaks that nobody tried:

| Break that passed every test | Story | Kind |
| --- | --- | --- |
| The threshold compares the highest or the lowest price, not the score | 4.2 | Another value |
| Scarce rows are on by default | 4.2 | The default |
| A modifier of weight 0 is dropped before the legality check | 4.2 | Zero |
| Only one of the four triples is tested for the minimum price or the shared archetype | 4.3 | The position |

The builder of 4.2 had made 24 breaks, and the record said that each guard was broken. The count did not help, because the list came from the code and not from the kinds of mistake. The E01 retrospective found the same with default parameters. Rule 4 of the *Review brief* now names five kinds. It also bound only `risk: high`, and stories 5.2 to 5.4 are medium. It now binds medium too.

### 2. One ordinary example would have found the changed rules

| Rule that changed after story 4.2 | What would have shown it before the build |
| --- | --- |
| Warning at a lift below 1 | The four lifts always multiply to 1, so each set with unequal prices gets the warning. The PRD had two examples, 4, 4, 4, 4 and 10, 1, 1, 1. The set 6, 5, 4, 3 shows the fault at once |
| No row for a price of 0 | `sync` publishes at least 0.0001, and the schema refuses 0. The record of story 4.1 says that the schema refuses 0. Nobody asked what that does to story 4.2 |
| Archetypes of a mixed set | One set of the committed list has no common archetype. A count over the list finds it |

All three were decided on the morning of the review of #316, so the cost was one more story. Rule 6 of the *Review brief* now asks for this check when the ticket is written, and `_bmad/custom/bmad-agent-po.toml` points to it.

### 3. The same check on stories 5.3 and 5.4

Story 5.4 has no new open rule. Its two known limits are written in the ticket. Story 5.3 has three, and its ticket now holds them with a working default:

- **The Weights File.** No line says whether the Jackpots view loads it. It has 5.9 MB and changes no row today.
- **An empty view during the first pass.** State 55 would blame the filters, but no set has four prices yet.
- **How often a mark shows.** With invented prices, the warning at a lift below 0.5 depends on how far the prices spread, and the rough mark depends on the session cookie:

| Trial over 3,628 jackpots | Rows with the mark |
| --- | --- |
| Lift below 0.5, prices with a typical factor of 1.35, 1.65 and 2.0 | 9%, 44%, 68% |
| Rough mark, a pass of 46 h (with the cookie) | 0% |
| Rough mark, a pass of 92 h (without it) | 26% to 63%, by the order of the pass |

After the host goes back to crafting bases (story 3.3, step 8), no rare-jewel price is renewed, so within three days every row carries the rough mark.

Real prices do not exist yet. The trial shows only that both marks can lose their meaning.

### 4. The hook failed on time limits, not on code

The session logs of 1.4, 3.2, 4.2 and 5.1 hold 14 different tests in eight files that ran out of time in the gate. Each hit a limit of 5 or 10 s, and each starts a process or does heavy work. The most frequent were `check.data.test.ts` and `regenerate.end-to-end.test.ts`, in all four stories.

Today at 82% load, these tests took 1 to 6 s, so 5 s left almost no room. Earlier fixes raised the limit of one test at a time. `pnpm test` and `pnpm test:data` now give each test 30 s. No check is skipped. A test that hangs now needs 30 s to fail.

Another cause looks the same and is not a limit of a test. `eslint_d` gives its server 2 s to start. On a busy computer, `tools/lint-on-edit` then reported "Failed to start daemon" as a lint finding, which failed `lint-on-edit.e2e.test.ts` in three sessions and can also mislead an agent after an edit. The hook now waits and asks again, up to three times, and still reports a server that never starts. The second push of this pull request failed in the same file at 91% load. The text of that failure was not kept, so the same cause is probable and not proven.

One test of `tools/check` compares the times of two parallel processes. It failed once, because the second one started after the first had ended. Both now run for 2 s and not 0.4 s.

### 5. The timed gate stays in the hook and measures better

- **Cause:** the gate takes the fastest of five passes. Load only adds time, and five passes were not enough: 769, 337, 422, 266 and 340 ms on code that needs 60 to 100.
- **Change:** the case now adds passes, up to 40, while none is under 250 ms. The limit is the same. A trial with a limit of 40 ms failed after 40 passes, and more passes helped: the fastest of the first five took 181 ms, and the fastest of all 40 took 112 ms.
- **Not taken, timing off in the hook:** it drops a local check that exists on purpose, and it would not have worked. Git runs the hook file of the main checkout, which is 248 commits behind (lesson 6).
- **Not taken, a ratio to a reference task:** the measured gap is narrow, 5.8 against 6.4, and comes from one computer.
- **What it does not find:** a slowdown of about two times passes under 250 ms, as before. The samples in the log of `pnpm test:budget` show it.
- The two older timed gates did not fail in the logs. A human decision of 2026-11-15 set their statistic, so they did not change.

### 6. A change of a git hook has no effect in a worktree

`core.hooksPath` is the absolute path of `.githooks` in the main checkout. Each worktree runs that copy. The files are equal today. A branch that changes `.githooks/pre-push` is tested by the old hook until the main checkout is updated.

## Environment improvements

Ranked by the order of the skill. "Applied" means applied in the pull request of this retrospective.

| # | Improvement | Source | Result |
| --- | --- | --- | --- |
| 1 | 30 s for each test in `pnpm test` and `pnpm test:data`, and in the repository cruise of `boundary.test.ts` | Lesson 4 | Applied. A test of 6 s passes in `core`, `sync`, `root` and `data`, and failed before |
| 2 | `tools/lint-on-edit` waits for a lint server that starts slowly, and the parallel test of `tools/check` has more room | Lesson 4 | Applied. Three tests cover the wait, and each failed when its rule was broken |
| 3 | More passes in the timed rare-jewels gate while none is under the limit | Lesson 5, F8 of #316 | Applied. The ledger entry is removed |
| 4 | Review brief rule 4: the kinds of break, and `risk: medium` | Lesson 1 | Applied |
| 5 | Review brief rule 6 for the author of a ticket, and its pointer for `bmad-agent-po` | Lesson 2 | Applied. The pointer renders in 7.3.0 |
| 6 | AGENT-WORKFLOW.md names the rare-jewels gate, and says that the file name decides | F9 of #316 | Applied. The ledger entry is removed |
| 7 | Notes with the merged names, the breaks to try and the open questions in stories 5.3, 5.4 and 3.3 | Lessons 1 to 3 | Applied. No requirement changed |
| 8 | A hook path that uses the files of each worktree | Lesson 6 | Proposed. It is the git config of the owner |

## Tickets of epics 3 and 5

Each file path and each name in code marks in the open tickets was looked up in the repository.

- Everything exists except `data/rare-jewels/dataset.json`, which the first live pass creates.
- Story 5.3 did not name the argument for scarce rows, the order of the lifts, or the `pending` trust of the unlisted triple. It does now.
- One verification row of story 5.3 describes a jackpot row that real data cannot make. The ticket now says which part is which.
- Story 5.2 is being built, so its files were not changed. Its rules fall under the new rule 4.

## Optional code follow-ups

- None beyond the ledger.

## Verdict

Accepted with open items. Every declared criterion holds. The open items are the three questions of story 5.3, proposal 8, and the ledger entries of stories 4.1 to 4.3.

## Owner questions

1. When the first live prices exist, should the warning stay at a lift below 0.5 if it marks a large part of the rows? Recommended: count first, then decide.
2. Should the closed jackpot row show the rough mark (PA-10) also when most rows carry it? That is up to 63% while the sync runs without the session cookie, and every row three days after the host goes back to crafting bases. Recommended: yes, because the prices are then really old.
3. May `core.hooksPath` become the relative `.githooks`, so that each worktree runs its own hook? Recommended: yes. Until then, a change of the hook needs a pull in the main checkout.
4. Is the new form of the timed gate acceptable? The review of #316 recommended to turn the timed cases off in the hook and to compare with a reference task. This retrospective kept them on and added passes. Recommended: keep it, and look again if the gate fails at random once more.

## Assumptions

The owner has not decided any of these.

- The skill lets a headless run propose only. The task of the coordinator approves small, clear fixes, so they followed as a second step in the same pull request.
- That task also covers the edits of `AGENT-WORKFLOW.md`, which the architect owns.
- Rule 4 now binds stories of medium risk. Both medium stories of this initiative that the E01 retrospective checked had followed it by choice.
- The timed gate repeats passes until one is under the limit. The review of #316 left this choice to a decision (its decision 5) and recommended another form.
- 30 s is the limit that the repository already gave its slowest tests. It is not a target for speed.
- The working defaults in story 5.3 are not decisions. The architect and UX answer the first two questions.
- The price trials use invented prices on the committed list. They say nothing about real prices.
