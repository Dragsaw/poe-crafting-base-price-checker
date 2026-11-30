# Deferred work

Each entry names work carved out of a spec. Append new entries. Do not rewrite other entries. Remove an entry in the last commit of the branch that lands its work, or in a commit that names the decision to cancel it. `pnpm deferred:issues` opens one GitHub issue for each entry, and the `deferred-work-sweep` skill keeps its run state in that issue, not here. An entry can carry a `retry_when:` line as a precondition: the sweep skips the entry until the condition is true. A `retry_when` is absent or one of the three forms that the sweep can test, never a future planning event (epic 4 retro L2). `tools/deferred-issues/ledger-rules.test.ts` checks each entry.

<!--
    Entry format, read by `pnpm deferred:issues` and `deferred-work-sweep` (tools/deferred-issues/ledger.ts).
    The parser does not skip HTML comments. Every line in here is indented, so none counts as an entry.
    A real entry sits at column 0 under a heading, with a blank line after it, like this (indent removed):

    ## Deferred from: <where it came from> (YYYY-MM-DD)

    - source_spec: `docs/stories/spec-example.md`
      summary: One line, or wrapped lines, saying what work is owed. The issue title is this text cut to 70 characters.
      evidence: Where to look and why it is true: file paths, line numbers, the review finding.
      retry_when: Optional. Story 3.7 is done in sprint-status.yaml

    Rules:
    - The bullet starts with `- source_spec:` at column 0. Every other field is indented by exactly two spaces.
    - `source_spec`, `summary` and `evidence` are required. An entry missing one of them is a note and is skipped.
    - `retry_when` is optional. When present, it is one of the forms the sweep can check: `Story <n.n> is done in
      sprint-status.yaml` (a story that sprint-status.yaml lists), `master has moved past <sha>`, or
      `never — needs a human`. Never tie an entry to a future planning event (epic 4 retro L2).
    - A field may wrap onto lines indented by two or more spaces. A blank line, a heading or a new bullet ends the entry.
    - Do not write an id. The id is `dw-` plus a hash of source_spec and summary, so editing either field
      makes a new entry and a new issue.
-->


## Deferred from: spec-retro-4-2 review (2026-10-10)


## Deferred from: epic 6 retro (2026-11-01)

## Deferred from: spec-7-1 (2026-11-14)

## Deferred from: spec-7-3 review (2026-11-15)


## Deferred from: spec-7-4 (2026-11-15)

## Deferred from: spec-epic-7-retro-item-2 (2026-11-15)


## Deferred from: plan-gh-201-eslint-test-cold-load (2026-11-29)

- source_spec: `docs/stories/plan-gh-201-eslint-test-cold-load.md`
  summary: Find why loopback requests in `packages/sync/src/shell-fetch.test.ts` stall for seconds, and make the file pass reliably while two `pnpm check` runs share the machine.
  evidence: On 2026-11-29 (Windows 11, 12 logical cores, `be54e41`), one of four `pnpm check` runs made in pairs across two worktrees failed "rejects with a TimeoutError that yields when the server sends headers and never ends the body" (5,965 ms) and "uses REQUEST_TIMEOUT_MS when called with no options" (5,030 ms) on the 5 s default timeout. Vitest's own timer fired on time, so the worker's event loop ran, yet a 100 ms `AbortSignal.timeout` did not reject and a plain loopback GET did not complete. The slowness predates `be54e41`: on `c840066` the file's first test, "round-trips the method, headers and body, …", took 4,152 ms in a concurrent pair and 4,476 ms in a solo run on `be54e41`. The cause is unknown, so a longer timeout is not yet justified.

## Deferred from: plan-deferred-guard-against-crlf-in-edited-files (2026-11-30)

## Deferred from: plan-deferred-keep-league-eyebrow-whole-at-1063px (2026-11-30)

## Deferred from: plan-deferred-make-stop-listeners-test-deterministic (2026-11-30)


## Deferred from: crafted EV investigation (2026-11-30)

- source_spec: `docs/reviews/investigations/crafted-ev-2026-11-30/crafted-ev-2026-11-30.md`
  summary: Decide whether Craft Cost may assume a player who augments only when the transmute result makes the augment worth its price, instead of charging the whole recipe on every attempt (FR-1, FR-26, AD-17).
  evidence: Finding F1. `docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md:101` and AD-17 charge transmute plus augment on every attempt. The perfect augment is 0.228 of the 0.2462 div recipe. With the per-first-draw stop rule EV_opt = Σ P(m)·max(0, V(m) − augment) − transmute, Talismans perfect L82 goes from −0.1103 to +0.1067, Sceptres perfect L79 from −0.0372 to +0.1766, Wands perfect L79 from −0.1222 to +0.0635. 11 of 36 negative rows at L82 and 17 of 56 at L79 become positive. This changes a PRD business rule, so the owner must decide.
  retry_when: never — needs a human

- source_spec: `docs/reviews/investigations/crafted-ev-2026-11-30/crafted-ev-2026-11-30.md`
  summary: Decide how to value a crafted attempt that lands one chase modifier beside an untracked affix, which the EV counts as 0 today (Risk R-2, FR-34).
  evidence: Finding F2. A crafted entry must name both affixes (`prd.md:83`), so a near miss has no price. P(near miss) is 10.4% (Sceptres perfect L79), 7.7% (Talismans perfect L82) and 12.5% (Wands perfect L79). A near-miss sale price of 0.36, 1.43 and 0.98 div would bring each row to EV 0. The dataset holds no price for such an item. Resale value as a crafting base is also not counted.
  retry_when: never — needs a human

- source_spec: `docs/reviews/investigations/crafted-ev-2026-11-30/crafted-ev-2026-11-30.md`
  summary: Confirm the minimum modifier level of the Greater Orbs of Transmutation and Augmentation, and correct `data/recipes.json` greater `modifierLevelMin` (44 today) if the game says 55.
  evidence: Finding F3. `data/recipes.json:10` has 44, added in `e7a10ec` with dummy orb rates and no cited source. poe2wiki (Greater Orb of Augmentation) and a mobalytics guide give 55, but both were read only through a web search summary: a bot wall blocked the wiki. With 55, greater EVs rise 2-4x (Wands greater L82 0.0688 to 0.1690), and negative greater rows at L82 go from 10 to 2. Perfect rows do not change.
  retry_when: never — needs a human
