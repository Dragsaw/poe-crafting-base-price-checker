---
title: 'Build the offline curation tool and the list check'
type: feature
ticket: '2'
created: '2026-12-31'
status: built
baseline_revision: '355ba3e7ab4d6c3c4d7a990ca3db81b9f002ef08'
route: full
route_source: auto
risk: high
review: thorough
review_source: auto
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, must-discharge-audit, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: true
context:
  - docs/initiative-rare-jewels/tickets/epic-contracts-and-offline-curation/tickets/story-build-the-offline-curation-tool-and-the-list-check.md
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/domain/game-mechanics.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/AGENT-WORKFLOW.md
  - docs/initiative-rare-jewels/seed/README.md
  - docs/initiative-rare-jewels/seed/jev-curation-report.md
  - tsconfig.tools.json
  - vitest.config.ts
  - test/hand-listed-coverage.test.ts
  - package.json
  - .gitignore
warnings: [oversized]
deferred: []
---

<intent-contract>

## Intent

**Traces:** E02-REQ-05, E02-REQ-06, E02-REQ-07, E02-REQ-08, E02-REQ-12, E02-REQ-13, E02-REQ-14, OKR-2, INV-1, INV-2, INV-3, INV-4, INV-17

**Problem:** After a meta shift the operator has no way to make a new list of jewel triples, or to check a list for illegal ones. The approved seed came from the method of `AD-52`, and no code repeats it.

**Approach:** Add `tools/jewels-curate/` with two commands. `pnpm jewels:curate` forms the candidates, asks two questions for each, decides by fixed rules and writes the list. `pnpm rare-jewels:check` checks a list offline. The seed is the oracle of the decisions.

## Boundaries & Constraints

**Always:** INV-1 (three jewel types only), INV-2 (legal triples only), INV-3 (one price per triple), INV-4 (curated workload only), INV-17 (offline AI only). `AD-52` owns every number, question and HTTP shape. Every failure exits `1` and writes no list. No output, error or file holds the API key.

**Never:** Change `packages/`, `data/`, `docs/initiative-rare-jewels/seed/`, a spine, a PRD, `sprint-status.yaml` or a ticket file. Never call the live service. Never read or print `.env`. Never run `pnpm jewels:curate` without `--dry-run`. No new list and no `data/rare-jewels/` file (story 2.3). No copy of the GM-15 or GM-16 rule: call `rareJewelLegality`.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E02-REQ-14 | Bad inputs | A pool stat with no catalogue text; an absent Weights File | No request in either case | Exit `1` naming archetype and stat; exit `1` |
| E02-REQ-05, E02-REQ-14, INV-3 | Candidates | Committed `pools.json` | 3,892 candidates; keys and tags equal the seed's | none |
| E02-REQ-07, INV-4 | Oracle | The seed's `jevScores` | Status and reason equal the seed's for all 3,892, `jev_pass` and `4mod_hole_heal` included | none |
| E02-REQ-07 | Exact mean | Ruby `1181501418`, `239367161`, `4095671657`; partners 0.91, 0.86, 0.99 | `4mod_hole_heal` | none |
| E02-REQ-07 | First gate | `no_clash` 0.69, 0.70; `single_build_synergy` 0.29, 0.30, 0.69, 0.70 | The `AD-52` table on each side | none |
| E02-REQ-07 | Heal bounds | Just below and at 0.90 (own and partner), 0.55 and 0.92 | Promoted only at the bound; a promotion never enables another | none |
| E02-REQ-07 | Forced prune | An exception on an active triple | List entry `pruned` with the exception's reason | none |
| E02-REQ-07 | Bad exception | Key in both lists; key of no candidate | No request | Exit `1` with the key |
| E02-REQ-07, E02-REQ-08 | Request | What the fake port receives | URL, header, body and batch size of `AD-52`; never two in flight | none |
| E02-REQ-08 | Bad answers | No key; a missing answer; `noul` 1.2; HTTP `400` | No list; no request in the first case | Exit `1`, one attempt |
| E02-REQ-08 | Retry | `429` with `Retry-After`; then `503` five times | One wait as stated, then success | Exit `1` after five attempts |
| E02-REQ-12 | Limits | Fake usage that reaches each limit | Stop before the next request; checkpoint kept; no list | Exit `1` |
| E02-REQ-12 | Resume | Second run after a stop; then a changed question | No repeated request; then every request again | none |
| E02-REQ-12 | Dry run | `--dry-run`, no key | Candidate and request counts; no request | Exit `0` |
| E02-REQ-13 | Quality gate | One wrong gating case; then one wrong edge case | Calibration requests come first; edge cases printed | Exit `1`, no list; then a normal run |
| E02-REQ-06, INV-1, INV-2 | List check | A GM-15 violation; a stat missing from a `partial` pool; both | Names triple and check; lists the entry with its reason; both | Exit `1`; `0`; `1` |
| E02-REQ-08 | Secret | A sentinel key, over success, HTTP error and thrown fetch error | Absent from stdout, stderr, checkpoint and list | none |

