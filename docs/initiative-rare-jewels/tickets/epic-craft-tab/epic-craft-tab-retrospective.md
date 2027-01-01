---
epic: epic-craft-tab
date: 2027-01-02
verdict: rejected
criteria: declared
headless: true
---

# Retrospective: Craft tab for magic jewels (E07)

**The verdict is formal.** Both stories are built and merged, and no defect is open. One *Done when* line is a step of the owner (UJ-18), and nobody has decided to accept the epic without it. The skill then allows only `rejected`. Owner question 1 asks for that step.

## Epic summary

| Story | Status | PR | First review | Later reviews |
| --- | --- | --- | --- | --- |
| 7.1 The chances and the board in `core` | built | #343 | 24 findings, 4 medium | High depth: 6 fixed, 2 rejected |
| 7.2 The Craft tab, and the end of the synergy summary | built | #343 | 34 findings, 14 medium | Page review: 7 medium (F1 to F7), 7 low. Recheck: 1 new (N1). All answered in the PR |

- `pending_tickets`: none. Both rows are `built`, and `bmad-agent-po` closes the epic.
- Sources: the epic, both stories and result files, PR #343 with its ten commits, its three CI runs (all green, and each one ran `pnpm check`), the page review and the recheck, the merged code, `EXPERIENCE.md`, the *Review brief*, and the retrospectives of E05 and E06. No session transcript was read.

### Criteria check

| *Done when* | Result on 2027-01-02 |
| --- | --- |
| Tests prove the *Craft tab* rule with the worked example | Holds. `craft-chances.test.ts` gives 50% and 37.5% |
| The player completes UJ-18 on the published site | **Open.** A step of the owner |
| Crafting Bases loads no new code or data | Holds. `crafting-bases-bundle.test.ts`, and the browser check of the reviewer |

### Still open

| Point | Where it is recorded |
| --- | --- |
| UJ-18 on the published page and in the game | `deferred-work.md`, new entry of this retrospective |
| The trade link for a single modifier, for Ruby, for Sapphire, and for a visitor who is not signed in | The same entry |
| A search that finds only jewels with one modifier | `deferred-work.md`, story 7.2 |
| The page with full Ruby and Sapphire prices. The pass runs until about 2 January, evening | A note in story 3.3 since this retrospective |
| The words and rules of the tab are defaults of the coordinator | Owner question 2 |

## Lessons

### 1. The chances had a second calculation and no defect. The rule for empty types had none, and was wrong three times

Three calculations of the chances agree: the prototype of 7.1 on all 3,195 rows, the naive one in the tests, and the reviewer's own on 1,656 comparisons. No review found a wrong chance.

One small display rule needed four tries. It decides if a Jewel Type without rows stays on the page:

| Version | Rule | Wrong because | Found by |
| --- | --- | --- | --- |
| First plan | It stays only with a row | A half-priced type left without a word | Review of 7.2 |
| `670ee068` | It stays when a triple has the build, and a triple has each modifier | F1: nine real Ruby rows vanished. F2: it promised prices that can never come | Page review |
| `d319fc64` | It stays with a row, or when one triple has everything that is chosen | N1: the craft adds two modifiers, so no such triple is needed. 82 of 414 Ruby and 328 of 525 Sapphire pairs were wrong | The reviewer's count over all choices |
| `0d762bc7` | It stays when the upper bound of a magic jewel that passes the filters is above 0 | Right | |

The third rule was a decision of the coordinator. The builder wrote tests from its words, so the tests asserted the mistake. The 18 breaks of that round all failed a test, and that was no help: **a break shows that a test holds the rule, not that the rule is right.** The recorded reason, "because then a missing price can be the reason", was the part that somebody could have checked.

Rule 6 of the *Review brief* asks for a count, but it bound only tickets. Versions two to four were written after the ticket.

**Is the count worth keeping as a test? Yes, on small random lists.** `craft-board-choices.test.ts` puts a dear price in place of each missing one, writes the filters a second time, and compares 3,700 choices on 20 lists. It takes about a tenth of a second. Each old rule was put back once:

| Rule put back | Wrong choices of 3,700 |
| --- | --- |
| First plan | 680 |
| `670ee068` | 1,872 |
| `d319fc64` | 483 |
| The bound read from pairs only | 23. **No older test fails on this one** |
| Four more breaks | 154 to 2,611 |

The same count on the committed data is not worth keeping. It takes about 9 s, and its meaning changes with each price: Emerald is complete now and gives it nothing to compare. It ran once here, because only the builder had checked the last rule. The result is 0 wrong in 1,802 Ruby and 2,370 Sapphire choices at 1 div.

**When to write such a test:** when two or more filters together decide if the player sees a row, a section or a sentence. For one filter, a few examples are enough.

### 2. The seven medium findings came from asking if the page is true

The 34 findings of the first review are mostly about missing tests and states. It compared the code with the documents. But the sentences stood in `EXPERIENCE.md`, so the code matched them and they were still untrue. The page review compared the page with the prices.

| Finding | What shows it | Needs the built page? | Why no rule caught it |
| --- | --- | --- | --- |
| F1, F2, N1: sections that vanish or stay | The count of lesson 1 | No | Rule 6 bound only tickets. The walk used each control alone |
| F3: "Nothing matches" when a price is missing | The same count: 228 of 696 Ruby pairs | No | Rule 7 asks if an empty list names the real cause, and no answer is on record. The first review found half of it, and it was **rejected as a rare case, without a count** |
| F4: "No single modifier is enough" | 883 of 995 Emerald rows print it. 815 of them stand in no listed triple | No | Story 7.1 wrote down 884 rows and asked nothing. Rule 6 asks only about "every row or none" |
| F5: the link finds other jewels than the chance describes | Read the query beside the row | No | No question about links |
| F6: rough prices break "no mark = current price" | 103 pairs change a percent without a mark | No | No question about promises that are already on the page |
| F7: "choose Pairs" leads to a refusal | Follow the advice. 412 of 820 pairs of modifiers | No | No question about advice |

**The cheapest step is one more question in rule 7, before the build:** take each sentence, mark and link, and search the committed data for a case where it is not true. All seven needed only the strings and the committed files. It costs one pass by the author of the ticket, or one short agent run, and no new review. The page review cost two rounds of fixes after the PR was open.

Two causes are not about a missing question. The ticket of 7.2 names rule 7 as a check, but neither the ticket nor the result file holds an answer to it. So nobody can tell if it was done, and the rule now asks for one line. And a later fix changed what the page says after the walk, so the walk is now repeated for that view.

This change does not make the separate page review unnecessary. Only the next page story can show how many findings are left for it.

### 3. The second reader of rule 4 does help

E06 could not show this. Here an agent that did not write the code named 24 breaks. The first run failed a test on **one** of them, and new tests then covered the other 23. The later review found no medium gap in the tests, only small ones by reading (F9 to F12). It made no breaks itself, so this is no proof that none is left. Rule 4 stays as it is.

### 4. What a change from `bmad-build-auto` to `bmad-agent-dev` needs

Nothing changes now, because the initiative is not finished. Read in version 7.3.0, and not tried:

| Part | Now in `bmad-build-auto` | Needed for `bmad-agent-dev` |
| --- | --- | --- |
| Unattended run | Always | `workflow.interactive = false`, for each run with `--set`. In the file it would also change the runs with a person |
| Standing facts | *Review brief*, browser checks, story acceptance, when to stop | Only the *Review brief* is there. Copy the others |
| Project lenses | Four, in `quick_lenses` and `thorough_lenses`, some with `when` | `extra_review_lenses`, which is a list of plain rules. The condition and the paths of the diff and the plan must stand in the text. `{diff_file}` and `{claims_file}` do not exist there |
| Review depth | `review = "auto"`, from the risk | No `auto`. The levels are `none`, `low`, `medium` and `high`. Somebody must name the level for each risk |
| Build by a fresh subagent | `implementation_handoff` | The build runs in the session. Only `workflow.orchestrator = true` gives it to subagents |
| End of a run | `on_complete`: browser record, acceptance of a story | The key exists. The text names `{plan_file}`, which is a result file there |
| Result file | `plan-*.md` or `*-result.md` with `followup_review_recommended`, `deferred:` and `Blocking condition:` | `<slug>-result.md` with `blocked_reason`, and a JSON block at the end. The three fields do not exist |
| `deferred-work-sweep` | Calls the skill by name and reads that file, sections 3.2 and 4.1 | The largest part: the name of the file, its status and how new ledger entries reach the sweep |
| Documents | `AGENT-WORKFLOW.md` (*Must-discharge lines*, *Story acceptance*), `story-acceptance.md` rule 5, `agent-browser-checks.md` rule 2 | The new name and the new file |

**Order:** first the override file, then one low-risk story as a trial with the same lenses, then the sweep, and last the removal of the old override. `bmad-build` has the same problem. The ledger holds this work.

## Environment improvements

Ranked by the order of the skill. "Applied" means applied in the pull request of this retrospective.

| # | Improvement | Source | Result |
| --- | --- | --- | --- |
| 1 | `craft-board-choices.test.ts`: every choice of the filters against a second reading | Lesson 1, N1 | Applied |
| 2 | Rule 6 also binds a display rule that a review or a fix writes, and a finding "rejected as rare" needs its count | Lessons 1 and 2, F3 | Applied |
| 3 | Rule 7: the question *Each claim*, and one line that says it was done | Lesson 2, F4 to F7 | Applied |
| 4 | `agent-browser-checks.md` rule 8: two filters together, and a second walk after a fix that changes the view | F1, F2 | Applied |
| 5 | Story 3.3: read the Craft tab after the pass | *Still open* | Applied as a note |
| 6 | Ledger: the check of the owner, and the change to `bmad-agent-dev` | *Still open*, lesson 4 | Applied, two entries |
| 7 | Prune: nothing removed from `AGENTS.md` | The builder of 7.2 used scripts in place of the Serena tools for most edits. That is one case, and it caused no defect | None |

## Optional code follow-ups

- If the web worker neither answers nor fails, `Calculating the chances…` stays for ever, and the stash strip has the same limit. The reviewer saw it only when the browser tool blocked the worker.

## Verdict

Rejected, for the formal reason at the top. When the owner completes UJ-18, or accepts the epic without it, the verdict is accepted with open items: the rest of *Still open*.

## Owner questions

1. Will you do UJ-18: open the Craft tab on the published page, choose a pair, open its `Search ↗`, and check that the jewels fit? Recommended: with Emerald now, and with Ruby and Sapphire after the price pass. Please also open one link in a private window without a login.
2. Do you confirm the words and rules of the tab? The main ones: a rough price counts as a hit and the chance then has a mark, a chosen Archetype does not change a chance, and a type without rows stays only while a missing price can help. Recommended: read the page with full prices first.
3. Can you test on the trade site if a search can ask for magic jewels with exactly one modifier? The ledger names two filters to try. Without it, the chance of a single modifier and its search do not describe the same jewels.
4. Do you know a source for the odds of a jewel craft (GM-87)? All chances on the tab assume that they are equal.
5. When should the change to `bmad-agent-dev` happen? Recommended: after this initiative, with one small story as a trial.

## Assumptions

The owner has not decided any of these.

- The skill lets a headless run propose only. The task of the coordinator approves small, clear fixes, so they followed in the same pull request.
- That task also covers the edits of `AGENT-WORKFLOW.md`, `agent-browser-checks.md` and the note in story 3.3. No requirement, business rule or word on the page changed.
- A step of the owner that has not happened counts as an unmet criterion, as in the retrospectives of E05 and E06.
- "Found before the build" in lesson 2 is a judgement from the evidence of each finding. Nobody repeated the work.
- No GitHub issue was created for the new ledger entries.
