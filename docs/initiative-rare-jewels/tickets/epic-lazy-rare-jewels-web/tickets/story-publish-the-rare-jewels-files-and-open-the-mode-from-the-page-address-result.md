---
title: 'Publish the rare-jewels files and open the mode from the page address'
type: feature
ticket: '1'
created: '2026-12-31'
status: built
baseline_revision: '31b5c66488f178fa626939dbae845c04e56cb0de'
route: full
route_source: auto
risk: high
review: thorough
review_source: auto
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, impeccable-design-review, ocr-delegate, isolation-and-failure-paths]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - docs/initiative-rare-jewels/tickets/epic-lazy-rare-jewels-web/tickets/story-publish-the-rare-jewels-files-and-open-the-mode-from-the-page-address.md
  - tools/prune-pages.mjs
  - test/prune-pages.test.ts
  - packages/web/src/main.tsx
  - packages/web/src/App.tsx
  - packages/web/src/load/artifacts.ts
  - packages/web/src/load/load-artifacts.ts
  - packages/web/src/load/prune-allowlist.test.ts
  - packages/web/src/shared/SegmentedGroup.tsx
  - packages/web/src/theme/tokens.ts
  - packages/web/src/theme/tokens.test.ts
  - packages/web/src/list/row/trust-words.test.ts
  - packages/web/src/test-support/artifact-server.ts
  - packages/web/src/test-support/dom.tsx
warnings: [oversized]
deferred:
  - summary: >-
      Five points of the review of PR #313: a boundary around Crafting Bases, the reload on a return to it, the prune of the build output, host paths in the sync report, and one shared load hook
    evidence: |-
      The entries under "rare jewels story 5.1" in docs/stories/deferred-work.md have the places.
    location: >-
      docs/stories/deferred-work.md
    severity: low
---

<intent-contract>

## Intent

**Traces:** E05-REQ-01, E05-REQ-02, E05-REQ-03, E05-REQ-04, E05-REQ-07, E05-REQ-11, OKR-3, INV-15, INV-16, INV-18

**Problem:** The published page has one mode. The build deletes every rare-jewels file, and no address opens Rare Jewels.

**Approach:** Put a small router above the present `App`. It reads `?mode`, shows a switch bar, and loads Rare Jewels code and data only in that mode. The build keeps the three files that the mode reads. This story builds the frame and its states 52, 56 and 57, and no view.

## Boundaries & Constraints

**Always:** INV-15 (Crafting Bases and Advisor untouched), INV-16 (no cost to Crafting Bases), INV-18 (never colour alone). `ARTIFACTS` keeps its seven entries. Crafting Bases keeps its DOM, words and requests. PA-1 to PA-8 are open defaults. The *Rare Jewels mode* sections of the UX documents stay marked provisional.