</intent-contract>

## Code Map

- `packages/contracts/src/rare-jewels/` -- through `@poe/contracts`: `RareJewelTrackedFileSchema`, `RareJewelArchetypeSchema`, `RARE_JEWELS_TRACKED_SCHEMA_VERSION`, `rareJewelCanonicalKey`, `compareByCodeUnit`, `parseEnvelope`, `StatCatalogueSchema`, `flattenStatCatalogue`, `WeightsFileSchema`, `PrunedReasonSchema`. Read-only.
- `packages/core/src/rare-jewels/legality.ts` -- `rareJewelLegality(file, weights)` from `@poe/core`. It judges `active` entries only.
- `tools/currencies-refresh/currencies-refresh.ts` -- model for a tool: injected paths and outputs, `Result`, temp file plus rename, `process.exitCode`, `isInvokedDirectly`, recursion instead of `await` in a loop (a lint error).
- `packages/sync/src/curation/check.ts` -- behaviour model of the crafting-base check. Do not import from `packages/sync`.
- `test/fixtures/wands-weights.json`, `test/fixtures/frozen-data/README.md` -- precedent for a slice of the Weights File. A root test must not read `data/`, and the frozen snapshot predates these pools (493 violations, 14 stats missing).
- `eslint.config.mjs` -- limits: 300 lines a file, 60 a function, complexity 10, 4 parameters, 3 comment lines. `test/directory-structure.test.ts` -- file cap per directory, banned catch-all names, no `index.ts` barrel.
- `test/hand-listed-coverage.test.ts` -- `directoryTarget` sees one directory, not its children. Keep the tool flat, or register each subdirectory.
- **Measured on the seed:** 3,897 pool triples, 5 dropped for `rare-jewel-mod-group` (`stat_1181419800` with `stat_83050999`), 3,892 left. The gates reproduce every `statusReason`, with 24 heals. Three healed triples have a partner mean of exactly 0.92, and two of them fail in floating point. The seed's modifier texts equal the catalogue's.

## Tasks & Acceptance

**Execution:**
- [x] `test/fixtures/jewel-weights.json`, `test/fixtures/frozen-data/README.md` -- the three jewel classes of `data/weights.json`, verbatim, in its envelope; note the source commit `efe312a614b09db1897e33f8909220b36fd90da3` -- real pools for the tests.
- [x] `tools/jewels-curate/pools.json`, `exceptions.json` -- 25 archetypes generated from the seed by a throwaway script (`builds`→`summary`, `prefixes`→`prefixStatIds`, `suffixes`→`suffixStatIds`); empty exceptions `{ "active": [], "pruned": [] }`, where a pruned item is `{ key, prunedReason }`.
- [x] Candidates module (+ test) -- combinations of each archetype, one per key, sorted tags, minus the violations of `rareJewelLegality`; unvalidated triples stay.
- [x] Questions module (+ test) -- model id, two questions with criteria, one `state` per jewel type with `active_1_0_archetypes` and `poe2_mechanical_rules`.
- [x] Decision module (+ test) -- thresholds, first gate, heal gate, exceptions.
- [x] HTTP client module (+ test) -- one request with retry, response schema, injected port, sleep and clock.
- [x] Checkpoint module (+ test) -- load, look up, save.
- [x] Calibration module (+ test) -- 25 cases with type, stats and expected `active`, `pruned` or `edge`.
- [x] `tools/jewels-curate/jewels-curate.ts` (+ test) -- the run in the order of Design Notes, the list writer and the difference.
- [x] `tools/jewels-curate/rare-jewels-check.ts` (+ test) -- the list check.
- [x] `package.json`, `tsconfig.tools.json`, `vitest.config.ts`, `test/hand-listed-coverage.test.ts`, `.gitignore` -- two scripts, three registrations, the ignored checkpoint.

