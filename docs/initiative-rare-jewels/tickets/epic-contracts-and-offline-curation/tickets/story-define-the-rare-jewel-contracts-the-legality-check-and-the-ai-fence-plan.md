---
title: 'Define the rare-jewel contracts, the legality check and the AI fence'
type: feature
ticket: '1'
created: '2026-12-31'
status: built
baseline_revision: '825cf7908c21e66f636356a3fcaf642d3ec2ea07'
route: full
route_source: auto
risk: high
review: thorough
review_source: auto
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, must-discharge-audit, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - docs/initiative-rare-jewels/tickets/epic-contracts-and-offline-curation/tickets/story-define-the-rare-jewel-contracts-the-legality-check-and-the-ai-fence.md
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/domain/game-mechanics.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - packages/contracts/src/index.ts
  - packages/contracts/src/index.test.ts
  - packages/contracts/src/tracked-entry.ts
  - packages/contracts/src/sync-run-report.ts
  - packages/core/src/cross-file.ts
  - packages/core/src/index.ts
  - depcruise.rules.mjs
  - tools/boundary-check/boundary.test.ts
  - test/directory-structure.test.ts
warnings: [oversized]
deferred: []
---

<intent-contract>

## Intent

**Traces:** E02-REQ-01, E02-REQ-02, E02-REQ-03, E02-REQ-04, E02-REQ-11, INV-1, INV-2, INV-3, INV-15, INV-17, INV-19

**Problem:** Curation, sync, valuation and the page will all read one list of jewel triples, and no format, key or legality check exists for it. Nothing stops a runtime package from reaching the offline AI tool.

**Approach:** Add the tracked-file schema and canonical key of `AD-47` to `contracts`, one pure legality check to `core`, the new check values to the sync report, and two fences: a dependency rule and a source scan.

## Boundaries & Constraints

**Always:** INV-1 (three jewel types only), INV-2 (legal triples only), INV-3 (one price per triple), INV-15 (Crafting Bases and Advisor untouched), INV-17 (offline AI only), INV-19 (pruned is out). A load refuses bad data and never repairs it, so unsorted arrays fail. `core` stays pure. Legality never reads `ModifierWeight.weight`.

**Never:** Change the crafting-base tracked schema, an existing check name, `data/`, `packages/advisor`, or a spine, PRD or ticket file. No curation tool, check command or network call (story 2.2). No seed promotion (story 2.3). No quadruple logic (story 4.2). No refusal that `AD-47` or the story does not list. No `index.ts` below `packages/*/src/`.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E02-REQ-01, INV-1 | Jewel types | `Ruby`, `Emerald`, `Sapphire`, `Diamond`, `Time-Lost Ruby` | First three parse | Last two fail |
| E02-REQ-01, INV-19 | Status | `active` with a reason, `pruned` without one, `pinned` | None parses | Each fails |
| E02-REQ-02, INV-3 | Labels differ | Equal type and stats, different tags, split and status | Equal keys | none |
| E02-REQ-02 | Known triple | One Ruby triple | Exactly `["rare-jewel-3mod","Ruby",id,id,id]` as JSON, ids sorted | none |
| E02-REQ-03, INV-3 | Duplicate | Two entries with one key | none | Parse fails and names the key |
| E02-REQ-03 | Other refusals | One file each: unknown tag; tag of another jewel type; stat in both slots of one type; stat outside the pools of a tag; split against slots; unsorted or repeated `statIds`; unsorted, repeated or empty tags; repeated archetype id | none | Each fails with its own message |
| E02-REQ-11, INV-2 | Violations | Two stats of one mod group; two stats that tags keep apart; a stat outside a complete pool | One violation each, with its own check name | none |
| E02-REQ-11, INV-2 | Partial pool | A stat in neither slot, alone; then also with a GM-15 break of the other two | `unvalidated: partial-pool`; then the violation only | none |
| E02-REQ-11, INV-2 | Wrong slot, no pool | A `partial` pool that lists a prefix stat only as a suffix; a Weights File with no pool for the type | Violation; then `partial-pool` | none |
| E02-REQ-11, INV-19 | Pruned | An illegal triple and an unlisted stat, both pruned | No result | none |
| E02-REQ-11 | No Weights File | `undefined` | `weights-absent` for each active entry, no violation | none |
| E02-REQ-11 | Report version | The constant, and a `1.5.0` report | `1.6.0`; the older report parses | none |
| E02-REQ-04, INV-17 | Import fence | A `sync` fixture that imports from `tools/jewels-curate/` | One new edge in `EXPECTED_VIOLATIONS` | severity `error` |
| E02-REQ-04, INV-17 | Name fence | `packages/`; then a string with the host name, and one with the key name | Pass; then failures that name the file | none |

