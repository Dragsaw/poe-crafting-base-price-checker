---
epic: epic-stash-search
date: 2027-01-01
verdict: rejected
criteria: declared
headless: true
---

# Retrospective: stash search for valuable jewels (E06)

**The verdict is formal.** Both stories are built and merged, and no defect is open. The epic asks that the player completes UJ-17 in the game. That has not happened, and nobody has decided to accept the epic without it. The skill then allows only `rejected`. Owner question 1 asks for the paste or the decision.

## Epic summary

| Story | Status | PR | First review | Independent review |
| --- | --- | --- | --- | --- |
| 6.1 Search texts in `core` | built | #338 | 38 findings, 14 medium | 13 findings fixed, 13 rejected |
| 6.2 Six copy buttons | built | #339 | 44 findings, 11 medium | 14 findings and 4 decisions. All fixed, and a recheck closed them |

- `pending_tickets`: none. Both rows are `built`, and `bmad-agent-po` closes the epic.
- Sources: the epic, both stories and result files, both PRs and their three CI runs (all green), the review and the recheck of #339, the merged code, and the retrospectives of E01 and E05. No session transcript was read.
- The deploy of each merge commit succeeded.

### Criteria check

| *Done when* | Result on 2027-01-01 |
| --- | --- |
| Each Jackpot text finds every triple that it claims, on rebuilt item texts | Holds. `stash-search.data.test.ts` |
| The player completes UJ-17 in the game | **Open.** Owner step |
| Crafting Bases loads no new code or data | Holds. `crafting-bases-bundle.test.ts`, and the browser check of the reviewer |

### Still open

| Point | Where it is recorded |
| --- | --- |
| The paste in the game (UJ-17) | Epic, *Done when*. Story 6.2, *Verification* |
| GM-84: merchant tab and inventory | `game-mechanics.md`, unconfirmed. The page claims nothing about them |
| Real copied rare jewels as test data | `deferred-work.md`, story 6.1 |
| The owner's view of the page words | `EXPERIENCE.md`, and a ledger entry since this retrospective |
| Ruby and Sapphire searches with full prices. The pass runs until about 2 January, evening | A note in story 3.3 since this retrospective |

## Lessons

### 1. No proof that the second reader helped: three guards still had no test

The E05 retrospective changed rule 4 of the *Review brief*: five kinds of break for a page, and an agent that did not write the code names the breaks. Story 6.2 followed both. That agent named 23 of the 31 breaks. Each one failed a test, and none of them was one of the three below. The record does not say whether a test was added because of them. The reviewer then made four new breaks, and three passed.

The counts do not show whether this is better than E05 either. The reviewer of #331 reported 18 breaks that passed, but the reviewer of #339 tried only four. What can be read is why each of the three was missed:

| Guard | Why no test failed |
| --- | --- |
| F3: the league comes from the config, not from the price file | Rule 4 names this kind. The test files gave both the same league, so the break could not show |
| F6: the pointer listeners stand on the span, not on the button | A comment beside the code gives the reason. Nobody undid it |
| F11: only the worker holds the jewel pool | The same. The test also accepted a chunk for its name or for its content, so the name alone was enough |

**Changes:**

- `openMode` now always gives the price file another league than the config. Each test of the mode that opens the page through it has two leagues without an extra step. Two breaks, each run alone: the wrong league in the stash searches fails one test, and the wrong league in the three views fails many.
- Rule 4 has one more kind: undo what each new comment of the type "only" or "because" explains. Story 6.2 had about a dozen of them, and F6 and F11 were two. It costs no extra agent.

Only the next page story can prove the second change. A mutation tool is still not worth its hours on this computer.

### 2. The pull request gate read fewer files than the deploy gate

F2 was one case of a wider hole. `test.yml` skips `pnpm check` when no changed file matches its list, and the job is then green. `deploy.yml` runs the same check on each push. The fix in #339 added the JSON files of `packages/`. Tests also read style sheets, `index.html`, copied items, the JSON files in `fixtures/` and some documents, `EXPERIENCE.md` among them. A pull request with only one of those skipped the gate. The pre-push hook was then the one guard.

**Change:** the list covers these files, and `pi-tick-ci-filter.test.ts` holds one example of each. Each of the ten new globs was removed once, and a test failed each time.

`master` has no branch protection, so a red check does not block a merge. Owner question 4.

### 3. `jewel-pools.json`: keep it now, and make it in the build later