**Never:** Change `App.tsx` or its tests, `frame/HeaderBar.tsx`, `packages/web/vite.config.ts`, `packages/advisor`, `packages/core`, `packages/contracts`, `packages/sync`, `data/`, `.env*`, `ops/pi/` or `docs/stories/sprint-status.yaml`. No router dependency. No filter, list row, tab, tab registry or derived figure: stories 5.2 and 5.3 own them, with states 53 to 55 and 58 to 60. Story 5.4 owns state 51. Commit no fixture under `data/`.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E05-REQ-01 | Kept files | Build output with the four rare-jewels files | Three stay, `sync-progress.json` is gone | No error expected |
| E05-REQ-01 | No rare file | Build output without them | The build passes | No error expected |
| E05-REQ-01 | One source | `ALLOWLIST` against both descriptor sets, deduplicated by path | Equal: seven plus three, the three not required | Test failure |
| E05-REQ-02, INV-16 | Plain address | Render at `/`, lazy module mocked with a load counter | Counter 0. No request path holds `rare-jewels` | No error expected |
| E05-REQ-02, INV-16 | Built script | The entry chunk and each chunk it imports statically | No `rare-jewel-3mod`. Some lazy chunk holds it | Test failure |
| E05-REQ-03 | Address | `/`, `?mode=rare-jewels`, `?mode=x`, `?mode=` | Crafting, Rare, Crafting, Crafting | No error expected |
| E05-REQ-03 | Switch | A click on each inactive segment | Address changes, `history.length` stays, other parameters and the hash stay, no reload | No error expected |
| E05-REQ-03 | History move | A `popstate` to an address of the other mode | The page follows the address | No error expected |
| E05-REQ-04 | Requests | `?mode=rare-jewels` | Exactly the three rare files, `config.json`, `catalogue/stats.json` | No error expected |
| E05-REQ-04 | Optional file | `404` for the rare `sync-report.json` | The mode opens, `Not synced yet` in place of the age | No error expected |
| E05-REQ-11 | Pending | Pending lazy import; pending file | Bare pending frame: no button, no tab, no footer, no text of state 52 or 56 | No error expected |
| E05-REQ-11 | Complete | Full dataset | Header with league and `Synced <age>`, no tab | No error expected |
| E05-REQ-11 | No data | `404` for the list; for the dataset; for both | Header plus state 52 | Not a failure screen |
| E05-REQ-11 | Failed file | `500` dataset; wrong schema; `404` for `config.json` | State 56 with its retry. A retry after a good answer opens the mode | Retry |
| E05-REQ-11 | Failed code | Lazy import rejects; a render error inside the mode | State 57 with `Reload`, switch still usable, Crafting Bases opens from it | Reload |
| E05-REQ-11, INV-15 | Independent modes | Refused root `dataset.json` at `?mode=rare-jewels`, and refused rare `dataset.json` at `/` | The open mode works | No error expected |
| E05-REQ-07, INV-18 | Active segment | The two segments | The active one is a `span` with `aria-current` at weight 600, the other a button | No error expected |
| E05-REQ-07 | Tokens and revisions | `rarity-rare` in both places | Equal. `DESIGN.md` 32, `EXPERIENCE.md` 46, both pins follow | Test failure |

</intent-contract>

## Code Map

Paths are in `packages/web/src/` unless they start with another root folder.

- `main.tsx` -- renders `<App />` in `StrictMode` and `PageProvider`. Render the router instead.
- `App.tsx` -- read only. It calls `loadArtifacts({ signal })` and uses `LoadOutcome`, `ArtifactSet`. Keep those names and shapes.
- `load/load-artifacts.ts` -- `fetchOne`, `classify`, `loadArtifacts` read `ARTIFACTS` and `ARTIFACT_ORDER` directly. Make them take a descriptor set and its order. `loadArtifacts` stays as the seven-file wrapper. `load/artifacts.ts` has the private `artifact()` builder, `OutputOf`, and the key types to make generic.
- `frame/Frame.tsx`, `frame/HeaderBar.tsx` -- reuse as they are. The sync slot (`controls.sync`) is 137px wide.
- `frame/RowSlots.tsx` -- renders `ColumnHeader`, which holds the unit control of Crafting Bases. The bare pending frame needs the rows without it.
- `frame/sync-button-face.ts` -- holds the `Synced <age>` and `Not synced yet` words. Extract the healthy branch as one function that both callers use. Rare Jewels prints it as text, not as a button.
- `frame/FailureScreen.tsx` -- reuse. Its `refused` variant has no retry and must not change; compose `ShowMore name="retry"` with `TRY_AGAIN` below it in the mode.
- `list/ListStatement.tsx` -- the look of a statement line. Extract its paragraph to `shared/StatementLine.tsx` with the same DOM, and use that for states 52 and 57.
- `shared/SegmentedGroup.tsx` -- the switch control. `look="header"` fits a 32px bar.
- `@poe/contracts` exports `RareJewelTrackedFileSchema` and `RARE_JEWELS_TRACKED_SCHEMA_VERSION`. The dataset and the report use `DatasetFileSchema` and `SyncReportFileSchema` with the versions of `load/artifacts.ts`.
- `test-support/artifact-server.ts` -- loopback URLs pass the MSW guard unhandled. A "no request" assertion needs a recording handler for each forbidden path, or it passes for nothing.
- `packages/web/src/theme/tokens.ts` `colors` -- compared with the `DESIGN.md` frontmatter. `theme.ts` turns each colour into a CSS variable.
- `docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/` -- `DESIGN.md`, *Rare Jewels mode* (the switch look) and `EXPERIENCE.md`, *Rare Jewels mode* (strings, states 52, 56, 57). Read those two sections.
- `packages/advisor/src/shell/local-data/artifacts.test.ts` reads `ALLOWLIST` with `arrayContaining`. It must stay green, unchanged.
- `test/directory-structure.test.ts` -- at most 25 files in a directory. `jscpd`, `knip` and the type-aware lint run in `pnpm check`.

