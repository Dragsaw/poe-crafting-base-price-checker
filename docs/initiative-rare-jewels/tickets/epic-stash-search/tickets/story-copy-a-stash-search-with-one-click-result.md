---
title: 'Copy a stash search with one click'
type: feature
ticket: '2'
created: '2027-01-01'
status: in-review
baseline_revision: '502ef37814d88109ff0cc86b22cd493b561371ee'
route: full
route_source: auto
risk: medium
review: thorough
review_source: auto
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, impeccable-design-review, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: false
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

- [ ] `tools/jewel-pools/jewel-pools.ts` and `pnpm jewels:pools` in `package.json` -- reads `data/weights.json`, `data/catalogue/stats.json` and the archetypes of `data/rare-jewels/tracked.json`, and writes the three pools to `packages/web/src/rare-jewels/stash-search/jewel-pools.json` with one modifier on each line -- the small file of E06-REQ-09 (about 28 kB). Add a test for the tool.
- [ ] `packages/web/src/rare-jewels/stash-search/jewel-pools.data.test.ts` -- the committed file equals `jewelPool` over the committed data, for each type. Its failure message says `run pnpm jewels:pools`.
- [ ] `packages/web/src/rare-jewels/stash-search/build-request.ts` and `stash-search.worker.ts` -- a pure function from a request (type, triples, threshold) to `StashSearches`, and a thin worker around it. Only the worker imports the pool file.
- [ ] `packages/web/src/rare-jewels/stash-search/use-stash-searches.ts` -- owns the worker. Sends one request at a time, the type that waits longest first. After each answer it sends the newest threshold. Exposes for each type and search: `preparing` or a `StashSearch`, and `unavailable` for the whole.
- [ ] `packages/web/src/rare-jewels/stash-search/stash-search-copy.ts` -- the strings of *Design Notes*, as functions.
- [ ] `packages/web/src/rare-jewels/stash-search/use-copied.ts` -- `navigator.clipboard.writeText`, the key that was copied last, the 2 s, and the key whose copy failed.
- [ ] `packages/web/src/rare-jewels/stash-search/StashSearchStrip.tsx` with its CSS -- the strip.
- [ ] `packages/web/src/rare-jewels/ModeViews.tsx` -- mounts the strip. Filter changes must not re-create its input.
- [ ] Tests beside each part for each row of the matrix. Use answers written by hand for the states, and one test with the real builder and a real pool.
- [ ] `docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md`, *Rare Jewels mode* -- region, strings, states 65 to 70 and interaction 16, in the words of *Design Notes*. Revision 54 with a reason, and the pin in `trust-words.test.ts`. A test holds each string against the document, as `rare-jewels.test.tsx` does.
- [ ] `docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md`, AD-53 *Delivery to the page* -- the decision of *Design Notes*. `AGENT-WORKFLOW.md`, *A new Weights File* -- add the step `pnpm jewels:pools`, and name the new test as a cause.

**Acceptance Criteria:**

- E06-REQ-06: WHEN a ready button is clicked, the clipboard text shall equal the `text` that `core` returns for the same prices and threshold.
- INV-16: WHEN `/` opens, no chunk, worker or file of the stash search shall load.
- E06-REQ-09: WHILE the texts are built, no main-thread task of the strip shall take longer than 50 ms.
- INV-15: The suites of Crafting Bases and the Advisor shall pass unchanged, apart from the revision pin.

## Implementation Notes

## Plan Change Log

## Review Triage Log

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
