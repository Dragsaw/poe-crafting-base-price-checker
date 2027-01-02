---
title: 'Agent Development Workflow'
status: final
created: '2026-09-12'
updated: '2027-01-02'
governed_by: [AD-1, AD-13]
---

# Agent Development Workflow

The brief makes three statements hard requirements and not preferences. First, an agent must test and debug the whole system with no human in the loop. Second, several agents must work in parallel git worktrees and must not conflict with each other. Third, the primary data source is a live, rate-limited third party, and that data source must never appear in the test path. This document tells you how the project keeps these three requirements true.

## The offline guarantee

**No test at any level makes a network call** (AD-13). This rule is the load-bearing property of the workflow. The rule lets an agent repeat the development loop at machine speed. The service would otherwise rate-limit the agent until the agent can do no useful work. The rule also makes a failed test mean "the code is wrong" and not "GGG was slow".

The project enforces the rule and does not trust the rule. The test setup installs an MSW server with an `onUnhandledRequest` callback. The callback records the escaped URL and throws. A global `afterEach` then fails the test and names each URL that escaped. A request without a matching fixture therefore fails the test, and the request does not reach the network. The `"error"` string mode does not fail a test, because a floating or a swallowed request leaves the suite green. Do not substitute that string for the callback.

An agent can therefore run the entire test suite with no network connection. No step in the loop below needs credentials, a network, or a human.

## The agent loop

```
pnpm install
pnpm check          # the full done gate: typecheck, lint (type-aware, with baseline), dependency-cruiser, dup, knip, test, test:data, build
pnpm check:fast     # stage A of pnpm check only: the static checks, no tests, no build
pnpm test           # vitest, all packages, zero network, reads the frozen fixture set, not data/ (part of pnpm check)
pnpm test:data      # the invariants of the live data/ (the `data` vitest project; part of pnpm check)
pnpm dev            # web against the committed dataset + fixtures
pnpm sync:dry       # run the sync pipeline against fixtures, write nowhere (never pnpm sync or pnpm sync:batch)
```

`pnpm check` is the point that enforces the package boundaries. `dependency-cruiser` fails the build on an import in the wrong direction (AD-1). An agent that imports from `core` into `sync` therefore learns about the fault in seconds, and no reviewer is necessary.