A check before the merge exists already. `pnpm check` compares the file with the data in the pre-push hook and in the pull request, and its message names the command. #339 and lesson 2 closed the ways around it. An unattended sync cannot cause the failure, because it commits none of the four inputs.

| Way | Removes | Leaves | Cost |
| --- | --- | --- | --- |
| Keep the file and the check | Nothing more | One manual command after a data change | None |
| Make the pools in the build | The command, the tool and the old file | A missing affix name or text still stops a deploy | A plugin that also serves `pnpm dev` and Vitest, a change of AD-53 and of `vite.config.ts` |

**Recommendation:** the build is the simpler end state. It is not small and not urgent, because the inputs change only by hand. The ledger holds it for the architect.

### 4. GM-67 can have an exception, and the page text is right

Potent Liquid Contempt adds `+1 Suffix Modifier allowed` or `+1 Prefix Modifier allowed` to a rare Ruby, Emerald or Sapphire (poe2db item page; the trade catalogue lists both). So "at most two prefixes and two suffixes" can have an exception. GM-86 holds the item text. The full jewel stays **unconfirmed** there, and GM-67 points to it.

`No jewel can have all of these.` shows from the fifth chosen modifier on. The added modifier takes a slot itself, and the page does not offer it as a choice. At most four others fit, so the text stays. Guides use different words for the result: [poe2budget](https://poe2budget.com/guides/poe2-crafting-time-lost-jewels) counts five with the added one, for Time-Lost jewels, and says that nobody verified it in the game. [insanebuild](https://insanebuild.gg/blog/path-of-exile-2/poe-2-crafting-changes-1-0) says that the jewel with five modifiers is gone since 1.0. Neither gives five free ones. The patch notes of GGG could not be read here.

If the item works as its text says, such a jewel can hold three prefixes or three suffixes. Rare Jewels prices no such triple. That is a question of scope: owner question 3.

### 5. Measuring in the game first saved a redesign

The owner tested five texts before the build. The result dropped the exact type line (GM-85) and proved ten groups and 250 characters (GM-74, GM-77). The form of the texts did not change in either review after that.

## Environment improvements

"Applied" means applied in the pull request of this retrospective.

| # | Improvement | Source | Result |
| --- | --- | --- | --- |
| 1 | Two leagues in the page test data by default | F3 | Applied |
| 2 | The pull request gate runs for each kind of file that a test reads | F2 | Applied |
| 3 | Rule 4: undo the reason in each new comment | F6, F11 | Applied |
| 4 | GM-86, and a pointer to it in GM-67 | Lesson 4 | Applied |
| 5 | Ledger: the words of the strip, the pools in the build, jewels with a 3+1 split | Lessons 3 and 4, story 6.2 | Applied, three entries |
| 6 | Story 3.3: read the six searches after the pass | *Still open* | Applied as a note |
| 7 | Prune: nothing removed from `AGENTS.md` | No line of it caused friction in this epic | None |

## Optional code follow-ups

- None beyond the ledger.

## Verdict

Rejected, for the formal reason at the top. When the owner completes UJ-17, or accepts the epic without it, the verdict is accepted with open items.

## Owner questions

1. Will you paste the searches in the game (UJ-17), or do you accept E06 without it? Recommended: paste the three that are ready today. Text 1 of the test guide, pasted in a merchant tab and in the inventory, also answers GM-84.
2. Do you confirm the words of the strip? Recommended: look at them on the live page during that paste.
3. Have you seen a rare Ruby, Emerald or Sapphire with three prefixes or three suffixes since 1.0 (GM-86)? If yes, must Rare Jewels cover them? Recommended: not before you know that they are common.
4. Should `master` refuse a merge with a red check? Recommended: yes, with an exception for the sync host, which pushes directly.
5. Can you copy a few rare jewels from the game (Ctrl+Alt+C) into a text file? They replace the guessed tag words, name and price notes in the tests.

## Assumptions

The owner has not decided any of these.

- The skill lets a headless run propose only. The task of the coordinator approves small, clear fixes, so they followed in the same pull request.
- That task also covers the edits of `AGENT-WORKFLOW.md`, `game-mechanics.md` and the note in story 3.3. No requirement changed.
- An owner step that has not happened counts as an unmet criterion, as in the retrospective of E05.
- The item text on poe2db is enough to record GM-86. The full jewel with five modifiers stays marked as unconfirmed.
- No GitHub issue was created for the new ledger entries.
