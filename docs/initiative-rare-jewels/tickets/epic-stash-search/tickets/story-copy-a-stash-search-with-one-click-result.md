---
title: 'Copy a stash search with one click'
type: feature
ticket: '2'
created: '2027-01-01'
status: done
baseline_revision: '502ef37814d88109ff0cc86b22cd493b561371ee'
route: full
route_source: auto
risk: medium
review: thorough
review_source: auto
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, impeccable-design-review, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: true
context:
  - docs/initiative-rare-jewels/tickets/epic-stash-search/tickets/story-copy-a-stash-search-with-one-click.md
  - docs/initiative-rare-jewels/tickets/epic-stash-search/ux-epic-stash-search/ux-epic-stash-search.md
  - packages/web/src/rare-jewels/ModeViews.tsx
  - packages/web/src/rare-jewels/mode-copy.ts
  - packages/web/src/rare-jewels/test-support.tsx
  - packages/core/src/rare-jewels/stash-search.ts
  - packages/core/src/rare-jewels/jewel-pool.ts
warnings: [oversized]
deferred: []
---

<intent-contract>

## Intent

**Traces:** E06-REQ-06, E06-REQ-07, E06-REQ-08, E06-REQ-09, INV-15, INV-16, INV-18, INV-24

**Problem:** `core` can build the stash searches, and the player cannot reach them.

**Approach:** A strip with six buttons stands under the filters of Rare Jewels: Jackpot and Good for Ruby, Emerald and Sapphire. A click copies a finished text. A worker builds the texts from the prices of the page and a small generated jewel pool.

## Boundaries & Constraints

**Always:**

- INV-15: Crafting Bases and the Advisor do not change. INV-16: Crafting Bases loads nothing new. INV-18: no meaning by colour alone. INV-24: no claim beyond what `core` returns.
- Jackpot is 10 Divine, from `JACKPOT_LIMIT_DIVINE`. Good is the Payout Threshold of this mode. Both cover every build, so Jewel Type, Archetype and modifier filters change nothing in the strip (OQ-57).
- A Good text is offered only when it was built for the threshold on screen. A Jackpot text does not depend on the threshold and stays offered while it changes.
- The page makes no count of its own. It prints what `core` returns.
- Plain words. Use the strings of *Design Notes* exactly.
- The texts are built in a Web Worker. No text work on the main thread.

**Never:**

- A change to `data/`, `App.tsx`, `packages/advisor`, `packages/sync` or `packages/web/vite.config.ts`.
- A fetch of `weights.json` in this mode.
- An ARIA live region, a contrast change or a focus style (Accessibility Floor). Native buttons give the keyboard path.
- A claim about merchant tabs or the inventory (GM-84).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E06-REQ-06 | Copy | Click on a ready button | The clipboard gets exactly `text` of that search. The button reads `Copied` for 2 s | None |
| E06-REQ-06 | Copy a second one within 2 s | Two clicks | Only the last button reads `Copied`, and for 2 s after its own click | None |
| E06-REQ-06 | Threshold changes | Good was ready | The three Good buttons are off and the row says `Preparing…` until the new texts arrive. Jackpot stays on | The old Good text is not copied and does not show in a field |
| E06-REQ-06 | Threshold changes again during a build | Several values in quick order | The last value wins. An answer for an older value never turns a Good button on | None |
| E06-REQ-07 | Coverage | Pointer or focus on a button, or else the last copied one | The line for that button | None |
| E06-REQ-07 | Nothing chosen yet | First view | The line reads `Point at a button to see what its search finds.` | None |
| E06-REQ-07 | Filters | Jewel Type, Archetype or modifier changes | Buttons, texts and words stay the same, and no build starts | None |
| E06-REQ-08 | No price | `no-price` for Ruby and Sapphire | Their buttons are off. One line: `No Ruby or Sapphire prices yet.` | Not an error |
| E06-REQ-08 | Nothing at the limit | `none-at-limit` | Button off, with its line | Not an error |
| E06-REQ-08 | No text | `no-text` | Button off, with its line | Not an error |
| INV-24 | Jackpot leaves triples out | `leftOut` of a ready Jackpot is not empty | A line says so at all times, not only on hover | None |
| E06-REQ-08 | Copy refused | `writeText` rejects, or no clipboard exists | `Copy failed. Select the text and copy it.` and the text in a read-only field, selected | The field goes when the text is no longer offered, or after a good copy |
| E06-REQ-08 | Worker or pool fails | `error` event, or the constructor throws | One line replaces the strip. The views work | No retry. The line says to reload |
| E06-REQ-09 | Leave the mode | Unmount | The worker is terminated | None |

