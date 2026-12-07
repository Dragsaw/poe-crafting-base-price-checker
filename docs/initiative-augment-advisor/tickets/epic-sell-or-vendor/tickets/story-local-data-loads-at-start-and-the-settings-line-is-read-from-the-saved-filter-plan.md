---
title: 'Local Data loads at start and the Settings Line is read from the saved filter'
type: feature
ticket: 4
created: '2026-12-07'
status: built
baseline_revision: '3afe08098185be3fa290c39084dee4fde548e129'
route: full
route_source: auto
risk: medium
review: thorough
review_source: auto
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, must-discharge-audit, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - docs/initiative-augment-advisor/tickets/epic-sell-or-vendor/tickets/story-local-data-loads-at-start-and-the-settings-line-is-read-from-the-saved-filter.md
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - docs/domain/game-mechanics.md
  - packages/contracts/src/index.ts
  - tools/prune-pages.mjs
warnings: [oversized]
deferred:
  - summary: >-
      A fetched set from a stale or mid-deploy Pages edge can swap an older or mixed set over the persisted one.
    evidence: |-
      The holder validates each artifact on its own and does not compare the fetched dataset.generatedAt with the current version or cross-check producer stamps. Settled by observing whether GitHub Pages ever serves artifacts from two publishes in one fetch (Cache-Control max-age=600 per artifact); story 4.1's hourly refresh makes it more likely to matter.
    location: >-
      packages/advisor/src/shell/local-data/local-data-holder.ts
    severity: medium (unverified)
  - summary: >-
      The per-tap Settings Line stat and read have no time bound before the Badge.
    evidence: |-
      finishTap awaits the settings read before badges.show. On a local NTFS Documents folder a stat is sub-millisecond; a OneDrive placeholder or network path could stall (GM-47 marks a redirected folder untested). Settled by the AD-42 log on a redirected Documents folder, or a timing probe.
    location: >-
      packages/advisor/src/shell/tap-handler.ts
    severity: medium (unverified)
---

<intent-contract>

## Intent

**Traces:** E02-REQ-16, E02-REQ-17; INV-5, INV-6, INV-13; OKR-2, OKR-3

**Problem:** A tap has no Local Data and no settings: nothing fetches the six published artifacts, and nothing reads the Settings Line from the saved Pick-up Filter, so no later Verdict (story 2.5) has inputs.

**Approach:** In `packages/advisor` only: a Local Data holder in `shell/` loads the persisted set, then fetches the six AD-36 artifacts, validates each with its `contracts` schema, builds indices through an injected `domain/` builder and swaps in one assignment; a Settings Line reader stats the AD-37 file on each tap and re-parses line 1 with the `contracts` codec when the mtime changed. The tap handler reads both, names AD-40 causes 3 and 5 when they hold, and records the Local Data version and settings in its AD-42 line.

## Boundaries & Constraints

