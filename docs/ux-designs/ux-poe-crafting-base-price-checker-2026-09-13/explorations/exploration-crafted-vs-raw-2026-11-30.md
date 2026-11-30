---
title: Crafted vs raw — a unit filter on the ranked list
status: direction chosen by the owner; items marked *proposed* await the owner's yes. Not yet in EXPERIENCE.md, DESIGN.md or the PRD
date: 2026-11-30
facilitator: Sally (bmad-agent-ux-designer)
inputs:
  - docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md (rev 41)
  - docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md (rev 37)
  - docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/DESIGN.md (rev 25)
  - the running page on the committed dataset, 1080×1920, perfect orbs, ilvl 82, 0.25 div
---

# Crafted vs raw — a unit filter on the ranked list

This exploration record holds the outcome of one interview with the owner. It is
the input for the EXPERIENCE.md, DESIGN.md and PRD edits listed under *What
follows*. When those edits land, the spines own the decisions, and the confirmations
go to the `.memlog.md` of this UX folder.

## The question

Should the ranked list get a control to show only crafted rows or only Raw Base
rows? Should it be a filter or a permanent split? In the current economy, most
tracked Raw Bases rank above most Item Classes, so the crafted rows collect behind
`+ Read the remaining N rows`. The PRD intends this order (FR-1, FR-3), but the owner
has to scroll to reach the crafted rows.

## What the page showed

On the committed dataset (perfect orbs, ilvl 82, 0.25 div), the list has 56 rows:

- The top 20 hold 6 Item Classes and 14 Raw Bases.
- The 36 remaining rows hold 34 Item Classes and 2 pending Raw Bases. Of the 34,
  8 are at or just above zero (0.01 to 0.08) and 26 are negative (down to −0.23).
- Raw Bases under the Payout Threshold leave the ranking (FR-3). So the raw side
  stays short by itself, and the crafted side is always one row per tracked Item
  Class. The remainder is therefore in practice the crafted part of the list.

## The need, in the owner's words

- "I wanted to know the EV of crafted recipes that are not visible in top 20."
- The owner was "just scanning", not looking for a specific class, and read **EV
  and Best combinations**.
- "I was curious. After having a look I considered if tracked.json should be
  extended." They "noticed that some T2 mods were actually valuable and in
  general right now EV is pretty low, so I was thinking if I am missing more
  valuable mod combinations."
- This happens at the **pre-session read and whenever I open the page**. It is
  not a separate review session.
- How far down: **all of them**, the negative rows included.
- About the mixed list: "At the moment they are fine, but the rows I want are past
  20. Having them both in the same view is useful to reason if I should craft or
  sell as is: if the normal base selling price is higher than EV of the recipe for
  the class I might sell it rather than crafting."

**Synthesis.** On every visit, the owner scans every Item Class's EV and Best
combinations to judge how healthy the crafted side is, and whether the Tracked List
misses better Combinations. The mixed list is valued, because a Raw Base price
beside its Item Class's EV is the owner's craft-or-sell comparison (the same
comparison as FR-36).

## Options considered

