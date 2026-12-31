---
epic: epic-lazy-rare-jewels-web
date: 2026-12-31
verdict: rejected
criteria: declared
headless: true
---

# Retrospective: lazy-loaded Rare Jewels web mode and Pages delivery (E05)

**The verdict is formal.** All four stories are built, and no defect of the page is open. One *Done when* line is an owner step that needs live prices (story 3.3), and nobody has decided to accept the epic without it. The skill then allows only `rejected`. Owner question 1 asks for that decision.

## Epic summary

| Story | Status | PR | First review | Independent review |
| --- | --- | --- | --- | --- |
| 5.1 Files, address and frame | built | #313 | 23 findings, 4 medium | its report was not read here |
| 5.2 Leaderboard and Synergy | built | #324 | 39 findings, 16 medium | 13 findings. 23 of 75 breaks passed the tests |
| 5.4 Frozen label | built | #327 | 29 findings, 1 medium | 6 findings. 11 of 27 breaks passed, 9 of them matter |
| Readability of 5.2 | merged | #330 | not counted here | 15 findings. 13 of 14 breaks passed. The other one was a control |
| 5.3 Jackpots and final check | built | #331 | 36 findings, 5 medium | 6 findings. 18 breaks passed |

- `pending_tickets`: none. All four rows are `built`, and `bmad-agent-po` closes the epic.
- Sources: the epic, stories and result files, the five PRs and their 15 CI runs (all green), the four review reports of #324, #327, #330 and #331 with their break logs, the merged code, `EXPERIENCE.md`, `DESIGN.md`, `ops/pi/README.md`, and the retrospectives of E01, E02 and E04. No session transcript was read.

### Criteria check

| *Done when* | Result on 2026-12-31 |
| --- | --- |
| The browser check completes UJ-11 to UJ-13 and finds no change in Crafting Bases | Holds. Records in the result file of story 5.3, repeated by the reviewer of #331 |
| The plain address loads no rare-jewels code or data | Holds. `crafting-bases-bundle.test.ts` and `lazy-mode.test.tsx` |
| Frozen label, and its end at the first new price | Holds. `frozen-prices.test.tsx` |
| Owner step after stories 5.3 and 3.3: UJ-11 to UJ-13 on the published page, and the time of OKR-3 | **Open.** No rare-jewel price is published yet |

## Lessons

### 1. Rule 4 names the breaks of a calculation, not those of a page

The five kinds of rule 4 reached `master` at 11:36. Story 5.1 was merged and story 5.2 was built by then. So only #327, #330 and #331 test the present rule, and the first commit of each branch already contained it.

I sorted the breaks that passed in these three. The sorting is my judgement:

| | Kind that rule 4 names | Kind that it does not name |
| --- | --- | --- |
| #327, 9 breaks that matter | 5: four read the date or the league from another field, and one entry is absent from the dataset | 4: two on a page at item level 79, whose list was empty in the test data, rates without a price, and a first price on few listings |
| #330, 13 breaks | 7: first row only, single modifiers left out, a value of 0, a bound | 6: search words lost after a tick or a filter change, a wrong sign, a cut name, the order of a list, a label |
| #331, 18 breaks | 4: the league of the other file, 0.498 for 0.5, a small threshold, the first of two hits | 14: see below |

The 14 of #331: a control that cannot be turned off or shows no tick, a list or control in the wrong view, one click that opens or closes every row, no mark when *all* prices are rough, a filter kept by an empty state, a rule missing on the one special triple, `0.00` for a tiny figure, and two sizes.

In all, 16 of the 40 are of a named kind and 24 are not. The 16 passed mostly because the test data hid them: equal dates, one league in both files, one row, one hit.

There is one more cause. The ticket of story 5.3 had a list *Breaks to try* that was written before the code. The builder made all of them and some more, and each one failed a test. That list says what its author thought of. The builder of #330 made 34 breaks, and the reviewer then found 13 new ones. So a longer list by the same person does not help.

**Change:** rule 4 has five kinds for a page now, says that a ticket's list is only a start, and asks that an agent that did not write the code names the breaks before the PR. This costs one short agent run. The two rounds after each review cost more. A mutation tool was not chosen: it needs hours on this computer and reports many breaks that no player can see.

### 2. Half of the player's complaints could be counted before the build