</intent-contract>

## Code Map

- `packages/core/src/rare-jewels/stash-search.ts` -- `stashSearches(pool, triples, threshold)`, `stashSearchTriples(input, jewelType)`, `JACKPOT_LIMIT_DIVINE`, types `StashSearch`, `StashSearches`. Exported from `@poe/core`. Takes 0.4 to 1 s for a type. Do not change it.
- `packages/core/src/rare-jewels/jewel-pool.ts` -- `jewelPool(type, { weights, archetypes, stats })`, `JewelPool` (plain JSON).
- `packages/web/src/rare-jewels/ModeViews.tsx` -- mount the strip between `FilterHeader` and `ViewBar`. `input` there depends on the filters, so build the triples from `tracked`, `dataset.entries`, `league` and `now` only.
- `packages/web/src/rare-jewels/` -- 23 files of at most 25: put new files in `packages/web/src/rare-jewels/stash-search/`.
- `packages/web/src/shared/money.ts` -- `formatThreshold`, `formatDivine`. `packages/web/src/shared/product.ts` -- `DIV_UNIT`.
- `packages/web/src/theme/tokens.ts` -- `colors`, `layout`, `typeStyle`, `px`, `rounded`, `headerControls`. `.fg-filter-button` (find its CSS) is the button look to reuse.
- `packages/web/src/rare-jewels/modifier-texts.data.test.ts` -- pattern of a data test in `web`.
- `tools/currencies-refresh/` -- pattern of a tool with a `package.json` script. `tools/json-files/` -- read and write helpers.
- `packages/web/src/list/row/trust-words.test.ts` -- pins `EXPERIENCE.md` revision 53 and its reason.
- jsdom has no `Worker`. Tests stub the global with a fake that answers on demand.

## Tasks & Acceptance

**Execution:**

- [x] `tools/jewel-pools/jewel-pools.ts` and `pnpm jewels:pools` in `package.json` -- reads `data/weights.json`, `data/catalogue/stats.json` and the archetypes of `data/rare-jewels/tracked.json`, and writes the three pools to `packages/web/src/rare-jewels/stash-search/jewel-pools.json` with one modifier on each line -- the small file of E06-REQ-09 (about 28 kB). Add a test for the tool.
- [x] `packages/web/src/rare-jewels/stash-search/jewel-pools.data.test.ts` -- the committed file equals `jewelPool` over the committed data, for each type. Its failure message says `run pnpm jewels:pools`.
- [x] `packages/web/src/rare-jewels/stash-search/build-request.ts` and `stash-search.worker.ts` -- a pure function from a request (type, triples, threshold) to `StashSearches`, and a thin worker around it. Only the worker imports the pool file.
- [x] `packages/web/src/rare-jewels/stash-search/use-stash-searches.ts` -- owns the worker. Sends one request at a time, the type that waits longest first. After each answer it sends the newest threshold. Exposes for each type and search: `preparing` or a `StashSearch`, and `unavailable` for the whole.
- [x] `packages/web/src/rare-jewels/stash-search/stash-search-copy.ts` -- the strings of *Design Notes*, as functions.
- [x] `packages/web/src/rare-jewels/stash-search/use-copied.ts` -- `navigator.clipboard.writeText`, the key that was copied last, the 2 s, and the key whose copy failed.
- [x] `packages/web/src/rare-jewels/stash-search/StashSearchStrip.tsx` with its CSS -- the strip.
- [x] `packages/web/src/rare-jewels/ModeViews.tsx` -- mounts the strip. Filter changes must not re-create its input.
- [x] Tests beside each part for each row of the matrix. Use answers written by hand for the states, and one test with the real builder and a real pool.
- [x] `docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md`, *Rare Jewels mode* -- region, strings, states 65 to 70 and interaction 16, in the words of *Design Notes*. Revision 54 with a reason, and the pin in `trust-words.test.ts`. A test holds each string against the document, as `rare-jewels.test.tsx` does.
- [x] `docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md`, AD-53 *Delivery to the page* -- the decision of *Design Notes*. `AGENT-WORKFLOW.md`, *A new Weights File* -- add the step `pnpm jewels:pools`, and name the new test as a cause.