**Acceptance Criteria:**
- E02-REQ-05: Each entry of a written list shall parse with `RareJewelTrackedFileSchema`.
- E02-REQ-07: WHEN a run ends, the tool shall print the added, removed and changed keys against the committed list, with an absent list read as empty.
- E02-REQ-12: The checkpoint shall be ignored by git and shall be on disk after each finished request.
- INV-17: `pnpm check` shall pass with no key in the environment.

## Implementation Notes

- The tool is flat: 25 TypeScript files in `tools/jewels-curate/`, which is the cap.
- **Oracle:** the 3,892 keys, tags, statuses and reasons equal the seed's, with 24 heals. The list check gives 0 violations and 48 unvalidated entries for the seed.
- **Correction to the story's file list:** `test/fixtures/jewel-weights.json` is new. A root test must not read `data/` (AGENT-WORKFLOW.md, *Parallel worktrees*), and the frozen snapshot predates these pools.
- **Risk check of the story:** a separate agent wrote its own candidates and gates from `AD-52` and compared all 3,892 decisions. It found no defect and four test gaps, now closed.
- **`.env`:** the entry point loads it only for a live run. No run of this build read it, and none called the service.
- **Patches by the parent session:** the parent session applied the review patches.
- **Shared module:** `tools/json-files/` holds the JSON reads, the atomic write and the read of a file at `HEAD`. `tools/currencies-refresh/` uses it too.
- **Lock:** a killed live run leaves `tools/jewels-curate/.run.lock`, but Ctrl+C removes it. The next run names the file and its process, and the operator deletes it.

## Plan Change Log

- 2026-12-31, review: *Returned model* said "warn and continue". Answers of another model would then be stored under the pinned model, and a resumed run would skip the quality gate for them. The note now refuses them. KEEP: the rest of the client.
- 2026-12-31, independent review of PR #302, three open decisions. The coordinator set these working defaults. The owner has not decided them. The same task authorised the edits of the spine and AGENT-WORKFLOW.md, which the intent contract excludes.
  - **A, retirement:** a calibration case can be retired with a stated reason. AD-52 and A-11 hold the rule. The builder chose the minimum of 10 active and 5 pruned cases. The recheck added a minimum of two pruned cases for each jewel type, and four new pruned cases from the seed.
  - **B, prompt texts:** the `no_clash` criteria ask only about compatibility. The rules now state the boundaries that the seed's results show: Sand Disk and banner modifiers, totems and warcries, life recovered on kill and thresholds from energy shield, and the focus on minion builds.
  - **C, unattended runs:** AGENT-WORKFLOW.md lists `pnpm jewels:curate` with the commands that no agent runs unattended.

## Review Triage Log