## Tasks & Acceptance

**Execution:**
- [x] `packages/web/src/mode/`, `packages/web/src/main.tsx`, `packages/web/src/rare-jewels/` -- tracer first: router, `lazy(() => import(...))` and the rare-jewels descriptor set, then `pnpm build` and a search of the entry script -- isolation is the main risk
- [x] `packages/web/src/load/artifacts.ts`, `packages/web/src/load/load-artifacts.ts` -- make the loader generic over a descriptor set
- [x] `packages/web/src/rare-jewels/` -- descriptors, the mode component with pending, 52, 56 and ready frames
- [x] `packages/web/src/mode/` -- address read and write, switch bar, pending frame, error boundary with state 57
- [x] `packages/web/src/frame/RowSlots.tsx`, `packages/web/src/frame/sync-button-face.ts`, `packages/web/src/shared/StatementLine.tsx`, `packages/web/src/list/ListStatement.tsx` -- the three small reuse changes, with no DOM change in Crafting Bases
- [x] `tools/prune-pages.mjs`, `test/prune-pages.test.ts`, `packages/web/src/load/prune-allowlist.test.ts` -- three optional files, the deletion of the progress file, the union check
- [x] `test/pages-build/crafting-bases-bundle.test.ts` -- run the Vite build of `packages/web/vite.config.ts` in memory (`write: false`) and check the built-script row of the matrix -- INV-16 then holds in the gate
- [x] `packages/web/src/theme/tokens.ts`, `theme/tokens.test.ts`, `list/row/trust-words.test.ts`, `DESIGN.md`, `EXPERIENCE.md` -- `rarity-rare` after `rarity-normal`; a `mode-switch` component in the `DESIGN.md` frontmatter with its 32px height pinned in the tests; both revisions and dates. In the `DESIGN.md` section, only correct the two sentences that say both entries exist in prose only. Change no other prose
- [x] Web tests beside the new files -- each matrix row

**Acceptance Criteria:**
- E05-REQ-03: The switch bar shall stand above the header bar, outside `[data-header-bar]` and outside the frame, in every state of both modes, failure screens included.
- E05-REQ-03: The switch bar shall not stick, so the header bar stays the only pinned region.
- E05-REQ-02: The router shall reach `rare-jewels/` only through a dynamic import, and no other module outside that folder shall import it, except a test.
- INV-15: Every existing web test shall pass unchanged, except the revision pins, the token checks and the allowlist test.

## Implementation Notes

- Two corrections of the story. First, its note says to reuse `RowSlots` for the pending frame, but `RowSlots` paints the unit control and column labels of Crafting Bases. The requirement *Bare frame* wins, so the pending frame uses the rows only. Second, `DESIGN.md` says that `rarity-rare` and the mode switch exist in prose only until the story that adds them. That text is false after this story, so its two sentences change too.
- `docs/stories/sprint-status.yaml` stays as it is. Its `5-1-` key belongs to a crafting-base story, so the story acceptance step does not apply.
- The bundle test is in `test/pages-build/`, because `test/` already holds 25 files.
- `test-support/artifact-server.ts` now shares its recording handler with `test-support/rare-jewels-server.ts`.

