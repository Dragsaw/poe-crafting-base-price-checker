---
title: 'Local Data loads at start and the Settings Line is read from the saved filter'
type: feature
ticket: 4
created: '2026-12-07'
status: in-progress
baseline_revision: '3afe08098185be3fa290c39084dee4fde548e129'
route: full
route_source: auto
risk: medium
review: ''
review_source: ''
lenses_ran: []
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
deferred: []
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
- [ ] `packages/advisor/package.json` (+ lockfile) -- add `@poe/contracts` workspace dep.
- [ ] `src/domain/local-data.ts` -- `LocalDataSet` (`dataset`, `tracked`, `config`, `catalogueStats`, `recipes`, `weights | undefined`), `LocalData<I>` (`set`, `indices`, `version`, `fetchedAt`), `IndexBuilder<I>`, and the placeholder builder `main.ts` injects until 2.5.
- [ ] `src/domain/settings-line-state.ts` -- `SettingsLineState` (`present` with settings, `absent`, `unreadable`) and the pure first-line → state map (no line or `no-prefix` → absent; any other failure → unreadable).
- [ ] `src/domain/no-verdict-cause.ts`, `badge-copy.ts`, new `src/domain/context-cause.ts` -- add `no-local-data`, `no-settings-line`, `settings-line-unreadable` after `no-item-text` (2.2's parse causes go between); provisional words; one pure function giving the first of causes 3 and 5 (slot left for 4.2's *other league*).
- [ ] `src/shell/local-data/artifacts.ts` -- the six descriptors (path, schema, expected, required), the Pages base URL constant, and one `validateArtifacts` used for both fetched and persisted bodies.
- [ ] `src/shell/local-data/local-data-holder.ts` -- `current()` and `start()`: load persisted, validate, build, swap; then fetch the six over `HttpPort`, classify (not-arrived anywhere → keep; required absent/invalid → keep; weights absent/invalid → swap without), build, swap in one assignment, save `{ fetchedAt, artifacts }`. Returns a small report for the stdout line.
- [ ] `src/shell/ports/local-data-store.ts` + `local-data-store-file.ts` -- `load(): Promise<string | undefined>`, `save(text)`; file `userData/local-data.json`, temp-then-rename.
- [ ] `src/shell/http-fetch.ts` -- `HttpPort` over global `fetch`; non-2xx is a value.
- [ ] `src/shell/ports/settings-file.ts` + `settings-file-node.ts` -- read-only: `modifiedAt(path): Promise<number | undefined>`, `readFirstLine(path): Promise<string | undefined>` (undefined only for not-found; reads at most a few KB).
- [ ] `src/shell/settings-line-reader.ts` -- `read(): Promise<SettingsLineState>`, cached by mtime; a failure gives unreadable and clears the cache; never rejects.
- [ ] `src/shell/filter-path.ts` -- the AD-37 path from the Documents folder, or `filterPath` from `userData/advisor-settings.json` (A-3), Zod-validated.
- [ ] `tap-handler.ts`, `tap-record.ts` -- ports `localData: { current() }` and `settings: { read() }`; start the settings read beside the copy; when text arrived, outcome = context cause or `empty`; record `localData` (version or `null`) and `settings` (settings object, `absent` or `unreadable`), optional for old lines.
- [ ] `main.ts` -- wire filter path, reader, holder (`start()` not awaited before the hook); dev stdout line with the Local Data version at start and after the fetch.
- [ ] `fixtures/crafting-bases.filter` -- a small Pick-up Filter: line 1 from `formatSettingsLine`, a `Show` block, `Import` last.
- [ ] Tests for every Matrix row with fakes; temp-dir tests for both file adapters and the path resolver; a test that the fixture's line 1 equals `formatSettingsLine(...)`; a test that the six paths are a subset of `ALLOWLIST` without `sync-report.json`.

**Acceptance Criteria:**
- E02-REQ-16: WHEN `pnpm advisor:dev` starts on this PC with network, the dev output shall name a Local Data version from the live Pages site after the fetch, with all six artifacts validated.
- E02-REQ-16: WHEN the app restarts with no network, the dev output shall name the persisted version.
- E02-REQ-17: WHEN `pnpm check` runs, it shall pass with the advisor tests above, depcruise and knip.

## Implementation Notes

## Plan Change Log

## Review Triage Log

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