### 2026-12-31 — Review pass
- verdicts: 43 findings — high 0, medium 10, low 32, false 1, maybe-false 0
- findings:
  - blind-hunter
    - `[medium]` `[patch]` Answers of another model are stored under the pinned model's key — true, and a resumed run then skips the gate for them. The client now refuses them before the checkpoint.
    - `[low]` `[reject]` The gate blocks a run after an archetype of a calibration case is removed — AD-52 fixes the 25 cases, and the run stops loudly after 3 requests and names the case. Listed as a residual risk.
    - `[low]` `[reject]` The mechanical rules name builds of the present meta — they are prompt text that the operator edits with the pools. The gate judges the result.
    - `[low]` `[patch]` A failed gate repeats on a rerun and the message does not say so — the message now says it.
    - `[low]` `[reject]` One bad answer discards its batch — E02-REQ-08 makes it an error, and a batch costs a fraction of a cent.
    - `[low]` `[reject]` `Retry-After` has no practical bound — AD-52 says to follow it. The operator sees the wait and can stop the run.
    - `[low]` `[patch]` Internal errors print only a name — the code of a file error is now printed too. Defects of the tool itself still show a name only.
    - `[low]` `[patch]` The chaining test cannot fail for its stated reason — true: a healed score below 0.70 can never give a mean of 0.92. The test has a title that says what it proves.
    - `[low]` `[reject]` A key of word characters could pass as an error code — `fetch` puts no header value in `name` or `code`.
    - `[low]` `[reject]` Empty pools give an empty list — an operator would have to empty the file, and git holds the list.
    - `[low]` `[reject]` Hand edits of the list are overwritten — AD-52 says that the tool writes the list, prints the difference, and the operator reviews it in git. A lasting edit goes in the exceptions file.
    - `[low]` `[reject]` The check looks clean without a Weights File — each entry is listed as `weights-absent`, as AD-47 and story 2.1 state.
    - `[low]` `[reject]` The checkpoint is never pruned and has no lock — it is a small local file of a command that one operator runs by hand.
    - `[low]` `[reject]` Operator documentation is missing — the spine owns both commands, and an AGENTS.md line is an agent-context edit. A session rule denies access to `.env.example`, so `TYPESAFE_API_KEY` is not in it. The PR names this.
    - `[low]` `[reject]` The plan was not filled in — it is filled at this step.
    - `[low]` `[patch]` Formatting slips in three tests — corrected.
  - edge-case-hunter
    - `[low]` `[patch]` A jewel type without a pool is not visible — the run now prints how many candidates the Weights File cannot judge. AD-47 keeps such triples.
    - `[medium]` `[patch]` Another model stored under the pinned key — as above.
    - `[medium]` `[patch]` A model change after calibration — as above: each answer must come from the pinned model.
    - `[low]` `[reject]` The run waits before it reports the request limit on attempt 100 — one wasted wait after 100 failed or finished requests. The fix adds a second limit check.
    - `[low]` `[reject]` Very large `Retry-After` — as above.
    - `[low]` `[reject]` A blank exported key hides the one in `.env` — the message names the variable, and Node gives the environment priority everywhere.
    - `[low]` `[reject]` Two runs at once share the checkpoint — as above.
    - `[low]` `[reject]` A failed removal of the temporary file escapes — the run still exits `1` and prints the error code.
    - `[low]` `[reject]` A rename can fail on a locked file under Windows — the run stops loudly, and only one batch is asked again.
    - `[low]` `[reject]` `entries` in `pools.json` is ignored — nobody has a reason to put them there.
    - `[medium]` `[patch]` The first exception breaks a test — the test is now marked as the start state, to remove with the first edit. No other test reads the file.
    - `[medium]` `[patch]` The first pool edit breaks the oracle tests — they now read the pools from the seed. One marked test compares `pools.json` with the seed.
  - verification-gap
    - `[medium]` `[patch]` A rerun after a failed gate is untested — test added.
    - `[low]` `[patch]` A calibration stat without text is untested — test added.
    - `[low]` `[patch]` The ignore test does not read the default path — it does now.
    - `[medium]` `[patch]` Only `503` of the `5xx` answers is tested — 500, 502, 504 and 529 added.
    - `[low]` `[patch]` The dry run after a partial run is untested — added to the resume test.
    - `[medium]` `[patch]` A refused committed list is untested — test added.
  - intent-alignment
    - `[low]` `[reject]` No test runs the entry point with the default paths — `pnpm jewels:curate --dry-run` ran by hand, as the story asks.
    - `[low]` `[reject]` Tests use fixtures and not `data/` — AGENT-WORKFLOW.md requires it. The dry run reads the live files and gives the same counts.
    - `[low]` `[patch]` No test asserts the 48 triples of GM-70 — test added on the seed.
    - `[low]` `[reject]` The tests cannot prove the prompt text — the story leaves that to the first live run.
    - `[false]` `[reject]` AD-52 puts a data test in `packages/sync/src/rare-jewels/` — that is the list data test of story 2.3 (E02-REQ-10).
    - `[low]` `[reject]` No test runs the gate without a key — `pnpm check` itself ran without one.
  - deferred-ledger-audit, must-discharge-audit: zero findings.
  - ocr-delegate
    - `[medium]` `[patch]` A full run may stop at the token limit — the bodies had 5.97 million characters. The criteria are shorter now, and a test keeps a full run below the limit at three characters per token.
    - `[medium]` `[patch]` Another model bypasses the gate — as above.
    - `[low]` `[patch]` Local failures print only `Error` — as above.