### Guards broken once (review rule 4)

Each guard was disabled and then restored. Some ran beside a guard that other tests cover. The error boundary ran alone.

| Guard disabled | Test that failed |
|---|---|
| `sync-progress.json` added to `ALLOWLIST` | `prune-pages.test.ts` and `prune-allowlist.test.ts` |
| A rare-jewels file removed from `ALLOWLIST` | the same two |
| One file with two classes in the two descriptor sets | `prune-allowlist.test.ts` |
| A static import of the mode in the router | `crafting-bases-bundle.test.ts` and `lazy-mode.test.tsx` |
| Rare-jewels code of `core` used in the page script | `crafting-bases-bundle.test.ts` |
| The error boundary | `lazy-mode.test.tsx`, state 57 |
| The check for an aborted load | `rare-jewels.test.tsx`, StrictMode |
| The reload action | `lazy-mode.test.tsx` |
| A dynamic import of the mode in `main.tsx` | `crafting-bases-bundle.test.ts` |
| A fetch of `rare-jewels/dataset.json` in `main.tsx` | the same |
| A CSS module of `rare-jewels/` imported by `ModeSwitch.tsx` | the same |
| Each of the two source-path patterns, changed so that it matches nothing | the same |

This story adds no file that a person maintains as data, so the valid-edit check does not apply.

### Agent browser checks (after review)

- Sessions `poe-ed3e969292d3-a` and `-b`. Run at 2026-12-31 07:44 to 07:45 local time, against `625b6ffb63d81f5cf7a673edc22adeee4ef9e5b1`, clean tree. That commit holds the merge of `master` with story 4.1. The later commit changes this record only.
- Built and pruned `dist`, copied outside the repository, 1080 by 900 px. The server answers `404` for an absent file.
- The comparison with the build before the change ran at `ecafbf3`, session `poe-ed3e969292d3-c`. The merged build gives the same two scripts, by name and content hash.

| Check | Result |
|---|---|
| `plain-address` | Pass. Seven data files, no request with `rare` in its path. The HTML of the frame is identical to the build before the change, and so are the left edge and size of each element |
| `switch` | Pass. Same document, same `history.length`, `keep=1` and the hash stay |
| `pinned` | Pass. After the scroll the header bar is at 0 and the switch bar is out of view |
| `list-only` | Pass. State 52, the league and `Not synced yet`. Only the six files of AD-51 and the lazy script |
| `all-absent` (added) | Pass. The same state with no rare-jewels file at all |
| `complete`, `partial` | Pass. League, `Synced 40m ago`, no tab |
| `file-failed` | Pass. State 56 for a refused file and for a `500`. The retry opens the mode, and Crafting Bases opens |
| `code-failed` | Pass. State 57. Crafting Bases opens, and `Reload` opens the mode when the file is back |
| `pending` | Pass. The bare frame, no control |
| `independent` | Pass. Rare Jewels opens beside a refused root `dataset.json` |

Screenshots: `C:/Users/ilyal/AppData/Roaming/orca/chat-scratch/b5bfdce8d1553c8ff35588e1c4911a7b/rj51-browser/shots-merged/`, from `01-crafting-bases.png` to `09-crafting-bases-refused.png`.

### Changes after the review of PR #313