</intent-contract>

## Code Map

- `packages/contracts/src/` -- holds exactly its `OVER_CAP` of 44 files. Put every new file under `rare-jewels/`.
- `packages/contracts/src/tracked-entry.ts` -- reuse `CurationStatusSchema` (`.exclude(['pinned'])`), `PrunedReasonSchema`, and the `superRefine` style.
- `packages/contracts/src/envelopes/tracked-file-checks.ts` -- model for file-level refusals and messages (`checkUniqueKeys`). Not exported; do not change it.
- `packages/contracts/src/canonical-key.ts` -- `compareByCodeUnit`. `packages/contracts/src/modifier-reference.ts` -- `StatIdSchema`. Import modules, not the barrel.
- `packages/contracts/src/sync-run-report.ts:51` -- version constant and its history comment. `CrossFileCheckSchema` -- append the new values last. `carryRecords`, `web` and `advisor` need no change: nothing enumerates the values.
- `1.5.0` pins: `packages/contracts/src/index.test.ts:59`, `packages/contracts/src/sync-run-report.test.ts:79`. `data/sync-report.json` stays at `1.5.0`.
- `packages/core/src/probability.ts` -- reuse `poolOf(weights, 'jewel', jewelType)`, `isExcludedBy(candidate, first)`, `isUntrackable`, type `Slot`.
- `packages/core/src/cross-file/complete-pool.ts` -- `COMPLETE`, so that `isUntrackable` reads only `not-in-game`.
- `packages/core/src/cross-file.ts` -- `checkClass` returns early on a partial pool. Do NOT copy that: here a partial pool only decides the fate of an unlisted stat.
- `packages/core/src/cross-file/test-support.ts` -- `tier`, `line`, `pools`, `weightsOf` for tests.
- `tools/boundary-check/boundary.test.ts` -- expects exactly one fixture edge per rule, in `localeCompare` order of rule name.
- `test/no-hardcoded-rate-limits.test.ts`, `test/directory-structure.test.ts` (`repositoryFiles`) -- models for a scan with a self-check.

## Tasks & Acceptance

