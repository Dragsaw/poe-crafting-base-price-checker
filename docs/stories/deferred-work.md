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

- source_spec: `docs/stories/epic-6-retro-2026-11-01.md`
  summary: ADV-13: write the active-recipe narrowing once, so the pick-up filter and the ranked list cannot judge a recipe's rows differently.
  evidence: `classValuesOf` in `packages/core/src/pick-up/pick-up.ts` keeps crafted `ordering` rows with `row.recipeId === recipeId` (and drops `ev === null`). `forRecipe` in `packages/web/src/list/active-ranking.ts` narrows `ordering` (raw rows kept), `unpricedCrafted`, `unrankable` (recipe-less items kept) and `uncostableRecipes` with its own `recipeId === id` tests. If the two drift, the filter and the list give two judgements, which FR-35 forbids (`docs/reviews/review-epic-6-diff.md` ADV-13). Done when one exported `core` predicate serves both callers, and a test shows the filter's classes for a recipe equal the crafted classes `forRecipe` keeps for it.

- source_spec: `docs/stories/epic-6-retro-2026-11-01.md`
  summary: VG-2: test that the pick-up filter download never calls the File System Access API.
  evidence: `saveFilter` in `packages/web/src/pick-up-filter/PickUpFilter.tsx` saves through a Blob behind `<a download>` (AD-15, AD-24). jsdom defines no `showSaveFilePicker`, so a feature-detected picker branch would pass every test. Guard: stub `showSaveFilePicker` as a spy, download, and assert no call while the Blob download still happens (`docs/reviews/review-epic-6-diff.md` VG-2).

## Deferred from: spec-7-1 (2026-11-14)

- source_spec: `docs/stories/spec-7-1-the-recipe-floor-per-modifier-after-the-level-scope.md`
  summary: Adopt the FR-4 and Copy Deck words for the pair failures `pool empty` and `augment exhausted` in `core` and `web`, with the recipe-scoped note of state 15c.
  evidence: PRD rev 41 FR-4 names the two causes and says a cause under one Craft Recipe reads differently from a class-wide one. `EXPERIENCE.md` rev 36 Copy Deck adds the reasons and the notes of states 15b (`ranks once the weights file gives each slot a mod that rolls`) and 15c (`with <recipe> orbs at ilvl <level> only · may rank under another recipe`). `APPENDIX_NOTES` in `packages/web/src/list/UnrankableAppendix.tsx` has no note for either reason and prints a row with `recipeId` the same as a class-wide one. The comments on `UnrankableReason` in `packages/core/src/rank.ts` and on `APPENDIX_NOTES` still say FR-4 names no words for them. Done when a class-wide `pool empty` row prints the state-15b note, a row with `recipeId` (`pool empty` or `augment exhausted`) prints the state-15c note with the active recipe word and Crafting Item Level, the state-16 note still follows, the two comments cite FR-4 and the Copy Deck, and web tests cover all three cases.

## Deferred from: spec-7-3 review (2026-11-15)

- source_spec: `docs/stories/spec-7-3-regenerate-tracked-json-for-t1-and-t2.md`
  summary: Add an end-to-end test that spawns `pnpm tracked:regenerate` against a temp copy of the data and checks the fixed point, the output format and the schema-failure exit.
  evidence: `regenerate.test.ts` imports only `regenerateEntries` and `isTrackedFile`. `main` in `.claude/skills/tracked-json/scripts/regenerate.ts` (the schema guard, `JSON.stringify(file, undefined, 2) + '\n'`, exit code) has no test. `lookup.end-to-end.test.ts` spawns its CLI with `execFile`. The script writes a fixed `data/tracked.json` path, so the test first needs an injectable path or a temp root. Found by the verification-gap layer of the spec-7-3 review.

## Deferred from: spec-7-4 (2026-11-15)

- source_spec: `docs/stories/spec-7-4-the-item-level-toggle.md`
  summary: Keep the league eyebrow whole at the 1063px target: let the threshold slider shrink from 75px to a 24px floor after the title cuts, as DESIGN.md rev 25 orders.
  evidence: DESIGN.md rev 25 `header-bar.layout`, `threshold-control.slider` and *The header's width budget* order the give-way: the title cuts with an ellipsis, then the slider shrinks only as far as the full eyebrow needs, down to 24px, then the eyebrow cuts. EXPERIENCE.md rev 37 *What may be cut* keeps the eyebrow whole at the target and wider. Today the brand block yields alone (`minWidth: 0` in `packages/web/src/frame/HeaderBar.tsx`), the slider is fixed at 75px, and the reserved slot widths (`HEADER_SLOT_WIDTHS`, 951px with the gaps) leave the brand block 64px at the target, so `Forbidden Rites` (111px) cuts. `App/header-bar.test.tsx` asserts that overrun ("title room above 0 and below the title width"). Done when: the slider track has a 24px minimum width and shrinks before the eyebrow cuts; the brand block never narrows below the full eyebrow while the slider is above its floor; at the 1063px frame the eyebrow `Forbidden Rites` prints whole (slider about 28px); at the 1000px content-min frame the slider is at 24px and the eyebrow cuts with an ellipsis; a test checks both frames (the reserved-width budget in `header-bar.test.tsx`, plus an agent-browser measurement in Inter at both frames, recorded in the spec).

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