**Acceptance Criteria:**

- E06-REQ-06: WHEN a ready button is clicked, the clipboard text shall equal the `text` that `core` returns for the same prices and threshold.
- INV-16: WHEN `/` opens, no chunk, worker or file of the stash search shall load.
- E06-REQ-09: WHILE the texts are built, no main-thread task of the strip shall take longer than 50 ms.
- INV-15: The suites of Crafting Bases and the Advisor shall pass unchanged, apart from the revision pin.

## Implementation Notes

- **`worth`:** the plan used the word for a price. *Voice and Tone* and a test in `App.test.tsx` keep it for the Payout Threshold, so the strings now say "a price of". That test also read the names `WorthTriple` and `worthKinds` of `core` as text, and it now skips these two names. This is the one change to a Crafting Bases suite beside the revision pin.
- **Strings changed after the review:** see the log. `EXPERIENCE.md` owns them.
- **Real prices of 2027-01-01:** Emerald has both searches. Ruby has a Good search, and nothing at 10 div. Sapphire has no prices.
- **New gate cause:** `pnpm test:data` fails after a change of the catalogue, the archetypes or the affix names until `pnpm jewels:pools` runs (`AGENT-WORKFLOW.md`, *A new Weights File*).

### Guard breaks

Each break ran alone against the tests of the strip or the tool. Every one made a test fail, and the run without a break passed. An agent that did not write the code named B01 to B23.

- **Strip (B01 to B11):** not in the Jackpots view; no credit; no hint; last copy before focus; one key for all refused copies; label of Good on Jackpot; `Preparing…` only while all prepare; `Copied` on both rows; no `≥`; no class of the on and off look; coverage lines not stacked.
- **Copy (B12, C4):** the timer of a good copy hides a later refusal; a late refusal returns with the old threshold.
- **Lines (B13 to B18, C5, C8):** Good without the count of unpriced triples; a gap of one triple silent; only the first gap shown; no line when all three types are off (no price, and nothing at the value); a tiny price as `0.00`; an off line without the unpriced count; the threshold in the Jackpot row.
- **Build (B19, B20, C1 to C3, C6, C7):** a fixed threshold in the builder and in the worker; an old Good text on offer; old prices on offer; the worker not ended; another league; two requests at once.
- **Tool (B21 to B23):** a failed write that reports success; a wrong argument that exits 0; another file name.

### Agent browser checks (after review)

Session `poe-5ede3cf4a118`, 2027-01-01 18:02 +0100, on the built and pruned `packages/web/dist` served under a subpath. Commit `7e697a073f7d3f63d9efccc8b0465e765e140c76` holds that tree, and the tree was clean. Screenshots are in `C:/Users/ilyal/AppData/Roaming/orca/chat-scratch/120d5b6410249c1251566dc1d4ae7c88/check62/`.