- `weights.json` left the file set of the mode, because no view reads it. AD-51 and the story text say so now.
- The switch bar is 40px high, with 4.7px above the control in place of 0.7px. State 57 has one neutral string, and `EXPERIENCE.md` lists the label `Mode`.
- The UX note left the ledger, because both of its points are done.
- Browser checks at `baa82bf`, built and pruned page, 1080 by 900 and 600 by 900 px, session `poe-ed3e969292d3-r2`: all pass. Crafting Bases, no prices published, ready with a failing `weights.json`, a failed file, a missing code file, a planted drawing error, and `Reload`.
- Crafting Bases against the scripts of `625b6ff` with the same data: the same HTML, and the same left edge and size of each element at both widths. It sits 8px lower.
- Screenshots: `C:/Users/ilyal/AppData/Roaming/orca/chat-scratch/b5bfdce8d1553c8ff35588e1c4911a7b/rj51-browser/shots-round2/`.

## Plan Change Log

## Review Triage Log

### 2026-12-31 — Review pass
- verdicts: 23 findings — high 0, medium 4, low 17, false 2, maybe-false 0
- The intent audit described divergences and filed no finding. The deferred-ledger audit found nothing.
- findings:
  - `[low]` `[reject]` A render error in Crafting Bases removes the switch (blind) — No published input reaches such a throw, the page was blank in that case before this change, and AD-51 asks for a boundary around the lazy mode only
  - `[low]` `[reject]` State 57 also shows for a render error (blind) — A design note of this plan. Without it a defect removes the switch, and the UX section has no other string
  - `[false]` `[reject]` A failed import stays failed until a reload (blind) — State 57 tells the player to reload, and AD-51 offers a reload. The browser check proved the recovery
  - `[low]` `[patch]` The bundle test builds with `NODE_ENV=test` (blind) — It now builds as production
  - `[low]` `[patch]` The bundle test does not read `index.html` (blind) — It now checks that the page names the entry and no lazy chunk
  - `[medium]` `[patch]` No test opens Rare Jewels directly beside a refused root file (blind) — Test added
  - `[low]` `[patch]` The words of state 57 are not pinned to EXPERIENCE.md (blind) — Test added
  - `[low]` `[reject]` The test reads only the height of the mode switch from DESIGN.md (blind) — The browser check covers the look
  - `[medium]` `[patch]` The union in the allowlist test hides two classes of one path (blind) — The test now refuses two classes
  - `[low]` `[reject]` The retry of a refused file is outside the alert region (blind) — Accessibility Floor of EXPERIENCE.md (review rule 1)
  - `[low]` `[reject]` `writeMode` writes other parameters in a normal form (blind) — The decoded values stay, and the page reads no other parameter
  - `[low]` `[defer]` DESIGN.md still says "the rarity pair" (blind) — UX owns the prose. Recorded in `deferred-work.md`
  - `[low]` `[reject]` A comment in `vite.config.ts` says seven files (blind) — The story forbids a change of that file
  - `[false]` `[reject]` The result file is not complete (blind) — It was in review at that time. It is complete now
  - `[low]` `[reject]` The result file names an old test path (blind) — No defect in the code. The path is corrected
  - `[low]` `[reject]` A render error in Crafting Bases removes the switch (edge case) — As above
  - `[low]` `[reject]` `history.replaceState` can throw (edge case) — A person who clicks a switch does not reach the browser limit, and the fix adds a branch
  - `[low]` `[reject]` Other parameters are written in a normal form (edge case) — As above
  - `[medium]` `[patch]` No test covers the reload that the page ships (verification gap) — Test added
  - `[low]` `[patch]` The words of state 57 are compared with themselves (verification gap) — Test added, as above
  - `[low]` `[patch]` The sync age is not at the right edge (design) — `marginLeft: auto`
  - `[low]` `[defer]` `mode-switch` has no row in the Component Patterns index (OCR) — UX owns the prose. Recorded in `deferred-work.md`
  - `[medium]` `[patch]` The bundle fence misses the rare-jewels folders of `core` and `contracts` (isolation) — It now covers each package

