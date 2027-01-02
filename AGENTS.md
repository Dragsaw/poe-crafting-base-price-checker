<!-- bmad:context -->
<!-- Verified 2026-09-26 against a6b67c9. Managed by bmad-project-context; edits inside this block are replaced on refresh. Keep anything you want preserved outside the markers. -->

## poe-crafting-base-price-checker

A crafting base price checker for Path of Exile. The repository is a pnpm workspace of five packages: `contracts`, `core`, `sync`, `web` and `advisor`. The stack is TypeScript, React 19, Vite, Mantine v9, Zod, Vitest and MSW. Planning documents are in `docs/`.

## Policy

- Use the agent-browser skill for all browser work during development. This includes tests in a browser, screenshots, UI checks and exploratory QA. Do not use claude-in-chrome. Do not use other browser automation.

## Where things are

- Architecture spine, which holds the canonical stack versions: `docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md`
- Rare Jewels spine (AD-44 to AD-54): `docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md`
- Augment Advisor spine (AD-32 to AD-43): `docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md`. The in-game Advisor (`packages/advisor`) is parked since 2027-01-02: do no work on it until the owner asks.
- Story specs, their reviews, `sprint-status.yaml` and `deferred-work.md`: `docs/stories/`. A story or review appends to `deferred-work.md` and does not rewrite other entries. Remove an entry in the last commit of the branch that lands its work, or in a commit that names the decision to cancel it. The run state of `deferred-work-sweep` lives in the GitHub issues, one for each entry, and `pnpm deferred:issues` creates them.
- Mantine documentation for agents: https://mantine.dev/llms.txt
- UX design system: `docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/DESIGN.md`. impeccable finds only `PROJECT_ROOT/DESIGN.md`. Give `--target <path>` to use this file.
- Tools for `data/tracked.json`: `pnpm tracked:lookup` and `pnpm tracked:check`. The `tracked-json` skill (`.claude/skills/tracked-json/SKILL.md`) uses both. The rule for their use is in *Parallel worktrees* of `docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/AGENT-WORKFLOW.md`.
- Sync host (Raspberry Pi) runbook: `ops/pi/README.md`.
- Game mechanics: `docs/domain/game-mechanics.md`. It owns the facts about how Path of Exile 2 and its trade site work, with stable ids (`GM-n`). Read it before you work on the valuation model, the tracked list, the trade search or the Pick-up Filter. Add a newly confirmed game fact there, with its source and date, and not to an AD, an FR or a memlog entry.

## What to read and test for each area

Read only the named sections. Find an AD with a search for its heading, `### AD-n`. Run the tests of a path with `pnpm exec vitest run --project='!data' <path>`.

| Area | Read | Test path |
| --- | --- | --- |
| Schemas and file formats | AD-3, AD-5; `WEIGHTS-FILE-SCHEMA.md` for the weights file | `packages/contracts` |
| Sync run, requests, pauses, login | AD-7, AD-8, AD-9, AD-12, AD-30 | `packages/sync` |
| Trade search and price | AD-16, AD-20 | `packages/sync/src/pricing` |
| Ranking and probability | AD-10, AD-11, AD-17 | `packages/core` |
| Page | AD-4, AD-15, AD-24; the section of the view in `EXPERIENCE.md` | `packages/web` |
| Pick-up Filter | AD-31 | `pick-up` |
| Rare Jewels | AD-45 to AD-48 for sync, AD-49 to AD-54 for the page and the curation | `rare-jewels` |
| `data/tracked.json` | the `tracked-json` skill | `pnpm tracked:check`, then `pnpm test:data` |
| Sync host | `ops/pi/README.md`, AD-3, AD-46 | `test/pi-tick` (most tests skip on Windows) |

When you write a plan or a ticket, name the AD ids to read. Do not put a whole spine in `context:`, because the builder loads each listed file in full.

## Running and verifying

- Run Python scripts with `uv run script.py`. Do not run bare `python`.
- Browser work needs a named session. Run `agent-browser session id --scope worktree --prefix poe`. Put the printed id before each subcommand: `agent-browser --session <id> open <url>`. The unnamed default session is one browser for every agent on this machine.
- The agent-browser documentation sets that id with `export AGENT_BROWSER_SESSION="$(...)"`. Do not use that form. Shell state does not carry between tool calls, so the variable is empty in the next call and agent-browser falls back to the shared default session. Pass `--session <id>` on each call.
- `pnpm dev` binds port 5173 with `strictPort`. A taken port gives a loud bind failure, and Vite does not move to the next port. To use a different port, run `pnpm dev --port <n>`. Do not edit `packages/web/vite.config.ts`.
- `pnpm dev` runs until you stop it. Start it with the background facility of your runtime. The repository ships no supervisor.
- Stop it with `pnpm dev:stop`, and give `--port <n>` if you started it on another port. Run this even after you stop the background task. On Windows, a task stop kills only the top process, and Vite keeps the port. `pnpm dev:stop` kills the whole `pnpm dev` process tree and exits 1 if the port stays taken. It refuses a listener that is not the Vite of this checkout, for example the server of another worktree.
- `pnpm check` is the done gate. A PostToolUse hook (`tools/lint-on-edit`) lints each edited file. Never run `eslint --suppress-*`. Use `pnpm lint:prune` for the lint baseline. Details: `AGENT-WORKFLOW.md`.