**Execution:**
- [x] `packages/contracts/src/rare-jewels/stat-slot.ts` (+ test) -- `rareJewelStatSlots(archetypes)` returns a lookup `(jewelType, statId) => 'prefix' | 'suffix' | undefined` -- the pools are the only source of a slot, for the schema, `core` and later stories.
- [x] `packages/contracts/src/rare-jewels/canonical-key.ts` (+ test) -- `rareJewelCanonicalKey({ jewelType, statIds })`, which sorts a copy of the ids -- one key.
- [x] `packages/contracts/src/rare-jewels/tracked-file.ts` (+ test) -- `RareJewelTypeSchema`, `RareJewelSplitSchema`, `RareJewelStatusSchema`, `RareJewelArchetypeSchema`, `RareJewelTrackedEntrySchema`, `RareJewelTrackedFileSchema`, their types, and `RARE_JEWELS_TRACKED_SCHEMA_VERSION = '1.0.0'` -- strict objects; split the file checks into their own module if the file grows.
- [x] `packages/contracts/src/sync-run-report.ts` (+ test) -- append `rare-jewel-mod-group`, `rare-jewel-blocked-tag`, `rare-jewel-slot-pool`; version `1.6.0`; a test that a `1.5.0` report parses through `parseEnvelope`.
- [x] `packages/contracts/src/index.ts`, `index.test.ts` -- export the new symbols; cover them; move the version pin.
- [x] `packages/core/src/rare-jewels/legality.ts` (+ test), `packages/core/src/index.ts` -- the two functions of Design Notes.
- [x] `depcruise.rules.mjs`, `tools/boundary-check/boundary.test.ts`, `tools/boundary-check/fixture/forbidden/packages/sync/src/index.ts`, `tools/boundary-check/fixture/forbidden/tools/jewels-curate/index.ts` -- rule `no-package-to-jewels-curate` from `^packages/` to `^tools/jewels-curate/`, and its one edge.
- [x] `test/ai-fence/ai-name-fence.test.ts` -- scan every tracked or unignored file under `packages/`, tests included, for the host and the key name, case-insensitive. Report file and line. No file under `packages/` may spell either name.
- [x] Seed probe, not committed -- map `docs/initiative-rare-jewels/seed/curated-jewel-pools-final.json` to the new format (`className`→`jewelType`, `shape` `2P1S`→`2P+1S`, `statusReason`→`prunedReason` on pruned only, `builds`→`summary`, sort `statIds` and tags), parse it, and run legality with `data/weights.json`. Record the output in Implementation Notes and delete the script -- proves that the contract fits the approved data.

**Acceptance Criteria:**
- E02-REQ-02: The canonical key shall not change WHEN the order of `statIds` in its input changes.
- E02-REQ-11, INV-2: WHEN the seed probe runs, the schema shall accept all 3,892 entries, and legality shall return 0 violations and 48 `partial-pool` entries.
- E02-REQ-11: The legality result shall list each entry at most once per check, and never as both a violation and unvalidated.
- E02-REQ-04, INV-17: The import rule shall run in the shipped `depcruise` configuration.
- INV-15: The existing suites shall pass with no change apart from the version pins and the one new fixture edge.

## Implementation Notes

- **Seed probe (2026-12-31, script deleted):** the schema accepted 25 archetypes and 3,892 entries, 2,982 of them active. Legality returned 0 violations and 48 `partial-pool` entries. All 48 are `Sapphire` and hold `explicit.stat_3102607795` (GM-70).
- The file checks live in `packages/contracts/src/rare-jewels/tracked-file-checks.ts`, apart from the schemas.
- A stat in both slots of one jewel type has no slot in the lookup, so the split check skips it.

### Agent browser checks (after review)

- Session `poe-33dda7536797`, 2026-12-31 01:50 to 01:52 +0100, `git rev-parse HEAD` `51cf60301740ced0ead8de939cde4af6bdf55a45`, clean tree. A separate `vite build` output, served by `vite preview` on port 4391 and stopped after the run.
- `/` renders 20 ranked rows and the appendix heading, with no page error and no console message. Screenshot: `C:/Users/ilyal/AppData/Local/Temp/rj21-shots/page.png`.
- The filter modal opens with its lead text, the file name field and the disabled download button. No file was downloaded. Screenshot: `C:/Users/ilyal/AppData/Local/Temp/rj21-shots/filter.png`.
- No request has `rare-jewel` in its path, and the script holds no `rare-jewel-3mod`.

## Plan Change Log

## Review Triage Log

