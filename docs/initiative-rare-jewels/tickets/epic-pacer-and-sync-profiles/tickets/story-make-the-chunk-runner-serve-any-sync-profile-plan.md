---
title: 'Make the chunk runner serve any sync profile'
type: refactor
ticket: '3'
created: '2026-12-31'
status: built
baseline_revision: '355ba3e7ab4d6c3c4d7a990ca3db81b9f002ef08'
route: full
route_source: auto
risk: high
review: thorough
review_source: auto
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, must-discharge-audit, ocr-delegate, control-flow-comparison]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - docs/initiative-rare-jewels/tickets/epic-pacer-and-sync-profiles/tickets/story-make-the-chunk-runner-serve-any-sync-profile.md
  - packages/sync/src/chunk/run-chunk.ts
  - packages/sync/src/chunk/run-chunk/run-start.ts
  - packages/sync/src/chunk/run-chunk/run-state.ts
  - packages/sync/src/chunk/run-chunk/test-support.ts
  - packages/sync/src/compose-chunk.ts
  - packages/sync/src/sync/session-state.ts
  - packages/sync/src/sync/session-inputs.ts
  - packages/core/src/chunk-order.ts
warnings: [oversized]
deferred: []
---

<intent-contract>

## Intent

**Traces:** E01-REQ-08, INV-3, INV-13, INV-14, INV-15

**Problem:** The chunk runner accepts only `TrackedEntry` and reads fixed paths under `data/`. A second workload would need a copy of the runner, with a second lock rule and a second failure path.

**Approach:** Add the one profile descriptor of `AD-46` (rare-jewels spine), with the crafting-bases descriptor as the default. Each place that `AD-46` lists reads its paths, parser, key, order, step, checks and refusals from it.

## Boundaries & Constraints

**Always:** INV-3, INV-13, INV-14, INV-15. Keep each output byte, exit code, log line and request order of a crafting-base run. A caller that passes no descriptor compiles and behaves as before. Both profiles use the one `LOCK_PATH`.

**Never:** Edit an existing `*.test.ts` file or a `test-support.ts` file, `sync.ts`, `sync-batch.ts`, `dry-run.ts`, `pricing/price-entry.ts`, `packages/core/src/index.ts`, `packages/contracts/`, `docs/stories/sprint-status.yaml` or `data/`. No `POE_SYNC_PROFILE` and no penalty memory across profiles (story 1.2). No rare-jewels path, step or descriptor (stories 1.2, 3.1, 3.2). No type cast that hides a descriptor mismatch.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E01-REQ-08, INV-13 | Second descriptor | Test descriptor with its own four paths and a small entry type; root `data/` files present | Chunk completes; writes only the descriptor's paths; each root file keeps its bytes | No error expected |
| E01-REQ-08, INV-3 | Key and order | Two or more entries, one completed before | The descriptor's key function and order decide the visits and the completed keys | No error expected |
| E01-REQ-08, INV-14 | Lock held | Fresh `data/sync.lock` | `busy`, step and gate not called | No error expected |
| E01-REQ-08 | Invalid tracked file | Test descriptor | Error and report record name the descriptor's tracked path | `DataFileError` |
| E01-REQ-08 | Pinned excess | Test descriptor | Message names the descriptor's tracked path | `PinnedCapExceededError` |
| E01-REQ-08 | Refusal class | Error class only the test descriptor names | `isRefusal` true with it, false with the default | No error expected |
| E01-REQ-08 | Run-start gate throws | Checks returned marks and records, then the gate throws | Report holds the check records, then the failure record; no request; no dataset or progress write | Original error rethrown |
| E01-REQ-08 | Session inputs | Test descriptor | Only its own tracked file is in the signature, beside the shared inputs | No error expected |
| E01-REQ-08, INV-15 | No descriptor | Every existing caller | Same as before | Unchanged |

</intent-contract>

## Code Map

All paths below are in `packages/sync/src/` unless they start with `packages/`.

