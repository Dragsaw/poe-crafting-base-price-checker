---
title: EV share on expansion lines — four variants
status: decided 2026-11-30 — variant D with the odds on screen; carried by EXPERIENCE.md rev 42, DESIGN.md rev 29, PRD rev 45 and spine rev 55
date: 2026-11-30
facilitator: Sally (bmad-agent-ux-designer)
inputs:
  - docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md (rev 39), The expansion
  - docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/DESIGN.md (rev 26), expansion-line
  - docs/reviews/investigations/crafted-ev-2026-11-30/crafted-ev-2026-11-30.md
  - committed data at af08d5c, ranked by core and formatted by web: perfect orbs, ilvl 82, 0.25 div
mockup: ../mockups/ev-share-variants-2026-11-30.html
---

# EV share on expansion lines — four variants

This exploration compares four ways to show what each expansion line adds to EV. When
the owner picks a variant, the EXPERIENCE.md and DESIGN.md edits listed under *What
follows* make the decision part of the spec. The confirmation goes to the `.memlog.md`
of this UX folder.

## The owner decisions (2026-11-30)

1. Priced lines sort by price, highest first. Today they sort by contribution to EV.
2. Each priced line gets a detail that shows its contribution to EV. Do not show it in
   divines: EVs are below 1 div, so most lines would read `0.01`. Do not crowd the line.

## How to open the mockup

Open `docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/mockups/ev-share-variants-2026-11-30.html`
in a browser. It needs no server. It loads Inter from Google Fonts. Without a network,
it falls back to the system font, and the measured widths change.
The toggle at the top switches every frame between 1063 px (the target monitor) and
1000 px (`content-min`). The page measures its own widths and prints them under each
variant. At 1000 px, a combination that does not fit gets a red dashed outline.

Each variant shows the same three real rows: Wands (rank 17, EV 0.35) and Sceptres
(rank 24, 0.06) on their top 8 lines, and Talismans (rank 35, −0.11) opened past
`+ N more combinations`, so that its below-threshold and pending lines show. The
committed data has no pinned and no broken line. A dashed synthetic panel at the end of
each variant adds them. It also carries the longest committed combination text,
`* pinned T1 Triggered Spell Dmg · T1 Spell Crit Chance`, as the width test.

## Shared rules in all four variants

- **Share means share of the payout, not of EV.** Share = the line's `p × price` ÷ the
  row's payout before Craft Cost. The rough-share rule of *Price trust* uses the same
  base. EV cannot be the base: Talismans' EV is negative. The shares of one row add up
  to 100%.
- **Only summands carry a detail.** Below-threshold, pending and broken lines add
  nothing to EV, so their cell stays empty. Today `core` publishes `p` only for
  summands.
- **Odds round to two significant figures**, for example `1 in 2,100` or `1 in 11,000`.
- **A price tie breaks by contribution, then by text.** On Talismans, six lines at
  1.00 div compete for the top 8.
- The detail sits after the price, so price stays next to the name.

## The four variants

The line is `combination 1fr · price 90 · trust 270 · link 24`, with 14 px gaps and
16 px of right padding. Today the combination cell is **527 px** at the 1063 px frame
and **464 px** at `content-min`. The longest pinned line measures **353 px** in Inter
at 13.5 px.

| Variant | What a line adds | Width cost | Cell at 1063 | Cell at 1000 | Longest line at 1000 |
|---|---|---|---|---|---|
| A, `1 in N` only | `1 in 2,100` | 90 px | 437 px | 374 px | fits, 21 px spare |
| B, share bar only | a 56 px neutral bar; share and odds on hover | 70 px | 457 px | 394 px | fits, 41 px spare |
| C, `1 in N` plus bar | both, inline | 160 px | 367 px | 304 px | **49 px short** |
| D, share %, odds in a tooltip | `23%`; hover gives `23% of the payout · 1 in 2,600 · adds 0.13 div per attempt` | 54 px | 473 px | 410 px | fits, 57 px spare |

- **A** answers "how rare is it" but not "how much of the EV is it". The player must
  multiply price by odds in their head, and that sum is the thing the owner asked to
  replace.
- **B** shows at a glance which lines carry the row, and prints no figure. The bars of
  small shares look the same: a 1% line and a 6% line both read as a sliver. It needs a
  hover to give a number.
- **C** gives both answers. It is the only variant that fails the width budget: the
  longest pinned line overruns at `content-min`. To fit, C needs a narrower trust cell
  or a shorter odds form. Only C crowds the line in the way the owner warned against.
- **D** is the narrowest variant with a number on screen. `< 1%` covers the long tail.
  The odds wait for a hover.

**Recommendation: D.** It answers the owner's question with a number, costs the least
width, and the context-line cue (`%: share of the payout, before Craft Cost`) stops
the `%` from reading as a chance. If the owner wants the odds on screen, A is the
fallback. It costs 36 px more and does not show the share.

## What price order does to these rows

- **Wands loses its second chase cell from the top 8.** The row's chase cells come from
  contribution order (`T1 Extra Cold · T1 Lightning Spells`, 19 div, 1 in 520, 6% of
  the payout). In price order, that line is 20th, behind `+ 128 more combinations`. The
  top 8 by price carry 45% of the Wands payout. The top 8 by contribution carry 56%.
  On Sceptres (90% against 91%) and Talismans (96% against 97%), the change is small.
- **The share shows why a 225 div line is not the top earner.** On Talismans,
  `T2 % Phys · T1 Melee Skills` (225 div) carries 38%, and
  `T1 Flat Phys · T1 Melee Skills` (140 div) carries 47%.

## Open points for the owner

1. **Which variant.** The recommendation is D.
2. **The chase cells keep contribution order.** In the owner decision, price order
   covers only the expansion. Then a chase cell can name a line that is hidden in its own
   panel (Wands). Keep the cells as they are, also sort them by price, or always show a
   chase-cell line in the top 8?
3. **The tie-break for equal prices.** The proposal is contribution, then text.
4. **Do pending lines get odds?** Their odds are known, but the price is not. Showing
   odds needs `core` to publish `p` for lines that are not summands.

## Conflicts with the current spec (no edits made)

- EXPERIENCE.md, *The expansion*: line order by contribution changes to price order
  (decision 1).
- EXPERIENCE.md, *Estimated odds*: "≈ is stated once … never repeated per line". A
  per-line odds figure (A, C, D's tooltip) does not repeat the ≈ cue, but on a ≈ row it
  prints estimated odds on every line. None of the three mockup rows carries ≈. If the
  owner picks A or C, the ≈ context sentence must cover the per-line odds.
- EXPERIENCE.md, *Interaction 8*: hover today shows only a mark's reason and a cut
  chase cell's text. B and D add a hover on the expansion line.
- DESIGN.md, `expansion-line.grid`: a new column, and the width check of *Measure at
  build* gains one entry.

## What follows

When the owner picks a variant: EXPERIENCE.md *The expansion* (order and the detail),
the Copy Deck (the context-line cue and the tooltip text), Interaction 8 if the variant
has a hover; DESIGN.md `expansion-line` (grid, the detail's typography and colour) and
*Measure at build*. Then a story for `core` (the share comes from the existing
`contribution` and `grossPayout`) and `web`.