**The gate runs in four places.** The `.githooks/pre-push` hook runs `pnpm check` (see Commit conventions). `.github/workflows/test.yml` runs it on a pull request, and `.github/workflows/deploy.yml` runs it before the build. `deploy.yml` sets `RANK_BUDGET_TIMING=off`, which skips the timed cases of the `*budget.data.test.ts` files (the ranking of NFR-6, the rare-jewels derivations of AD-49, the stash search texts of AD-53 and the advisor's tap budget; the file name decides, not this list): a sync tick deploys through that step, and runner noise must not block it. Every other case still runs there. `test.yml` also runs `pnpm check` with the variable `off`, then runs the timed cases in `pnpm test:budget`, one file at a time and with no sibling step: inside stage B the runner measures its own load, not the code. The last step of `test.yml` runs the publish-tick tests of `ops/pi/` by name and fails when one is skipped, because they skip on Windows and `pnpm check` prints only a summary. The pre-push hook keeps the timed cases in `pnpm check`. `pnpm test` and `pnpm test:data` give each test 30 s, because the tests that start a process pass the 5 s of Vitest on a busy computer. That limit finds a hang, not slow code. A test with its own limit keeps it, and a direct `pnpm exec vitest run` keeps the 5 s. A test that reads `RANK_BUDGET_TIMING` goes in a file named `*budget.data.test.ts`, or `pnpm test:budget` does not run it and CI never times it. For an agent, a PostToolUse hook (`tools/lint-on-edit/lint-on-edit.ts`) lints and dependency-cruises each TypeScript file after the agent edits it, and lints each CSS file for comment runs, so a fault shows on the edit and not at the end. It also reports each edited text file of any type that holds a carriage return: `.gitattributes` sets `eol=lf`, and Serena edits write CRLF on Windows. That check skips a gitignored file and a file with a NUL byte in its first 8000 bytes. A Stop hook (`tools/lint-on-edit/typecheck-on-stop.ts`) runs `tsc -b` once when the agent ends its turn and blocks the stop on an error. It skips the typecheck when no uncommitted file (staged, unstaged or untracked) is a TypeScript source or a `tsconfig*.json`. It also exits 0 without a typecheck while the Stop payload lists a background subagent, which may still be editing. `tsc -b` and the `.d.ts` rewrite share one budget (`TYPECHECK_BUDGET_MS`) below the hook timeout. A build that runs past it blocks the stop and says to run `pnpm typecheck`. A repeat stop never blocks. The lint runs in an `eslint_d` server per worktree, which exits after 15 idle minutes. The hook restarts the server after an edit under `tools/eslint-rules/`. After an install that changes an ESLint plugin, run `pnpm exec eslint_d stop`.

**The lint baseline is a ratchet.** `eslint-suppressions.json` records the violations that existed when the type-aware rules arrived. A new violation fails `pnpm lint`. When a change fixes a baselined violation, its suppression is stale and `pnpm lint` fails until `pnpm lint:prune` removes it. An agent never runs `eslint --suppress-*`, and never edits `eslint-suppressions.json` upward: the only permitted change to the file is `pnpm lint:prune`. The baseline is empty and the file is absent, so any violation fails `pnpm lint`; the rules above govern any baseline created later. `LINT_FAST=1` skips the type-aware rules. Only the PostToolUse hook sets it.

`pnpm sync:dry` is the most important debugging tool. The command runs the full sync pipeline deterministically against recorded fixtures. The command writes a dataset and a run report to stdout, and writes nothing to disk. An agent can therefore examine the actions of the syncer and send no request to GGG.

**The dry run of the rare jewels.** Run `POE_SYNC_PROFILE=rare-jewels pnpm sync:dry`. AD-46 owns where the profile is read. The command prints `pnpm sync:dry: profile <name>` on stderr for each profile. While `data/config.json` names the league of the capture, it prices the one captured triple from the two captured rare-jewel files of `fixtures/README.md`. It lists every other active triple as `unrecorded`.

**The dry run skips an unrecorded entry.** The recorded searches cover the small fixed workload `fixtures/tracked.json`, not `data/tracked.json`. When an entry of the real list has no recorded search, the dry run sends no request for it, and the entry keeps its dataset state. The dry run lists its key in `unrecorded`. Any other request without a fixture, such as the fetch leg of a recorded search, fails the run and names the missing fixture.

**The dry run's clock comes from its inputs.** By default, the clock of `pnpm sync:dry` is the latest `lastAttemptedAt` in the dataset snapshot. When no entry carries a `lastAttemptedAt`, the clock is the fixed instant `2026-01-01T00:00:00.000Z`. `pnpm sync:dry --at <iso>` sets the clock explicitly. The same inputs therefore print the same bytes. The default predicts the live run that immediately follows the last live run. Use `--at` to predict a run at another time, for example now. A fixed constant does not do this: when the dataset is newer than the constant, every entry has a negative age and the predicted order is not the live order (AD-7). The dry run predicts the order, not the penalty: it ignores the `notBefore` instant in `sync-progress.json` (AD-8) and prints it. Otherwise the default clock would fall inside the penalty after every 429 and the dry run would print a no-op.

## Dual-harness setup

The repository supports both Claude Code and Antigravity without duplicating project skills or hook logic:

- **Skills and plugins.** `.claude/skills/` holds project skills and `.claude/settings.json` enables Claude Code plugins (`bmad-method`, `bmad-core-tools`, `impeccable`, `open-code-review`). `.agents/skills.json` exposes `.claude/skills` to Antigravity, and `.agents/plugins/poe-workspace/` bundles Serena and the upstream `open-code-review` skills (`review`, `delegate-review`) for Antigravity.
- **Serena MCP.** `.mcp.json` launches Serena for Claude Code (`--context claude-code`); `.agents/plugins/poe-workspace/mcp_config.json` launches Serena for Antigravity (`--context antigravity`).
- **Dual-format hooks.** `.claude/settings.json` (Claude Code, resolved via `$CLAUDE_PROJECT_DIR`) and `.agents/hooks.json` (Antigravity, resolved relative to `.agents/` via `../tools/lint-on-edit/...`) invoke the same scripts in `tools/lint-on-edit/`. `lint-on-edit.ts` (`PostToolUse`) and `typecheck-on-stop.ts` (`Stop`) parse both Claude Code snake_case payloads (exit-code blocking) and Antigravity camelCase payloads (including `call_mcp_tool` unwrapping for lazy plugin MCP tools, `{ decision: 'continue', reason }` JSON output, and `fullyIdle`/`terminationReason` guards). `safety-guard.ts` runs as Antigravity's `PreToolUse` hook, mirroring `.claude/settings.json`'s deny rules for `.env`/`.env.*` access (`.env.example` allowed) and destructive `git reset --hard`, `git clean`, `rm -rf`, and `Remove-Item -Recurse -Force` commands.

## Fixtures

Fixtures are **real captured trade-API responses**. The project commits the fixtures under `fixtures/` (AD-13). Nobody writes a fixture by hand. A hand-written mock records what the team believes the API returns, and not what the API actually returns. A hand-written mock also continues to pass on the day the belief becomes wrong.

```
pnpm fixtures:record      # EXPLICIT, human-invoked, hits the live API
pnpm catalogue:refresh    # EXPLICIT, human-invoked, hits the live API (AD-25)
pnpm currencies:refresh   # EXPLICIT, run by a human or by the publish tick of the sync host, hits poe2scout; rewrites data/currencies.json (AD-20)
pnpm jewels:curate        # EXPLICIT, human-invoked, sends paid AI requests; rewrites data/rare-jewels/tracked.json (AD-52)
```

No such command is part of a test run. An agent does not run any of them unattended. The output of each command is a diff against the committed files. **That diff is the mechanism that makes a change by GGG or poe2scout visible.** A patch that changes the shape of a response appears as a change that a human can review. Such a patch does not appear as a production incident.

`catalogue:refresh` reads the four trade data endpoints and writes them into `data/catalogue/` (AD-25). Run `catalogue:refresh` when GGG releases a patch. Do not run `catalogue:refresh` on a schedule. A renamed stat id appears as a line in that diff. AD-9 checks the tracked list against the catalogue. That check gives the renamed stat id an `unresolvable` state instead of a silent mismatch. After a refresh, run `pnpm jewels:pools` and commit the file that it writes (*A new Weights File*, step 5).

The publish tick of the sync host runs `currencies:refresh` on each tick and commits the result, and nobody reviews that diff (`ops/pi/README.md`). A run by hand is necessary only when the tick does not run. Then review its diff before you commit it.

Run `jewels:curate` when the jewel pools change, and review its diff before you commit it. If you then change an archetype in `data/rare-jewels/tracked.json`, run `pnpm jewels:pools` and commit the file that it writes (*A new Weights File*, step 5). An agent can run `pnpm jewels:curate --dry-run`, which sends nothing and does not read the key. No live run has tested the prompt texts yet. Before you accept the first live list, compare it with the seed. Look first at these groups: Sand Disk with one banner modifier, totem with warcry, energy shield with life recovered on kill, focus energy shield with a minion modifier, and cooldown recovery with a bow, quiver or pierce modifier.

**A new Weights File.** Run `pnpm test:data` before you commit a new `data/weights.json`. It checks the rare-jewels list and the curation pools against that file (AD-47, AD-52). It fails when an active triple becomes illegal, or when a `complete` pool loses a stat that `tools/jewels-curate/pools.json` holds. It also fails when a jewel modifier has no affix name, or when the jewel pools of the page are not those of the committed data (AD-53). The pre-push hook and CI then refuse the update. If it reaches `master` anyway, no deploy runs: the whole page keeps its last version, Crafting Bases included, until this is corrected.

1. Run `pnpm rare-jewels:check`. It names each illegal triple and the reason.
2. If the Weights File is wrong, correct it in its producer.
3. If the game changed, set each named triple to `pruned` with a `prunedReason` in `data/rare-jewels/tracked.json`. Also remove a lost stat from its archetypes in `tools/jewels-curate/pools.json`. This needs no AI request, and a later `pnpm jewels:curate` gives no such triple.
4. If the message is `jewel pool: <stat id> has no affix name`, add the stat id and its name to `packages/core/src/rare-jewels/jewel-affix-names.ts`. The head of that file names the source. If the message is `has no catalogue text`, `data/catalogue/stats.json` does not hold the stat: refresh the catalogue with `pnpm catalogue:refresh`. If it is `does not list <type>`, the fault is in the Weights File (step 2). If it is `has no single slot in the archetype pools`, correct the archetypes in `data/rare-jewels/tracked.json`. The messages `does not hold exactly one line` and `in both slots` need a code change.
5. Run `pnpm jewels:pools` and commit the file that it writes. A change of `data/catalogue/stats.json`, of the archetypes in `data/rare-jewels/tracked.json` or of the affix names can also need this step. `packages/web/src/rare-jewels/stash-search/jewel-pools.data.test.ts` names it.
6. Run `pnpm test:data` again.

Fixture hygiene:

- Keep one fixture for each distinct shape of API interaction. Name the fixture for the interaction, and not for the test that uses the fixture.
- Remove irrelevant bulk from a fixture, but never remove structure. Keep a field even when no code uses the field, because the loss of that field is a signal.
- Remove every personal identifier from a captured response at record time. Account names and character names are personal identifiers.

## Parallel worktrees

The package split (AD-1) is what makes parallel work possible. `contracts`, `core`, `sync`, `web` and `advisor` each own a separate directory. Each package has its own test suite. The dependency graph has no cycles and points in one direction. Two agents that work in two different packages change no common file.

Rules for the division of work across worktrees:

- **Give a task the scope of one package where possible.** A task that spans packages is a signal that a contract is missing. Such a task is not a signal that the boundary is wrong.
- **Make `contracts` changes one at a time.** Every other package depends on `contracts`. A change to `contracts` is therefore a wide rebuild and a probable conflict. Land a `contracts` change alone and first. Then rebase the dependent work onto that change.
- **Each file in `data/` has one writer (AD-3), and that writer is never app code.** The player owns the hand-edited inputs `tracked.json`, `currencies.json`, `recipes.json` and `config.json`. "Hand-edited" means no component of the app maintains them. It does not mean an agent may not touch them. **During development an agent edits a hand-edited input directly when its task calls for the change.** The agent names each changed file, the change and the reason in its report, so the player knows. The agent does not stop and hand a known edit back to the player. For every edit to `data/tracked.json`, the agent follows the `tracked-json` skill (`.claude/skills/tracked-json/SKILL.md`). The agent gets catalogue and weights facts from `pnpm tracked:lookup`. After the edit, the agent runs `pnpm tracked:check` and fixes the file until the command exits 0. A pass does not cover the checks that `pnpm tracked:check` lists as `skipped`. A pass also does not confirm that a declared floor equals the one the `tracked-json` skill's *The floor rule* derives: a floor set too high passes every mechanical check (AD-5). The external scraper project owns `weights.json` (AD-11). The syncer owns the sync outputs `catalogue/*.json`, `dataset.json`, `sync-report.json` and `sync-progress.json`. A tool produces each of these files, so an agent does not hand-edit or regenerate them: a hand edit fakes data that the tool did not observe. **A test that needs different data uses a fixture**, never an edit to a file in `data/`. **`pnpm test` reads the frozen set in `test/fixtures/frozen-data/`, not `data/`.** A player edit or a sync commit therefore cannot turn it red. The only `data/` reads left in `pnpm test` are the "writes nothing" snapshot guards. A check that must hold for the live `data/` goes in a `*.data.test.ts` file, which only `pnpm test:data` runs.
- **A new revision of `DESIGN.md` or `EXPERIENCE.md` states its reason on the revision line**, for example `revision: 52 # story 6.1, sort control`. The test that pins the revision pins the whole line. Two branches that take the same number then conflict in git. Without the reason, the lines are equal and merge silently. The branch that merges second takes the next number.
- **No worktree runs `pnpm sync`, `pnpm sync:batch` or `pnpm catalogue:refresh` against the live API.** Only the player's own invoker runs a sync: the long-running `pnpm sync` session, or `pnpm sync:batch` under a scheduler (AD-7, AD-8). A chunk holds an exclusive lock. A second batch run on any machine therefore exits immediately, and a second session waits for the lock, and that behaviour is the intended design. An agent that must check sync behaviour runs `pnpm sync:dry`. A human refreshes the catalogue when GGG releases a patch. An agent that needs a different catalogue uses a fixture.
- **Sync-related code contains no git write.** AD-3 forbids the syncer to add, commit, push or pull. The syncer writes the files it owns by explicit path and exits. The git port is read-only, and its one operation is the author date of the last commit touching a path (AD-12). An agent that reaches for a git write in `sync` has found a spine amendment, not a task detail.

## Determinism

An agent debugs badly when tests are unreliable. The design therefore excludes nondeterminism by structure and does not tolerate nondeterminism:

- `core` is pure. The caller passes time, randomness and config into `core` as values (AD-1). A `core` test maps literal inputs to literal outputs.
- The clock is a port. A test supplies a fixed instant. No code below the shell calls `Date.now()`.
- Sync ordering is deterministic for a given tracked list, dataset and clock value. AD-7 fixes the rotation order. The order is `pinned` entries by oldest `lastAttemptedAt`, then `active` entries by oldest `lastAttemptedAt`, then a bounded number of `unresolvable` retries, and never `pruned` entries. **There is no currency step** — it led the rotation until spine revision 14, when AD-20 made rates hand-maintained committed data that costs no request. `core` computes the order as a pure function. A dry run and a real run therefore select the same entries. The order uses **`lastAttemptedAt`, and never the observation time**. An entry that stays `no-listings` never gets an observation time. A rotation ordered by observation time would therefore select that entry again forever (AD-9).
- No test depends on wall-clock timing. A test checks rate-limit backoff with supplied header values, and never by waiting.

## What an agent needs to know before touching a package

**Read `docs/domain/game-mechanics.md` before you work on the valuation model, the tracked list, the trade search or the Pick-up Filter.** It owns the facts about how Path of Exile 2 and its trade site work, each with a stable id (`GM-n`). When the owner confirms a new game fact, add it there with its source and date, and cite its id from the AD or FR that relies on it. Do not write the fact into an AD, an FR or a memlog entry.

| Package | Its job | The rule most likely to be broken |
| --- | --- | --- |
| `contracts` | Zod schemas, derived types, port interfaces | Types are `z.infer`red from schemas, never declared in parallel |
| `core` | Pure valuation, probability, provenance | No I/O, no clock, no randomness, no env — ever (AD-1) |
| `sync` | Trade client, rate-limit governor, chunk runner, catalogue refresher, dataset writer | One governed HTTP client only (AD-8); the chunk is bounded work, and each invoker (the session or the batch run) runs it unchanged, and rotation order comes from `core`, not from `sync` (AD-7); a stat filter's shape follows the reference's **kind** — a `banded` reference carries both `min` and `max`, a `valueless` one carries the stat id and **no edges at all**, and emitting a sentinel pair for a valueless stat silently prices the wrong population rather than erroring (AD-16, AD-5) |
| `web` | Static view, read-time ranking | No backend, no write path, no authenticated request (AD-15) |
| `advisor` | Desktop shell of the Augment Advisor, parked (`AGENTS.md`) | It imports `contracts` and `core` only, and no other package imports it (AD-32) |

## Build order

Two activities run in sequence and not in parallel. Both activities are easy to get wrong at a late stage.

1. **Build `contracts` first and alone.** Every other package depends on it, so land it on its own and rebase all other work onto it. Three shapes need the most care:

   - **`ModifierReference` is a discriminated union** of `banded` — `(statId, valueMin, valueMax)` with both edges always present — `valueless` — `(statId)` with **no edges at all** — and `hybrid` — two or more such lines (AD-5). An exhaustive `switch` over the three kinds is what stops `core` and `sync` from each inventing a different reading of the valueless case. Emitting a sentinel pair for a valueless stat silently prices the wrong population rather than erroring.
   - **`provenance` is a three-value order**: `absent`, `uniform-prior`, `measured` (AD-10). `core` derives it from the weights entry's `weightSource` and nothing else in the file — `"published"` → `measured`, `"absent"` → `uniform-prior`. **`"absent"` does not map to provenance `absent`**; that reading is the one the shared word invites and it is wrong.
   - **`ModifierWeight` follows the weights contract**: one entry is one tier of one modifier. **Never parse anything out of `sourceModifierId`.** The inner `className` key's grammar that `5.1.0` made normative is unchanged, because AD-16 derives the crafted search's class filter from it (`buildSearchBody` in `packages/sync/src/pricing/search-body.ts`). `tierLabel` stays display-only; no component reads it.

   **The cross-file checks live in `core`, and `web` is not their only caller.** Each reads `tracked.json` and `weights.json` together, so `contracts` cannot see them — `contracts` sees one file at a time. `pnpm tracked:check` is a third caller: it exits non-zero on a failure, and it lists every unvalidated entry (`weights-absent` or `partial-pool`) without failing on it. `pnpm tracked:check` lists under `unreachable` each crafted entry that AD-17 makes unreachable under every recipe at every offered Crafting Item Level at or above the entry's floor, and exits non-zero while that list is non-empty. `pnpm test:data` fails on the same list. An entry that only some `(recipe, L)` pairs reach is not listed. Class discriminability is the odd one: its subject is the **search** rather than the valuation, it asks whether a crafted entry's class can be told apart from its siblings before budget is spent on pricing it across all of them (`classDiscriminability`, AD-17), and it and line-set completeness are the two whose failure would otherwise produce a plausible-looking wrong number rather than a missing one. Build them as **exported pure functions over both loaded files**. Do not hide them inside `web`'s load path: `sync` imports the same functions and runs them as a gate at the start of a run, before any priced entry spends a search, aborting on failure (AD-12). A `sync` author who cannot call them will write them a second time, and a second copy is the divergence the rule exists to prevent.

   Three `core` traps, where the obvious implementation is the wrong one:

   **Derive a line's filter-comparable interval in exactly one exported function** (AD-11). Both the containment test and the edge-alignment test call it. Two call sites that each divide are two chances to round differently, and the edge comparison is **exact, with no tolerance** — an epsilon readmits the sentinel defect AD-5 exists to close. For a two-`#` line the interval is the average of the two ranges, which is exact in binary; **two `#` is the maximum** (GM-18), and `WEIGHTS-FILE-SCHEMA.md` rejects a three-`#` line at the file, so the function needs no branch for one. See `interval` in `packages/core/src/probability.ts`.

   **Containment is whole-tier, and a partly-covered tier is not an error** (AD-11, AD-17). Derive a tier's own interval (AD-11) in one exported function beside `interval`, and let containment and edge alignment both call it. A tier whose own interval lies wholly inside the band contributes its **whole weight, once**, however many of its lines match. A tier only partly covered contributes **nothing to the numerator** and **still counts in the denominator**. The denominator is a **plain sum over entries** — do not group by `sourceModifierId`, which is a `4.x` shape that no longer applies.

   **An empty containment set has two possible causes, and the error must name both** (AD-17). The first is a tracked reference the scoped pool never held. The second is a weights file that dropped a stat line and still declared `complete`. `core` cannot tell them apart, so it reports the reference, its floor and the missing `statId`, and blames neither document. **Nothing mechanical stands behind the second cause under `5.0.0`** — where a second tier publishes the same `statId`, the dropped line fires no error at all and the numerator quietly deflates (AD-11). Do not attempt to close that hole locally; it is recorded under Deferred.
2. **Measure pool coverage before any view work, once a weights file exists (AD-27).**

   **This step cites and does not restate.** The predicates are those of `poolCoverage` in `packages/core/src/coverage.ts`,
   and the rule is AD-27's; read them there and compute the fraction they define. Two earlier
   revisions of this step carried its own copy of the formula and its thresholds, and **both
   times the copy went stale against AD-27** — once on the absent-file carve-out, once when
   the coverage bands were withdrawn. A third copy would go stale a third time.

   Three things a builder standing here needs, none of them a restatement:

   **The unit is the item class — the `(categoryId, className)` pair — and never the base
   type or the category alone** (AD-5). Only a `crafted` tracked entry names one, so both
   halves of the fraction range over classes and a raw entry appears in neither. If you are
   counting `baseTypeId`s you are reading a pre-revision-16 draft; if you are counting
   `categoryId`s you are reading revision 16 itself, which spine revision 17 superseded when
   `prd.md` revision 18 moved the player-facing unit a rung finer.

   **No threshold reads the result.** `prd.md` revision 17 withdrew FR-4's coverage bands and
   spine revision 16 withdrew AD-27's copy of them. There is nothing here to pass or fail and
   **nothing to escalate to** — the figure is published with its denominator and the layout
   call is UX's (`EXPERIENCE.md`). Do not reinstate an 80% or 50% rule found in an older
   draft.

   **Where `data/weights.json` is absent the measurement does not happen at all**, and
   coverage is undefined rather than `0%` — `sync-report.json` omits the fraction *and* its
   denominator together (§3). That is the product's **declared day-one phase**, not a defect
   (AD-12, AD-24). Build the view: every crafted item class is unrankable for a reason
   `web` states, **raw entries need no pool and still rank**, so the raw-base price list is a
   working product on day one and the unrankable group is the surface the rest of the work
   lands into (AD-11, AD-17, AD-24).

   **What AD-27 still guards, now that it binds no layout, is the commitment itself:** a view
   built around a *full ranked list* before anyone knows how much of one the file can populate.
   Day one makes the opposite commitment visibly — the list is the raw-base list and the
   unrankable group is most of the product. Build for a view that reads well at both sizes. A
   view that can only display a long ranked list has made the forbidden commitment even though
   no threshold was ever crossed.

   **Re-measure on every regeneration of the weights file.** A patch introduces modifiers the
   source publishes unnamed, the producer drops those rows, and the affected pools fall back to
   `partial` — so a figure taken before launch does not describe the file after a patch.
   `sync-report.json` carries the figure the run computed, which puts a drop across a patch
   boundary in the same place as the run's other health data.

## Commit conventions

A commit subject is `type(scope): description` or `type: description`. The type is lowercase and one of the types the hook lists, and the subject has no trailing period (the `deferred` scope is exempt). The subject needs no story or retro item id. The `.githooks/commit-msg` hook checks this and prints a fix when it fails; `pnpm install` wires it in (`prepare` sets `core.hooksPath`). The `.githooks/pre-push` hook runs `pnpm check` and blocks the push when it fails. It skips a push that only deletes refs. `git push --no-verify` skips it, and CI still runs the gate.

## Review brief

These rules bind every review and every agent that triages or fixes review findings.

1. **The Accessibility Floor is a ruling, not a gap.** `EXPERIENCE.md` § *Accessibility Floor* sets the product's accessibility scope. A finding that asks for work the floor rules out is conformant, and the triage rejects it with a citation of the floor. Do not add ARIA roles or live regions, keyboard paths, focus styling, contrast targets or reduced-motion handling on your own. What the floor does bind, for example the non-colour cue for each distinction, stays in review scope.
2. **A reviewer never edits a planning document that another role owns.** The owners are listed in AGENTS.md ("Each planning fact has one owner"). UX owns `DESIGN.md`, `EXPERIENCE.md` and the mockups. The PM owns `prd.md` and `epics.md`. The architect owns this folder. When the code and an owner document disagree, fix the code to match the document, or record the conflict in `docs/stories/deferred-work.md` as a `[NOTE FOR UX]` (or a note for the owning role). Do not change the document so that it matches the code.
3. **Some true findings are never rejected.** Patch the finding, or record it in `docs/stories/deferred-work.md`, when the defect can do one of these: pass a fence, a gate or a check; lose or overwrite approved data or paid results; or fail on the first normal edit of a file that a person maintains. "The story asks only for this", "nobody does this today" and "the operator would notice" are not reasons to reject it.
4. **Break each new guard once.** This binds the builder of a story with `risk: medium` or `risk: high`, and of each story that changes `ops/`, a CI workflow, or a step that deletes or replaces data, before the review ends. A guard is a fence, a gate, a refusal, a check before a write or a spend, or a rule that decides whether the player sees a row, a mark or a link. Break each new guard in turn and confirm that a test fails. To disable it is only the first break. Also try each of these that fits:
   - **The value it reads:** compare another value of the same row, for example the highest price in place of the score. Test data with equal values hides this.
   - **The bound:** change `<` to `<=`, with one value on the bound and one on each side.
   - **The default:** change the default of an optional argument, and call the function without it.
   - **The position:** apply a rule for each item of a list to the first item only, then to the last.
   - **Zero, empty and absent:** drop an item whose value is 0, an empty list or a missing field.
   - **The reason in a comment:** list each new comment that says why the code is so, for example "only", "so that" or "because". Undo what it explains.

   On a page, also try each of these that fits. Give the test two rows that differ, because one row hides most of them:
   - **The wrong place:** draw the list, row, mark or control also in the other views, and leave it out on the one special row.
   - **The way back:** let a control turn on and not off. Let one click open or close every row. Change one filter and drop or keep the state of another.
   - **One, two and all:** apply the rule only to the first of two hits, and drop it when every item is a hit.
   - **The other source:** read the league, the count or the name from the other file or view that has one. Give the two different values.
   - **The printed figure:** print a tiny value as `0.00`, a small share as `0%` and 249 of 250 as `100%`.

   A list of breaks in a ticket is a start and not the full list, because it was written before the code. On a page, one agent that did not write the code names the breaks from the ticket and the diff, before the pull request. The builder runs them.

   Then make one valid edit to each new file that a person maintains, and confirm that no test fails. Restore every change, and record each break and its result in the story record.
5. **Run each procedure that a change writes or alters.** An operator procedure is code, also when it is text in a runbook. This binds its builder, before the review starts. Run each command block as it stands in the document, in a throwaway repository, never on the sync host. Then stop it before each step that changes a file, and run it again. Confirm that no step deletes or replaces data that has no other copy, that each expected result is the real one, and that a failed step does not lead to the next one. List each command that could not run there, for example `systemctl`, as not tested in the story record.
6. **Try each new display rule on ordinary values before its story is built.** This binds the author and the reviewer of a ticket with a rule that hides, marks, warns on or filters rows. The examples of a requirements document are often the extremes. Work one example with ordinary, unequal values by hand. Check that the value the rule tests can occur in the published file. Count how many rows of the committed list the rule changes, with invented prices if no price exists. A rule that changes every row or none is an open question for the owner. Write it in the ticket before the build.

   This also binds a display rule that a review, a fix or a coordinator writes or changes, before its commit. No ticket review sees such a rule. Compare it with its purpose, and not with its own words: write down a second time what the player asks for, and compare the two for every choice of the filters, each one alone and two together. Keep the comparison as a test on small random lists when two or more filters decide the rule. `packages/core/src/rare-jewels/craft/craft-board-choices.test.ts` is the example. Rule 4 does not replace this: a break shows that a test holds the rule, and not that the rule is right. A finding that is rejected as rare needs its count.
7. **Read a page ticket as a player before its story is built.** This binds the author and the reviewer of a ticket that adds or changes a view, a control or a text on the page. Use the committed data, and write each answer that is not good into the ticket, as a change or as an open question for UX. Add one line that says when it was done and with which data:
   - **Names:** print all real names that a list or a picker will show. Do many start with the same words? Is one longer than its column?
   - **Finding one:** how many entries does each list have? Above about 20, how does the player find one, and with which words of the game?
   - **Each control:** what changes on the first screen when the player uses it? If nothing does, what tells them that it worked?
   - **Each word:** which words on the page are neither from the game nor already on the page? Where does the page explain each one?
   - **Each empty list:** which choices lead to it, and does its text name the real cause and a way out?
   - **Each claim:** take each sentence, mark and link that says something about a price, a chance or a missing row. Search the committed data for one row or choice where it is not true, and count them. Do the same for the promises that already stand on the page, because a new figure can break one. Follow each piece of advice, for example "choose Pairs", to its end.

   The builder of such a ticket walks the page as rule 8 of `_bmad/custom/prompts/agent-browser-checks.md` says, before the review.

## Must-discharge lines in an epic context

An epic context (`docs/stories/epic-<N>-context.md`) can list deferred work that the epic "must discharge". A context line is not a work item: no story builds it, and no review reads it. In Epic 3, two such lines were listed and carried out unbuilt (the masthead dek and the crafted Age cell).

Every must-discharge line therefore needs one of two anchors, written before the epic's stories start:

1. **An AC.** A story spec of the epic holds an acceptance criterion that observes the discharge. The line names that story.
2. **An owner and a due story.** The line names the role that owns it and the story before which it must be done. A line with an owner and no story is not anchored.

The `must-discharge-audit` review lens (`_bmad/custom/bmad-build-auto.toml`, `_bmad/custom/prompts/must-discharge-audit.md`) checks this for the epic of the plan under review. A story that closes a must-discharge line removes the line from the context in the same commit.

## A change to the stories of an epic

`docs/epics.md` owns the story order of each epic, in the `**Order.**` paragraph of the epic. A change proposal never owns that order. A change that inserts, removes or reorders a story of epic N does these steps in one commit, after the user approves the change. For a change proposal, that commit holds the proposal. The other owner-document edits of a proposal can go in a later commit.

1. In `epics.md`, add or remove the story section, and edit the *Order* paragraph of epic N so that it states the full new order without a citation of the proposal.
2. In `docs/stories/sprint-status.yaml`, add the key of each new story as `backlog` and remove the key of each removed story that has not started.
3. If `docs/stories/epic-N-context.md` exists, make its story list and story order match `epics.md`. BMad v7 ships no epic-context compiler, so this edit is by hand until the v7 artifact migration (`bmad migrate method`) replaces epic contexts.
   - Keep each must-discharge line of the old file. Check that the story it names still exists and still comes at or after the point the line needs. Report each line that fails the check to the user.
   - Compare the bullets of the old and the new file. Show the user each constraint that the new file dropped, and add back each one that the user keeps.

A replan with the product owner agent (`bmad-agent-po`) does these steps. No customisation runs them.

## Story acceptance

Only acceptance sets a story key in `docs/stories/sprint-status.yaml` to `done`. `_bmad/custom/prompts/story-acceptance.md` holds the edit and the commit. It also sets `epic-N` to `done` when the accepted story was the last open story of epic N. The sequence is: build, accept, then finish-worktree.

1. **bmad-build** asks the human at the end of its run and HALTs for the answer. A no sets the key to `review`.
2. **bmad-build-auto** accepts on its own when its run ends `built` and the agent browser record check has passed. A deferred-work-sweep run never edits `sprint-status.yaml`, so it never accepts.
3. **finish-worktree** (a user-level skill under `~/.claude/skills/` for Claude Code) refuses to push a branch that leaves a story key it changed at `review`. Accept the story first, then run finish-worktree again. In Antigravity sessions without `finish-worktree`, apply the same check before pushing and opening a PR with `gh pr create`.

## Definition of done for an agent task

1. `pnpm check` passes, and the command makes no network call.
2. Every new external interaction has a committed fixture.
3. Every new shared shape is a Zod schema in `contracts`, and the code validates the shape at its trust boundary.
4. The task adds no dependency edge outside the graph in the spine.
5. Raise every invariant that the task discovered against the spine, and do not encode such an invariant locally. An example of such an invariant is a call that two units could make in incompatible ways.