- `chunk/sync-profile.ts` -- new. The descriptor type and `CRAFTING_BASES_PROFILE`. Shape in Design Notes. It takes over the crafting-base body of `checkRunStart` from `run-start.ts`.
- `chunk/run-chunk/data-paths.ts` -- keep the four constants: `sync.ts`, `dry-run.ts`, `curation/check.ts` and test support import them. The default descriptor is built from them.
- `chunk/run-chunk.ts` -- `ChunkStep`, `GateContext`, `ChunkLoadContext`, `ChunkSetup`, `ChunkPorts` get `Entry = TrackedEntry`. `runChunk` takes the descriptor as an optional second argument. `RunContext` carries it. Reads the previous report from it.
- `chunk/run-chunk/run-state.ts` -- `RunState`, `RunContext`, `RunStateInput` and helpers get the type parameter.
- `chunk/run-chunk/run-start.ts` -- `loadRunInputs`, `checkRunStart`, `planOrder`, `runLeagueGate`. See the hot spot below.
- `chunk/run-chunk/step-loop.ts` -- `canonicalKey(next.entry)` becomes the descriptor's key. Nothing else in the control flow changes.
- `chunk/run-chunk/failure-records.ts` -- takes the key of the current entry, not the entry, or the descriptor.
- `chunk/run-chunk/chunk-ending.ts`, `chunk/run-chunk/failure-path.ts` -- type parameter only (plus the key at the call of `failureRecords`). The story's file list omits both; they receive `RunState`.
- `chunk/run-chunk/pause-deferral.ts`, `publish-artifacts.ts`, `write-report.ts` -- fixed paths become the descriptor's paths.
- `chunk/publish-dataset.ts` -- `buildDatasetFile` keys through the descriptor.
- `chunk/catalogue-check.ts`, `chunk/cross-file-gate.ts` -- crafting-base checks that the default descriptor calls. Edit only if a type must become general.
- `pinned-cap.ts` -- `checkPinnedCap` gets the descriptor; the message starts with its tracked path. Needs only `status` of an entry.
- `compose-chunk.ts` -- `composeChunk` takes the descriptor; the load hook calls its step factory in place of `createPricingStep` and passes it to `checkPinnedCap` and `runChunk`. `wrapStep` follows the entry type.
- `sync/session-inputs.ts` -- `INPUT_PATHS` stays exported, same order, as the default. `inputSignature` and `pendingNotBefore` take the descriptor.
- `sync/session-wait.ts` -- optional field on `WaitPorts`; both `inputSignature` calls use it.
- `sync/session-state.ts` -- `isRefusal` is private and used by `isBackoff` and `waitAfterError`. Export it with a descriptor argument; `nextWait` and `nextState` read it from the optional `profile` of `ChunkContext`.
- `auth-status/auth-status.ts` -- optional field on `AuthStatusDependencies`; reads its progress path.
- `index.ts` -- export the descriptor type and the default.
- `packages/core/src/chunk-order.ts` -- generic over `Pick<TrackedEntry, 'status'>`, with a second argument for key and order. `core` cannot import from `sync` (`no-core-to-sync`), so that argument is a structural type which the descriptor satisfies.

**Hot spot.** The run start does this sequence today, and each step before a throw is visible in the failure report: load tracked, load dataset, `load` hook (its records go to state), catalogue, weights read, `coverageFigures` to state, catalogue check, `marked` and `checkRecords` to state, then the cross-file gate. Keep this order.

## Tasks & Acceptance

**Execution:**
- [x] `packages/core/src/chunk-order.ts` -- make key and order arguments, with crafting-base defaults -- the order serves any entry
- [x] `packages/sync/src/chunk/sync-profile.ts` -- add the descriptor and the default -- one object for each profile
- [x] `packages/sync/src/chunk/run-chunk.ts` and the eight helpers in `chunk/run-chunk/` that the Code Map names -- take the descriptor -- one general runner
- [x] `packages/sync/src/chunk/publish-dataset.ts`, `pinned-cap.ts`, `compose-chunk.ts` -- take the descriptor -- same reason
- [x] `packages/sync/src/sync/session-inputs.ts`, `session-wait.ts`, `session-state.ts`, `auth-status/auth-status.ts` -- take the descriptor -- same reason
- [x] `packages/sync/src/index.ts` -- export the new symbols -- stories 1.2 and 3.2 use them
- [x] `packages/sync/src/chunk/sync-profile.test.ts` -- cover each matrix row under a test descriptor, with the helpers of `chunk/run-chunk/test-support.ts` -- proves the general runner