**Always:** INV-5 (the filter file is read through a read-only port; no write path exists), INV-6 (a tap reads only in-memory Local Data, its indices, and the cached Settings Line; the only await is AD-37's stat/first-line read), INV-13 (threshold, recipe, ilvl only from the line). Expected versions per artifact: `TRACKED_SCHEMA_VERSION` for `tracked.json`, `WEIGHTS_SCHEMA_VERSION` for `weights.json`, `SUPPORTED_SCHEMA_VERSION` for the rest (as `packages/web/src/load/artifacts.ts`). A persisted copy is a trust boundary: validated the same way as a fetch. Every shell effect error is caught; the handler never throws.

**Never:** no edit under `packages/contracts`, `core`, `web`, `sync` or `data/` (keeps the agent-browser gate out and story 2.2's files clear). No fetch of `sync-report.json`; no change to the Pages build or AD-24's set. No hourly timer, backoff, conditional `GET` or staleness clock (story 4.1); no *other league* check (story 4.2); no parser wiring or Verdict rule (stories 2.2, 2.5); no real index (2.5 supplies the sell index, 3.2 the augment index). No `recipe`-in-`recipes.json` check (needs the Verdict assembly, 2.5). Never write the filter file or anything outside `userData`. No non-tap line in `taps.jsonl`.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E02-REQ-16 | Six valid | fake HTTP: six valid bodies | exactly six GETs to base + paths; builder called once; one swap; store saved with `fetchedAt` | none |
| E02-REQ-16 | Required invalid | `dataset.json` invalid; persisted set present | persisted set stays current; nothing saved | none |
| E02-REQ-16 | Unknown major | `config.json` `schemaVersion: "2.0.0"` | refused; current set kept | none |
| E02-REQ-16 | Required 404 | `tracked.json` 404 | refused; current kept | none |
| E02-REQ-16 | Weights 404 or invalid | `weights.json` 404 (and, separately, invalid) | swap; `weights` absent recorded | none |
| E02-REQ-16 | Weights not arrived | `weights.json` rejects or 5xx | current set kept (a blip never drops a persisted Weights File) | none |
| E02-REQ-16 | Network down | every send rejects; persisted set present | persisted set current | caught |
| E02-REQ-16 | Persisted corrupt | store holds bad JSON or an old major | no Local Data from it; fetch still runs | caught |
| E02-REQ-16 | Builder throws | builder throws on the fetched set | current set kept | caught |
| E02-REQ-16, INV-6 | Tap during fetch | fetch pending forever; tap | tap completes; record carries the old version | none |
| E02-REQ-17 | Resave | fixture filter; then threshold changed, mtime bumped | next tap's record has the new threshold; unchanged mtime reads no line | none |
| E02-REQ-17 | States | no file; line 1 `Show`; a `v2` line; read error other than not-found | absent; absent; unreadable; unreadable (not cached) | caught |
| E02-REQ-17 | Path | override file with `filterPath`; none; malformed | override; `<documents>/My Games/Path of Exile 2/crafting-bases.filter`; default | caught |
| E02-REQ-17 | Causes | text arrived; no Local Data / absent / unreadable / both present | `no-local-data` first, then `no-settings-line` / `settings-line-unreadable`, else `empty` | none |

</intent-contract>

## Code Map

- `packages/advisor/src/shell/tap-handler.ts` -- `TapPorts`, `createTapHandler`, `finishTap`, `badgeContentOf`; outcome `'empty'` means text arrived. Add two ports, keep the clipboard-section chaining untouched.
- `packages/advisor/src/shell/tap-record.ts` -- `TapRecordSchema` (`localData: z.null()` today), `formatTapRecord`. `scripts/latency.ts:44` parses old lines with it, so new fields must accept old lines.
- `packages/advisor/src/shell/main.ts` -- composition root; `app.getPath('userData')`; dev-only stdout line.
- `packages/advisor/src/domain/no-verdict-cause.ts`, `badge-copy.ts` -- the union (AD-40 order) and the one copy module.
- `packages/advisor/src/shell/test-support/*` -- `FakeClock`, `FakeClipboard`, `fakeTapLogStore`, rig in `tap-handler.test.ts`.
- `packages/web/src/load/artifacts.ts`, `load-artifacts.ts` -- reference only: descriptors, `parseEnvelope` use, 404 vs not-arrived split. Do not import (`no-advisor-to-sync-or-web`).
- `packages/web/src/load/prune-allowlist.test.ts` -- how to import `tools/prune-pages.mjs` `ALLOWLIST` from a test.
- `@poe/contracts` -- `parseEnvelope`, the six `*FileSchema`s, versions, `parseSettingsLine`, `formatSettingsLine`, `SettingsLineSchema`, `HttpPort`, `createFakeHttpPort`, `IsoTimestampSchema`. `packages/advisor/package.json` must gain `"@poe/contracts": "workspace:*"` (then `pnpm install`).
- `knip.json` -- `pnpm check` fails on exports used only by tests; every new export must be reachable from `main.ts`.

## Tasks & Acceptance

**Execution:**
- [x] `packages/advisor/package.json` (+ lockfile) -- add `@poe/contracts` workspace dep.
- [x] `src/domain/local-data.ts` -- `LocalDataSet` (`dataset`, `tracked`, `config`, `catalogueStats`, `recipes`, `weights | undefined`), `LocalData<I>` (`set`, `indices`, `version`, `fetchedAt`), `IndexBuilder<I>`, and the placeholder builder `main.ts` injects until 2.5.
- [x] `src/domain/settings-line-state.ts` -- `SettingsLineState` (`present` with settings, `absent`, `unreadable`) and the pure first-line → state map (no line or `no-prefix` → absent; any other failure → unreadable).
- [x] `src/domain/no-verdict-cause.ts`, `badge-copy.ts`, new `src/domain/context-cause.ts` -- add `no-local-data`, `no-settings-line`, `settings-line-unreadable` after `no-item-text` (2.2's parse causes go between); provisional words; one pure function giving the first of causes 3 and 5 (slot left for 4.2's *other league*).
- [x] `src/shell/local-data/artifacts.ts` -- the six descriptors (path, schema, expected, required), the Pages base URL constant, and one `validateArtifacts` used for both fetched and persisted bodies.
- [x] `src/shell/local-data/local-data-holder.ts` -- `current()` and `start()`: load persisted, validate, build, swap; then fetch the six over `HttpPort`, classify (not-arrived anywhere → keep; required absent/invalid → keep; weights absent/invalid → swap without), build, swap in one assignment, save `{ fetchedAt, artifacts }`. Returns a small report for the stdout line.
- [x] `src/shell/ports/local-data-store.ts` + `local-data-store-file.ts` -- `load(): Promise<string | undefined>`, `save(text)`; file `userData/local-data.json`, temp-then-rename.
- [x] `src/shell/http-fetch.ts` -- `HttpPort` over global `fetch`; non-2xx is a value.
- [x] `src/shell/ports/settings-file.ts` + `settings-file-node.ts` -- read-only: `modifiedAt(path): Promise<number | undefined>`, `readFirstLine(path): Promise<string | undefined>` (undefined only for not-found; reads at most a few KB).
- [x] `src/shell/settings-line-reader.ts` -- `read(): Promise<SettingsLineState>`, cached by mtime; a failure gives unreadable and clears the cache; never rejects.
- [x] `src/shell/filter-path.ts` -- the AD-37 path from the Documents folder, or `filterPath` from `userData/advisor-settings.json` (A-3), Zod-validated.
- [x] `tap-handler.ts`, `tap-record.ts` -- ports `localData: { current() }` and `settings: { read() }`; start the settings read beside the copy; when text arrived, outcome = context cause or `empty`; record `localData` (version or `null`) and `settings` (settings object, `absent` or `unreadable`), optional for old lines.
- [x] `main.ts` -- wire filter path, reader, holder (`start()` not awaited before the hook); dev stdout line with the Local Data version at start and after the fetch.
- [x] `fixtures/crafting-bases.filter` -- a small Pick-up Filter: line 1 from `formatSettingsLine`, a `Show` block, `Import` last.
- [x] Tests for every Matrix row with fakes; temp-dir tests for both file adapters and the path resolver; a test that the fixture's line 1 equals `formatSettingsLine(...)`; a test that the six paths are a subset of `ALLOWLIST` without `sync-report.json`.

**Acceptance Criteria:**
- E02-REQ-16: WHEN `pnpm advisor:dev` starts on this PC with network, the dev output shall name a Local Data version from the live Pages site after the fetch, with all six artifacts validated.
- E02-REQ-16: WHEN the app restarts with no network, the dev output shall name the persisted version.
- E02-REQ-17: WHEN `pnpm check` runs, it shall pass with the advisor tests above, depcruise and knip.

## Implementation Notes

- Implemented as planned. Deviations: the adapters sit in `shell/local-data/` and `shell/settings-line/` (the 25-file folder cap of `test/directory-structure.test.ts`; `shell/` now holds 24); `tap-handler.test.ts` hit the 300-line lint cap, so its rig moved to `test-support/tap-rig.ts` and the new tap tests are in `tap-inputs.test.ts`; `tsconfig.json` gained a `contracts` reference for `tsc -b`; `http-fetch.ts` has a 30 s request timeout so a hung fetch still reports; `settings-file-node.ts` strips a byte order mark from line 1.
- Badge words are short (`no data`, `no settings`, `bad settings`) because the Badge is 96 px wide with hidden overflow.
- Live Pages check (2026-12-07, this PC): `pnpm advisor:setup`, then `pnpm advisor:dev` printed `Local Data at start none; fetched 2026-12-06T21:11:47.998Z ... weights present` and wrote `%APPDATA%\poe-advisor\local-data.json` (7.5 MB); a second run printed the persisted version at start, then the fetch. All six live artifacts validated with the expected majors.
- `pnpm advisor:latency` read a scratch log with one pre-2.4 line and two new lines: 3 taps, 0 unreadable.
- A note on entry 5 (story 2.5) records that the recipe-id half of AD-40 cause 5 and the one cause order belong to the Verdict assembly.
- Final tree (after the review patches and the merge of story 2.2, 2026-12-07): `pnpm advisor:dev` printed `Local Data at start 2026-12-06T21:11:47.998Z; fetched 2026-12-06T21:11:47.998Z from https://dragsaw.github.io/poe-crafting-base-price-checker/, all six artifacts valid`, then was stopped by its own process tree.
- Owner review of `tap-handler.ts` (delegated, 2026-12-07): the per-tap settings read is now bounded at 50 ms from the key-down, through the clock port. That is INV-7's 0.2 s less A-1's 150 ms clipboard timeout, the share AD-34 leaves for parse, decide and show. Because the read runs beside the copy, the bound adds nothing to a tap whose copy takes as long. A read past it decides as *Settings Line unreadable* and logs `settings: "timed-out"`. A late read still fills the reader's cache for the next tap. This resolves the deferred entry on an unbounded read, which is removed from `docs/stories/deferred-work.md`; its frontmatter record stays, as the field is append-only.
- Not measured: main-thread time to validate the 7.5 MB set at start; a tap in that window could be late.

## Plan Change Log

## Review Triage Log

### 2026-12-07 — Review pass
- verdicts: 32 findings — high 0, medium 1, low 21, false 5, maybe-false 5
- findings:
  - Blind Hunter
    - `[low]` `[reject]` an unknown `recipe` id is not *Settings Line unreadable* (AD-40 cause 5) — the story hands the states to the Verdict assembly "so AD-40 can name its cause"; the recipe check needs that assembly (story 2.5, E02-REQ-19); a `tickets.py note` on entry 5 records it.
    - `[medium]` `[patch]` a 5xx on `weights.json` at a first start (no persisted set) keeps no Local Data all session — weights that did not arrive now swap the rest in when no current set exists; a current set is still kept; test added.
    - `[maybe-false]` `[defer]` a stale or mid-deploy CDN edge can swap an older or mixed set — deferred, medium (unverified).
    - `[low]` `[reject]` the Settings Line cache keys on mtime only — AD-37 fixes the mtime as the freshness key; a same-mtime resave needs sub-resolution saves.
    - `[maybe-false]` `[defer]` the settings read has no time bound before the Badge — deferred, medium (unverified).
    - `[low]` `[reject]` the A-3 override fails silently and accepts a relative path — a hand-edited machine-facts file for a non-standard install; a guard adds a branch for a case not met in use.
    - `[low]` `[reject]` the start report hides a failed save or a refused persisted copy — dev-only line; the next start fetches again.
    - `[false]` `[reject]` a packaged build leaves no trace of the start — AD-42 and the spine's Logging convention allow no free-text output in a packaged build.
    - `[low]` `[reject]` `describeLocalData` has no test — dev-only wording, checked on the live run.
    - `[low]` `[reject]` the pending-fetch test uses `vi.waitFor`, not a fake clock — a never-resolving HTTP port proves the tap awaits nothing; the timeout half is the verification-gap patch.
    - `[low]` `[reject]` `readFirstLine` truncates at 4096 bytes — a Settings Line is about 70 bytes; only thousands of bytes of unknown keys reach the cut.
    - `[false]` `[reject]` a second `start()` can swap the persisted set over a newer one — `main.ts` is its only caller and calls it once; story 4.1 owns the refresh timer.
    - `[low]` `[reject]` `settings` is optional in `TapRecordSchema` — old `taps.jsonl` lines must still parse for `advisor:latency`.
    - `[low]` `[patch]` the `it.each` title prints the port object — titles now format a label only.
  - Edge Case Hunter
    - `[low]` `[reject]` same-mtime resave keeps stale settings — same as the Blind Hunter row.
    - `[maybe-false]` `[defer]` a hanging stat or read blocks the Badge — same deferred entry as above.
    - `[low]` `[reject]` a relative `filterPath` resolves against the working directory — same as the A-3 row.
    - `[maybe-false]` `[defer]` a mixed publish swaps in as one set — same deferred entry as above.
    - `[low]` `[reject]` a cut first line can parse as a different value — needs a first line over 4096 bytes.
    - `[false]` `[reject]` `start()` called twice races — one caller, one call.
  - Verification Gap
    - `[low]` `[patch]` the 30 s request timeout in `http-fetch.ts` is untested — test added with a fetch that settles only on abort, fake timers past 30 s.
  - Intent Alignment (descriptive)
    - `[low]` `[reject]` the cause order is split between the handler (cause 1) and `contextCauseOf` (3, 5) — cause 2 does not exist until the parser is wired; story 2.5 composes the one assembly (noted on entry 5).
    - `[low]` `[reject]` the recipe-id sub-case of cause 5 — same as the first Blind Hunter row.
    - `[false]` `[reject]` the dispatch cites the PRD's order, the diff AD-40's — AD-40 owns the order; INV-15's list agrees with it.
    - `[false]` `[reject]` nothing runs against the live Pages site — the dev run fetched and validated all six live artifacts (Implementation Notes).
    - `[low]` `[reject]` the pending-fetch row uses a never-resolving port, not a fake clock — same as the Blind Hunter row.
    - `[low]` `[reject]` the filter path is resolved once at launch — A-3's override is a machine fact; changing it needs a restart.
    - `[low]` `[reject]` INV-5 is structural, not asserted by a test — the read-only port has no write method; nothing can write.
    - `[low]` `[reject]` `advisor-settings.json` and the tap-record change are new shapes — A-3 leaves the shape to the build; the record change serves the story's Verify line.
  - Deferred Ledger audit: no findings.
  - Must-Discharge audit: no findings.
  - OCR Delegate
    - `[low]` `[patch]` `save` never creates its directory — `mkdir` recursive before the temp write; test with a missing directory.
    - `[maybe-false]` `[defer]` stale CDN or mixed publish — same deferred entry as above.
    - `[low]` `[reject]` mtime-only cache key — same as the Blind Hunter row.

## Design Notes

- **Version.** The Local Data version is `dataset.generatedAt` (the publish the data came from); `fetchedAt` (ISO UTC, from the clock port) is stored beside it for story 4.1's staleness clock.
- **Persisted format.** `{ "fetchedAt": "...", "artifacts": { "dataset": {...}, ..., "weights"?: {...} } }` holding the raw JSON bodies; load runs `validateArtifacts` on them, so a corrupt or old-major copy is simply no Local Data.
- **Swap.** `let current: LocalData<I> | undefined` reassigned once per swap with a fresh object; the tap reads `current()` synchronously.
- **Settings read on the tap.** `settings.read()` starts at key-down after the gate, in parallel with the clipboard section, and is awaited only after the copy; a stat costs well under the 150 ms copy wait.
- **Not repeating web.** The six descriptors duplicate web's shape on purpose: `advisor` may not import `web`, and moving them to `contracts` would touch a shared package for one consumer (AD-32 moves code down only when two packages need it).

## Verification

**Commands:**
- `pnpm vitest run --project advisor` -- expected: all pass.
- `pnpm check` -- expected: exit 0.
- `pnpm advisor:setup` (if needed), then `pnpm advisor:dev` for ~20 s with network, then stop; again with the persisted file present -- expected: version lines as in the ACs, no error output.

**Agent browser checks:** exempt. The change is under `packages/advisor/` and `docs/` only; no page under `packages/web/` can change.

## Auto Run Result

Status: built

- **Summary:** `packages/advisor` loads the persisted Local Data from `userData`, then fetches the six AD-36 artifacts from the Pages site, validates each with its `contracts` schema and expected major, builds indices through an injected `domain/` builder (a placeholder until story 2.5) and swaps in one assignment, then persists the set with its fetch time. Each tap stats the AD-37 filter (Documents folder or the A-3 override) beside the copy and re-reads line 1 with the `contracts` codec only when the mtime changed. A tap with text names *no Local Data*, then *no Settings Line* or *Settings Line unreadable*, and its AD-42 line carries the Local Data version and the settings.
- **Files:** `domain/` (`local-data.ts`, `settings-line-state.ts`, `context-cause.ts`, three new causes and their provisional words); `shell/local-data/` (artifact descriptors and validation, holder, file store, HTTP adapter); `shell/settings-line/` (read-only file adapter, mtime-cached reader, filter path); `shell/ports/` (two ports); `tap-handler.ts`, `tap-record.ts`, `main.ts`; `fixtures/crafting-bases.filter`; tests and test support; `package.json`, `tsconfig.json`, `pnpm-lock.yaml`; a note on story 2.5's ticket; two entries in `docs/stories/deferred-work.md`.
- **Review:** 32 findings. Patched 4 (medium 1: weights that do not arrive at a first start now let the rest swap in; low 3: request-timeout test, `mkdir` before the save, readable test titles). Deferred 2 (stale or mixed CDN set; no time bound on the settings read; both medium, unverified, also in the ledger). Rejected the rest with reasons in the triage log (5 false).
- **Follow-up review recommended:** false. One medium entry was patched and no high.
- **Verification:** `pnpm check` 8/8 pass after the patches; advisor tests cover every Matrix row; the live dev run fetched and validated all six Pages artifacts and a second run loaded the persisted version first; `pnpm advisor:latency` read old and new log lines.
- **Agent browser checks:** exempt; the diff touches no trigger path (`packages/web`, `core`, `contracts`, `data/`).
- **Residual risks:** a resaved filter seen in a live tap is the owner's step (tested with fakes); main-thread time to validate the 7.5 MB set at start is unmeasured; `shell/` holds 24 of 25 allowed files.