| Check | Result |
| --- | --- |
| Buttons at the committed data | Emerald both on, Ruby Good on, the other three off with a reason (`1-good-emerald-copied.png`) |
| Clipboard against `core` | Equal for the three ready buttons at 0.25 div and at 1.00 div, by a click. Equal by Enter and by Space at 1.00 div |
| Threshold 0.25 to 1.00 div | Good goes off and `Preparing…` shows. Jackpot stays on. All are back after 0.6 s. The height of the strip does not change |
| Jewel Type and view | Text of the strip the same, no new build (`3-filters.png`). Archetype and modifiers: component test only |
| No prices at all | Six buttons off, one line (`4-no-prices.png`) |
| A few Ruby and Emerald prices | Reasons and counts show (`5-few.png`) |
| Worker file missing | One line in place of the strip, the list works (`6-worker-missing.png`) |
| Copy refused | Text in the field, all selected, field has the focus (`7-refused.png`) |
| Keyboard | Tab goes through the buttons that are on, in reading order (`8-keyboard.png`) |
| 600 and 400 px | The strip stays inside the window (`9-narrow-600.png`, `9-narrow-400.png`) |
| Main thread | No task of 50 ms or more from load to the last text, and none after the threshold change. The six texts were ready 0.9 s after the strip opened |
| `/` | Requests no file of the strip |
| Page errors | None |

The page has one theme, which is dark.

## Plan Change Log

## Review Triage Log

### 2027-01-01 — Review pass

- verdicts: 44 findings — high 0, medium 11, low 18, false 14, maybe-false 1
- findings:
  - Blind Hunter
    - `[medium]` `[patch]` A copy refused after the threshold changed comes back with the old threshold and takes the focus — true: the effect ran only when the offer changed. It now reads the result too, with a test.
    - `[low]` `[patch]` The unavailable line names a cause that can be wrong — it names no cause now.
    - `[low]` `[reject]` One build error removes all texts — the builder gives the same result on each run, and `core` tests hold it. A state for each type adds a branch for no known case.
    - `[false]` `[reject]` No `messageerror` handler — requests and answers are plain JSON values, which always clone.
    - `[low]` `[patch]` A new threshold can change the height — the coverage line is at least two lines high. Measured: no change.
    - `[low]` `[patch]` "Accurate enough" is wrong for Jackpot — the line says that no search text works for these prices.
    - `[low]` `[patch]` No evidence for the 50 ms criterion — measured, see the browser checks.
    - `[low]` `[reject]` Triples are prepared three times — no task reached 50 ms.
    - `[low]` `[reject]` Jackpot is built again for each threshold — the texts are back after 0.6 s, and a change needs a new function in `core`.
    - `[low]` `[patch]` The fake worker can answer a request that nobody sent — it throws now.
    - `[low]` `[reject]` The pool file is cast — the data test compares the file with the output of `core`.
    - `[low]` `[reject]` No size limit for the worker — it is 39 kB. A limit would be one more gate for data updates.
    - `[false]` `[reject]` `Copied` has no label — *Strings of the stash search* decides this.
    - `[low]` `[reject]` `DESIGN.md` has no entry for the strip — it reuses the filter button, and the design lens found the contract met but for its own four points.
    - `[false]` `[reject]` The record is not complete — true of the plan during the review only.
  - Edge Case Hunter
    - `[medium]` `[patch]` Late refusal — the same defect as the first row.
    - `[low]` `[reject]` A late refusal gives no feedback — the button is off and says `Preparing…`, and an old text may not show.
    - `[maybe-false]` `[reject]` A ready search that finds no triple — `core` builds only from triples that the pool can hold. A case from real prices would settle it. If true, low.
    - `[low]` `[reject]` `App.test.tsx` changed beside the pin — needed for two names of `core`, and stated in the notes.
  - Verification Gap
    - `[medium]` `[patch]` No test holds the credit and the hint on the strip — added.
    - `[medium]` `[patch]` No test makes two refused copies in a row — added.
    - `[medium]` `[patch]` No test runs the worker module — added.
    - `[medium]` `[patch]` Late refusal — the same defect as the first row.
  - Intent Alignment
    - `[false]` `[reject]` Clipboard only as a stub — the browser checks read the real one.
    - `[medium]` `[patch]` The worker module never runs in a test — added.
    - `[false]` `[reject]` Main thread not measured — measured.
    - `[false]` `[reject]` No test that the rows come before the texts — the rows do not read the worker.
    - `[false]` `[reject]` The pool cannot fail alone — it is part of the worker file, and that case was checked.
    - `[false]` `[reject]` Prices do not change during a visit — true, and the guard costs nothing.
    - `[false]` `[reject]` UJ-17 is not in the diff — it is the step of the owner.
    - `[low]` `[reject]` The owner did not confirm the strings — the memlog and the report say so.
    - `[false]` `[reject]` No `⚠` at a gap — a line in words shows at all times.
    - `[low]` `[reject]` The gap of Good shows only in the coverage line — the ticket asks for that line for the button in use, and it shows at the latest with the copy.
    - `[medium]` `[patch]` With "Most of the jewels", no word asks for a check (INV-24) — added.
    - `[medium]` `[patch]` The line for nothing at the value hides how many triples have no price — it gives the count now, one line for each button.
    - `[false]` `[reject]` "Triple" as an internal word — the page uses it in all three views and explains it in the footer.
    - `[false]` `[reject]` Files outside the list of the ticket — they follow from the bundled pool.
    - `[false]` `[reject]` `App.test.tsx` — see Edge Case Hunter.
    - `[false]` `[reject]` `prune-pages.mjs` not changed — no published file.
  - Deferred Ledger Auditor: no findings.
  - Impeccable Design Reviewer
    - `[medium]` `[patch]` The field of a refused copy is not in the verbatim type — it is now.
    - `[low]` `[patch]` Wrong fill of that field — `{colors.surface}` now.
    - `[low]` `[patch]` A new threshold can move the list — see Blind Hunter.
    - `[low]` `[patch]` The coverage line wraps in a label type — `{typography.note}` now.
  - OCR Delegate Reviewer
    - `[medium]` `[patch]` Late refusal — the same defect as the first row.