### 2026-12-31 — Independent review of PR #313
- The review read `625b6ff` and says: merge.
  - `[medium]` `[patch]` F1: the bundle test passes when Crafting Bases loads rare-jewels code or files
  - `[medium]` `[patch]` F2: a bad `weights.json` closes a mode that does not read it
  - `[low]` `[defer]` F3: a return to Crafting Bases loads everything again
  - `[low]` `[defer]` F4: the prune reads the file list from `data/`
  - `[low]` `[defer]` F5: a sync report can hold a path of the sync host
  - `[low]` `[patch]` F6, first point: a comment in `artifacts.ts`
  - `[low]` `[defer]` F6, second point: two copies of the load logic
  - `[low]` `[patch]` The switch is cramped, and the text of state 57 is not accurate for a drawing error
  - `[low]` `[defer]` A drawing error in Crafting Bases removes the switch. This replaces the rejection in the first pass

## Design Notes

- An absent rare-jewels list or dataset is a `ready` outcome with `undefined`, so its descriptors are `tolerable`. The mode turns that into state 52. `config.json` and `catalogue/stats.json` stay `required`.
- The boundary catches every error of the mode, not only a failed import, so a defect in Rare Jewels cannot remove the switch. It wraps Rare Jewels only.
- The switch bar takes the frame's width, minimum width and gutters, so its line meets the header's line.

## Verification

**Commands:**
- `pnpm exec vitest run --project web` -- expected: all pass
- `pnpm exec vitest run --project root prune-pages crafting-bases-bundle directory-structure` -- expected: all pass
- `pnpm build`, then a text search of the entry script and its static imports -- expected: no `rare-jewel-3mod`
- `pnpm check` -- expected: every step passes

**Agent browser checks:** On a copy of the built and pruned `dist` outside the repository, served with a true `404` for a missing file, 1080px wide, by the main agent.
1. `plain-address` -- `/` opens Crafting Bases. No request path holds `rare-jewels` and the lazy chunk is not loaded. Below the switch bar the page looks as before the change.
2. `switch` -- a click on each segment changes the address and the page, with no reload and no history step.
3. `pinned` -- after a scroll in Crafting Bases, the header bar is at the top and the switch bar is out of view.
4. `list-only` -- list without dataset: state 52 with the league and `Not synced yet`.
5. `complete` and `partial` -- fixture datasets: header with league and age, no tab, no error.
6. `file-failed` -- a refused dataset: state 56. After the file is corrected, the retry opens the mode. Crafting Bases still opens.
7. `code-failed` -- the lazy chunk is deleted: state 57 under the switch. Crafting Bases still opens.
8. `pending` -- a delayed file: the bare frame, with no control.
9. `independent` -- a refused root `dataset.json`: Rare Jewels still opens.

## Auto Run Result

Status: built

**Summary.** The page has a Rare Jewels mode with its own address, code, data and failure states. It has no view yet. The build keeps the three files that the mode reads.

**Files.** `packages/web/src/mode/` holds the router, the switch, the pending frame and state 57. `packages/web/src/rare-jewels/` holds the file set and the mode. `packages/web/src/load/` loads any file set. `RowSlots`, `sync-button-face`, `ListStatement` and `StatementLine` share parts with no change on screen. `tools/prune-pages.mjs` holds ten paths. `DESIGN.md` is at revision 32 and `EXPERIENCE.md` at 46.

**Review.** 23 findings: 9 patched (4 medium, 5 low), 2 deferred in one ledger entry, 12 rejected with the reasons in the log.

**Follow-up review: done.** An independent review read `625b6ff`. The bundle test changed again after it, and no reviewer has read that last form.

**Verification.** The guard table and the browser record are in the Implementation Notes. `pnpm check` passed 8 of 8 steps on `625b6ff`, and the pre-push hook runs it on each later head. The entry script that the built `index.html` names holds no `rare-jewel-3mod` and imports no other chunk.

**Residual risks.** After the first live pass and before story 5.2, the mode shows its header and an empty page. The story asks for this. The *Rare Jewels mode* UX sections are still provisional.