**Acceptance Criteria:**
- E01-REQ-08: The descriptor shall hold the paths, the tracked-file parser, the key function, the entry order, the pricing step and the run-start checks.
- E01-REQ-08: The runner and its helpers shall contain no fixed data path and no call of `canonicalKey`.
- E01-REQ-08: `composeChunk` with a descriptor shall price with the step of that descriptor.
- INV-15: The diff shall change no existing test file.

## Implementation Notes

- Overloads carry the default on `runChunk`, `composeChunk`, `chunkOrder` and `buildDatasetFile`. A call with another entry type and no descriptor does not compile.
- `ChunkContext` holds the descriptor for `nextWait` and `nextState`. Both read one context, so they cannot disagree, and the four-parameter lint limit holds.
- `league/league-gate.ts` is an addition to the Code Map: its gate accepts `GateContext<unknown>`, a type change only.
- The new tests are three files and a support file, because of the 300-line lint limit.
- The story's list of touched files was corrected in this change: three files added, three removed that need no edit.
- One note went to the entry of story 1.2: `sync.ts`, `sync-batch.ts` and the `auth-status` command still use the default.
- One note went to the entry of story 3.2: the run-start context holds entries only, so its parser must attach the archetypes that `rareJewelLegality` needs. A throwaway descriptor on the types of story 2.1 compiled with no runner change.
- `baseline_revision` is the base after the rebase onto story 2.1. The work started from 2d03fe9.
- No acceptance edit in `sprint-status.yaml`: its `1-3-` key belongs to an older crafting-base story.

## Plan Change Log

## Review Triage Log