| Complaint of a reviewer | Visible before the build? |
| --- | --- |
| 71 of 105 names start with `#% increased` | Yes. The names are in the committed files |
| A list of 105 choices with no search | Yes. A count |
| Three modifiers always empty Synergy, and the text blames the threshold | Yes. A jewel has three modifiers, and Synergy compares one or two |
| `lift` and `coherence` have no explanation | Yes. Both words are in the strings of the ticket |
| The scarce control changes only a number under the edge of the screen | Mostly. The PRD puts scarce rows after the full ones, and the list shows 20 |
| The search does not find the words of the game | No. The search came with #330, and only its use shows it |
| `any` under the search field removes hidden choices | No. As above |

**Change:** rule 7 of the *Review brief* asks the author of a page ticket five questions with the real data. `bmad-agent-po` points to it. The browser check list now also has a walk as a player before the review, for what only use shows.

### 3. Two equal revisions merge without a word

Stories 5.2 and 5.4 both took revision 47 of `EXPERIENCE.md`, and #327 and #330 both took revision 33 of `DESIGN.md`. A person or a reviewer saw it each time, so `master` never held a number twice. Nothing else would have shown it: both branches write the same line, and git takes equal lines as one change. The pinned tests agree too, because they change in the same way.

**Change:** the revision line now has a reason, `revision: 51 # PR #331, Jackpots`, and the test pins the whole line. Two parallel revisions then differ, and git reports a conflict. A trial merge showed both results: silent without the reason, a conflict with it. The memlog cannot do this job, because some revisions have no entry there.

The same merges also moved the last line of a ledger entry (five findings in the review of story 5.2). `ledger-rules.test.ts` accepts an entry with no `retry_when`, so it stayed green. The review found it, and nothing changes here.

### 4. The clock fault was wider than its record

`frozen-prices.test.tsx` reads one page twice with the real clock. The ages on the page change at 10:05:26, 14:34:18 and 22:01:46 UTC. A clock that was moved over the second or third moment between the two readings failed six of the 24 tests, not one. `Date` now stands still in this file.

### 5. An independent reader still finds what the builder cannot

No review found a wrong price, order or link on the page. Each one found missing tests, and each found points of use. The first reviews of the builders found real defects too, for example the lost height of the lines in story 5.3. Both rounds are worth their cost for a page.

## Story 3.3 against the merged work

The ticket was last changed at 11:09, before #314, #319, #322, #325, #326, #328 and #329 merged and before the page was complete.