### 2026-12-31 — Independent review of PR #302 (bmad-code-review, depth high)
- verdict: fix first. 8 findings, all confirmed against the code and patched. This pass overrules the earlier rejections of the lost batch, the missing lock, the empty pools and the locked file.
  - `[medium]` `[patch]` 1. The start-state tests fail on the first valid edit — lasting checks of `pools.json` and `exceptions.json` replace them.
  - `[medium]` `[patch]` 2. A stat in a wrong slot loses its triples without a name — it is an input error that names the archetype and the stat.
  - `[medium]` `[patch]` 3. The difference is not against the committed list — the run prints it against `HEAD` before the write, shows uncommitted changes, and stops when the file changed.
  - `[medium]` `[patch]` 4. One bad answer discards its batch — the complete answers are saved, then the run stops with the same error.
  - `[medium]` `[patch]` 5. Eight regressions pass every test — each has a test now, and each test failed when its regression was applied.
  - `[low]` `[patch]` 6. Overlapping runs and locked files lose answers — a lock file, three more attempts at a rename, and a temporary file that stays.
  - `[low]` `[patch]` 7. The dry run states no limits — it prints them and a size estimate.
  - `[low]` `[patch]` 8. Smaller items — the source of the rules, the shared helpers, the ignored temporary file, the code `max_tokens_exceeded`, and pools that form no triple.

### 2026-12-31 — Recheck of PR #302 at cde1cd4
- verdict: merge. 5 last points, all confirmed and patched.
  - `[medium]` `[patch]` 1. The gate passes a model that approves every Emerald triple — each jewel type now keeps two negative cases. One proposed Emerald triple is already the edge case `E_NEG_trap_ailment_ev_shade` of the report, so the same pair with Cooldown Recovery Rate gates instead.
  - `[low]` `[patch]` 2. Two valid edits fail `pnpm check` — `operator-files.data.test.ts` checks the pools, exceptions and cases against the live `data/`, and the fixture gives a text to a stat outside the seed.
  - `[low]` `[patch]` 3. The lock message has no process id — it has one now, and Ctrl+C removes the lock.
  - `[low]` `[patch]` 4. The banner rule says "rage" — it says "rage on melee hit".
  - `[low]` `[patch]` 5. The contents line of the spine ends at A-10 — it ends at A-11.

## Design Notes

- **Run order:** arguments, inputs (pools, exceptions, catalogue, weights, committed list, checkpoint), candidates, exception check, `--dry-run` exit, key, calibration, other triples, gates, exceptions, difference, write. A live run takes the lock before the inputs. Everything before the key costs nothing.
- **`.env`:** the script is `node tools/jewels-curate/jewels-curate.ts`, without `--env-file-if-exists`. The entry point calls `process.loadEnvFile` only for a live run and only when the file exists. A dry run therefore never reads it. A blank key counts as unset.
- **Injection:** the run takes paths, a function that gives the key, the HTTP port, sleep, clock and outputs. No test uses a default path for a write.
- **Input checks:** parse the pools with the tracked-file schema and no entries, so that a stat in both slots fails before any spend. Name the archetype and the stat for a missing catalogue text. Calibration stats need a text too.
- **Heal gate:** a quadruple is `2P+2S` inside one archetype, and it is legal when its four triples are all candidates. Exactly one is pruned by the first gate. Collect promotions from first-gate results, then apply them together.
- **Exact mean:** compare the decimal sum of the three scores with `3 × 0.92`, on scaled integers and without an epsilon. A value such as 0.9199999999 must not round up to the bound.
- **Calibration:** use the *Expected* column of report §4.2, not the prefix of the case id: 14 keep (with `E_EDGE_monk_dual_ele_freeze` and `E_EDGE_impale_sand_disk`), 7 prune, 4 edge (with `E_NEG_trap_ailment_ev_shade`). The verdict is the first gate only. Each case maps to one seed entry by its three texts and jewel type. Calibration answers go to the checkpoint and also serve the full run.
- **Batches:** group by jewel type, up to 100 triples each. A fresh full run is 3 calibration requests and 40 others. The dry run prints the requests that remain after the checkpoint.
- **Question key:** `<triple>__<question>`, where `<triple>` is the canonical key.
- **Checkpoint key:** model id, a digest of `state` and the full questions of that triple with modifier texts and criteria, and the canonical key. Save atomically after each request. A corrupt file exits `1`.
- **Limits:** they count one run. Each attempt counts as a request, so a retry cannot pass the cap. Check both limits before each attempt.
- **Retry:** only `429` and `5xx`. `Retry-After` is seconds or an HTTP date. Otherwise wait 2, 4, 8, then 15 s. A thrown fetch error or a timeout exits `1` at once.
- **Errors never quote the service or the runtime:** print the status, or the error name and cause code. An invalid header error of `fetch` contains the key.
- **Returned model:** another name than the pinned one exits `1` before the answers are stored, because the quality gate judged the pinned model only.
- **State and criteria** come from report §4.1, §4.2, §5 and the archetype summaries. They are prompt text, not game facts, so nothing goes to `game-mechanics.md`.
- **List check:** optional path argument, default `data/rare-jewels/tracked.json`. An absent or refused list, or a refused Weights File, exits `1` with the path. An absent Weights File gives `weights-absent` for each active entry and exit `0`.

