---
id: 3
type: story
title: "Show inferred jackpots and check both modes on the built page"
parent: epic-lazy-rare-jewels-web
covers: [E05-REQ-08, E05-REQ-09]
okrs: [OKR-3]
invariants: [INV-8, INV-10, INV-12, INV-15, INV-16, INV-18, INV-20, INV-21]
context:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
  - docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md
  - docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/DESIGN.md
  - packages/web/src/shared/ShowMore.tsx
  - packages/web/src/list/trade-link.ts
  - packages/web/src/list/ExpansionPanel.tsx
  - tools/prune-pages.mjs
  - _bmad/custom/prompts/agent-browser-checks.md
after: [2, 4, "4.2"]
refined: true
hitl: false
risk: medium
---

# Show inferred jackpots and check both modes on the built page

## Description

The last view shows jackpots: sets of four modifiers whose value comes from their four triples.

**Row.** Each row shows the Jackpot Score, the coherence and the text `inferred` with the count of priced triples. No row can look like a real price.

**Open row.** The four triples show their price or state, and a link where one is allowed. The lift of each modifier shows. A lift below 1 carries a warning in words.

**Scarce rows.** One control adds the sets with one unlisted triple.

**Final check.** The story ends with a browser check of both modes on the built and pruned page.

## Requirements

- **E05-REQ-08 (OKR-3) — Jackpot rows:** The Jackpots view shall show the rows of `inferFourModJackpots` with the columns of `EXPERIENCE.md`.
- **E05-REQ-08 — Inferred:** Each row shall show `inferred k/4` as plain text.
- **E05-REQ-08 — Statement:** The view shall show the jackpot statement of `EXPERIENCE.md` above its rows.
- **E05-REQ-08 — Open row:** WHEN the player opens a row, it shall show the four triples and the lift of each modifier.
- **E05-REQ-08 — Low lift:** IF a lift is below 1, THEN the row shall show the warning words of `EXPERIENCE.md`.
- **E05-REQ-08 — Scarce rows:** The view shall show scarce rows only after the player turns them on.
- **E05-REQ-08 — Scarce text:** A scarce row shall show `no listings` for its fourth triple and state that no lift exists.
- **E05-REQ-08 — Trust:** Each priced triple in an open row shall show its trust mark, with the words that Crafting Bases uses.
- **E05-REQ-08 — Links:** Each triple shall show a trade link only under the link rule of `AD-51`.
- **E05-REQ-09 — Built page:** The final check shall run on the output of `pnpm build`, not on the dev server.
- **E05-REQ-09 — Both modes:** The final check shall cover UJ-11 to UJ-13 and the mode switch.
- **E05-REQ-09 — Frozen prices:** The final check shall cover Crafting Bases with the frozen label, without it, and after the first new price.

## Invariants & Boundaries

- Binding invariants:
  - `INV-8` (A missing price is never zero)
  - `INV-10` (Inferred is visible)
  - `INV-12` (Active league only)
  - `INV-15` (Crafting Bases and Advisor untouched)
  - `INV-16` (No cost to Crafting Bases)
  - `INV-18` (Never colour alone)
  - `INV-20` (Tracked constituents only)
  - `INV-21` (Links open the active league)
- Touched files: `packages/web/src/rare-jewels/` only.
- Must not change: `App.tsx`, the views of story 5.2 except the tab that opens this view, `packages/core`, `packages/advisor`, `data/`.
- The page computes no score, ratio, lift or order of its own.
- A fault of Crafting Bases in the final check stops the story. The builder reports it with the story that caused it.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E05-REQ-08, INV-10 | Full rows | `inferred 4/4` on each row, and the statement above the list | Vitest, `web` project |
| E05-REQ-08 | An open row with the prices 10, 1, 1, 1 | `lift 0.10` with the warning words, and `lift 2.15` three times without them | Vitest, `web` project |
| E05-REQ-08, INV-18 | An open row with one old price | The trust mark and words at that triple only | Vitest, `web` project |
| E05-REQ-08, INV-18 | The warning | Words, not only a colour | Vitest, `web` project |
| E05-REQ-08, INV-8 | The scarce control off, on, and after a reload | No scarce row, then rows with `inferred 3/4` after the full rows, then off again | Vitest, `web` project |
| E05-REQ-08, INV-8 | An open scarce row | `no listings` for the fourth triple, and the sentence that no lift exists | Vitest, `web` project |
| E05-REQ-08, INV-20 | A set with a pruned fourth triple | No row with the control on or off | Vitest, `web` project |
| E05-REQ-08, INV-12, INV-21 | A triple with a search from another league | No link and no price of that league | Vitest, `web` project |
| E05-REQ-08 | 45 rows, a filter with no match | The 20-row limit, and state 55 | Vitest, `web` project |
| E05-REQ-09, INV-16 | `pnpm build`, then the built page at `/` | No request with `rare-jewels` in its path | `agent-browser` on the built output |
| E05-REQ-09, INV-16 | The script that the built `index.html` names, with each chunk it imports statically | No `rare-jewel-3mod` and no `rare-jewel-4mod` in the text | A text search of the build output |
| E05-REQ-09 | UJ-11, UJ-12, UJ-13 and the mode switch on the built page | Each flow completes with no console error | `agent-browser` on the built output |
| E05-REQ-09, INV-15 | Crafting Bases on the built page: list, Pick-up Filter, Settings Line, frozen label with another league | The same behaviour as before the initiative, apart from the switch bar and the label | `agent-browser` on the built output |
| E05-REQ-09, INV-15 | Crafting Bases on the built page, with another league and one price of that league in the copied dataset | No frozen label. Only the new price ranks, and no snapshot price shows in the list or the Pick-up Filter | `agent-browser` on the built output |
| INV-15 | The Crafting Bases and Advisor suites | Pass | `pnpm check` |

Verify: `pnpm exec vitest run --project web rare-jewels`, `pnpm build`, the browser check on the built output, then `pnpm check`.

## References

- parent — docs/initiative-rare-jewels/tickets/epic-lazy-rare-jewels-web/epic-lazy-rare-jewels-web.md, Requirements
- prd — docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md, Price and view rules, UJ-13, OKR-3, CM-2, R-22
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md, AD-49, AD-50, AD-51
- ux — docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md, Rare Jewels mode, states 59 and 60, Interaction 14
- ux — docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/DESIGN.md, Rare Jewels mode
- workflow — _bmad/custom/prompts/agent-browser-checks.md

## Notes

- Decision: 2026-12-31, this story follows story 5.4, so that the final check sees the frozen label.
- Assumption: PA-3, PA-6 and PA-7 are working defaults that the owner can change. They set which sets are rows, the filters and the warning bound.
- Assumption: PA-1. The owner times OKR-3 after this story and story 3.3. That check is an owner step in the epic's *Done when*, and it does not keep this story open.
- Assumption: the UX section *Rare Jewels mode* is provisional. The owner can change its words and layout.
- The final check copies `packages/web/dist` to a temporary folder and adds sample files there, with the three rare-jewels files. For the frozen label, it changes the league in the copied `config.json`. For the first new price, it also gives one entry of the copied `dataset.json` a price with that league and a newer date, and gives that league to the exchange rates. It never edits `data/`.
- Serve the copy with `pnpm exec vite preview --config packages/web/vite.config.ts --outDir <absolute path of the copy> --port 4391 --strictPort`. Stop it with `pnpm dev:stop --port 4391`.