## Design Notes

**Delivery.** `data/` is the public folder of the page, and this story may not change it. Therefore the pool is a generated file beside the web code, and the worker bundles it. It loads with the worker, so only when Rare Jewels opens. It is not fetched as an artifact, so it needs no schema in `contracts`, no allowlist row and no `vite.config.ts` change. Use `new Worker(new URL('./stash-search.worker.ts', import.meta.url), { type: 'module' })`.

**Layout.** Words in the order below. `[x]` is a button.

```text
Copy a stash search   Click a button, then paste into the search box of a stash tab that holds only jewels.
Jackpot  ≥ 10.00 div   [Ruby] [Emerald] [Sapphire]
Good     ≥ 1.00 div    [Ruby] [Emerald] [Sapphire]   Preparing…
No Ruby or Sapphire prices yet.
Emerald Jackpot: finds all 32 triples with a price of 10.00 div or more. 3 more have no price yet. About 1 in 5 of the possible jewels that light up has such a price, so check each one.
Affix names from poe.re.
```

The buttons of both rows line up. A button keeps its width when it reads `Copied`. The coverage line keeps the height of one line, so the page does not jump on hover. All parts wrap in a narrow window.

**Strings.** `<Search>` is `Jackpot` or `Good`.

| Part | String |
| --- | --- |
| Coverage, all | `<Type> <Search>: finds all N triples with a price of X.XX div or more.` · one: `<Type> <Search>: finds the one triple with a price of X.XX div or more.` |
| Coverage, some | `<Type> <Search>: finds N of M triples with a price of X.XX div or more. The highest price it misses is Y.YY div.` |
| Without a price, when not 0 | `N more have no price yet.` · one: `1 more has no price yet.` |
| Accuracy, 1 in N with N = round(marked / worth) | `About 1 in N of the possible jewels that light up has such a price, so check each one.` · N is 1: `Most of the possible jewels that light up have such a price, but check each one.` |
| Good, after the accuracy | `A jewel that stays dark can still be valuable.` |
| Off, no price | `No Ruby prices yet.` · `No Ruby or Sapphire prices yet.` · all three: `No Ruby, Emerald or Sapphire prices yet.` |
| Off, nothing at the limit | `No Ruby triple has a price of X.XX div or more.` · then the sentence for triples without a price. One line for each button |
| Off, no text | `<Type> <Search>: no search text works for these prices.` |
| Jackpot with a gap, always on screen | `<Type> Jackpot misses N triples. The highest price among them is Y.YY div.` · one: `<Type> Jackpot misses 1 triple, with a price of Y.YY div.` |
| Not ready | `Preparing…`, once at the end of the row |
| Copy refused | `Copy failed. Select the text and copy it.` |
| Unavailable | `Stash searches are not available. Reload the page to try again.` |
| Accessibility label | `Copy the jackpot search for Emerald` · `Copy the search for good Emerald jewels`. While the button reads `Copied`, no label |

