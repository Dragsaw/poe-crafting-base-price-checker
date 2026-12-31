---
id: 1
type: story
title: "Publish the rare-jewels files and open the mode from the page address"
parent: epic-lazy-rare-jewels-web
covers: [E05-REQ-01, E05-REQ-02, E05-REQ-03, E05-REQ-04, E05-REQ-07, E05-REQ-11]
okrs: [OKR-3]
invariants: [INV-15, INV-16, INV-18]
context:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md
  - docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/DESIGN.md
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
after: ["2.1"]
refined: true
hitl: false
risk: high
---

# Publish the rare-jewels files and open the mode from the page address

## Description

The page gets a second mode. This story builds its frame, so that stories 5.2 and 5.3 add only views.

**Address.** A small router above the present `App` reads `?mode`. A switch bar above the header changes the mode without a reload.

**Isolation.** The code and data of Rare Jewels load only in that mode. Each mode has its own failure state.

**Frame.** The mode shows its header with the active league and sync age. Stories 5.2 and 5.3 each add their tabs with their views. The mode also shows the states *loading*, *no data*, *file refused* and *code not loaded*.

**Publishing.** The build keeps the three rare-jewels files that the mode reads.

## Requirements

- **E05-REQ-01 — Kept files:** The build shall keep the three optional rare-jewels files that `AD-50` lists.
- **E05-REQ-01 — Never published:** The build shall delete `rare-jewels/sync-progress.json` from the output.
- **E05-REQ-01 — One source:** `prune-allowlist.test.ts` shall compare `ALLOWLIST` with the union of both descriptor sets.
- **E05-REQ-02 — No cost:** WHILE Crafting Bases is open, the page shall load no rare-jewels module and no rare-jewels file.
- **E05-REQ-02 — Built script:** The built Crafting Bases page script shall not contain `rare-jewel-3mod`.
- **E05-REQ-03 — Address:** WHEN the address holds `?mode=rare-jewels`, the page shall open Rare Jewels.
- **E05-REQ-03 — Unknown mode:** IF `?mode` is absent or unknown, THEN the page shall open Crafting Bases.
- **E05-REQ-03 — Switch:** WHEN the player selects the other mode, the page shall change the address with `history.replaceState` and no reload.
- **E05-REQ-03 — Place of the switch:** The switch bar shall stand above the header bar, outside `[data-header-bar]`, in every state of both modes.
- **E05-REQ-04 — Own data:** Rare Jewels shall load only the files that `AD-51` lists, and never the root `tracked.json` or `dataset.json`.
- **E05-REQ-04 — Optional report:** IF `sync-report.json` or `weights.json` is absent, THEN Rare Jewels shall still open.
- **E05-REQ-04 — No sync age:** IF `sync-report.json` is absent, THEN the header shall show the not-synced text of Crafting Bases.
- **E05-REQ-11 — Loading:** WHILE the code or a file loads, the mode shall show an empty pending frame under the switch bar.
- **E05-REQ-11 — Bare frame:** The pending frame shall hold no control and no footer of Crafting Bases.
- **E05-REQ-11 — No empty tab:** The mode shall show a tab only for a view that exists.
- **E05-REQ-11 — No data:** IF the rare-jewels list or dataset is absent, THEN the mode shall show state 52.
- **E05-REQ-11 — Failed file:** IF a file is refused or not received, THEN the mode shall show state 56 with its retry.
- **E05-REQ-11 — Failed code:** IF the code of the mode does not load, THEN the page shall show state 57 with its reload action.
- **E05-REQ-11 — Independent modes:** IF a file of one mode fails, THEN the other mode shall still open.
- **E05-REQ-07 — Design entries:** `tokens.ts` and the `DESIGN.md` frontmatter shall both hold `rarity-rare`, with the next `DESIGN.md` revision.

## Invariants & Boundaries

- Binding invariants:
  - `INV-15` (Crafting Bases and Advisor untouched)
  - `INV-16` (No cost to Crafting Bases)
  - `INV-18` (Never colour alone)
- Touched files:
  - `tools/prune-pages.mjs`, `test/prune-pages.test.ts`
  - `packages/web/src/main.tsx`, one new router module, `packages/web/src/rare-jewels/` (new)
  - `packages/web/src/load/load-artifacts.ts`, `load/artifacts.ts`, `load/prune-allowlist.test.ts`: the loader accepts a descriptor set
  - `packages/web/src/theme/tokens.ts`, `theme/tokens.test.ts`, `list/row/trust-words.test.ts`
  - `DESIGN.md` and `EXPERIENCE.md`: revision and frontmatter only