### 2026-12-31 — Review pass
- verdicts: 28 findings — high 0, medium 0, low 19, false 9, maybe-false 0
- findings:
  - blind-hunter
    - `[low]` `[reject]` Pairwise checks miss a three-way tag cycle — no jewel pool has a `blockedByTags` value, and the story defines the test as one of a pair. A joint search adds code for a state nobody has shown.
    - `[false]` `[reject]` An absent Weights File hides a missing slot — the story asks for `weights-absent` and no violation there, and a parsed file cannot hold a stat with no slot.
    - `[false]` `[reject]` `COMPLETE` on a partial pool — the story asks whether the pool lists the stat, and a tier with a null second line still lists it.
    - `[low]` `[reject]` A stat on one line of a hybrid tier counts as listed — a jewel modifier has one stat line (GM-66).
    - `[low]` `[reject]` Details omit the mod group and tags — the detail names both stats and the check, which is enough to find the entry.
    - `[low]` `[reject]` An omitted tag is not detected — the intent limits the refusals to the list of AD-47. Story 2.2 forms tags from the pools.
    - `[low]` `[patch]` Empty archetype `id` and `name` load — `.min(1)` added, also on each tag. Repeated pool ids are harmless and stay.
    - `[low]` `[reject]` The slot-conflict message names no archetype — it names the stat and the jewel type.
    - `[low]` `[reject]` The import rule sees direct edges only — no package imports from `tools/`, and the story asks for the direct edge.
    - `[low]` `[reject]` The fixture edge starts only in `sync` — the spine sets one edge per rule, from `sync`.
    - `[false]` `[reject]` The name scan imports `run` from another tool — `test/directory-structure.test.ts` does the same, and a removal fails loudly.
    - `[low]` `[reject]` Stale test title on the version pin — older than this change.
    - `[low]` `[patch]` No test parses a report with a new check value — test added.
  - edge-case-hunter
    - `[low]` `[reject]` Tag cycle — as the first row.
    - `[low]` `[reject]` No joint tier choice for the triple — one tier per modifier (GM-66).
    - `[false]` `[reject]` Absent Weights File hides a missing slot — as the second row.
    - `[low]` `[patch]` Empty archetype `id`, `name` and tag — patched as above.
    - `[low]` `[reject]` Indirect import — as the import rule row.
  - verification-gap
    - `[low]` `[patch]` An empty `prunedReason` is unpinned — test row added.
    - `[low]` `[patch]` Empty archetype id and tag — patched as above.
  - intent-alignment
    - `[false]` `[reject]` A one-way tag block could be a violation — AD-47 sends the check to AD-17, whose row needs both draw orders to fail.
    - `[low]` `[reject]` Whole-triple draw order — as the first row.
    - `[false]` `[reject]` Coverage could be read per class — `poolCoverage` is a field of one slot pool.
    - `[false]` `[reject]` `not-in-game` in a partial pool gives `partial-pool` — such a tier cannot roll, so the pool does not list the stat.
    - `[false]` `[reject]` An extra outcome for a stat with no slot — a parsed file cannot reach it.
    - `[false]` `[reject]` The product name passes the name fence — the requirement names the host and the key.
    - `[low]` `[patch]` No parsed report holds a new value — patched as above.
    - `[low]` `[patch]` The story's verify command skips the new scan — command corrected in the story file, as the coordinator's brief allows.
  - deferred-ledger-audit, must-discharge-audit, ocr-delegate: zero findings.
- found by the builder, outside the lenses:
  - `[medium]` `[patch]` The barrel export put the rare-jewel schemas into the Crafting Bases bundle, against INV-16 — `"sideEffects": false` on `@poe/contracts`. No module of the package has a top-level effect. The bundle fell from 645,376 to 636,176 bytes and holds no rare-jewel schema.

### 2026-12-31 — Independent review of PR #299
- `[medium]` `[patch]` F1: a re-export by another tool, and a computed path, passed the import fence — the rule is now `no-package-to-tools` and covers `^tools/`, and the scan also forbids `jewels-curate`. One test case for each route.
- `[medium]` `[patch]` F2: nothing guarded the INV-16 result of `sideEffects: false` — story 5.1 has a requirement and a verification row for the built script.
- `[low]` `[reject]` F3: `checkUniqueKeys` exists twice — a shared helper would edit the crafting-base file checks for about ten lines.
- `[low]` `[patch]` F4: the version comment said that an older build refuses every newer report — corrected.

## Design Notes

