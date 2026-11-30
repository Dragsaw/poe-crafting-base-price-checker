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

- source_spec: `docs/stories/spec-7-4-the-item-level-toggle.md`
  summary: Add a web test that clicks the level toggle during the cold load (state 22) and checks that the choice is stored and ranks the first ready render.
  evidence: `pendingControls` in `packages/web/src/frame/header-controls.tsx` renders a live `LevelToggle` while pending. The cold-load test in `packages/web/src/App/header-bar.test.tsx` only finds `[data-level-toggle]`, and every test in `packages/web/src/level/level-toggle.test.tsx` clicks after `ready()`. A no-op `onLevelChange` in `renderPending` (`packages/web/src/App.tsx`) would pass every test. Found by the verification-gap layer of the spec-7-4 review.

## Deferred from: spec-epic-7-retro-item-2 (2026-11-15)

- source_spec: `docs/stories/spec-epic-7-retro-item-2-inexact-midpoint-step.md`
  summary: Make `tools/dev-stop/stop-listeners.test.ts` deterministic: one `pnpm check` run failed it on a control character in the live process-list JSON.
  evidence: On 2026-11-15 one full `pnpm check` on Windows failed two tests in that file, "snapshot > reads this process as the listener of a real port, then no listener once it closes" and "snapshot with an unreadable listener list > throws instead of passing a non-PID listener on", with `SyntaxError: Bad control character in string literal in JSON at position 94651 (line 1 column 94652)`. The second test expected `/unexpected listener query result/`. The file passed twice when run alone, and the next full `pnpm check` passed. The done gate therefore holds a nondeterministic failure that depends on the machine's live process state. The JSON comes from PowerShell `ConvertTo-Json` output parsed with `JSON.parse` (`tools/dev-stop/development-stop.ts:186-187`, or the snapshot path the test exercises). Done when the test no longer reads unescaped process text, or the parser tolerates it, and a test feeds it a control character.

## Deferred from: plan-gh-201-eslint-test-cold-load (2026-11-29)

- source_spec: `docs/stories/plan-gh-201-eslint-test-cold-load.md`
  summary: Find why loopback requests in `packages/sync/src/shell-fetch.test.ts` stall for seconds, and make the file pass reliably while two `pnpm check` runs share the machine.
  evidence: On 2026-11-29 (Windows 11, 12 logical cores, `be54e41`), one of four `pnpm check` runs made in pairs across two worktrees failed "rejects with a TimeoutError that yields when the server sends headers and never ends the body" (5,965 ms) and "uses REQUEST_TIMEOUT_MS when called with no options" (5,030 ms) on the 5 s default timeout. Vitest's own timer fired on time, so the worker's event loop ran, yet a 100 ms `AbortSignal.timeout` did not reject and a plain loopback GET did not complete. The slowness predates `be54e41`: on `c840066` the file's first test, "round-trips the method, headers and body, …", took 4,152 ms in a concurrent pair and 4,476 ms in a solo run on `be54e41`. The cause is unknown, so a longer timeout is not yet justified.

## Deferred from: plan-deferred-guard-against-crlf-in-edited-files (2026-11-30)

- source_spec: `docs/stories/plan-deferred-guard-against-crlf-in-edited-files.md`
  summary: Extend the lint-on-edit crlf check to edited files outside the .ts/.tsx/.css selection (Markdown, JSON, YAML, JS), without changing which files lint and depcruise see.
  evidence: The crlf check in tools/lint-on-edit/lint-on-edit.ts runs on the files the hook already selects (LINTED_FILE: .ts, .tsx, .css). Serena replace_content writes CRLF on Windows to any file type despite .gitattributes eol=lf (BH10 of docs/stories/archive/spec-retro-4-2-state-23-verdict-and-recipeless-order.md). Done when the crlf check gets its own file selection that covers every text file .gitattributes normalises to LF, lint and depcruise keep their selection, and a unit test covers a non-TypeScript file with a carriage return.

## Deferred from: plan-deferred-keep-league-eyebrow-whole-at-1063px (2026-11-30)

- source_spec: `docs/stories/plan-deferred-keep-league-eyebrow-whole-at-1063px.md`
  summary: Decide whether the header may move at ready when the league eyebrow is not as wide as the 111px budget eyebrow (EXPERIENCE.md state 22 against DESIGN.md *The header's width budget*).
  evidence: In the cold load the brand block reserves the budget eyebrow (HEADER_EYEBROW_BUDGET_WIDTH, 111px) because the league is unknown. At ready its flex base becomes the real eyebrow. For Forbidden Rites nothing moves. For a league narrower or wider than 111px, and only on a frame short of width, the slider width changes at ready and the recipe, level and threshold label move by the difference (at most 51px). State 22 says the page never jumps; the width budget makes the slider depend on the eyebrow, which is known only at ready. A UX owner decides which document gives way.