| Place in the ticket | Now | Result |
| --- | --- | --- |
| "The entry is in `deferred-work.md` (story 3.2)", for the lost pause of a `429` | #314 landed it, and the entry is gone | Corrected |
| "A refused cookie starts a hold-off of 24 h" | It also stops pricing for up to 6 h. A first Cloudflare challenge pauses for up to 6 h and starts no hold-off (AD-30) | Corrected |
| "During a hold-off no search uses the cookie, also after a rotation" | *Use a new cookie at once* in the runbook ends the hold-off | Corrected |
| *Frozen files*: no commit after the switch | Step 5 of that procedure commits the `sync-progress.json` of the other profile | Note added. Owner question 2 |
| The same row, read after step 8 | After the switch back, the crafting-base files change again by design | Corrected: the row ends at the switch back |
| OQ-49 is open | GM-71 has 600 searches in 21,600 s with a login, measured on the host on 2026-12-31 | Note added. The story still confirms it |
| Complete key = searched in the active league | Still right. But such a key can have items and no readable price (#326). OKR-2 counts only `priced` | Note added: list these apart |
| Step 1, the `mirror` rate | The switch procedure of the runbook has the same check | Same. No change |
| Step 2, *Pause syncing* | The runbook loop does not wait for a tick that is `deactivating` (ledger) | Check added |
| Nothing about the page | The page shows state 53, 54 or 55, and Jackpots can show state 63 | Check added at the first tick |
| Nothing about the time for OKR-3 | Every rare-jewel price is rough three days after the switch back | Note added, as a recommendation. Owner question 5 |
| Lift and rough marks: "Story 5.3 holds the question" | It is an entry in `deferred-work.md` | Corrected |

One error was in the runbook and not in the ticket. It said that 3,900 tracked entries take 64 h. Sync never prices a pruned entry. The active ones are 2,982 (rare jewels, about 49 h) and 1,237 (crafting bases, about 20 h). Corrected.

## What must be done first

The ledger cannot hold these dates, because a `retry_when` never names a future event. The choice is mine, not the owner's.

**Before the first published rare-jewel prices**

| Entry | Why |
| --- | --- |
| *Let a live login also end an ended hold-off in the progress file of the other profile* | It needs a profile switch, and the first pass starts with one. One challenge can then cost 24 h at half pace, and OKR-1 has a margin of 26 h. **Done** in PR #333: an ended hold-off counts for nothing (AD-30) |
| *Decide if the PRD must state when a Synergy figure counts as rough* | It should be settled before the player relies on the marks |
| The two `[NOTE FOR UX]` entries of stories 5.2 and 5.3 | Should. The words are defaults that nobody confirmed |

**Before the next league change**

| Entry | Why |
| --- | --- |
| `[HIGH]` *Keep the old prices until a real new price replaces them* | Must. Sync removes old prices one by one under a label that says they stay |
| *Show the `league-mismatch` record … in Problems* | Should. A wrong league name stops sync, and the Problems column says nothing |
| *Choose words for `league-mismatch` and `never-synced`* | Should. After the change, the first new price puts these words on every other row |
| *Decide if the Crafting Bases ranking must read an old `no-listings` …* | Should. An old empty search reads as empty in the new league |

## Environment improvements

Ranked by the order of the skill. "Applied" means applied in the pull request of this retrospective.

| # | Improvement | Source | Result |
| --- | --- | --- | --- |
| 1 | A fixed `Date` in `frozen-prices.test.tsx` | Lesson 4 | Applied |
| 2 | A reason on the revision line, in the pins and in *Parallel worktrees* | Lesson 3 | Applied |
| 3 | Rule 4: five kinds for a page, a second reader, a ticket's list is a start | Lesson 1 | Applied. Only the next page story can prove it |
| 4 | Rule 7: read a page ticket as a player, with a pointer for `bmad-agent-po` | Lesson 2 | Applied |
| 5 | A walk as a player: rule 8 of `agent-browser-checks.md`, with a pointer in rule 7 of the brief | Lesson 2 | Applied |
| 6 | Corrections and notes in story 3.3 | The table above | Applied. No requirement changed |
| 7 | The pass times in `ops/pi/README.md` | The section above | Applied |
| 8 | Ledger: three entries about one string joined, the shared row code joined, the clock entry removed | `deferred-work.md` | Applied |
| 9 | Prune: nothing removed from `AGENTS.md` | No line of it caused friction in this epic | None |

## Optional code follow-ups

- None beyond the ledger.

## Verdict

Rejected, for the formal reason at the top. When the owner completes the last step, or accepts the epic without it, the verdict is accepted with open items: the entries of *What must be done first*.

## Owner questions

1. Do you accept E05 now, with the timed check of OKR-3 as a step after story 3.3? Recommended: yes. Nothing else in the epic waits for it.
2. May the end of a login hold-off commit the frozen `data/sync-progress.json` during the live pass (INV-13)? It removes two times and no price. Recommended: yes, and the record of story 3.3 names the commit.
3. Must the two sync entries (*a live login also ends …*, *keep the old prices …*) be built now? Recommended: the first before the switch to rare jewels (done in PR #333), the second before the next league.
4. Do you confirm the default words of the page, which `EXPERIENCE.md` marks as provisional? Recommended: look at the page with the first real prices, then decide all of them at once.
5. Will you do the timed check of OKR-3 before the host goes back to crafting bases, or within three days after it? Later, every price carries the rough mark. Recommended: yes. It is no gate of story 3.3.

## Assumptions

The owner has not decided any of these.

- The skill lets a headless run propose only. The task of the coordinator approves small, clear fixes, so they followed as a second step in the same pull request.
- That task also covers the edits of `AGENT-WORKFLOW.md` (architect) and of the revision lines of `EXPERIENCE.md` and `DESIGN.md` (UX). No other text of the two UX documents changed, so their numbers stay.
- An owner step that cannot happen yet counts as an unmet criterion. The other reading, "not due yet", gives accepted with open items.
- The second reader of rule 4 is one agent for each page story of medium or high risk.
- The coordinator allowed the ledger to be joined. New text makes new ids. No GitHub issue exists yet for the changed entries, because the newest issue is #280.
- Two steps that this retrospective wrote could not run here: the check of `systemctl is-active` in story 3.3, and the page at the first tick. Both need the host.
- The times for a pass use the 61 searches per hour that the runbook calls the practice.