```ts
rareJewelLegality(file: Pick<RareJewelTrackedFile, 'archetypes' | 'entries'>, weights: WeightsFile | undefined):
  { violations: { check, entryKey, jewelType, detail }[]; unvalidated: { entryKey, jewelType, reason: 'weights-absent' | 'partial-pool' }[] }
rareJewelPairLegality(pools: WeightsClassPools, left: { slot, statId }, right: { slot, statId }):
  'legal' | 'unknown' | 'rare-jewel-mod-group' | 'rare-jewel-blocked-tag'
```

- **Input is the file, not bare entries.** The archetype pools give the slot (`AD-47`). A stat with no slot cannot come from a parsed file; report it as `rare-jewel-slot-pool`.
- **Listed.** A stat is listed in a slot when an entry of that slot has a line with its `statId` and is not `not-in-game`.
- **Slot check, per stat:** listed in its slot: pass. Else listed in the other slot: violation at any coverage. Else its own slot is `complete`: violation. Else unlisted, so `partial-pool`.
- **Pair check:** the pair is legal when any listed tier of one and any of the other can share an item. It is `rare-jewel-mod-group` when every combination shares a `modGroup`. It is `rare-jewel-blocked-tag` otherwise.
- **GM-16 follows AD-17, *Co-rollable combination*:** two modifiers are apart only when each draw order excludes the second one (`isExcludedBy` both ways). A block in one direction is legal, because the other order makes the jewel. The live jewel pools have no `blockedByTags`, so no present triple depends on this. The check is pairwise, as the story states.
- **Precedence:** an entry with a violation is not also unvalidated. Merge several details of one check into one violation. Sort both lists by entry key, then check, by code unit.
- **Tags:** each tag's pools must hold all three stats. Skip the pool check for a tag that is unknown or of another type, and skip the split check when a slot is unknown or ambiguous, so that each fault gives its own message.
- **No repair, no extras:** seed pools are unsorted, so archetype pools have no order rule.

## Verification

**Commands:**
- `pnpm exec vitest run --project contracts --project core` -- expected: all pass
- `pnpm exec vitest run --project root boundary ai-name-fence directory-structure` -- expected: all pass. The story's command omits the new scan; this one adds it.
- `pnpm check` -- expected: exit 0

**Agent browser checks:** on a production build served by `vite preview`, because the `sideEffects` flag acts only on a bundle.
- [x] The page at `/` renders the ranked list, with no page error and no console error.
- [x] The filter button opens its modal with the lead text and the download controls.
- [x] No request has `rare-jewels` in its path, and the script holds no `rare-jewel-3mod` (INV-16).

## Auto Run Result

Status: built

- **Summary:** the tracked-file format, canonical key and slot lookup in `contracts`, the legality check in `core`, three new report check values (report version `1.6.0`), the import rule and the name scan.
- **Files changed:**
  - `packages/contracts/src/rare-jewels/`: schemas, load refusals, key and slot lookup, with tests
  - `packages/core/src/rare-jewels/legality.ts` and its test: the list check and the pair check
  - `packages/contracts/src/sync-run-report.ts` and its test: check values and version
  - `packages/contracts/src/index.ts`, `packages/contracts/src/index.test.ts`, `packages/core/src/index.ts`: exports and the version pin
  - `packages/contracts/package.json`: `sideEffects: false`
  - `depcruise.rules.mjs`, `tools/boundary-check/`: the import fence and its fixture edge
  - `test/ai-fence/ai-name-fence.test.ts`: the name fence
  - the story file: its verify command now runs the name fence
- **Review:** 28 lens findings. 7 rows were patched, as 4 separate low fixes, and 21 were rejected with the reasons in the triage log. The builder found and patched 1 medium defect. Nothing was deferred.
- **Follow-up review:** false. Patched entries: 0 high, 1 medium, 4 low.
- **Verification:** `contracts` and `core` 922 tests passed, the three root suites 17 passed, `pnpm check` 8 of 8 passed, and the browser checks passed. The seed probe ran before the review patches: 3,892 entries accepted, 0 violations, 48 `partial-pool`.
- **Residual risks:** no live jewel pool has a `blockedByTags` value, so only synthetic data covers the tag check. The check is pairwise and does not see a three-way tag cycle.