These change the proposal of the UX companion in four points. "Marked kinds" is a term of the model and not of the player. The hint stays on screen, because the player needs it after the copy. The warning for a gap uses words and no `⚠`, because the page has its own marks. `Preparing…` stands once in a row, so each button keeps its name.

**One request at a time.** The worker cannot stop a build. So at most one old build (about 1 s) runs when the threshold moves, and its answer still serves Jackpot.

## Verification

**Commands:**

- `pnpm exec vitest run --project=!data packages/web/src/rare-jewels packages/web/src/mode packages/web/src/list/row/trust-words.test.ts tools/jewel-pools` -- expected: all pass
- `pnpm exec vitest run --project data packages/web/src/rare-jewels` -- expected: all pass
- `pnpm check:fast` -- expected: pass

**Agent browser checks:** run by the main session, not by the implementer.

- All six buttons at the committed data: Emerald on, Ruby Good on, Ruby Jackpot and Sapphire off with their line.
- A click on each ready button, and the clipboard content against the output of `core`.
- A threshold change: Good goes off, comes back with a new text, and Jackpot stays on. The clipboard after the change equals `core` at the new value.
- Archetype, Jewel Type and modifier filters change nothing in the strip.
- Ruby and Sapphire with a few prices, nothing at the limit, and no prices at all.
- Copy refused, and the worker file missing.
- Keyboard: Tab order, Enter and Space.
- Narrow window (about 600 and 400 px wide). The page has one theme, which is dark.
- Longest main-thread task while the texts are built, on the built `dist`.
- `/` on the built `dist` requests no stash-search file.

## Auto Run Result

Status: built

- **Change:** the strip *Copy a stash search* stands under the filters of Rare Jewels. Six buttons copy a Jackpot or a Good search for Ruby, Emerald or Sapphire.
- **Files:** the strip, its worker and its tests in `packages/web/src/rare-jewels/stash-search/`, the tool `tools/jewel-pools/` with its file `jewel-pools.json`, the mount in `ModeViews.tsx`, and the bundle test. Documents: `EXPERIENCE.md` revision 54, AD-53 and `AGENT-WORKFLOW.md`.
- **Review:** 44 findings. 19 rows are patched (medium 11, low 8), none is deferred and 25 are rejected. The reasons are in the log above.
- **Follow-up review:** recommended, because more than one medium finding was patched. The risk is the changed strings and the rule that hides a late refusal, which no reviewer has read yet.
- **Verification:** see *Guard breaks* and *Agent browser checks (after review)*. `pnpm check` passes.
- **Residual risks:** the owner has not confirmed the strings. *Code Review* below changed some of them. UJ-17, the paste in the game, is open. GM-84 is open.