## Conventions that differ from defaults

- A test setup blocks the network with an MSW `onUnhandledRequest` callback. The callback records the URL and throws. A global `afterEach` then fails the test and names each escaped URL. Copy `test/setup.ts`. The `"error"` string does not fail a test. Do not substitute that string for the callback.
- Use a connected MCP tool, not text read, search or edit tools, when the tool does the task above the text level. Examples are symbol lookup, references, implementations, renames, symbol-body edits and diagnostics. MCP tools may start deferred or lazy-loaded: load or read their tool schema (e.g., via `ToolSearch` in Claude Code, or the server's schema directory and `call_mcp_tool` in Antigravity) before the first call. When a server's instructions name a first call, such as Serena `initial_instructions`, make that call before any other tool of that server. Use text read, search and edit tools for docs and config.

## Known pitfalls

- A comment states only a non-obvious why, in at most three lines, and the same holds for JSDoc blocks. Never narrate what the code does, how it got there, or the story of a decision. Put rationale in its owner document and cite it by id (`AD-n`, `FR-n`). Observed 2026-10-04: comment runs of 103 and 48 lines in `packages/sync/src/chunk/run-chunk.ts` and `packages/core/src/rank.ts`.
- Each planning fact has one owner document. Write the fact there. Cite it elsewhere by stable id (`FR-n`, `AD-n`, `OQ-n`, `GM-n`, companion `§n` in `WEIGHTS-FILE-SCHEMA.md`). Do not restate the text of the owner. A citation stays correct when the source changes, and a copy drifts without a signal. The owners are:
  - `prd.md` owns what the player gets, and why. This covers capabilities, player-observable behavior, business rules, scope, risks and metrics. A business rule is a rule that, when it changes, changes the ranking or what the player can rely on. The PRD states such a rule once. It includes the formula or predicate when that is the clearest form, for example the EV rule. The PRD holds no mechanism, field names, file paths, schema versions, filter shapes, display strings, UI control mechanics or revision narrative. `EXPERIENCE.md` owns display strings and control mechanics.
  - `docs/domain/game-mechanics.md` owns game facts: how Path of Exile 2 and its trade site work. An AD or FR cites a fact by its `GM-n` id and never restates it.
  - `ARCHITECTURE-SPINE.md` owns decisions (ADs). An AD cites the FR of a business rule and never restates it. The code and its tests own the implementation of each rule, the mechanism predicates, the report field identifiers and the error payloads. `WEIGHTS-FILE-SCHEMA.md` owns the weights contract and its version. `AGENT-WORKFLOW.md` owns command-level rules. UX `EXPERIENCE.md` owns view treatments. The PRD keeps the requirement, and UX owns the appearance.
  - Write rationale and rejected alternatives in the commit message that makes the change. Do not write revision history into a document body.
  - A spine change needs a PRD edit only when one of four things changes. Those four are a capability, a promise or business rule that the player can rely on, a scope boundary, and the owner of an OQ. A change to wording, a number on screen, a control or a layout is none of the four. `EXPERIENCE.md` owns it. A retired-id retarget follows the Retired AD map of the spine. Such a retarget is a citation sweep, not a PRD revision.
  - A review that asks you to add mechanism to the PRD is a finding against the brief of the reviewer. Propose the citation instead.
  Observed 2026-09-19: ten of twelve PRD revisions propagated spine changes into copied mechanism. About 79% of the approximately 407 normative rules of the PRD duplicated the spine or a companion.
- `PRODUCT.md` is a distillation of `docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md`. It is not an independent source. Refresh `PRODUCT.md` when the user, positioning or constraint facts of the PRD change. No tool detects drift between the two files.
- A handover or reply under `docs/prds/*/handovers/` is a one-shot message. `git rm` it in the commit that lands its outcome, and put the outcome in that commit message, not in a kept file. Observed 2026-10-09: four rev-18 handovers outlived rev 18 by 19 days.

<!-- /bmad:context -->

<!-- OPENWIKI:START -->

## OpenWiki

This repository has a generated `openwiki/` evidence index. It is optional just-in-time context, not required startup reading.

- Do not enumerate, preload, or search wikis at task start. Use retrieval when the user asks for it, when unfamiliar architecture or dependency behavior materially affects the task, or when source inspection leaves an important uncertainty. Stop once the question is grounded.
- When those conditions apply and OpenWiki retrieval tools are available, use `openwiki_search` for just-in-time context and `openwiki_read` for the relevant complete sections. If search returns `workspace_required`, ask which listed workspace to use and retry with its ID.
- Use `openwiki_list_workspaces` or `openwiki_list_wikis` when workspace membership itself needs to be discovered.
- If the retrieval tools are unavailable, read `openwiki/quickstart.md` and follow its links to the relevant pages.
- Treat source code and tests as authoritative. A brief's unknowns and review items are verification gaps, not automatic requirements.
- Prefer the narrowest quiet validation that proves the changed behavior. Preserve complete failure output.

The scheduled OpenWiki GitHub Actions workflow refreshes the repository wiki. Do not hand-edit generated OpenWiki pages unless explicitly asked; prefer updating source code/docs and letting OpenWiki regenerate.

<!-- OPENWIKI:END -->