### 2026-12-31 — Review pass
- verdicts: 32 findings — high 0, medium 4, low 21, false 7, maybe-false 0
- findings:
  - `[low]` `[reject]` blind: partial run state is lost if a crafting-base check throws — `checkCatalogue` and `checkWeightsIds` do not throw on schema-parsed input, and incremental writes would need a callback in the descriptor.
  - `[false]` `[reject]` blind: `gate` accepts an async function — `@typescript-eslint/no-misused-promises` is an error here. A probe file with an async `gate` failed the lint.
  - `[low]` `[patch]` blind: two ways to refuse, one drops the records — the comment on `checkRunStart` now says to refuse in `gate`.
  - `[false]` `[reject]` blind: `failure-records.ts` hard-codes the crafting-base refusal — AD-47 adds the rare-jewels checks to `CrossFileCheckSchema`, so a legality violation can throw `CrossFileGateError` and gets one record for each check.
  - `[medium]` `[patch]` blind: a forgotten descriptor falls back silently — the story requires the default. The descriptor moved into `ChunkContext`, which leaves one place fewer to forget, and story 1.2 has a note with each place.
  - `[medium]` `[patch]` blind: `nextWait` and `nextState` take the descriptor in different ways — same entry. Both now read it from `ChunkContext`.
  - `[low]` `[patch]` blind: no test of a progress write on a yield — added a `429` case that reads the descriptor's progress file.
  - `[medium]` `[patch]` blind: the tracked-list date is untested — the first runner test now has a different commit date for each tracked file.
  - `[low]` `[reject]` blind: `explainTrackedVersion` and `wrapStep` untested for a second descriptor — both are passed through unchanged, and the default path tests them.
  - `[low]` `[reject]` blind: pinned order untested for another entry type — the row logic is the same code for each type, and PA-8 allows no pinned triple.
  - `[low]` `[reject]` blind: `auth-status.ts` loads the pricing stack — offline and with no side effect. A second module for the paths would split the one descriptor.
  - `[low]` `[patch]` blind: `CuratedEntry` is not exported — added to `index.ts`. The second private copy in `core` stays, because the story freezes `core/src/index.ts` unless an exported type changes its name.
  - `[low]` `[patch]` blind: the story's file list names files that need no edit — removed.
  - `[low]` `[patch]` blind: two comments describe one profile — both corrected.
  - `[false]` `[reject]` edge-case: async `gate` — same evidence as above.
  - `[false]` `[reject]` edge-case: a check that reads an unwatched file — AD-44 limits the rare-jewels profile to its own files and the shared inputs, and all of these are watched.
  - `[medium]` `[patch]` verification-gap: the tracked-list date is untested — same entry as above.
  - `[low]` `[patch]` verification-gap: the `until` wait with `orInputChange` is untested under a second descriptor — the wait test now runs both kinds.
  - `[low]` `[reject]` intent: no new test for "no behaviour change" — the existing suites and the equal `sync:dry` output are the evidence that the story names.
  - `[low]` `[reject]` intent: no complete session under a second descriptor — the story freezes `sync.ts`.
  - `[low]` `[reject]` intent: "no request" is inferred from no step and no gate call — these are the only two callers of the network in the runner.
  - `[low]` `[reject]` intent: timing of `coverageFigures` — same as the first finding.
  - `[low]` `[patch]` intent: changed files differ from the story's list — list corrected.
  - `[low]` `[reject]` control-flow: A1, run state is written later in the offline checks — same as the first finding.
  - `[low]` `[reject]` control-flow: A2, the failing key is computed for each error class — the key function is pure, and the call is inside `attempt`.
  - `[low]` `[reject]` control-flow: A3, extra promise layers — no read, write, request or clock call moves.
  - `[low]` `[reject]` control-flow: A4, `auth-status` loads more — same as the blind finding.
  - `[false]` `[reject]` control-flow: B1, the commands pass no descriptor — the story requires it. The note to story 1.2 names each place.
  - `[low]` `[patch]` control-flow: B2, silent default — same entry as the blind finding.
  - `[false]` `[reject]` control-flow: B3, failure records know one gate — same evidence as the blind finding.
  - `[false]` `[reject]` control-flow: B4, the abort path knows only the errors of `price-entry.ts` — story 3.1 shares that file, so the rare-jewels step throws the same classes.
  - `[low]` `[reject]` control-flow: B5, a duplicate-key message says "dataset.json" — the error prefix gives the correct path, and `contracts` is outside this story.
- lenses with zero findings: deferred-ledger-audit, must-discharge-audit, ocr-delegate. `impeccable-design-review` did not run, because no web file changed.

### 2026-12-31 — Independent review of PR 301 (bmad-code-review, depth high)
- verdict: merge. 4,000 random offline scenarios gave identical traces on base and head.
- findings: 6, all confirmed and patched. For F1 to F4, only the new test of `crafting-bases.test.ts` fails on the mutant.
  - `[medium]` `[patch]` F1: no test pinned the crafting-base tie-break on the runner path — added.
  - `[medium]` `[patch]` F2: no test pinned the shared input paths — added, with seven literal paths.
  - `[medium]` `[patch]` F3: no test said that a pinned excess is a refusal — added, for both descriptors.
  - `[low]` `[patch]` F4: no test pinned catalogue records before weights records — added.
  - `[medium]` `[patch]` F5: the note to story 3.2 omitted the refusal list and the mapping of a violation — corrected, and the edit of `session-state.ts` removed there.
  - `[low]` `[patch]` F6: this plan had an old baseline and an old line on `nextWait` — corrected.

## Design Notes

```ts
type CuratedEntry = Pick<TrackedEntry, 'status'>;

interface ProfileFiles {               // what the session and auth-status need, free of Entry
  readonly paths: { readonly tracked; dataset; report; progress: string };
  readonly refusals: readonly RefusalClass[];
}
interface SyncProfile<Entry extends CuratedEntry> extends ProfileFiles {
  readonly parseTracked: (data: unknown) => EnvelopeResult<{ readonly entries: readonly Entry[] }>;
  readonly explainTrackedVersion?: VersionRefusalExplainer;
  readonly keyOf: (entry: Entry) => string;
  readonly compareEntries: (left: Entry, right: Entry) => number;
  readonly createStep: (options: PricingStepOptions) => ChunkStep<Entry>;
  readonly checkRunStart: (context: RunStartContext<Entry>) => Promise<RunStartCheck>;
}
```