## Verification

**Commands:**
- `pnpm exec vitest run --project root --project eslint-config jewels-curate json-files currencies-refresh hand-listed-coverage directory-structure ai-name-fence` -- expected: all pass
- `pnpm jewels:curate --dry-run` -- expected: 3,892 candidates, 43 requests, exit 0
- `pnpm check` -- expected: exit 0
- `git status --short packages data docs/initiative-rare-jewels/seed` -- expected: empty

The page cannot change: no file under `packages/` or `data/` changes, so there is no agent browser list.

## Auto Run Result

Status: built

- **Summary:** `pnpm jewels:curate` forms the candidates, asks the AI service, decides by the rules of `AD-52` and writes the list. `pnpm rare-jewels:check` checks a list offline. The seed proves the candidates and the decisions.
- **Files changed:**
  - `tools/jewels-curate/`: both commands, pools, exceptions, candidates, questions, gates, HTTP client, checkpoint, calibration cases and tests
  - `test/fixtures/jewel-weights.json`, `test/fixtures/frozen-data/README.md`: the real jewel pools for the tests
  - `tools/json-files/`, `tools/currencies-refresh/`: the shared file module and its second user
  - AD-52, A-11 and *Enforcement* of the rare-jewels spine, and AGENT-WORKFLOW.md: the decisions of the independent review
  - `package.json`, `tsconfig.tools.json`, `vitest.config.ts`, `test/hand-listed-coverage.test.ts`, `.gitignore`: scripts, registrations and the ignored checkpoint
- **Review:** 43 findings from seven lenses. 20 were patched as 6 medium and 9 low fixes. 23 were rejected, each with its reason in the triage log. Nothing was deferred.
- **Independent review:** 8 more findings, all patched (see the triage log).
- **Follow-up review:** true. No later review has read the new `no_clash` criteria and rules.
- **Verification:** `pnpm check` 8 of 8 passed with no key in the environment. The targeted suites passed with 292 tests. `pnpm jewels:curate --dry-run` gave 3,892 candidates, 43 requests and about 1,440,000 input tokens with exit `0`. Two retired cases, an edited pool summary and a new exception each passed every tool test. `packages/`, `data/` and the seed are unchanged.
- **Residual risks:**
  - The rules and criteria texts are new, and only a live run can prove them. Compare the list of the first live run with the seed before you accept it. Look first at Sand Disk with one banner modifier, totem with warcry, energy shield with life recovered on kill, and focus energy shield with a minion modifier. The quality gate does not cover these groups.
  - The token count of a full run is an estimate, because the service's tokenizer is not known. A run that reaches the limit resumes from the checkpoint.
  - The seed is promoted without a run, so no answers are stored. The first run after any edit asks all 43 requests and can change entries that the operator did not touch. The difference shows them.
  - `pnpm rare-jewels:check` without a path exits `1` until story 2.3 commits the list.
- **Story acceptance:** skipped. `sprint-status.yaml` has no key for this initiative, and its `2-2-` key belongs to an older story.