| Option | Verdict | Why |
|---|---|---|
| No change: click the list affordance on each visit | Rejected | The crafted rows stay spread among the Raw Bases, and the scan of all crafted rows costs one click plus a long scroll on every visit |
| Remember the grown list across reloads | Rejected | Facilitator's first recommendation. It removes the click but keeps the crafted rows spread among the Raw Bases. The owner preferred an explicit filter that gathers them |
| Filter control in the header bar | Rejected | The controls already take about 930–942px of the 1015px content width at the target frame (DESIGN.md, *The header's width budget*). Another segmented control does not fit |
| Permanent split into two sections or tabs | Rejected | It removes the craft-or-sell adjacency that the owner uses, and it makes state 35's fallback layout the default. FR-1 and FR-3 would need revision |
| Pin crafted rows, or a separate crafted view | Rejected | Pinning reorders some rows, but the need is all rows. A second view is a second route (EXPERIENCE.md, *Foundation*) |
| Change the cutoff (raw-only bound, or a longer bound) | Rejected | Every visit gets the long page by default (SM-C3). FR-5's "about one screen" would need a PRD edit |
| Excel-style ▾ menu on the column header | Rejected | It needs an exception to the ban on dropdown panels, and costs a click to reach three choices |
| **Inline segmented control as the column label** | **Chosen** | It sits on the column that names the unit, costs nothing in the header bar, and its state is visible at rest |
| Drop the title only, to make room in the header | Not enough alone | The title already cuts down to the eyebrow's width, so the brand block's width is the eyebrow's. Dropping the title frees almost no width for the controls |

## Decisions

### 1. The unit filter

- The column label `Item class / base` becomes an inline segmented control:
  `All · Item classes · Bases`. It takes the look of a setting, as the recipe and
  level toggles do. It opens no menu.
- `All` is the default.
- The rank numerals stay those of the whole list. Under `Item classes`, Bows still
  reads 11 and Gloves (Int) 14. The gaps show where Raw Bases sit, so the
  craft-or-sell comparison partly survives a narrowed view.
- The bound is unchanged under every value: the top 20 of the filtered list, then
  `+ Read the remaining N rows`, where N counts the filtered list.
- The grown or short state of the list is shared across filter values. Changing
  the filter does not reset it. A reload does.
- The filter itself is not remembered across reloads.
- *Proposed:* open panels stay open when the filter changes, as with the recipe
  and level toggles. A panel whose row the filter hides is hidden with its row,
  and shows again, still open, when the row returns.
- The Pick-up Filter download ignores the unit filter. It follows the whole ranking
  (FR-35).
- The Unrankable appendix is unchanged under every value.
- `Bases` with no Raw Base in the ranking shows a one-line list statement, as
  state 25 does, never an empty table.
- Under an uncostable recipe (state 35), the filter still works. `Item classes` or
  `Bases` shows that branch alone, already ordered on its own.

**Costs accepted.** The filter gathers the crafted rows. It does not save clicks.
With the filter not remembered and the bound kept, scanning all 40 Item Classes
costs two clicks on every visit (`Item classes`, then `+ Read the remaining 20
rows`), against one click plus a longer scroll today.

### 2. The persistence rule this makes explicit

Controls in the header bar are settings and persist (recipe, level, threshold, and
the Base Filter's file name in the modal). Controls inside the list are reading
state and reset on reload: open panels, revealed lines, the grown list, and now the
unit filter. This sharpens the test in EXPERIENCE.md, *What survives a reload*.

### 3. The header bar

The owner reports the header is too dense: the threshold slider sits at its 24px
floor and does nothing useful, and the title is clipped to `Worth pic…`, which no
one can read.

- Drop the title `Worth picking up`. The page needs no introduction for its one
  user.
- Move the league name to its own row above the controls, in a smaller font.
- The controls row gains the brand block's width plus its gap (about 133px at the
  target frame). The slider grows back towards its 75px width.
- The sticky header gets about one short line taller.
- This reverses two earlier rulings in `.memlog.md`: the 2026-11-01 entry that
  rejected dropping the title, and the bar's one-line rule.

## What follows

**EXPERIENCE.md** (owner of control mechanics and strings):

- *Information Architecture*: the header bar row loses the title, and the league
  moves to its own row. Remove "The bar never grows a second line". Add the unit
  filter to `{components.column-header}`.
- *The ranked list*: the unit filter, global rank numerals under a filter, and the
  bound computed on the filtered list.
- *Interaction Primitives*: a new interaction for the unit filter, numbered
  stably. Interaction 4 states that the grown state survives a filter change.
  Update *What survives a reload* with the rule in Decision 2.
- *Interaction vocabulary* and the hover table: the column-header segments as an
  accent-filled setting.
- *State Patterns*: the empty `Bases` statement, and the filter under state 35.
- *Copy Deck*: the three segment words, the empty-filter list statement, and the
  header title row removed.
- Words: the header already has a `Filter` button for the Pick-up Filter. The
  on-screen words for the unit filter must not use "filter".

**DESIGN.md** (owner of the look):

- `{components.header-bar}`: the two-row layout, the league row's type, and the
  giving-way order in *The header's width budget*. Re-measure the budget table
  without the brand block.
- `{components.column-header}`: the segmented look, and its fit in `{spacing.col-name}`
  at `{spacing.content-min}`.
- Update the mockups `mockups/key-redesign-dark.html` and
  `mockups/key-filter-modal.html`. Both draw the header.
- Re-read the Copy Deck line "A control never sits in the eyebrow" and the YAML's
  "no control wraps" against the two-row header.

**Deferred work**: the `deferred-work.md` entry from
`plan-deferred-keep-league-eyebrow-whole-at-1063px` (the header moving at ready when
the slider's width depends on the eyebrow) is likely made moot by the league row.
Once the slider no longer shares a row with the eyebrow, it no longer depends on
the eyebrow's width. Resolve the entry in the commit that lands the header change.

**`.memlog.md`**: record the owner's confirmations there when the spines change.

**PRD** — *proposed, the owner decides:* is narrowing the list a new capability
(a PRD edit under the four-things test in AGENTS.md) or only a control (EXPERIENCE
alone)? FR-1 says the player "sees one list". If it is a capability, one bullet at
PRD altitude, with no control mechanics:

- FR-5: the player can narrow the list to one ranked unit. Narrowing is a
  display concern. The ranking stays one, the ranks shown are those of the whole
  list, and the Pick-up Filter follows the whole ranking (FR-35).
- FR-7 needs no edit: the unit filter is not promised persistence.

**Architecture**: none expected. `core` already ranks the whole list and the page
truncates (AD-4, AD-17). The filter is page state.

## Open questions

- **OQ-candidate: the Combinations the owner does not track (Risk R-2).** The scan
  showed T2 tiers that sell and a low crafted EV overall. That raises the question
  of whether the Tracked List misses better Combinations. No list layout answers
  it. Re-seeding from community sources is out of v1 (§7.2). A curation aid is a
  separate exploration.
- The giving-way order of the two-row header at `{spacing.content-min}` needs a
  measurement at build.