- Must not change: `App.tsx` and its tests, `frame/HeaderBar.tsx`, `packages/web/vite.config.ts`, `packages/advisor`.
- `ARTIFACTS` keeps its seven entries.
- Non-goal: a filter, a list row and a derived figure. Stories 5.2 and 5.3 add them.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E05-REQ-01 | A build output with the four rare-jewels files | Three files stay. `sync-progress.json` is gone | Vitest, `test/prune-pages.test.ts` |
| E05-REQ-01 | A build output with no rare-jewels file | The build passes | Vitest, `test/prune-pages.test.ts` |
| E05-REQ-01 | `ALLOWLIST` against seven plus three descriptors | Equal | Vitest, `prune-allowlist.test.ts` |
| E05-REQ-02, INV-16 | Render at `/`, with the lazy module mocked | The module does not load. No request has `rare-jewels` in its path | Vitest, `web` project |
| E05-REQ-02, INV-16 | `pnpm build`, then the script that the built `index.html` names, with each chunk it imports statically | No `rare-jewel-3mod` in the text | A text search of the build output |
| E05-REQ-03 | `/`, `?mode=rare-jewels`, `?mode=x`, `?mode=` | Crafting Bases, Rare Jewels, Crafting Bases, Crafting Bases | Vitest, `web` project |
| E05-REQ-03 | A click on each segment | The address changes, `history.length` stays, and other parameters stay | Vitest, `web` project |
| E05-REQ-04 | The requests at `?mode=rare-jewels` | Only the files of `AD-51` | Vitest with MSW, `web` project |
| E05-REQ-04 | `404` for `sync-report.json` and `weights.json` | The mode opens, with `Not synced yet` in place of the age | Vitest, `web` project |
| E05-REQ-11 | A pending lazy import, and a pending file | The bare pending frame. No text of state 52 or 56 | Vitest, `web` project |
| E05-REQ-11 | A complete dataset, with no view registered | The header with its league and age, and no tab | Vitest, `web` project |
| E05-REQ-11 | `404` for the list, and for the dataset | State 52, not a failure screen | Vitest, `web` project |
| E05-REQ-11 | `500` for the dataset, and a file with a wrong schema | State 56. A retry after a good answer opens the mode | Vitest, `web` project |
| E05-REQ-11 | A lazy import that rejects | State 57, with the switch bar still on screen | Vitest, `web` project |
| E05-REQ-11, INV-15 | A refused root `dataset.json` at `?mode=rare-jewels`, and the reverse | The open mode works in both cases | Vitest, `web` project |
| E05-REQ-07, INV-18 | The segments of the switch | The active one differs in shape or text, not only in colour | Vitest, `web` project |
| E05-REQ-07 | `rarity-rare` in both places, and both revisions | Equal, and the pins of both tests follow | Vitest, `tokens.test.ts`, `trust-words.test.ts` |
| E05-REQ-02, E05-REQ-03 | Both modes in the browser, 1080 px wide (the target of `EXPERIENCE.md`) | No request for rare jewels at `/`. The header bar stays the only pinned region | `agent-browser`, by the repository's check list |

Verify: `pnpm exec vitest run --project web`, `pnpm exec vitest run --project root prune-pages`, the browser check, then `pnpm check`.

## References

- parent — docs/initiative-rare-jewels/tickets/epic-lazy-rare-jewels-web/epic-lazy-rare-jewels-web.md, Requirements
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md, AD-50, AD-51
- architecture — docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md, AD-15, AD-24
- ux — docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md, Rare Jewels mode, states 52 to 57, Interaction 11
- ux — docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/DESIGN.md, Rare Jewels mode
- prd — docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md, INV-15, INV-16, OQ-51

## Notes

- Decision: 2026-12-31, stories 5.2 and 5.3 own states 53 to 55 and 58 to 60, because those need derived rows.
- Assumption: the UX section *Rare Jewels mode* is provisional. The owner can change its words and layout. This story uses it as it stands.
- For the pending frame, reuse `Frame` with the state `pending`, `HeaderBar` with no league and no controls, and `RowSlots`. The pending frame in `App.tsx` holds the Crafting Bases threshold, so it does not fit.
- Assumption: no tab shows before its view exists. The live pass of story 3.3 can publish data before stories 5.2 and 5.3 land.
- Two tests pin the revisions of `DESIGN.md` and `EXPERIENCE.md`. The document and its test change in one commit.
- Risk check: high risk, because the router stands above the live page. The builder adds one independent code review of isolation and failure paths.