- **Entry order** is the comparator that breaks a tie in the rotation. The rotation rows of price checker AD-7 stay in `chunkOrder` for each profile.
- **Run-start checks.** `RunStartContext` holds `fs`, `entries`, `dataset`, `ids` and `log`. `RunStartCheck` holds `coverageFigures`, `marked`, `records`, `excludedKeys`, `orderDataset`, and `gate`, a function that throws a refusal. The runner stores the result in state first and calls `gate` second. This keeps the hot-spot sequence, and it lets story 3.2 mark, exclude, log and refuse with no change to the runner.
- **Refusals.** An unreadable input file, `PinnedCapExceededError` and `LeagueMismatchError` come from shared code, so `isRefusal` accepts them for each profile. A descriptor names only its own classes. For crafting bases these are `CrossFileGateError` and `UnknownClassBaseTypeError`.
- **Default with a type parameter.** `f<E>(x, profile: SyncProfile<E> = CRAFTING_BASES_PROFILE)` does not type-check. Use overloads: one with no descriptor, fixed to `TrackedEntry`, and one generic that requires it. A caller with another entry type then cannot omit it. A function that reads only `ProfileFiles` or `status` needs no overload.
- A comment states only a non-obvious why, in at most three lines (AGENTS.md).

The plan needs no agent browser list. The page imports neither `sync` nor `chunkOrder`, so the change in `packages/core/` cannot reach it.

## Verification

**Commands:**
- `pnpm exec vitest run --project sync --project core` -- expected: all pass
- `git diff --diff-filter=MD --name-only <baseline> -- '*.test.ts' '*.test.tsx' '*test-support*'` -- expected: no output
- `pnpm sync:dry > /tmp/dry-after.txt 2>&1; cmp /tmp/dry-before.txt /tmp/dry-after.txt` (Git Bash) -- expected: exit 0, no output
- `pnpm check` -- expected: exit 0

## Auto Run Result

Status: built

**Summary:** The chunk runner, `composeChunk`, the session helpers and `auth-status` take one profile descriptor. A caller that passes none gets the crafting bases, with the same output as before. No command passes a descriptor yet.

**Files changed:**
- `packages/sync/src/chunk/sync-profile.ts` -- new: the descriptor types and `CRAFTING_BASES_PROFILE`
- `packages/core/src/chunk-order.ts` -- key and tie-break are arguments
- `packages/sync/src/chunk/run-chunk.ts` and nine helpers in `chunk/run-chunk/` -- paths, parser, key, order and checks from the descriptor
- `packages/sync/src/chunk/publish-dataset.ts`, `pinned-cap.ts`, `compose-chunk.ts`, `league/league-gate.ts` -- general entry type, descriptor paths and step
- `packages/sync/src/sync/session-inputs.ts`, `session-state.ts`, `session-wait.ts`, `auth-status/auth-status.ts` -- descriptor paths and refusals
- `packages/sync/src/index.ts` -- exports
- `packages/sync/src/chunk/sync-profile.test.ts`, `chunk/sync-profile/session.test.ts`, `chunk/sync-profile/crafting-bases.test.ts`, `chunk/sync-profile/test-support.ts` -- new tests

**Review:** eight lenses, 32 findings. One lens is the independent comparison of the old and new control flow that the story asks for. It found no observable difference on the default path. Patched entries: 2 medium and 7 low. Deferred: none. The Review Triage Log gives the reason for each rejected finding.

**Follow-up review:** not recommended by this run. Two medium entries were patched, a missing test and the place of one optional field, and no unverified risk remains from them.

**Verification:** `sync` and `core` pass, `pnpm check` 8 of 8, `pnpm sync:dry` equal byte for byte to `master` at 355ba3e, and no existing test or test-support file in the diff.

**Agent browser checks:** none apply. The page imports neither `sync` nor `chunkOrder`.

**Residual risks:** story 1.2 must pass the active descriptor in five places of `sync.ts`. A missed place compiles and uses the crafting bases.