## Code Review

### 2027-01-01 — separate review of PR #339, depth high

14 findings and 4 decisions. All 14 are fixed. The decisions are defaults of the coordinator, and `EXPERIENCE.md` revision 55 says so. Each "break" below makes a test fail.

- [x] F1: after a new value the coverage line described a text that the clipboard did not hold. It now shows only while the page offers exactly the copied text. Break: always keep the last key.
- [x] F2: a pull request with only `jewel-pools.json` skipped the gate. The filter has `packages/**/*.json` now. Checked with the glob library, not with a CI run.
- [x] F3: a test gives the price file another league than the config. Break: read the league of the price file.
- [x] F4: a late answer no longer replaces a right one. Break: accept each answer.
- [x] F5: the reason and coverage lines of `Good` keep their place, unseen, while a new value is prepared. Breaks: drop each of the two.
- [x] F6: a test for the pointer that leaves while the button is off. Break: listen on the button.
- [x] F7: the copy test has a small pool of its own. It passes with the first prefix of each live pool removed.
- [x] F8: the failure cases of the tool start with an old file. Break: empty the file first. The wrong title is corrected.
- [x] F9: the paragraphs on `catalogue:refresh` and `jewels:curate` name `pnpm jewels:pools`.
- [x] F10: `Copied` and its 2 s are in `shared/copied.ts`.
- [x] F11: no chunk of the page may hold the pool. Break: import the pool in the strip.
- [x] F12: the bundle test takes its name from the pool file. It passes with the first prefix of each pool removed.
- [x] F13: a test compares the outlines of an on and an off button. Break: no dashed rule.
- [x] F14: a test reads the rows before the answer. Break: the rows wait for the texts.
- D1 new words, D2 look of the Filter button (`DESIGN.md` revision 35), D3 line of the copied button first, D4 UJ-17 in *Flows*.

**Agent browser checks (after this review).** Session `poe-5ede3cf4a118`, 2027-01-01, 18:40 to 18:45 +0100, at 1400 and 400 px on the built page. Commit `d3809982bd523c788a23b6a339461e53dfd3d3ab`, clean tree. Screenshots: `C:/Users/ilyal/AppData/Roaming/orca/chat-scratch/120d5b6410249c1251566dc1d4ae7c88/fix339/`.

- Off buttons are dashed, on buttons solid. With no prices there is one reason and no coverage line.
- Copy at 1.00 div, then 2.00 div: the line goes back to the hint. Back at 1.00 div it describes the copied text again.
- Copy by keyboard with the pointer on another button: the line describes the copied button, until the pointer moves to another one.
- Refused copy: the field has the focus and all of its text is selected.
- The list kept one position during each change of `Items worth ≥`, with real prices, with a `Good` button off, and with no prices.

## Acceptance

2027-01-01: the owner accepted the story. UJ-17 passed on the live page with the three searches that were ready: Emerald Jackpot, Emerald Good and Ruby Good. They marked the right jewels in the jewel tab, and they also work in a merchant tab and in the inventory (GM-84). The owner confirmed the words and the look of the buttons. This closes the open points under *Residual risks*. Ruby Jackpot and both Sapphire searches were off, so nobody has tested them. Story 3.3 reads them after the price pass.

One marked jewel was a false hit: a rare Emerald without a tracked triple. Its line `Damaging Ailments deal damage 6(4-6)% faster` alone meets each group of the Good text at 0.05, 0.1 and 0.25 div. From 0.5 div on, the text does not mark it. The search works as designed: a text cannot count modifiers (GM-82), and Good promises only about 1 hit in 5. The jewel is test data now (`test/fixtures/jewels/rare-emerald.txt`).
