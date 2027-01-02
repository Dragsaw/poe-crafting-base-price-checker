---
title: PoE2 Crafting Base Price Checker — Experience
status: final
revision: 58 # the sync age is the age of the newest price
created: 2026-09-13
updated: 2027-01-02
sources:
  - docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md
  - docs/briefs/brief-poe-crafting-base-price-checker-2026-09-12/brief.md
  - docs/briefs/brief-poe-crafting-base-price-checker-2026-09-12/addendum.md
  - docs/domain/game-mechanics.md
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
peer-contract: DESIGN.md — the look and the token source. This document
  references its tokens by name and never restates their values.
---

# PoE2 Crafting Base Price Checker — Experience Spine

## Foundation

The product is one read-only page for one player. It has two modes, Crafting Bases
and Rare Jewels (*Rare Jewels mode*) `[ASSUMPTION]`. Crafting Bases has no internal
navigation. The page has no account and no write path from the browser. The page
fetches the artifact set that AD-24 names and ranks against it locally. Then it
sits still on a second monitor, beside a dark game, for the length of a play
session.

**One outbound link is the sole exception.** `{components.trade-link}` opens the
trade site's own search for a Combination in a new tab (Interaction 6). It adds no
route, writes nothing and changes nothing on the page. It is not the runtime call
that FR-33 forbids (AD-15, AD-25). The click is the player's own navigation, and
the page makes no request of its own. The page may not call the trade site. Thus
the link can only point at a search that the syncer already issued and stored.

**One download, and no write path.** `{components.filter-modal}` hands the browser
the Pick-up Filter, built in memory from the ranking on screen (FR-35,
Interaction 9). The browser's save is the player's act, so it is not a write path
(AD-15, AD-31). Apart from this download and the copy action's clipboard write (Interaction 9),
the page writes only to the viewer's own browser storage.

**The filter's treatments are not this document's.** FR-37 and the build own what
the filter looks like in the game, and this document's Accessibility Floor does
not bind it (NFR-10). This document owns the surface that generates the filter.

**This document writes each on-screen string once**. These are
the labels, state words, reasons, tooltip text and footer text. All of them are in
the Copy Deck or in Epistemics, *Price trust*. This document also writes each fixed
value that the page prints or judges by: the 3-day, 3-listing and 70% price-trust
thresholds, the 8 lines an expansion opens on, and the 0.25 cold start. The PRD
keeps the capability and the player-level promise, and it cites this document.
Mechanism stays with the architecture spine.

**Substrate: Mantine v9** (`@mantine/core` + `@mantine/hooks` 9.6.1)
`[ASSUMPTION]`. The page inherits Mantine's component behaviour. This
document records only the behavioural deltas. DESIGN.md records the visual ones.

| Mantine default | Delta |
|---|---|
| `Collapse` animates height on open | Every expansion and the sync report open **in place, instantly**. |
| `Accordion` ships chevrons, padding and its own hover | Not used. A ranked row opens on its own click (Interaction 2). |
| `SegmentedControl` animates its indicator | `{components.recipe-toggle}`, `{components.level-toggle}` and the unit control are segmented controls. Their indicator moves instantly or by a fast linear step. |
| `NumberInput` fires `onChange` on every keystroke | Kept, because FR-6 needs it. Re-ranking is debounced (Interaction 1). |
| `Slider` shows a floating value label while dragged | Off. The typed figure beside the slider shows the value. Snapping: Interaction 1. |
| `Tooltip` may wrap any element | Four kinds only (Interaction 8). A tooltip never holds a control. |
| `Skeleton` animated shimmer | Flat bars, no shimmer, no animation (state 22). |
| `Modal` fades and scales in, and closes on Esc, an overlay click or × | Used once, for `{components.filter-modal}`. It opens and closes **instantly**, with no transition. |
| Focus ring and keyboard traversal | Out of scope (Accessibility Floor). |

Two rules read like Mantine deltas but are not. First, there is **no
virtualisation and no windowing**. Twenty rows paint at once, and a grown list
paints in full. Second, **the full text of cut text is one click down**. A tooltip
shows cut text only on a chase cell, and that full text is also one
click down.

DESIGN.md is the look. This document is the behaviour and the words.
[`mockups/key-redesign-dark.html`](mockups/key-redesign-dark.html) shows one
dataset in one state. It also holds a box of state specimens, which is annotation,
not product UI. Its sample text does not ship. **Where a mockup and a spine
disagree, the spine wins.** The two earlier paper mockups, `key-hero-resting.html`
and `key-expanded-states.html`, show a retired theme. They illustrate nothing
current. [`mockups/key-filter-modal.html`](mockups/key-filter-modal.html) shows the
header with `{components.filter-button}` and the open `{components.filter-modal}`,
with specimens of states 44 to 47.

**Tags and citations.** `[OPEN]`: the inputs do not decide it. `[ASSUMPTION]`:
held until the user confirms it. `[OVERRIDE]`: a deliberate departure from the
PRD or the brief. `[NOTE FOR ARCHITECT]`: mechanism this document needs from the
architecture side. `[NOTE FOR UX]`: a standing UX question. Rationale lives in
the commit that made each decision, not in this document.

**Open items.** This document resolves none of them by invention.

- Strings drafted at build (Copy Deck).
- Two Combinations that read identically (`[NOTE FOR UX]`, Domain Vocabulary).

## Information Architecture

Crafting Bases is one surface. Everything below is a region of it, in fixed vertical order.
*Rare Jewels mode* holds the regions of the other mode.

| Region | Reached from | Purpose |
|---|---|---|
| `{components.header-bar}` | Always visible, sticky | Two rows and no title. The league row holds the league on the left and the two actions on the right: `{components.filter-button}`, then `{components.sync-button}`. The controls row holds the settings the ranking reads, on the right: `{components.recipe-toggle}` with Craft Cost beside it, `{components.level-toggle}` and `{components.threshold-control}`. No control wraps. Problems speak through the sync button |
| `{components.sync-report-panel}` | Interaction 5 | The Sync Report, the attribution facts and any absence lines (FR-24, FR-25, FR-4, FR-18). Content: Epistemics, *The sync report* |
| `{components.list-statement}` | States 23, 25, 35, 50 and 51 | One plain declarative above the column header |
| `{components.column-header}` + twenty `{components.ranked-row}` | Always visible | The product. Crafted rows name an **Item Class**, and Raw Base rows name a **Base Type**, in one list (FR-3). The name column's label is the unit control (Interaction 10). UJ-1, UJ-2, UJ-4 |
| `{components.expansion-panel}` | Interaction 2 | Every Tracked Entry on that Item Class, or the one entry that a Raw Base names. UJ-3, UJ-5 |
| `{components.show-more}` (list) | Below row 20, past 20 rows only | The remainder of the ranked list (FR-5; Interaction 4) |
| `{components.unrankable-appendix}` | Foot, above the footer | **Item Classes** kept out of the ordering, with their reason and count (FR-4). Every row is an Item Class. A Raw Base needs no Eligible Pool and ranks regardless |
| `{components.footer-legend}` | Foot | How to read the marks, the asking-price sentence, and where curation happens. It is the only place where the page says where curation happens. It renders in every state except the failure screens |

The header bar is the only pinned region. The sync report and every expansion open
**in place** and push the content below them down. Neither is a modal, a drawer,
an overlay, a dropdown or a second route.

`{components.filter-modal}` is the one layer over the page. It is not in the vertical order. It holds the field for the Base Filter's file name and the download action (FR-35,
Interaction 9). While
it is open, the page under it stays as it was and does not re-rank.

`{components.failure-screen}` sits outside that order and replaces the whole page
(states 26, 28). While it shows, none of the regions above render. The page shows
nothing rather than a partial set.

**One list, two ranked units**. The list is mixed by design.
A crafted row names an Item Class, and a Raw Base row names a Base Type (FR-3).
They are peers. A row states which it is in two ways. First, its name takes the
game's rarity colour (GM-24): `{colors.rarity-magic}` for a crafted Item Class and
`{colors.rarity-normal}` for a Raw Base. Second, for a reader who cannot see colour, a Raw Base row prints the
sell-as-is line where a crafted row prints its Best combinations.
`{components.column-header}` names both units, and its unit control shows one of them alone (Interaction 10).

**The appendix stays at the foot**. FR-4 leaves its prominence to UX.
**The page never switches layout on a data measurement.** It has one arrangement in
every data state. The count is readable without expanding anything (FR-4). The
coverage fraction with its denominator is one click down, in the sync report.

### The ranked list

- **Order.** EV under the active threshold, the active recipe and the Crafting
  Item Level (FR-1, FR-26, FR-38).
  Columns are not sortable. The list shows the active recipe's rows only. `core`
  orders the cross product, FR-5's bound applies after the recipe filter, and a
  Raw Base renders under every recipe (AD-17). A Raw Base under the Payout
  Threshold leaves the ranking. It is absent from the top 20 and from the grown
  list.
- **Unit.** The unit control (Interaction 10) shows every row, the crafted rows
  alone or the Raw Base rows alone. It never re-ranks. A row keeps the rank
  numeral and the emphasis it has in the whole list, so the gaps in a narrowed
  list show where the other unit sits. FR-5's bound applies to the rows shown:
  the top 20 of the narrowed list, then the list affordance, whose N counts the
  narrowed list. The Unrankable appendix and the Pick-up Filter download ignore
  the control (FR-35).
- **Emphasis.** Ranks 1–5 are emphasised, and the rest are plain. Emphasis depends on rank position in the whole list only, never on branch or on the unit control. Under state 35
  it runs per branch.
- **The EV cell** reads, left to right: ≈ when it applies (Epistemics,
  *Estimated odds*), the figure, then the mark slot. The mark slot holds the row's
  trust mark or nothing (Epistemics, *Price trust*). A negative EV is dimmed and
  still printed as a real figure (state 21). For a missing figure, see
  Epistemics, *Missing figures*.
- **Best combinations, crafted.** The most expensive Combinations that count
  toward EV under the active threshold, recipe and Crafting Item Level, in the
  order of the expansion's priced lines (FR-2). Each prints as tier plus short form, one
  per cell, in three cells or two (Responsive & Platform). Fewer qualifying
  Combinations leave cells empty. None leaves every cell empty (state 21).
- **Raw Base rows.** The sell-as-is line replaces the chase cells. The EV is the
  base's own asking price, and the row never carries ≈.
- **The row** is one click target, with no per-row controls and no hidden actions
  (Interaction 2). Hover shows only a mark's reason and a cut chase cell's text
  (Interaction 8). The expansion adds one hover, on a line's odds.

### The expansion

- **Context line.** Every panel opens with a context line that leads with the
  row's full name. Thus a name that the row cut has a full-text home.
  When the row carries ≈, or is `uniform-prior` and a line prints odds, the line
  continues with the ≈ sentence (Copy Deck).
  A jewel row with a figure then continues with the jewel clause (Copy Deck). Where the jewel row's EV is `—`, it has no clause, as with ≈.
  A panel with at least one odds figure adds the odds cue (Copy Deck) on a line
  of its own under the context line, so `1 in N` reads as odds per attempt and
  never as a count or a price. A panel with no odds figure, a Raw Base's
  included, has no cue.
There is no title and no sub-line, because the sticky header always shows the
  threshold, the recipe and the Crafting Item Level that the figures depend on.
- **Lines.** One line per Combination. The line holds the
  Combination (tier plus short form, led by `* pinned` when pinned), the price in
  Divine or `—`, the odds cell, the trust cell, then the trade link (Interaction 6).
  The odds cell holds `1 in N` on a line that counts toward EV (FR-8), and is
  empty on every other line: below threshold, pending, broken, pruned, not
  counted and a Raw Base's line. Hovering the odds opens
  `{components.odds-tooltip}` (Interaction 8). An age
  prints only when there is a problem, inside the reason. Only a pruned line takes
  a second line, for its prune reason. Line treatments: states 1–10, 20 and 49.
- **Line order**. Priced lines come first, by price, highest first (FR-2). A
  price tie breaks by contribution to EV, then by the entry's canonical key. Then
  come below-threshold lines in the same order, then pending, then broken.
  Pruned lines come next, behind `+ N pruned` (Interaction 3). Not-counted lines
  come last, behind `+ N not counted` (Interaction 3a). A not-counted line is an
  entry that the active recipe cannot reach at the Crafting Item Level (FR-26).
  An entry whose Item Level Floor is above the level has no line at all, pruned
  or not (FR-38). A panel whose every line is pruned cannot
  occur (spec-4-4, Design Notes). A panel whose every line is not counted can
  (state 48).
- **Top lines.** The panel opens on the top 8 lines of that order (state 39).
- **A Raw Base** expands to one line. The line has no Combination
  text, because the context line names the base. It holds the price or `—`, the
  trust cell and the trade link.

## Domain Vocabulary

**On-screen words are this document's**. The PRD's §3
Glossary is the vocabulary of the contracts and of this document's prose. On
screen, the page speaks the player's words. The Copy Deck or Epistemics, *Price
trust*, writes every string that the page prints. A string not written there does
not ship.

### Mapping

| Glossary or internal term | On screen |
|---|---|
| Item Class | Its label (*Item Class labels*). As a kind, in the column header |
| Base Type, Raw Base | The base name, the sell-as-is line on its row, and the Raw Base item of the footer legend |
| Chase Combination | The Best combinations column |
| Payout Threshold | The threshold label, figure and unit |
| Craft Recipe | The recipe label and the option word (*Recipe option words*) |
| Craft Cost | The orb price beside the recipe (*Money*) |
| Crafting Item Level | The level label and its two figures (Copy Deck) |
| Expected Value (EV) | The EV column header and the EV tooltip |
| Divine | Spelled out in the EV header. `div` after a figure in the header bar and the tooltip. A row figure carries no unit |
| Item Level Floor | The floor that FR-3 fixes, inside the sell-as-is line |
| Price State and its `not-yet-synced` reasons | A price-trust mark and a reason (Epistemics, *Price trust*). The enum values never print |
| Provenance (AD-10; internal only) | Never printed. `measured` prints nothing. `uniform-prior` prints ≈ beside a figure, never beside `—` (*Estimated odds*). `absent` prints its appendix reason and nothing else |
| Curation Status | `* pinned` and `† pruned`. `active` prints nothing |
| Sync Report | Opened by the sync button |
| Weights File, `generatedAt`, `gamePatch`, Tracked List edit date | Inside the sync report (Copy Deck) |
| Unrankable | The appendix title |

**Never printed as a word, but on screen**: *Dataset*, *Price
Observation*, *Trade Catalogue*, `lastAttemptedAt` and *Accepted Tier*. The Dataset
is what the page renders. A Price Observation shows as a price, and as an age only
when that age is a problem. The Trade Catalogue is why a `statId` reads as human
text. `lastAttemptedAt` prints as *tried* and an age (Voice and Tone, *Ages*). An
Accepted Tier is the bare `T1` that opens every Combination.

**Back-end only, never on the page:** Modifier Reference, Stat Line, Source
Modifier, Eligible Pool, Modifier Weight, Chunk, Workload, Refresh Rotation,
`weightSource`, `lines`, `ranges`, `sourceModifierId`, `poolCoverage`,
`tierLabel`, the Price State enum values and AD-10's three values. These may appear
only in the cross-file diagnosis. They are allowed there because the diagnosis
quotes a file, not because another person reads it (Epistemics, *Two
registers in one panel*). The page never reads `tierLabel` either. The tier it
prints is the curator's declaration.

**Fixed wordings. Do not reintroduce the alternatives**:

| Write this | Never this | Why |
|---|---|---|
| The EV header carries the unit, and the row cell holds the figure alone | `div` after every row figure | Twenty copies of an invariant unit are noise in `{spacing.col-ev}` |
| `ilvl` may stand before an item level wherever the page shows one. Where the Copy Deck writes `item level`, as in the sell-as-is line `item level 82+`, that wording stands | `ILVL` | The game uses `ilvl` (GM-25), so the player reads it at a glance. It keeps one spelling, lowercase |
| **entries not reached in the last sync pass** | "in this Chunk" | *Chunk* is back-end only |
| `no published weight for one mod tier` | "prior", "uniform prior", "weight source" | The cue speaks about roll odds in the player's words |
| No `Price trust` label | a `PRICE TRUST` column header or legend heading | The marks sit in the EV slot, and the legend names each one by its word |

**The page never explains this vocabulary**. The page has one user,
and that user wrote the Tracked List. An explanation in the footer legend adds
nothing for them.

### Item Class labels

**An Item Class label is its source name, trimmed, with a defence-type suffix
spelled as defence words**. Each underscore prints as a space. A
trailing defence-type suffix prints as a capitalised, slash-joined parenthetical.
`Helmets_str` reads `Helmets (Str)`, `Gloves_dex_int` reads `Gloves (Dex/Int)`, and
`Body_Armours_str_dex_int` reads `Body Armours (Str/Dex/Int)`. The plural stays:
`Amulets`, `Bows`. There is no per-class name table, and the label is for display
only. **The unit is never renamed.** The page names a class by its own name:
`Bows`, never `Bows class`.

### Recipe option words

The two v1 recipes differ only by orb grade. Thus each option prints that one word,
**derived from the grade prefix that the recipe's currency ids share**.
When every currency of a recipe carries the same grade prefix, the
word is that grade (`greater`, `perfect`). When no currency carries a grade
prefix, the word is `regular`. Two conditions make the recipe set invalid: mixed
grades within one recipe, or two recipes that derive the same word. An invalid
recipe set takes the refusal treatment (state 26). The control never shows an
invented name. The architect decides which prefixes count as grades and where the
derivation lives.

### Money

**Money figures read at 2 decimal places**: EV, price, Craft Cost and
the threshold alike. `core` stores figures at 4 decimal places, and the page
rounds each figure once, for display. A figure that is present and non-zero but
rounds to `0.00` prints **`< 0.01`**. That is a quantity, not a missing figure. A
negative figure takes the minus sign U+2212, not a hyphen. A negative figure that
rounds to `0.00` prints **`< 0.00`**, dimmed: a loss too small to print.

**The orb price prints once**, beside the recipe, under the Craft Cost
label: one transmute plus one augment. The page never prints an Item Class's own
Craft Cost, which is what a crafted EV subtracts (FR-26). A jewel's expansion
states its cost (*The expansion*). Where
the recipe is **uncostable**, the slot holds the uncostable phrase and never a
number (FR-26, AD-20; state 35).

### Combinations and short forms

**A Combination is written as tier plus short form, never as a value**.
`T1 Cold Res · T1 Mana`, not `+35% Cold Res · +180 Mana`. The player
operates on tiers, so the tier is the comparison that the page makes. This rule
governs the chase cells and the expansion lines. Thus an exact value band appears
nowhere except in the fallback below.

**The tier is the Accepted Tier, declared by the curator**. The page
reads it from `acceptedTier` on the Modifier Reference, beside its band (PRD §3
*Accepted Tier*, FR-22; AD-5). It is for display only. It is never derived from
the band, never joined to the Weights File's `tierLabel` and never part of a
canonical key. `T1` names the tier that the player chose to chase. It is not a
claim about any item that a search returned.

**A label may name a mixture**. `T1–T2` is legal. For a multi-`#`
modifier, the value axis does not partition the tier axis (GM-19, AD-11). Thus the page
prints what the curator accepted.

**Chase Combination text uses canonical short forms**. Each tracked
modifier has one short form, so the same modifier reads the same way on every row.
**The table is a product constant in `web`, keyed by `statId`**. A new
tracked modifier needs a code change before it reads in short form. Short forms are
never invented per row and never truncated ad hoc. The table is written against a
budget of about **27 characters** per chase cell. That figure is
the working budget until the build measurement replaces it (DESIGN.md, *Measure at
build*). The same measurement sets how many chase cells a row shows
(Responsive & Platform). A form that still overruns ends in an ellipsis, and the
full text is one click down.

**How to coin a short form**:

1. **A Glossary term is never abbreviated.** This rule governs modifier text only.
2. **Borrow, never invent.** A coined form must be one that the player already
   reads in the game or on the trade site (`ES` for Energy Shield).
3. **Unique across the whole table.** Two modifiers never share a short form.
4. **Written once, never varied per row.**
5. **The tier prefix is never abbreviated or varied**. `T1`, never
   `1`, `t1` or `Tier 1`. A mixture takes an en dash: `T1–T2`.

**Escape valve.** A modifier whose shortest legitimate form still overruns the
budget when paired is a **candidate for pruning, not for a shorter coinage**.

**The fallback covers two gaps**. A tracked modifier can have no
short-form entry or no declared Accepted Tier. Then it falls to the Trade Catalogue
stat name **plus the value band**, with numerals and units in full (`+35%`,
`+180`). A missing short form is a **product gap**, which the `web` table fills. A
missing Accepted Tier is a **curation gap**, which the Tracked List fills. The
fallback is set in the **verbatim register**. That register means
*the page quoted this text out of a file*, or *the player copies this text to paste it exactly*. It is reserved for those two
meanings. The
fallback takes no trust colour, because it states nothing about a price
(DESIGN.md, Typography, owns the treatment).

**A Hybrid Modifier affix is the tier label, then its lines** (PRD FR-34; CAP-7).
One affix has one Accepted Tier label, then the short form of each line,
comma-separated: `T1 % ES, % Evasion`. The `·` that joins two affixes is unchanged.
**Short forms are all or none** within one affix. If the tier, any line's short
form or any line's band is missing, every line prints in the fallback register.
The joined label obeys the chase-cell budget and ends in an ellipsis there. An
expansion line never cuts it. Three or more lines take the same rules. **The page
accepts the ambiguity with two separate affixes** (FR-34). It adds no glyph,
bracket or explanation.

`[NOTE FOR UX]` **Two Combinations can still read identically.** The
page prints the curator's declared `acceptedTier`. Nothing requires two tracked
bands of one modifier on one Item Class to declare different tiers. Rule 3 makes
the short-form table unique, but it does not reach this case. Nobody ruled on what
the second Combination prints.

### What may be cut

Truncation is legitimate only where the text has somewhere to go.

- **On a ranked row, the name and the chase cells may end in an ellipsis.** The
  open expansion holds the same text in full. Its context line leads with the
  row's full name, and its lines hold every Combination. A cut chase
  cell also shows its full text on hover.
- **Nothing in an expansion line is cut.** There is no ellipsis, and no tooltip
  stands in for text that did not fit. The trust cell is wide enough for the
  longest reason to clear the ↗.
- **The header cuts nothing.** The league leads its row, and the two actions
  after it take only their own width, so it stays whole, because it is the one
  signal that the page reads last league (UJ-6). Only a league name wider than the
  room the actions leave could end in an ellipsis. No header
  control is ever cut. DESIGN.md, *The header's width budget*, measures the bar.
- **Never cut:** a trust mark, ≈, the EV figure and a column-header label.
Each mark *is* its non-colour cue. A long name yields before the EV
  cell does.
- **An expansion hides whole lines** behind `+ N more combinations` (state 39) and
  never cuts one. Thus every Tracked Entry stays one click away (FR-8).
- **The appendix cuts nothing.** Its item class and reason stay on one line. A
  note that is wider than its cell wraps to a second line, and the row grows to
  hold it. No tooltip stands in for the note.

## Voice and Tone

Microcopy rules. DESIGN.md holds the aesthetic posture.

The page speaks the way the brief speaks: plainly, to one player, about one
decision. Use short declaratives. Use no exclamation, no encouragement and no
celebration of a good number. State words are lower case. A reason is a fragment
with no full stop. A tooltip and the footer use sentences.

**An age names its clock**, the event it counts from. `priced` counts from the
price observation, and `tried` counts from the last attempt to price (FR-12). The
Tracked List edit date says whether it came from a commit (Copy Deck).

**Ages**. Round N down.

- **In a reason:** `N min ago` under an hour, `N hours ago` under a day, and
  `N days ago` from one day.
- **On the sync button, compact**: `just now` under a minute, `Nm ago`
  under an hour, `Nh ago` under a day, and `Nd ago` from one day. The button reads
  `Synced just now`, `Synced Nm ago`, `Synced Nh ago` or `Synced Nd ago`. The
  compact forms keep the header inside its width budget (DESIGN.md, Layout &
  Spacing).
- **What the sync age means:** in both modes, on the button, in the header and after
  `Last synced`, it is the age of the newest price in the dataset of the mode on
  screen, never the time of the last sync run, and without a sync report or without
  any price it is unknown (Copy Deck, *Sync button, sync time unknown*).

| Do | Don't |
|---|---|
| `Prices are live asking prices, not sales.` | "sells for", "sold for", "market value", or anything implying an observed sale (FR-13) |
| `no listings found` | "no value", "worthless", "nothing here": a jackpot and junk look alike when nobody lists |
| `rough · priced 5 days ago` | an unlabelled "5d" in a reason, or an age without its clock |
| `pending · not checked yet` | "unknown", "n/a", `0` |
| `broken · gone after a patch` | "error", "invalid", a raw id |
| `Some roll odds are estimated` | "prior", "uniform prior", "weight source", "data quality: low" |
| `—` beside a mark and its word | `—`, `0` or `0.00` for a missing price where no mark and word sit beside it |
| `Synced 1m ago ▾` and nothing else when healthy | a green dot, "All good", "0 problems" |
| `Read-only. Curation lives in data/tracked.json.` | "Editing is disabled" |

**`worth` carries the threshold's meaning only**. It
appears in the threshold label, in the filter modal's lead, and in the EV
tooltip's count of outcomes worth at least the threshold. No copy says that a figure *is worth* an
amount or *sells for* it.

**FR-13's asking-price framing prints twice**: as the
footer sentence and as a sentence in the EV tooltip (Copy Deck). The footer sits at
the end of the page. Thus the tooltip keeps the framing one hover from every
figure. Do not shorten either one further.

## Copy Deck

This section holds every fixed string that the page prints, by place. Epistemics,
*Price trust*, holds the reasons and their variants. A mark character
(◐ ○ ✕ ≈ ▾ ↗ ■ ≥) in a string is shorthand for its drawing (DESIGN.md,
Typography). `N` stands for a count, and `N.NN` stands for a figure at 2 decimal
places. **Placeholders** are in angle brackets inside code:

| Placeholder | Stands for |
|---|---|
| `<league>` | the active league's name |
| `<age>` | a compact sync-button age (Voice and Tone, *Ages*) |
| `<date>` | an instant's UTC calendar date, as `YYYY-MM-DD`. The page has no other date form |
| `<threshold>` | the live threshold, at 2 decimal places |
| `<name>` | the row's full name |
| `<word>`, `<reason>` | a trust word and its reason (Epistemics, *Price trust*) |
| `<file>` | an artifact's file name |
| `<recipe>` | the active recipe's option word |
| `<level>` | the active Crafting Item Level, `79` or `82` |
| `<floor>` | a Tracked Entry's Item Level Floor |

Braces in this document always mean a DESIGN.md token, never a placeholder.

### Header, list and tooltips

| Place | String |
|---|---|
| Header league row | `<league>`, e.g. `Forbidden Rites`, then the filter button and the sync button. No setting sits in the league row. The header has no title |
| Recipe | `Orbs` · the option word (`greater`, `perfect`, `regular`). One recipe published: `Orbs` · its word, as plain text (state 42). None published: nothing (state 43) |
| Craft Cost | `N.NN div / craft`; uncostable: `no figure yet` (state 35) |
| Item level | `ilvl` · the segments `79` and `82` |
| Threshold | `Items worth ≥` · `N.NN div` |
| Sync button, healthy | `Synced <age> ▾` |
| Sync button, sync time unknown | `Not synced yet ▾` |
| Sync button, a problem holds | `✕ N problems ▾` (`✕ 1 problem ▾`) or `◐ N problems ▾` (`◐ 1 problem ▾`), in place of the age (Epistemics, *Loud when wrong*) |
| Column headers | `#` · the unit control · `EV (Divine)` · `Best combinations` |
| Unit control | The segments `All` · `Item classes` · `Bases`, with no label before them. No word of the control says `filter`: the header's `Filter ▾` already names the Pick-up Filter |
| EV tooltip | ¶1 `Expected value per craft.` `What one craft on this item class returns on average, in Divine. It counts only outcomes worth at least <threshold> div and subtracts the expected craft cost: a transmute on every craft, an augment only when the transmute can still complete a counted combination.` ¶2 `For a base you sell as is, it is that base's asking price. Every price is a live asking price, not a sale.` ¶3 `≈ some roll odds are estimated · ◐ unreliable price · ○ no price yet · ✕ broken. Hover a mark for the reason.` |
| EV tooltip, recipe uncostable | ¶1's last sentence ends at `<threshold> div.` and is followed by `Craft cost is unknown for this recipe, so crafted rows have no figure yet.` ¶2 and ¶3 are unchanged |
| EV tooltip, no recipe published | ¶1's last sentence ends at `<threshold> div.` and is followed by `No recipe is published, so crafted rows have no figure yet.` ¶2 and ¶3 are unchanged |
| Raw Base row, chase slot | `Sell as is · item level 82+` |
| Mark tooltip | `<word> · <reason>`, e.g. `rough · 74% of this EV rests on unreliable prices` |
| Chase cell, cut | the cell's full Combination text on hover; no other string |
| Expansion context line | `<name>`, e.g. `Body Armours (Str/Dex/Int)`. With ≈ it continues: `<name> · ≈ Some roll odds are estimated: no published weight for one mod tier. All prices below come from real listings.` A jewel row with a figure ends with ` · No Craft Cost: jewels craft with basic orbs.`, after the ≈ sentence when both apply |
| Expansion line, odds | `1 in N`. N is one over the line's odds per attempt, at two significant figures: `1 in 2.5`, `1 in 48`, `1 in 4,200`, `1 in 11,000`, `1 in 990,000`. From a million up it prints in millions at two significant figures: `1 in 1.2M`, `1 in 34M`. A trailing `.0` drops: `1 in 1`, `1 in 2M` |
| Expansion context line, odds cue | `1 in N: odds per attempt · hover one for its share of the payout`, on its own line under the context line |
| Odds tooltip | `<share> of the payout before Craft Cost · 1 in N · adds <contribution> div per attempt`, e.g. `23% of the payout before Craft Cost · 1 in 2,600 · adds 0.13 div per attempt`. The share is the line's contribution over the row's payout before Craft Cost, in whole percent; under half a percent it reads `< 1%`. The contribution prints as Money does, so a tiny one reads `< 0.01` |
| Expansion line, below threshold | `below threshold` |
| Expansion line, not counted (state 49) | Not reachable under the active recipe at the level: `<recipe> orbs can't roll this at ilvl <level>` |
| Curation marks | `* pinned` · `† pruned` |
| `{components.show-more}` | `+ N more combinations` / `− show fewer` · `+ N pruned` · `+ N not counted` · `+ Read the remaining N rows` / `− Show only the top 20` · `+ Try again` |
| Footer legend | Nine items, in this order: (1) `■ craft this class` (2) `■ sell this base as is` (3) `no mark = current price` (4) `◐ rough unreliable price (a row: 70%+ of its EV)` (5) `○ pending no price yet` (6) `✕ broken can no longer be priced` (7) `† pruned · * pinned` (8) `≈ some roll odds estimated` (9) `Prices are live asking prices, not sales. Read-only. Curation lives in data/tracked.json.` |
| List statement, state 23 | `In canonical order, not ranked: no tracked unit has a price from <league> yet.` (without `yet` when every listed row is broken) |
| List statement, state 25 | `Nothing clears your Payout Threshold of N.NN div.` |
| List statement, state 35 | `The <recipe> orbs have no Craft Cost figure yet: Item Classes and Raw Bases are ordered apart, not ranked against each other.` |
| List statement, state 50 | `Bases`: `No base is on the list at your Payout Threshold of N.NN div and ilvl <level>.` `Item classes`: `No item class is on the list. The appendix below names any kept out of the ranking.` |

### Pick-up Filter

`crafting-bases.filter` is the one fixed name of the downloaded file. The strings
below print it literally.

| Place | String |
|---|---|
| `{components.filter-button}` | `Filter ▾` |
| Modal title | `Pick-up filter` |
| Modal lead | `Shows the bases worth picking up at your threshold of <threshold> div with <recipe> orbs at ilvl <level>. Your NeverSink filter handles everything else.` `<level>` is the Crafting Item Level on screen. With no recipe published (state 43): `…at your threshold of <threshold> div. Your NeverSink…` |
| Step 1 | `Download your NeverSink filter from FilterBlade for offline use, and save it in this folder:` |
| Folder path | `%UserProfile%\Documents\My Games\Path of Exile 2` |
| Copy action | `Copy`; after a click, `Copied` for about 2 s |
| Step 2 | `Enter that file's name:` (the field's label) |
| Field placeholder | `e.g. NeverSink's filter 2 - 3-STRICT.filter` |
| Step 3 | `Download this filter and save it in the same folder, over the last one. Your browser must ask where to save each download (Settings › Downloads).` |
| Step 4 | `In the game, select crafting-bases once. After each download, reload the filter.` |
| Field error, a quote or a folder | `Enter the file name only, with no double quotes or folders.` (state 45) |
| Field error, the generated name | `That is this filter's own name. Enter your own filter's file name.` (state 45) |
| No EV line, state 35 | `The <recipe> orbs have no Craft Cost figure yet, so this filter marks only bases to sell as is.` (state 46) |
| No EV line, state 43 | `No recipe is published, so this filter marks only bases to sell as is.` (state 46) |
| Nothing qualifies line | `Nothing qualifies right now. The filter holds only the import of your own filter.` (state 47) |
| Download action | `Download crafting-bases.filter` |

### Sync report

The attribution lines. A `|` separates the fields on a line.

| Line | Lead | Fields |
|---|---|---|
| 1 | `Weights File` | `producer` · `generatedAt` · `gamePatch` |
| 2 | `Last synced` | `Tracked List last edited` |

Line one prints its three field names as FR-10 spells them. These names identify a
file, and this is the one place on the page that allows that spelling. A committed
Tracked List date prints bare. A date read from the file's last change prints with
the suffix `(not committed)`. With neither date, the field reads
`unknown` (FR-18, AD-12, AD-9).

The page prints one absence line per absent tolerable file (state 38). The lead is `Not published`, and the bodies are:

| Absent file | Body |
|---|---|
| `weights.json` | `weights.json — every crafted class is unrankable.` |
| `recipes.json` | `recipes.json — no crafted rows can be ranked.` |
| `sync-report.json` | `sync-report.json — the sync report is unavailable.` |

A coverage figure that the report omits reads `not measured` while a weights
envelope is loaded. Without an envelope, it reads `unknown`.

The headings, figure groups and diagnosis lead:

| Place | String |
|---|---|
| Sync report column headings | `Problems` · `Sync run` · `Weights coverage` · `Built from` (set uppercase) |
| Problem line, broken entries | `✕ N entries can no longer be priced` (`✕ 1 entry can no longer be priced`) |
| Problem line, starved pinned entries | `◐ N of M pinned entries are not being refreshed`; when N is 0, `◐ M pinned entries take every search, so nothing else rotates` (`◐ 1 pinned entry takes every search, so nothing else rotates`) |
| Sync run figures | `Requests` · `price searches N` \| `league checks N`, for the `tracked-list` and `league-validation` sources; then `N entries not reached in the last sync pass` |
| Weights coverage figure | `Pool coverage` · `N% of N tracked Item Classes` |
| Diagnosis lead | `Disagreements with the weights file` |

### Appendix and failure screens

| Place | String |
|---|---|
| Appendix title | `Appendix: Unrankable — N Item Classes` |
| Appendix reasons | `pool partial` · `class absent from weights file` · `class disagrees with weights file` · `pool empty` · `augment exhausted`. FR-4 owns the five causes, and this row owns their words. One string covers every cross-file check (AD-17). `pool empty` covers a slot with nothing to roll, under every recipe or under one |
| Appendix lead | `Tracked, but kept out of the ordering.` |
| Appendix note, state 14 | `ranks once the weights file covers its whole pool` |
| Appendix note, state 15 | `may return after the next weights run` |
| Appendix note, state 15a | `fixable in data/tracked.json · the sync report has the detail` |
| Appendix note, state 15b | `ranks once the weights file gives each slot a mod that rolls` |
| Appendix note, state 15c | `with <recipe> orbs at ilvl <level> only · may rank under another recipe` |
| Appendix note, state 16 | `some of its bases still rank, sold as is` |
| Refusal eyebrow | `✕ The page will not render this` (set uppercase) |
| Refusal title | `A required file cannot be used.` |
| Refusal body, by cause (X: the declared version; Y: the version the page reads) | Declared version: `<file> declares schema version X; the page expects Y.` · No version: `<file> declares no schema version; the page expects Y.` · Schema-invalid: `<file> does not match the schema the page expects, version Y.` · Not published: `<file> was not published, and the page cannot render without it.` |
| Refusal, fixed sentence | `The page renders again as soon as a valid set is published, and serves nothing old in the meantime.` |
| Fetch-failure eyebrow | `✕ The page could not load its data` (set uppercase) |
| Fetch-failure title | `One of the data files did not arrive.` |
| Fetch-failure body | `<file> did not arrive.` then `The page shows nothing rather than a partial set, because half a ranking is worse than no ranking.` |

**Strings drafted at build**: none is open. The build drafts such a
string under Voice and Tone. Its review happens in the PR that builds it, and that
PR writes it into this deck. Thus the rule still holds: a string not written here
does not ship.

## Component Patterns

This section is an index. Each component's behaviour is written once, in the home
that this table names. DESIGN.md, Components, owns its look under the same name.

| Component | Use | Behaviour lives in |
|---|---|---|
| `{components.mode-switch}` | Its own bar above the header bar, in both modes | *Rare Jewels mode*, *The mode switch*; Interaction 11 |
| `{components.header-bar}` | Top of the page, sticky | Information Architecture |
| `{components.recipe-toggle}` | Header bar, controls row | Interaction 1a; states 34, 35, 42 and 43; *What survives a reload*; Domain Vocabulary, *Recipe option words* |
| `{components.level-toggle}` | Header bar, controls row | Interaction 1b; state 48; *What survives a reload* |
| `{components.threshold-control}` | Header bar, controls row | Interaction 1 |
| `{components.filter-button}` | Header bar, league row, before the sync button | Interaction 9; Copy Deck, *Pick-up Filter* |
| `{components.filter-modal}` | Over the page, when open | Interaction 9; states 44–47; *What survives a reload*; Copy Deck, *Pick-up Filter* |
| `{components.sync-button}` | Header bar, league row, right end | Epistemics, *Loud when wrong*; states 30 and 31; Interaction 5 |
| `{components.sync-report-panel}` | Under the header, when open | Epistemics, *The sync report*; Interaction 5; state 32 |
| `{components.list-statement}` | Above the column header | States 23, 25, 35, 50 and 51; Copy Deck. Not interactive |
| `{components.column-header}` | Above the list | Information Architecture, *The ranked list*; Interaction 10; state 50; Copy Deck. Not sortable. Its one control is the unit control |
| `{components.ev-tooltip}` | Hover on the EV header | Interaction 8; Copy Deck |
| `{components.ranked-row}` | Ranked list | Information Architecture, *The ranked list*; Interaction 2; states 17, 18, 21, 40 and 41 |
| `{components.trust-mark}` | Ranked rows and expansion lines | Epistemics, *Price trust* |
| `{components.estimate-mark}` | Before a crafted row's EV | Epistemics, *Estimated odds* |
| `{components.mark-tooltip}` | Hover on a row's trust mark | Interaction 8; Copy Deck |
| `{components.odds-tooltip}` | Hover on an expansion line's odds | Interaction 8; Copy Deck |
| `{components.chase-cell}` | Crafted rows | Information Architecture, *The ranked list*; Responsive & Platform; Interaction 8 |
| `{components.expansion-panel}` | Below an open row | Information Architecture, *The expansion*; Interactions 2, 3a and 7; states 39 and 48 |
| `{components.expansion-line}` | Inside the expansion | Information Architecture, *The expansion*; states 1–10, 20 and 49 |
| `{components.show-more}` | List foot, expansion, pruned and not-counted lines, and retry | Interactions 3, 3a, 4 and 7; state 28 |
| `{components.trade-link}` | Expansion lines | Interaction 6 |
| `{components.unrankable-appendix}` | Foot, above the footer | States 13–16 and 37 |
| `{components.footer-legend}` | Foot | Information Architecture; Copy Deck |
| `{components.failure-screen}` | Replaces the whole page | States 26 and 28 |

## Epistemics

Half of this product is the ranking. The other half is honesty about what the
ranking rests on. The rules below are load-bearing.

### Silence means healthy

A row whose price is current and whose roll odds are measured carries **nothing**
in its mark slot and no ≈ before its EV. Silence is the statement. A healthy sync
puts nothing on the sync button but its age.

There is deliberately no success mark. A success colour on nineteen rows in twenty
would bury the one row that matters. The footer legend's `no mark = current price`
keeps the silence legible. Thus an empty slot reads as *current* and not as *not
computed*.

### Loud when wrong

Silence is only half the rule. A real problem must be visible without
anyone going to look for it. A page that is silent when broken looks exactly like a
page that is silent because it is fine.

**The sync button carries the alarm**. While any problem
holds, the problem count replaces the sync age on the button. The count leads with
✕ when any counted entry is broken, and with ◐ otherwise (Copy Deck). The player
then reads the age in the sync report. The button never holds the age and the
count at once, so the header never widens. Data raises the count, never a click.
Three things are problems:

1. **Broken entries exist.** At least one entry is `unresolvable` (FR-24). Its
   problem-list line leads with ✕.
2. **Pinned entries are starved** (FR-17, FR-25). This is unreliable, not broken,
   so its problem-list line leads with ◐. The count comes from the
   pinned-starvation record that matches the loaded curation
   (AD-7). M is the size of the pinned
   set. N is the number of pinned entries that the truncation left out. **When no
   record matches**, no problem is raised. The curation changed after the
   starvation, and the record stays in the sync report as diagnosis. **When N is
   0**, the pinned set left the rotation no search. That is still a
   problem, with its own wording. A record survives until the player's edit
   (AD-12), so the line never says *this run*.
3. **The game patch is stale.** This is unreliable, not broken, so its
   problem-list line leads with ◐.

The stale-patch problem cannot fire in v1. No artifact names the current patch
(ARCHITECTURE-SPINE.md AD-12).

**The count is of affected entries, not of problem kinds**. Every
broken entry, and every pinned entry that the starvation left out, counts once. A
starvation that left out no entry counts as one. A stale game patch counts as one.

A problem never comes from an age threshold on attribution, from an absent
tolerable file, or from a cross-file check failure. The player already sees that
failure as Unrankable rows (FR-4). The sync report lists its diagnosis but does not
count it.

### Attribution is not a problem

The Tracked List edit date, the Weights File producer, `generatedAt` and
`gamePatch` are attribution. They state what the page was built from and when
anyone last touched it. They print plainly in the sync report, with
no mark and no colour. No age turns any of them red. An honest fact does not become
a judgement that the data cannot support.

### Price trust

The player asks one question of a price: *can I trust it?* The page answers with
one verdict per price, in four states. This section owns
the states, their thresholds and their words. DESIGN.md owns each mark's colour.

| State | Mark | Means |
|---|---|---|
| Current | none (the slot is empty) | the price is current |
| Rough | ◐ `rough` | the price is unreliable |
| Pending | ○ `pending` | there is no price yet |
| Broken | ✕ `broken` | the entry can no longer be priced |

**A price is unreliable (◐ rough) on either of two triggers:**

1. **It is old**: 3 days old or older, 72 hours from its observation. The 3-day threshold sits above the full refresh
   of about 36 hours with the session cookie (PRD UJ-6, SM-C1). Thus normal rotation with the cookie never marks a row.
   Without the cookie, the estimated full refresh of about 70 hours comes within hours of the mark, so a slow pass
   can mark a row old before the rotation reaches it. The mark is then true: the price is that old.
2. **It is thin**: it rests on fewer than 3 listings.

**Listing counts print only as the thin reason**, `only 1 listing` or
`only 2 listings`, and nowhere else on the page. **A price that is
both old and thin prints both reasons**, age first.

**One entry's verdict and reason**. After `priced`, N is whole
days, rounded down. After `tried`, the age takes the reason form of Voice and
Tone, *Ages*.

| Entry condition | Mark · word | Reason on an expansion line | Reason in a Raw Base row's tooltip |
|---|---|---|---|
| `priced`, under 3 days, 3 listings or more | none | none, and no age prints | none |
| `priced`, 3 days or older | ◐ `rough` | `priced N days ago` | `priced N days ago` |
| `priced`, on 1 listing | ◐ `rough` | `only 1 listing` | `only 1 listing` |
| `priced`, on 2 listings | ◐ `rough` | `only 2 listings` | `only 2 listings` |
| `priced`, 3 days or older, on 1 or 2 listings | ◐ `rough` | `priced N days ago · only 1 listing` / `priced N days ago · only 2 listings` | the same |
| `no-listings` | ○ `pending` | `tried N min/hours/days ago · no listings` (*Ages*, In a reason) | `no listings found` |
| `not-yet-synced` · `never-synced` | ○ `pending` | `not checked yet` | `not checked yet` |
| `not-yet-synced` · `league-mismatch` | ○ `pending` | `price from last league` | `price from last league` |
| `not-yet-synced` · `no-exchange-rate` | ○ `pending` | `no Divine rate for its currency` | `no Divine rate for its currency` |
| `unresolvable` | ✕ `broken` | `gone after a patch` | `gone after a patch` |

*Pending* covers two FR-9 Price States with one mark. Its reason text keeps all
four causes apart. After the first price of a new league, most rows read pending,
and that is honest (state 24).

**A Raw Base row's verdict is its one entry's verdict.** The row has one price, so
its own entry decides. Its tooltip carries that entry's reason.

**A crafted row's verdict**. The first rule that applies
decides:

- **No recipe is published** → ○ `pending`, EV cell `—`, reason
  `no recipe published` (state 43).
- **The active recipe is uncostable** → ○ `pending`, EV cell `—`, reason
  `no figure yet — craft cost unknown` (state 35). This rule takes precedence over
  every rule below, all-broken included.
- **Every entry is broken** → ✕ `broken`, EV cell `—`, reason
  `all combinations gone after a patch` (state 41).
- **No entry counts at the Crafting Item Level** → ○ `pending`, EV cell `—`,
  reason `nothing rolls at ilvl <level>` (FR-38; state 48).
- **No priced combination** → ○ `pending`, EV cell `—`, reason `no prices yet`
  (state 18).
- **At least 70% of the row's EV rests on unreliable prices** → ◐ `rough`.
  - *Unreliable:* either trigger. Thus a thin line counts as an old one does.
  - *Measured on* gross outcome value, before Craft Cost is subtracted. Pending
    lines are left out of both the part and the whole. Thus a row whose EV is at
    or below zero still has a defined verdict.
  - *Reason:* `N% of this EV rests on unreliable prices`. N is in whole percent,
    rounded down, so the printed figure never contradicts the rule.
- **Otherwise** → no mark.

The share formula and its inputs are ARCHITECTURE-SPINE.md AD-17, *Price trust*.
The gross value counts every priced combination, including the combinations below
the threshold. Because of this, the threshold never moves a verdict.

A crafted row carries ✕ only when every entry is broken. Otherwise the ranking
excludes broken entries (FR-24), and they show on their own expansion lines.

**Where the verdict shows**. On a ranked row, the mark stands alone in
the mark slot after the EV figure. Thus the glance from the game still sees it, and
only the reason waits for a hover. On an expansion line, the mark, the word and the
reason are inline. The cue is shape plus colour, never colour alone (NFR-10). The
mark is not a click target.

### Estimated odds

**≈ means the roll odds are estimated, and the price is real**. ≈
prints before the EV of a crafted row whose `(Item Class, recipe)` pair carries
AD-10's `uniform-prior` value. In that pair, at least one tier in the recipe's
eligible set has no published weight. Thus the pair's odds rest on at least one
invented weight (AD-10). On screen the cue keeps its words: *some roll
odds are estimated*. ≈ and ◐ share one colour and differ in shape (DESIGN.md).

- **It is not a price-trust state.** Price trust speaks about price only. A row can
  carry ≈ and ◐ at once, because they answer different questions.
- **One cue per `(Item Class, recipe)` pair at the Crafting Item Level**. Two
  recipes on one Item Class can differ, and so can two levels, because the level
  scopes the eligible set (AD-17). A recipe or level switch swaps the ≈ silently,
  in the same synchronous pass as rank, EV and chase cells (states 34 and 48). There is no transition, no highlight and no
  note.
- **Per row only, with no global banner**. ≈ stays on every affected
  row, even when every crafted row carries it. A mark that is true on every row
  still states a true fact. ≈ has no tooltip of its own. The EV tooltip and the
  footer legend explain it.
- **Stated once inside the expansion**, as the context line at the top of the
  panel. It is never repeated per line, and never beside a line's `1 in N` or in
  `{components.odds-tooltip}`. Every line in one panel shares the pair's odds
  basis, so the ≈ sentence covers every odds figure printed under it, and a
  per-line cue would repeat one fact and discriminate nothing.
- **≈ does not mean the pool is invented.** It states that something in the set is
  estimated. The cue, the context line and the tooltip must not say more.
- **A Raw Base never carries ≈**, because it rests on no modifier pool (FR-4).
- **≈ sits only beside a figure**. A `uniform-prior` row whose EV cell
  is `—` (pending, broken or uncostable) carries no ≈, and its context line ends at
  the name. ≈ qualifies a figure, and `—` has none to qualify. A line's odds are
  a figure too: when such a row's panel prints odds (an uncostable recipe keeps
  its summands), the context line keeps the ≈ sentence for them.
- AD-10's `absent` value cannot reach a ranked row. A `partial` pool makes the Item
  Class Unrankable, and the appendix prints its reason alone (state 13).

`core` carries the weakest odds value and the oldest timestamp of every input into
each derived figure (AD-4). The page shows what it is given and computes no ranking
term itself.

### Missing figures

A missing price never holds a number-shaped placeholder.

- **`—` stands for a missing price wherever a mark and its word sit beside it.**
  This covers an expansion line's price cell, beside its trust cell, `† pruned` or a
  not-counted reason (state 49). It also covers the EV cell of a pending or broken row, Raw Base or
  crafted. That includes every crafted row while the recipe is uncostable or none
  is published (its mark, with the word one hover away). The mark says
  *which* question is open, so the dash cannot read as worthless (FR-9).
- **Where no mark sits beside the slot, a phrase holds it.** The Craft Cost slot of
  an uncostable recipe reads `no figure yet` (state 35).
- Never `0`, never `0.00`, never blank. `< 0.01` and `< 0.00` are quantities. A
  negative EV is a known figure, dimmed but printed (state 21).
- `no-listings` is an open question, never an answer that a Combination is junk.
  Listings cannot tell a jackpot from junk.

### The sync report

Interaction 5 opens `{components.sync-report-panel}`, and the panel starts closed
on every load. The panel reads its figures from `sync-report.json` and never
recomputes them. It prints only what the report publishes, with no figure, total or
class name of its own. Thus a coverage drop across a game patch is
visible in the product and not only in the file. The panel has four columns, in
this order. The Copy Deck holds the headings, and DESIGN.md owns the layout and the
height cap.

1. **Problems**. Broken entries (FR-24), starved pinned entries
   (FR-17, FR-25) and a stale game patch. Each is a counted problem (*Loud when
   wrong*). The cross-file diagnosis follows them, listed and **not counted**
   (state 27). It has one line per failing check:
   `check · canonical key · detail`. With no failing check, the diagnosis is
   absent. With no weights envelope loaded, it is one `unknown` line.
2. **Sync run.** Requests per source, and entries not reached in the last sync pass
   (FR-25). The page never renders the `session-probe` source (AD-30).
3. **Weights coverage.** Pool coverage as a fraction **with its denominator**
   (FR-4), or its missing-figure phrase (Copy Deck).
4. **Built from.** The two attribution lines, and one `Not published` line per
   absent tolerable file (state 38).

**With no `sync-report.json`** (spec-4-5, Decision 1), the sync button
takes the Copy Deck row *Sync button, sync time unknown*, or *Sync button, a
problem holds* when the dataset holds broken entries (state 31). Problems still
lists the dataset's broken entries (state 31). The panel shows `unknown` for each
report figure, and Built from carries the `sync-report.json` absence line
(state 38).

### Two registers in one panel

The cross-file diagnosis makes the sync report the one region
that carries two registers.

**The page's voice**: every figure group and every attribution line. These are
counts, fractions with their denominators, and labels written as the player would
say them.

**The file's voice**: the cross-file diagnosis, and nothing else. The back-end-only
nouns are allowed here, because the text is a string that the player copies into
an editor. **The diagnosis alone is set in the verbatim register.** It is the same
non-colour cue that the Combination fallback takes, because both print text that
the page did not write. The diagnosis takes the panel's own size and line height,
so the panel's cap and internal scroll do not move. The diagnosis is never promoted
out of the panel.

## State Patterns

→ [`mockups/key-redesign-dark.html`](mockups/key-redesign-dark.html) shows states
1, 2, 4, 5, 11, 12, 17, 18, 20, 21, 30 and 39. Its specimen box shows state 31, the
row tooltips, state 32's panel and the list-statement slot. This
section specifies the remaining states, and no other place does.
**State numbers are stable identifiers**. A state is never
renumbered. A retired state keeps its number, and a new state takes the next free
number.

| # | State | Where | Treatment |
|---|---|---|---|
| 1 | Price State `priced` | `{components.expansion-line}` | The price in Divine at 2 decimal places. The trust cell follows *Price trust*: empty under 3 days on 3 listings or more, ◐ when old or thin |
| 2 | Price State `no-listings` | Expansion line | Price `—`. ○ `pending` with its reason (*Price trust*). A `no-listings` entry carries no observation, so its clock is the attempt's, and its age follows *Ages*, In a reason |
| 3 | Price State `not-yet-synced` | Expansion line | Price `—`. ○ `pending` with the reason of states 5–7, so the three causes never collapse in words (FR-9) |
| 4 | Price State `unresolvable` | Expansion line, surfaced not omitted | Price `—`. ✕ `broken` with one reason for every broken entry, Raw Base or Combination, because the line already names what it prices. Excluded from the ranking (FR-24) and counted as a problem (state 31) |
| 5 | reason `never-synced` | Expansion line | ○ `pending`. No age, because no request was ever issued |
| 6 | reason `league-mismatch` | Expansion line | ○ `pending`. Treated as absent, never as stale-but-usable (FR-31) |
| 7 | reason `no-exchange-rate` | Expansion line | ○ `pending`. There is no "priced but not convertible" state |
| 8 | Curation Status `active` | Expansion | No marking. It is the ordinary case |
| 9 | Curation Status `pinned` | Expansion line | `* pinned` **leads** the line, ahead of tier plus short form. **It is a lookup key, not a badge.** The starvation problem names no entries, so this mark is what the player scans open panels for |
| 10 | Curation Status `pruned` | Inside the expansion, behind `+ N pruned` | Collapsed by default (Interaction 3). When opened: the Combination struck through, `† pruned`, price `—`, and a **second line that carries the prune reason alone**. No age, because a prune is a decision, not a reading of either clock. No trade link |
| 11 | Odds `measured` | Ranked row | Nothing before the EV. The absence is the statement |
| 12 | Odds `uniform-prior` | Ranked row + expansion | ≈ before the EV (*Estimated odds*). Its expansion opens with the ≈ context line (Copy Deck). An EV cell of `—` takes no ≈, and its context line ends at the name unless a line prints odds (*Estimated odds*) |
| 12a | Raw Base odds | Ranked row | **Nothing.** A Raw Base needs no Eligible Pool (FR-4), so no odds value reaches it. Not a gap |
| 13 | Odds `absent` | Appendix only | The row prints its FR-4 reason and **no mark** |
| 14 | Unrankable, `pool partial` | Appendix | Reason verbatim, plus its note (Copy Deck) |
| 15 | Unrankable, `class absent from weights file` | Appendix | Reason verbatim. A freshly scraped class carries its note (Copy Deck) |
| 15a | Unrankable, `class disagrees with weights file` | Appendix | Reason verbatim, **one string for every cross-file check** (state 27, FR-4). This class's pool is `complete` and published. Thus this is the Unrankable row that the player can fix without help, and its note says so (Copy Deck). The note never names the check, the entry or its key, which are diagnosis |
| 15b | Unrankable, `pool empty`, under every recipe | Appendix | Reason verbatim, plus its note (Copy Deck). A slot of the published pool has nothing that can roll |
| 15c | Unrankable under the active recipe only: `pool empty` or `augment exhausted` | Appendix | Reason verbatim, plus the note that sets it apart from a class-wide reason (Copy Deck, FR-4). The recipe at this Crafting Item Level leaves a slot empty, or leaves the augment nothing to add. `augment exhausted` always takes this state |
| 16 | Unrankable class whose Base Types still rank | Appendix + ranked list | The class sits in the appendix with its reason. Its note **names the fact, not a rank** (Copy Deck). Those Base Types rank normally as Raw Base rows |
| 17 | Rough row | Ranked row | ◐ in the mark slot, and the reason in `{components.mark-tooltip}`. Crafted: the 70% rule. Raw Base: its own price is old or thin (*Price trust*) |
| 18 | Pending row | Ranked row | ○ in the mark slot, EV `—`. Raw Base: its entry is pending, and the tooltip carries the entry's reason. Crafted: no combination is priced, reason `no prices yet`, or no entry counts at the Crafting Item Level, reason `nothing rolls at ilvl <level>` (state 48). This holds in every state, not only in state 23. States 35 and 43 take their own reasons (*Price trust*). **Outside states 23, 35 and 43, a pending or broken row has no rank numeral and sits after every ranked row**, in tier 3 (FR-1). The trail order is pending crafted rows, pending Raw Bases (no listings, then not yet synced), broken crafted rows (state 41), broken Raw Bases (state 40). Each block keeps `core`'s key order |
| 19 | Retired | — | The global estimated-odds banner, its dismiss control and its copy are retired. ≈ is per row only (state 12) |
| 20 | Below-threshold entry | Expansion line | **Dimmed**, with `below threshold` in the trust cell and no mark. Shown, never hidden (FR-8). **It prints only `below threshold`**, even when its price is also unreliable |
| 21 | Item Class whose priced Combinations all fall below the threshold | Ranked row | Chase cells empty. Its EV is minus its Craft Cost (FR-26). It prints at 2 decimal places, **dimmed**, or `< 0.00` when it rounds to zero (*Money*). A jewel's EV is `0.00` (FR-26), dimmed the same way. It is a known figure and bad news, not missing news. Thus it is never `—` and never a phrase. It is **ranked, not Unrankable** (FR-1) |
| 22 | Cold load / skeleton | Whole page | `{components.header-bar}`, the column header with its final labels, and twenty skeleton rows paint at once in the final layout. The league row stays blank until the league is known and keeps its height meanwhile. The unit control paints at `All`. The page never jumps. `[ASSUMPTION]` Every artifact resolves in a **single transition**, never row by row |
| 23 | Honest empty: no price in any league | Whole list | Every tracked unit, every Item Class and every Raw Base, renders in **canonical order**. The list refills over one full refresh: about a day and a half with the session cookie, longer without it (PRD UJ-6). `[ASSUMPTION]` Rank numerals are **suppressed**, and the list statement says that the order is canonical (Copy Deck). Every row reads ○ pending, or ✕ broken for a broken entry, and every EV cell reads `—`. It needs a dataset in which no entry that is not pruned has a price. A league change alone does not give this state, because state 51 then holds. Each expansion keeps its entries' own reasons. The statement drops `yet` when every listed row is broken, and keeps it while one row is pending. It names no cause, because the sync button's count already carries broken entries |
| 24 | Partially refreshed dataset | Whole list | Renders normally. Per-row price trust makes that honest. No global "stale" treatment |
| 25 | Nothing clears the threshold | Whole list | **The one state the player typed**. Every crafted Item Class with a priced Combination is still ranked, at minus its Craft Cost (FR-1, FR-26), and dimmed (state 21). A jewel ranks at `0.00`, above the negative figures. One with none trails unnumbered (state 18). Raw Bases under the threshold leave the ranking. **Rank numerals stay.** The order is computed and the figures tie, so AD-17's declared tiebreak orders them. Thus the order is identical across loads. A plain list statement names the live threshold at 2 decimal places. It states the condition with no instruction, because the remedy is on screen in the header. It is not a missing figure, so it is not a phrase in any cell |
| 26 | Refused artifact | Whole page | The refusal variant of `{components.failure-screen}` replaces everything (FR-33, NFR-8). The cause is one of three: a fetched artifact is schema-invalid, declares a version that the page does not read, or is required and not published. The title names no cause. The body names which artifact and why. No retry: the fix for a refusal is a valid published set, and the fixed sentence says so (Copy Deck). An invalid recipe set takes this treatment (*Recipe option words*) |
| 27 | Cross-file policy check failure | Report, never refusal | The cross-file checks of AD-17 run at load. The page still renders. The affected Item Classes are Unrankable with `class disagrees with weights file` (state 15a). **The sync report's Problems column lists the diagnosis**, in the file's register, and **does not count it** |
| 28 | Artifact fetch failure | Whole page | The fetch-failure variant of `{components.failure-screen}`, shown when an artifact does not arrive (AD-24). Its title and body name the file (Copy Deck). `+ Try again` re-attempts the whole set, never a partial one. **A partial set is never rendered** (FR-33) |
| 29 | Stale Weights File after a patch | `{components.sync-report-panel}` | The page makes no call to the game. It shows the `gamePatch` that the Weights File declares, in the sync report. The player knows which patch they play. When the page can tell that the patch is stale, it is a counted problem (*Loud when wrong*). In v1 this problem cannot fire (AD-12). Neither a stale weights file nor a stale catalogue breaks the page |
| 30 | Sync button at rest, healthy | `{components.sync-button}` | `Synced <age> ▾` and nothing else: no dot, no colour, no count. This is the state on most loads |
| 31 | Sync button, a problem holds | `{components.sync-button}` | The count in place of the age (*Loud when wrong*; Copy Deck). Attribution never raises it |
| 32 | Sync report open | `{components.sync-report-panel}` | Interaction 5 opens it. Its content follows *The sync report*. It caps its height and scrolls inside past the cap (DESIGN.md) |
| 33 | Ranked list grown past 20 | Ranked list | Interaction 4 grows it. The list holds every row that the unit control shows. Ranks 21+ are plain. The appendix and footer stay below. A click caused the growth, so it may scroll the page |
| 34 | Craft Recipe switched | Whole list + `{components.recipe-toggle}` | Interaction 1a. A row's ≈ swaps silently when the new pair differs |
| 35 | Active recipe uncostable | `{components.recipe-toggle}` + ranked list | A recipe that names a currency with no current rate is **uncostable**. It is never costed at zero (FR-26, AD-20). Craft Cost reads `no figure yet`. **Every row stays**, and no class becomes Unrankable. **Each branch keeps its own order, and no rank numeral spans the two.** Rank numerals are suppressed, and the top-five emphasis runs **per branch**. A list statement names the active recipe. It says that the two branches are not comparable while the state holds. Every crafted row reads ○ with EV `—` (*Price trust*). **FR-5's bound applies per branch**: up to 20 rows of each, with one list affordance under each. Thus the resting page can hold 40 rows and scroll. **The branch boundary has no chrome of its own**: the raw branch's list affordance ends it, and the crafted branch follows. The rank cell stays reserved and blank (spec-4-6, Decision 2). **The unit control still works**: `Item classes` or `Bases` shows that branch alone, in its own order, with its own list affordance, under the same list statement (Interaction 10) |
| 36 | Retired | — | The recipe-scoped Unrankable is retired (FR-26). An entry that the active recipe cannot reach is a not-counted line (Information Architecture, *The expansion*) |
| 37 | Unrankable appendix with no rows | `{components.unrankable-appendix}` | No recipe published (state 43), or `recipes.json` absent. The appendix keeps its place and shows its title alone, `Appendix: Unrankable — 0 Item Classes`, with a neutral count. **It does not say why it is empty.** It never prints `class absent from weights file` while a weights envelope is loaded |
| 38 | A tolerable file absent | `{components.sync-report-panel}` | One plain `Not published` line per absent file in the Built from column, with no mark and no colour. **Not a counted problem.** The line gives the reason once. Nothing else on the page repeats it: not the appendix (state 37) and not the `unknown` fields. An absent `weights.json` also turns the *Weights File* fields to `unknown`. An absent `recipes.json` also gives state 43 |
| 39 | Expansion on its top lines | `{components.expansion-panel}` | A panel opens on the **top 8 lines** of its line order (Information Architecture, *The expansion*). It ends with `+ N more combinations`, where N counts the hidden lines without the pruned and not-counted lines. Interaction 7 shows the rest and hides them again. A panel of 8 lines or fewer shows them all, with no affordance. Every Tracked Entry stays one click away (FR-8, by reachability) |
| 40 | Broken Raw Base row | Ranked row | A listed Raw Base whose entry is broken (always under state 23). It shows ✕ in the mark slot, EV `—`, and the entry's reason in the tooltip |
| 41 | Broken crafted row | Ranked row | A crafted row whose every entry is broken: ✕ in the mark slot, EV `—`, reason per *Price trust*. Its expansion shows each broken line (state 4). It has no rank numeral and trails as state 18 states. Under state 35 or 43 the row reads as that state instead |
| 42 | One recipe published | `{components.recipe-toggle}` + ranked list | The header prints `Recipe` and the one option word as plain text, with no toggle, and Craft Cost beside them. There is nothing to switch (Interaction 1a). The list ranks as usual |
| 43 | No recipe published | `{components.recipe-toggle}` + ranked list | The published recipe set is empty, or `recipes.json` is absent (state 38). The recipe label, the toggle and Craft Cost are hidden. Raw Bases rank normally, with rank numerals. Crafted rows sit below them, unranked, in canonical order. Each crafted row reads ○ with EV `—`, reason `no recipe published`. The EV tooltip takes its no-recipe sentence (Copy Deck). The appendix shows its title alone (state 37) |
| 44 | Filter modal, no file name | `{components.filter-modal}` | The field is empty, as at the first visit, or the player cleared it. The download action is disabled. Nothing else marks the field as required. Steps 1 and 2 already say what to enter |
| 45 | Filter modal, a name it cannot use | `{components.filter-modal}` | The name holds a double quote (`"`), `/` or `\`, or, after `.filter` is added and ignoring case, it is `crafting-bases.filter` itself, so the generated filter would import itself. The error prints under the field (Copy Deck). While the name is unusable, the download action is disabled. The error shows on blur, never on each keystroke. A name without `.filter` is not an error: the page adds `.filter` at generation, and the field shows what the player typed |
| 46 | Filter with no EV | `{components.filter-modal}` | Under state 35 or 43, no Item Class has an EV, so the filter holds only sell-as-is bases (FR-36). One line above the download action says so (Copy Deck). The download stays enabled |
| 47 | Filter with nothing to name | `{components.filter-modal}` | No base qualifies, for example under state 23 or 25. The file holds only the `Import` line. The download stays enabled, and one line above it says so (Copy Deck). Its line replaces state 46's line when both hold |
| 48 | Crafting Item Level switched | Whole list + `{components.level-toggle}` | Interaction 1b. A row's ≈ swaps silently when the new pair differs. **The level is a cap** (FR-38): a Raw Base row, a crafted row, an Unrankable row and an expansion line whose Item Level Floor is above the level leave the page silently, with no count and no note, and come back when the level rises to the floor. A base tracked at several floors keeps its rows at or below the level. Group counts and `+ N more` count only what remains; a group left empty is not shown, as when it has no row. In each open panel, the lines the active recipe stops or starts reaching move into or out of `+ N not counted`. A crafted Item Class whose lines at or below the level are all not counted reads as one with no priced Combination (FR-38): a pending row that trails as state 18 states, with the reason `nothing rolls at ilvl <level>` in place of `no prices yet` (*Price trust*). Its panel holds only `+ N not counted` |
| 49 | Not-counted entry | Inside the expansion, behind `+ N not counted` | Collapsed by default (Interaction 3a). When opened: the Combination and its tiers **dimmed**, not struck through, because nothing was decided against it. Price `—`, because it adds nothing to EV at this level. The trust cell holds its reason alone, with no mark (Copy Deck). One line, no second line. No trade link, as on a pruned line |
| 50 | A unit with no row | `{components.list-statement}` + ranked list | The unit control shows a unit of which the list holds no row, ranked or trailing: `Bases` while no Raw Base is on the list, or `Item classes` while no Item Class is. One list statement says so (Copy Deck), and no row and no list affordance follow. It is never an empty table: the column header stays, with the control, so `All` is one click away. While it holds, its statement replaces the statement of state 23, 25 or 35, because that one speaks of rows that are not shown. The statement of state 51 stays above it |

## Interaction Primitives

Mouse only, with three keyboard exceptions: typing in the threshold figure, typing
in the filter's file-name field, and Esc, which closes the filter modal as Mantine
ships it. Interactions 1–7, 9 and 10 are clicks or a drag. Interaction 6 is the only
one that leaves the page, and Interaction 9 is the only one that downloads. Interaction 8 is the one hover.
The numbers are stable identifiers.

1. **Set the Payout Threshold**. There are two ways onto one
   value, and each moves the other:
   - **Drag the slider.** The thumb snaps to steps of 0.05. The ranking sweeps
     **live**. It re-ranks at each step that the thumb crosses, with no debounce,
     because every step is a valid value. The figure follows the thumb. **A click
     on the track jumps the value** to the nearest step under the pointer, and the
     list re-ranks once.
   - **Click the figure and type**, to 0.01. The `div` unit is outside the
     editable region. Re-ranking fires on every valid parse, debounced about
     150 ms `[ASSUMPTION]`. Thus typing `0.25` does not re-rank at `0`
     and again at `0.2`. Out-of-range input is clamped on blur. Non-numeric input
     does not re-rank, and blur restores the last valid figure (spec-4-5,
     Decision 3). The slider follows the typed value. Its thumb sits
     between steps when the value does.
   - **Constraints, shared by both**: min `0`, max `3`, 2 decimal
     places. The slider is linear across that range. A negative threshold cannot
     be entered.
   - **Cold start is `0.25` Divine**.
   - Each pass is synchronous, local and under 100 ms (NFR-6), and makes no
     network request. The threshold also changes which Combinations reach the
     chase cells and which expansion lines read `below threshold`.

1a. **Switch the Craft Recipe**. The recipe toggle is the page's
   **second ranking dial** (FR-26). Click the inactive segment. The active segment
   is not a target. The ranking re-runs synchronously against the loaded artifacts,
   with no network and no sync (FR-1, AD-24). It is **not debounced**, because a
   click is one deliberate act. Ranks, EV figures, trust verdicts **and Best
   combinations** change together, because a recipe changes which outcomes are
   reachable (FR-26). Craft Cost updates. A Raw Base keeps its own price, but its
   rank can move as crafted rows move around it. **Open panels stay open** and
   re-render. The player is comparing, and closing their comparison would take
   their place away. With one recipe published, there is nothing to switch
   (state 42). With none, there is no toggle (state 43).

1b. **Switch the Crafting Item Level**. The level toggle is the page's **third
   ranking dial** (FR-38). It behaves as Interaction 1a: click the inactive
   segment, and the ranking re-runs synchronously, with no network, no sync and
   no debounce. Ranks, EV figures, trust verdicts **and Best combinations**
   change together. A Raw Base at or below the level keeps its own price (FR-3),
   but its rank can move as crafted rows move around it. Every row and line whose
   floor is above the level leaves the page (FR-38). **Open panels stay open** and re-render
   (state 48).

2. **Expand a ranked row.** Click anywhere on `{components.ranked-row}`. Click it
   again to close. The panel opens in place, instantly, below the row. **Many
   panels may be open at once**, because the player reads them against each other.
   Nothing closes a panel except a second click on its own row.

3. **Show the pruned lines.** `+ N pruned` inside an open panel. It is local to
   that panel and resets when the panel closes.

3a. **Show the not-counted lines.** `+ N not counted` inside an open panel shows
   the not-counted lines (state 49). It works as Interaction 3: local to that panel, and reset when the panel closes.

4. **Read the remainder of the list.** The list affordance below row 20 is
   `+ Read the remaining N rows` / `− Show only the top 20`. It names no unit,
   because under `All` the remainder holds both units. It is reversible. It grows
   the list in place to the full length of the rows shown, and a second click
   restores the top 20 exactly. N counts the rows that the unit control shows.
   **The grown state is shared across the unit control's values**: a change of
   unit neither grows nor shortens the list, and a narrowed list of 20 rows or
   fewer shows no affordance while it keeps the state for the next value. A reload
   resets it. `core` ranks the full Tracked List and the page truncates. Thus the
   threshold, the recipe and the item level reorder across everything (FR-5). A list of 20 rows or
   fewer shows them all, with no affordance, and the appendix follows the last row,
   as a short panel does (state 39).

5. **Open the sync report.** Click `{components.sync-button}`. The panel opens in place under the header bar and pushes the list
   down. It opens **on the problem list when one holds**. If the page is scrolled
   at the click, the page scrolls to the top, so the panel opens in view.
Click again to close.

6. **Open a Combination's trade-site search.** Click the ↗ on an expansion line,
   including a Raw Base's line. It opens that search in a new tab. This is the only
   outbound navigation, and the mark is the whole target. **The ↗ appears where the
   entry carries a stored `lastSearchId` and that search ran against the active
   league** (PRD FR-33, FR-21; AD-9, AD-24). The test reads the stored field, never
   the Price State. Two kinds of entry have no id: a never-synced entry, and an
   entry found `unresolvable` before any request was issued (FR-24). While state 51
   holds, the league on the label takes the place of the active league in this test.
   At every other time, the page does not use an id from a previous league, because
   such a link is the stale answer that FR-31 exists to prevent. The ↗ never appears
   on a pruned line. Where it does not appear, the cell is empty.

   **A stale search id is covered.** An id is exactly as old as the attempt that
   produced it. GGG expires a search about six months after its last use, and a
   temporary league is shorter. Thus an id that passes the league test is inside
   the window. Only a permanent league reaches expiry. The cost is one wasted click
   onto the trade site's own *"search is no longer valid"* page. PRD SM-1 rules
   that this is not a metric failure.

7. **Reveal the rest of a panel** (state 39). `+ N more combinations`
   at the foot of an open panel's top 8 lines shows the rest. `− show fewer` hides
   them again. It is local to that panel and resets when the panel closes.

8. **Read an explanation on hover**. There are four kinds, and
   nothing else on the page has a tooltip:
   - a ranked row's trust mark opens `{components.mark-tooltip}`, with its word and
     reason
   - `EV (Divine)` opens `{components.ev-tooltip}`
   - a chase cell that its width cut shows its full text, in the shared tooltip
     look
   - an expansion line's odds open `{components.odds-tooltip}`, with the line's
     share of the payout before Craft Cost, its odds and the divine it adds per
     attempt. Only a line that prints odds has it

   Pointer leave closes them. A tooltip explains. It never holds a control.

9. **Download the Pick-up Filter** (FR-35;
   [`mockups/key-filter-modal.html`](mockups/key-filter-modal.html)). Click
   `{components.filter-button}`. `{components.filter-modal}` opens over the page,
   instantly. It holds the lead, then four numbered steps (Copy Deck).
   Step 1 carries the folder path and its copy action. Step 2 is the file-name
   field. Step 3 carries the line of state 46 or 47 when one holds, then the
   download action. Step 4 is text only. Every step shows at every visit. The
   modal has no first-visit variant.
   - **The copy action** puts the folder path on the clipboard exactly as printed, with
     `%UserProfile%` unexpanded, because Windows expands it where the player pastes it. This is
     a clipboard write, not a file write. The path is also selectable text.
   - **The field** holds the Base Filter's file name, which becomes the target of the generated filter's last `Import` line (AD-31). It opens filled with the saved name, or
     empty (state 44). A name it cannot use gives state 45.
   - **The download action** generates the filter from the ranking that the threshold, recipe and Crafting
     Item Level on screen produce (FR-36), and hands it to the browser as
     `crafting-bases.filter` (AD-15, AD-31). It makes no request. The modal then
     closes. The page shows no confirmation. The browser's own save
     is the feedback.
   - **Closing without a download** (Esc, the overlay or ×) keeps the field's
     valid name. It is already saved (*What survives a reload*).
   - Moving a dial after a download marks nothing as out of date. The next
     download uses the new ranking.

10. **Show one unit.** The name column's label in `{components.column-header}`
   is the unit control: `All` · `Item classes` · `Bases` (Copy Deck). Click the
   inactive segment. The active segment is not a target. `All` is the default and
   opens no menu. The list narrows in place, at once, with no network and no
   re-rank (Information Architecture, *The ranked list*): the rank numerals stay
   those of the whole list, and FR-5's bound counts the rows shown. **Open panels
   stay open**: a panel whose row the control hides is hidden with its row, and
   shows again, still open, when the row returns. The grown state survives the
   change (Interaction 4). The Pick-up Filter download and the Unrankable appendix
   ignore the control. A unit with no row on the list gives state 50. Under
   state 35 the control shows one branch alone.

**One interaction vocabulary: four looks, plus the ranked row**. A look means one thing everywhere, so the player learns it once.
DESIGN.md specifies each look.

| Look | Means | Where |
|---|---|---|
| Dotted underline + help cursor | Hover for an explanation | `EV (Divine)`, and the odds on `{components.expansion-line}`. A row's trust mark takes the help cursor alone |
| Accent ▾ + outline on hover | Click to open | `{components.sync-button}`, `{components.filter-button}` |
| Accent text | Show more, or act | `{components.show-more}` in all its uses, and the filter modal's download and copy actions. ↗ turns accent on hover |
| Accent-filled control | A setting | `{components.recipe-toggle}`, `{components.level-toggle}`, `{components.threshold-control}`. The unit control in `{components.column-header}` borrows the settings' segmented look, but it is reading state (*What survives a reload*) |
| Row hover highlight + open-row bar | A ranked row opens on click | `{components.ranked-row}` |

**Hover and persistent states.** Nothing lifts, glows or bounces. DESIGN.md owns
the tones.

| Target | Hover | Persistent |
|---|---|---|
| `{components.ranked-row}`, both variants | Row highlight and cursor pointer. No row changes height | An open row keeps its bar while any other row is hovered, and its panel carries the same bar. No column moves when a row opens |
| `{components.trust-mark}` on a row | Help cursor. Opens `{components.mark-tooltip}` | — |
| `EV (Divine)` | Opens `{components.ev-tooltip}` | — |
| `{components.chase-cell}`, cut | Shows its full text in the shared tooltip look. The cursor stays the row's | — |
| The odds on `{components.expansion-line}` | Help cursor. Opens `{components.odds-tooltip}` | — |
| `{components.sync-button}` | Outline and cursor pointer | While the panel is open, the button shows its open state |
| `{components.filter-button}` | Outline and cursor pointer | The modal covers it while open |
| `{components.filter-modal}` download action | Cursor pointer, while enabled | Disabled under states 44 and 45 |
| `{components.filter-modal}` field | The field invites typing | While editing, the field shows its editing look |
| `{components.filter-modal}` copy action | Cursor pointer | Copy Deck, *Pick-up Filter* |
| `{components.recipe-toggle}`, `{components.level-toggle}` and the unit control, inactive segment | Cursor pointer | The active segment is not a target |
| `{components.threshold-control}` | The figure invites typing. The thumb invites a drag | While editing, the figure shows its editing look |
| `{components.show-more}` | Cursor pointer | — |
| `{components.trade-link}` | Turns accent, with cursor pointer. Nothing else in the line responds but the odds | — |
| `{components.expansion-line}`, appendix rows, panel contents | **No hover state**, apart from the odds and the trade link above | — |

**Pointer-down**. A pressed `{components.ranked-row}`,
`{components.sync-button}`, `{components.filter-button}`, or inactive `{components.recipe-toggle}`, `{components.level-toggle}` or unit-control segment shows
its pressed look until release (DESIGN.md). Text-only targets
(`{components.show-more}`, `{components.trade-link}`) and the slider have no
pressed state. Any colour change is instantaneous or at most a fast linear step.

**What survives a reload** (FR-7). **The Payout Threshold, the active Craft
Recipe, the Crafting Item Level and the Base Filter's file name** persist, in the
viewer's own browser storage (FR-7, AD-15). The file name saves on each edit that leaves a
usable name (not state 44 or 45). Everything else resets. The filter modal, open panels, the lines revealed and the pruned and not-counted lines shown inside
them, the grown list and the sync report all start closed, and the unit control
starts at `All`. The test: **a control on the header's controls row is a
setting and persists; a control inside the list is reading state and resets on
reload.** A setting is a value the player deliberately sets, and the ranking
depends on it. Reading state records how far and in what the player read. The
recipe is a setting, like the threshold. The unit control sits in the list and
changes no figure, so it is reading state. The league row's two actions open the
sync report and the filter modal, which start closed; the modal's file name is
the one value outside the controls row that persists, because the download
depends on it.
FR-7 hands that decision to this document by name. **If a saved recipe is no
longer published, the page silently uses the first published recipe**.
**A first visit shows the recipe whose option word is `perfect`** when one is
published, otherwise the first published recipe, **and item level `82`**.

**Out of scope, explicitly:** focus-visible styling, `Tab` traversal, keyboard
shortcuts, access keys, right-click menus and touch gestures. Input is mouse-only, except as this section's opening paragraph states.

**Banned everywhere:**

- Sorting by column.
- Hover-revealed row actions.
- Tooltips other than Interaction 8's four kinds, any tooltip that holds a
  control, and any tooltip that stands in for cut text other than a chase cell's.
- Modals, drawers, overlays and dropdown panels, except `{components.filter-modal}`.
- Auto-refresh or polling that changes the list under the player's eyes.
- Any animation that attracts attention to a row.
- Any write path from the browser (AD-15, AD-3; Foundation).
- Copy-to-clipboard JSON snippets per row, rejected for v1.

## Accessibility Floor

**This floor is thin because the user decided it should be**. This is
a product for one person, read on one known monitor with a mouse in hand. No WCAG
level is targeted. No screen-reader behaviour is specified. No keyboard path is
provided. No reduced-motion handling is needed, because nothing moves. If the
product ever gets a second user, rewrite this section first.

What does bind:

- **A contrast floor**. Every piece of text, dimmed text
  included, reaches at least **4.5:1** against `{colors.ground}` and against every
  surface it sits on (`{colors.surface}`, `{colors.surface-raised}`), tooltips
  included. The trust and rarity colours meet it as text. DESIGN.md, Colors, holds
  the measurements. The reason is the angled mid-session glance across a desk at a
  dark page, not conformance.
- **NFR-10, as legibility**. Colour alone never carries a
  product-meaningful distinction. The test: the page still reads with every colour
  removed.
  - **Price trust**: by silhouette. ◐, ○ and ✕ differ, and an empty slot is the
    fourth state. The word is inline on an expansion line and one hover away on a
    row.
  - **Estimated odds**: by ≈, which no other mark resembles.
  - **Crafted versus Raw Base**: by the sell-as-is line that a Raw Base row prints
    in place of chase combinations. On a Raw Base's expansion,
    by its lone entry.
  - **Rank emphasis, dimmed figures and below-threshold lines**: by weight, the
    minus sign or `< 0.00`, and the words `below threshold`, never by tone alone.

- **Rendered text, not raw ids.** A `statId` renders as its catalogue display text
  without a runtime call (FR-33, AD-25). The denomination is text, and
  AD-24 owns where its label comes from. The marks are inline SVG
  drawings, the same on every machine. Every word and figure beside
  them is text.
- **A Hybrid Modifier label adds no binding** (PRD FR-34). The comma is text. The
  page does not claim to carry the difference between a hybrid and two affixes.

## Responsive & Platform

These platform rules are unusual. This section states them so that nobody adds
what is deliberately absent.

- **Target: a 1080×1920 portrait second monitor**, beside the running game, for
  the length of a session.
- **The frame is bounded, not fixed**, and centred (DESIGN.md, Layout & Spacing). Below its minimum the page scrolls sideways. There is no phone
  layout, and none is planned.
- **One width-dependent rule**. Best combinations shows three cells
  when the chase column fits a third cell uncut at the measured budget. Otherwise
  it shows two, each wider. DESIGN.md, *The chase column*, owns the widths. The
  switch changes every crafted row at once. A cell that still overflows ends in an
  ellipsis and shows its full text on hover (Interaction 8). The remaining
  combinations stay one click away in the expansion. Nothing else reflows, stacks,
  collapses or hides at any width.
- **The page is as tall as its content**, and the document scrolls.
  The header bar is the only pinned region. The sync report is the only region
  with its own scroll. The appendix and the footer move with the page, so its
  printed order stays true when it grows.
- **What grows the page.** A click: an expansion, its revealed lines, its pruned
  lines, the sync report, the grown list. Data: a long appendix, and state 35's
  two branches. In the FR-30 case, every Item Class is Unrankable
  until a conforming Weights File exists. The appendix then holds every row,
  untruncated, at the foot, and the page scrolls beneath it. Scrolling is the only
  release valve. **Forbidden as overflow escape hatches:** shrinking rows,
  dropping columns, truncating `{components.unrankable-appendix}`, hiding
  `{components.footer-legend}`.
- **Static delivery.** The page paints before it fetches. Its fonts ship as
  DESIGN.md, Typography, says. The page fetches no font from a third
  party.

## Key Flows

The PRD's own journey names. `[OVERRIDE]` These flows keep the PRD's
**"the player"** as the protagonist. The product has one user, and the brief's
singular voice carries the concreteness that a name would add.

### UJ-1 — The pre-session read

→ Steps 3 to 5 are the page in
[`mockups/key-redesign-dark.html`](mockups/key-redesign-dark.html).

1. The player is about to map for two hours and opens the view on the second
   monitor.
2. The header bar and skeleton rows paint in the final layout and resolve in one
   transition `[ASSUMPTION]`.
3. The player's eye crosses the header bar in passing. It sees the league, and the
   recipe, item level and threshold they left last session (all three persist,
   FR-7). It sees the
   sync button reading its age, not a count. The button says that nothing is
   wrong. It is not silent.
4. They read the top five. Blue names are Item Classes they craft on. Grey names
   are Base Types they sell as is, and each of those says so in words where the
   blue rows list combinations. These are two different acts in one ordering. The
   mark slots after the EV figures are empty, so every price they read is current.
5. They note the Best combinations on each crafted row, read as a tier and a short
   form per affix: `T1 Cold Res · T1 Mana`. They do not recall value spreads. The
   tier is the comparison.
6. **Climax:** they close nothing and touch nothing. The page is already at rest in
   the state they need. It stays that way on the second monitor for the whole
   session. They pick up accordingly: the classes to craft on and the bases to
   sell as is, told apart by colour at a glance.

Failure path: a required file cannot be used. It does not match its schema,
declares a version that the page does not read, or was not published. The refusal
screen replaces the page (**state 26**) and names which file and why. Or a data
file does not arrive, and the fetch-failure screen offers `+ Try again`
(**state 28**). Either way the player plays without the tool rather than with a
wrong one, and never with half a ranking.

### UJ-2 — The threshold turn

1. The player is now richer than at league start.
2. They take the slider's thumb and drag it right. The list sweeps
   under their hand. Steady moderate Item Classes drop, jackpot classes rise, and
   Raw Bases move among them on their own prices (FR-6).
3. They release the thumb near `1`, then click the figure and type `1` exactly. On
   the first valid parse, debounced about 150 ms `[ASSUMPTION]`, the
   ranking re-runs synchronously against the loaded artifacts. There is no network
   request.
4. Best combinations change with it. Only Combinations at or above the new
   threshold remain, and some rows now show fewer, or none.
5. **Climax:** they read the new top five again. The page answered one player's
   question a moment ago. Now it answers a richer player's question, and nothing
   else on it moved.

Second turn, the same shape: **richer also means a different recipe.** They click
`perfect` in `{components.recipe-toggle}`, and the list reorders again. This time a
different set of outcomes is reachable (FR-26). The Craft Cost beside the toggle
tells them what the better orbs cost for a full attempt. Each EV already
subtracts what the player expects to spend, so the two orderings are comparable. A jewel row keeps its EV, because a jewel subtracts no Craft
Cost, and an opened jewel row says so. Its rank can still change as
the other rows move.

Failure path: they set a value that nothing clears (**state 25**). The page does
not look like a data outage. The list statement names the condition and the live
threshold, states no instruction, and leaves the rows where they are. The remedy
is already under their hand in the header.

### UJ-3 — The drill-down

→ Steps 3 to 5 are the open Bows panel in
[`mockups/key-redesign-dark.html`](mockups/key-redesign-dark.html).

1. The player is unsure why an unfamiliar Item Class ranks second.
2. They click anywhere on its `{components.ranked-row}`.
3. `{components.expansion-panel}` opens in place. Its first line names the class in
   full. Then it says in plain words that some roll odds are estimated and that
   every price below comes from real listings. The threshold, recipe and item level that
   the figures depend on are in the sticky header above.
4. They read its top 8 lines. First come the priced Combinations, most expensive
   first, each with its odds per attempt. Hovering one line's odds shows how much
   of the payout it carries. They are quiet where the price is current, and one reads
   `◐ rough · priced 5 days ago`. Then a dimmed line reads `below threshold`. It
   shows what the ranking deliberately leaves out, as well as what the ranking
   uses. Then lines read `○ pending · tried 4 hours ago · no listings` and
   `○ pending · not checked yet`.
5. They click `+ N more combinations` and read every other Tracked
   Entry on the class, down to one `✕ broken · gone after a patch`. Each problem
   line names its clock, so an old price and a long search are never one
   unlabelled age. `− show fewer` returns the panel to its top lines.
6. They leave this panel open and expand a second row beside it: a Raw Base. They
   read its one line against the crafted ones. That comparison is the reason for
   the mixed list.
7. **Climax:** the second rank stops being a claim and becomes an argument they can
   check. They accept it or not, on evidence they just read.

Failure path: the row they open has no evidence yet. Every line is
pending, broken or below threshold (states 18, 41, 20 and 21). The panel cannot
argue the rank. It prints each line with its own reason and clock, so the player
reads *not checkable yet*, never *worthless* (FR-9).

### UJ-4 — The trust check

→ Steps 2 and 3 come from the specimen box of
[`mockups/key-redesign-dark.html`](mockups/key-redesign-dark.html).

1. The player notices an Item Class that ranks suspiciously high.
2. Its mark slot is not empty. On this page a mark is the whole signal. A ◐ sits
   after the EV, and an ≈ before it.
3. They rest the pointer on the ◐:
   `rough · 74% of this EV rests on unreliable prices`. They rest it on
   `EV (Divine)`. The tooltip decodes the ≈ as *some roll odds are estimated*, a
   statement about odds, not price.
4. They open the row. The lines that carry the figure read
   `◐ rough · priced 5 days ago`, and the context line names the estimated odds.
5. They click `Synced 1m ago ▾` and read the Weights File's `gamePatch` in the
   sync report. The page cannot know which patch is live, but the player does. The
   two facts are one click apart.
6. **Climax:** they discount that Item Class rather than act on it. The page did
   not hide the weakness and did not apologise for it. It refused to look more
   confident than its data deserved.

Failure path: the suspicious row's mark slot is empty, and no ≈ sits
before its EV. Silence means healthy (Epistemics), so the page has nothing more to
say. The player's last check is the live listing: they open the row and follow the
↗ on the line that carries the figure (Interaction 6).

*One mark that the player will not find, and should not look for.* A Raw Base never
carries ≈, because it rests on no modifier pool (FR-4). Its trust lives entirely in
its own price's verdict. An empty slot there means that the price is current, as
the footer legend says.

### UJ-5 — The curation pass

**Partially supported by design** `[OVERRIDE]`. The view has no
write path and offers no snippet to paste. The page fully supports the *review*.
The *edit* happens in a text editor and git.

1. The player reviews deliberately after a few weeks.
2. They do not have to go looking. For days the sync button shows a red
   `✕ N problems` in place of its age. It is red because a
   counted entry is broken. That is why the player is here.
3. They click it. The sync report opens under the header, on its problem list. It
   shows broken entries (FR-24) and a pinned-starvation record (FR-25). The record
   tells them that the rotation does not serve a pin they set. Beside them, the
   Tracked List edit date reads six weeks back. The coverage fraction with its
   denominator tells them how much of what they track the ranking can speak for.
4. The report counts what broke but does not say which Item Class holds it.
So they open panels, several at once and side by side, and show
   their full lists with `+ N more combinations`. They find three Combinations that
   read `○ pending · tried 9 days ago · no listings` all league, and one
   `✕ broken · gone after a patch`.
5. They open `+ N pruned` on a panel and read the existing pruned lines with their
   reasons. FR-8 includes pruned entries, so this review needs no visit to the
   file.
6. The footer tells them where the edit happens:
   `Curation lives in data/tracked.json.`
7. **Climax:** they leave the page knowing exactly which entries to touch and why.
   They open `data/tracked.json`, prune the dead Combinations with a reason, pin
   one they want to watch closely, and commit. The next sync reflects it. The next
   time they open the page, the button reads its age again, and the entries they
   pruned are behind `+ N pruned`.

Failure path: no `sync-report.json` is published (*The sync report*).
The button still turns red on broken entries, and Problems still lists them, but
every report figure reads `unknown`. The player finds the entries through the
panels, as in step 4, and edits the file as before.

What stays unsupported: the edit itself. `data/tracked.json` is hand-owned (AD-15,
AD-3). The player does this a handful of times a league.

### UJ-6 — The league reset

1. A new league starts. The player edits the active league in `data/config.json`
   and commits.
2. They open the page. The league row reads
   `Frozen prices · <previous league> · <date>`, and a statement above the list says
   that the new league has no prices yet. The list, the order and the links are those
   of the previous league, and a price of 3 days or older reads `rough` (state 51).
3. Their bases now drop at item level 79, so they click `79` in
   `{components.level-toggle}` (FR-38). The list re-ranks at once, still on the old
   prices.
4. The first price of the new league is published. The label and its statement go, and
   all old prices go with them. The list is almost empty: one priced entry, and most
   other rows read ○ pending (state 24).
5. Over the next day and a half (longer without the session cookie), rows lose their
   ○ as the sync rotation reaches them. The ranking takes shape row by row.
6. **Climax:** the ranking refills in front of the player. At no point does the page
   serve last league's numbers as this league's.

Failure path: the player opens the page before they edit the active
league in `data/config.json`. The header's league row still names last league
(Copy Deck), and the ranking is last league's. The league row is the signal, and
step 1 is the fix.

### UJ-7 — The filter refresh

1. The player finishes the pre-session read (UJ-1). The threshold, the recipe and the item level are where they left them, so the ranking on screen is the one they want to
   play with.
2. They click `Filter ▾`. The modal opens over the page with their filter's file
   name already filled in from last session.
3. They click `Download crafting-bases.filter`. The modal closes, and the browser's save dialog offers that name. They
   save it over last session's file.
4. In the game, they reload the filter. `crafting-bases` has been the selected
   filter since the first visit.
5. **Climax:** in the first map, a base drops in a treatment that says to craft on
   it, and they pick it up without looking at the second monitor. Everything
   else on the ground looks as their own filter always made it look.

First visit: the field is empty (state 44). The player follows the modal's steps.
They download NeverSink from FilterBlade for offline use and save it in the
folder that step 1 names, pasting the copied path into the save dialog. They type
that file's name, and the page keeps it from then on. They save
`crafting-bases.filter` in the same folder. Once, in the game, they select
`crafting-bases` in place of NeverSink.

Failure path: the player typed a name that does not match their export, for
example after a FilterBlade re-export under a new strictness. The page cannot see
the folder, so it cannot tell. The game refuses the filter with its own error (GM-28), so the page adds no
explanation. The fix is step 2: correct the name and
download again.

## Rare Jewels mode

`[ASSUMPTION]` This whole section is provisional. The owner did not confirm it. It
gives the stories of the Rare Jewels initiative one place to cite. The Rare Jewels
[PRD](../../initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md) owns the
rules, and AD-51 owns the router and the loading. Everything outside this section
describes Crafting Bases, and holds here only where this section cites it.

### The mode switch

One slim bar sits above the header bar, in the page flow. It scrolls away, and the
header bar stays the only pinned region. The bar holds two segments, `Crafting Bases`
and `Rare Jewels`. The active segment is the mode on screen. The bar shows in every
state of both modes, failure screens included, so a failure in one mode never blocks the other.

### Regions

| Region | Holds |
|---|---|
| Mode header | The active league, the sync age, and the filters: Jewel Type, Archetype, modifiers and `Items worth ≥` |
| Stash search strip | Six buttons: `Jackpot` and `Good`, each for Ruby, Emerald and Sapphire. See *Stash search strip* |
| View tabs | `Leaderboard` · `Craft` · `Jackpots` |
| Statement line | One plain sentence when a state below calls for it. Jackpots stack up to four, in this order: a state, state 64, the jackpot statement, the count of scarce sets |
| List | The rows of the active view, 20 at first, then the `show-more` control |
| No-price group | Leaderboard only: the triples without a price, closed at first |
| Footer | The mark legend, the meaning of a price and the asking-price sentence, in every view |

A row opens in place on a click, as in Interaction 2. Trust marks, reasons and ages
follow Epistemics, *Price trust*. Money follows Domain Vocabulary, *Money*.

| View | Columns of a row | An open row shows |
|---|---|---|
| Leaderboard | rank · Jewel Type · three modifiers with their slot split · Archetypes · price and mark · ↗ | nothing more, so the row does not open |
| Craft, pairs or single modifiers | rank · Jewel Type · modifiers to buy · chance at the Payout Threshold · chance at the jackpot limit · best third modifiers with price and mark · `Search ↗` | everything stands on the row, so the row does not open |
| Jackpots | rank · Jewel Type · four modifiers · Jackpot Score and mark · coherence · `inferred k/4` | the four triples with price or state and ↗, and the lift of each modifier |

**Modifier names.** This mode prints the trade text of a modifier without its leading `#%`
or `#`, without a `to` after it, and with a capital first letter. `#% increased Armour`
prints as `Increased Armour`. A `#` in the middle stays: `Minions deal #% increased Damage`.
Before an `of`, or before `to` and a second value, the text stays complete: `#% of Damage
taken Recouped as Life`. Without its value it would speak of all damage. No two tracked modifiers may print the same name.

### Craft tab

The player buys magic jewels in bulk and crafts them. So a row answers one question: which
magic jewel do I buy? The PRD, *Craft tab*, owns the rule of a craft, a hit and the order.
The owner approved the layout as a mockup on 2027-01-01. The strings and the states below
are defaults of the coordinator.

```text
[Leaderboard | Craft | Jackpots]   [Single modifiers | Pairs]
Buy a magic jewel with these modifiers and craft it to four. …
Ruby is still being priced. Sapphire has no prices yet. They stand below this list.
 #  JEWEL TYPE  BUY WITH                 1.00 DIV OR MORE  10.00 DIV OR MORE  BEST THIRD MODIFIERS (DIV)   MAGIC JEWELS
 1  Emerald     Magnitude of Ailments …  50%               10%                Impale Magnitude  19.50      Search ↗
                Damaging Ailments deal …                                      …
Ruby
319 of 858 Ruby triples have a price so far. These chances can still rise.
 1  Ruby        …                        at least 31%      none yet           …                            Search ↗
Sapphire
Sapphire has no prices yet.
```

- **Pairs first.** The owner buys pairs most of the time. The switch keeps the order of the mockup, with `Single modifiers` first.
- **The first chance is the largest figure of the row**, because it makes the order.
- **A chance that is a minimum** (PRD INV-25) reads `at least N%`. The figure rounds down, so the words stay true. A missing price that cannot change the printed percent adds no words.
- **A whole percent is enough.** The odds are an assumption (GM-87), so a decimal would promise too much.
- **Type still being priced.** It never stands in the ranked list. It has its own heading, its count and its own ranks below that list. A half-priced type would otherwise look like a bad one. With one Jewel Type chosen, the heading and the count stay. A section with a row always stays. Without a row it stays only when a magic jewel that passes the filters can still get a chance of a hit from a missing price. That jewel can hold two chosen modifiers that stand together in no triple, because the craft adds two more. Its sentence then names the limit that no price reaches, and state 55 does not show above it.
- **The types that stand apart are named above the ranked list**, because the best row of such a type can be far below the first screen.
- **A chance that rests on rough prices has a mark.** A rough price counts as a hit, as a current one does. The rough mark stands beside a chance when the printed percent would be another one without the rough prices, for each of the two chances on its own. So a chance without a mark keeps the promise of the footer, `no mark = current price`. A rough price below the limit gives no mark, because it adds nothing to the chance.
- **The link of a single modifier finds only jewels with this modifier alone** (GM-90), because the chance is for such a jewel. The tab has no line about this, because the link and the chance agree. `Pairs` answers for a jewel with a second modifier.
- **Archetype chooses the magic jewels, not the hits.** It keeps a magic jewel when its modifiers stand together in an active triple of a chosen Archetype. It changes no chance, because the buyer can sell a hit of any build. A chance that counted only one build would be too low, and would hide good jewels. One line says this while an Archetype is chosen.
- **The modifier filter** keeps the magic jewels that hold every chosen modifier. It changes no chance either.
- **`Search ↗` costs one search.** Each open uses the player's own search allowance on the trade site (GM-88). So only a click opens it, and the page never loads it before.

### Stash search strip

The strip stands directly under the filters and above the view tabs, so it shows in every
view. Each button copies one finished search text. Words in this order; `[x]` is a button.

```text
Copy a stash search   Click a button, then paste into the search box of a stash tab that holds only jewels. Good follows the value set above. A triple is a set of three modifiers.
Jackpot  ≥ 10.00 div   [Ruby] [Emerald] [Sapphire]
Good     ≥ 1.00 div    [Ruby] [Emerald] [Sapphire]   Preparing…
Ruby and Sapphire are off: no prices yet.
Emerald Jackpot: finds all 32 triples with a price of 10.00 div or more. 3 more have no price. About 1 in 5 of the jewels that can light up has such a triple, so check each one.
Affix names from poe.re.
```

- The value of `Good` is the value of `Items worth ≥`. The value of `Jackpot` is fixed (OQ-55).
- The Jewel Type, Archetype and modifier filters change nothing in the strip (OQ-57).
- The strip speaks of the stash. The same texts work in a merchant tab and in the inventory (GM-84). The hint asks
  for a tab that holds only jewels (GM-85). It stays on screen, because the player needs it after the copy.
- The buttons of both rows line up. A button keeps its width when it reads `Copied`.
- A button that is on has a solid outline. A button that is off has a dashed one in the faint line colour.
- The coverage line keeps one height for every button and is at least two lines high, so a hover does not move the page.
- While a new value is prepared, the coverage and the reason lines of `Good` keep their place, unseen. The page moves only when the new answer has other lines.
- When no button can work, the strip has no coverage line, so it does not ask for a click.
- All parts wrap in a narrow window.

The owner confirmed the strip on the live page on 2027-01-01: its words, state 65, interaction 16, the dashed
outline and the journey UJ-17. The note at the top of *Rare Jewels mode* does not apply to them.

### Strings

| Place | String |
|---|---|
| Mode switch | `Crafting Bases` · `Rare Jewels` · accessibility label, not on screen: `Mode` |
| Frozen label, in the league row of Crafting Bases (state 51) | `Frozen prices · <league of the old prices> · <date of the newest one>`, in place of the league |
| Frozen statement, above the list of Crafting Bases (state 51) | `No prices from <active league> yet. These are the last prices from <league of the old prices>.` |
| Jewel Type filter | `All` · `Ruby` · `Emerald` · `Sapphire` |
| Archetype filter | `Archetype` · `any` when none is chosen, else `Archetype (N)` and the names |
| Modifier filter | `Modifiers` · `any` when none is chosen, else `Modifiers (N)` and the names |
| Search in the modifier list | `Find` · with no result: `No modifier has these words.` |
| Clear a filter, in its open list | `clear choices` |
| Threshold | `Items worth ≥` · `N.NN div` |
| Craft switch | `Single modifiers` · `Pairs` · accessibility label, not on screen: `Magic jewels with` |
| Craft introduction, above the list | `Buy a magic jewel with these modifiers and craft it to four. The percent is the chance that it then holds three modifiers at this price or more. It assumes that every modifier is equally likely, and it counts only sets of three with a known price, so the real chance can be higher. Prices are asking prices, not sales.` |
| Craft, above the ranked list, while a type stands apart | `Ruby and Sapphire are still being priced. They stand below this list.` · one type: `Ruby is still being priced. It stands below this list.` · with a type that has no price: `Ruby is still being priced. Sapphire has no prices yet. They stand below this list.` |
| Craft, while an Archetype is chosen | `This list shows jewels that fit the chosen Archetype. The chance also counts valuable jewels of other Archetypes, because you can sell those too.` |
| Craft column headings | `Jewel Type` · `Buy with` · `N.NN div or more` · `N.NN div or more` · `Best third modifiers (div)`, or `Best pairs to add (div)` for single modifiers · `Magic jewels` |
| Craft chance | `N%` · `< 1%` · `0%`, when no hit is known and less than half a percent is open · `100%` only when each finished jewel is a hit, else `99%` at most |
| Craft chance that is a minimum | `at least N%` · under 1%: `above 0%` · no hit so far: `none yet` |
| Mark tooltip of a Craft chance | `rough · old or thin prices raise this chance. Without them it is <chance>` |
| Craft, type still being priced, under its heading | `N of M <Type> triples have a price so far. These chances can still rise.` · without a row: `N of M <Type> triples have a price so far. No price so far reaches N.NN div for this choice.` |
| Craft, type without a price, under its heading | `<Type> has no prices yet.` |
| Craft, row without best third modifiers | Each known hit of such a row leaves out a modifier that the player buys. Pairs: `No known third modifier reaches this price. It takes two more.` · single modifiers: `No known pair reaches this price. It takes three more.` · both, while a triple with the magic jewel has no price: `None known yet. Some prices are missing.` |
| Craft link | `Search ↗` · accessibility label, not on screen: `Open the trade search for magic <Type> jewels with <modifiers>` |
| Statement, state 71 | `Calculating the chances…` |
| Statement, state 72 | `The chances are not available. Reload the page to try again.` |
| Statement, state 75 | `No magic jewel can hold both of these modifiers. It has one prefix and one suffix, and some modifiers exclude each other.` |
| Statement, state 76 | `This list shows one modifier at a time. For both modifiers, choose Pairs.` |
| Jackpot row | `score N.NN div` · `coherence 0.NN` · `inferred 4/4` or `inferred 3/4` |
| Jackpot mark tooltip, when a priced triple is rough | `rough · N of 4 prices are old or thin`, and `N of 3` on a `3/4` row |
| Scarce row, under its figures | `score leaves out the unlisted triple · can be much too high` |
| Jackpot statement | `Inferred from the prices of its triples. One listed jewel with all four modifiers can set several of them.` |
| Scarce rows control | `Show sets with one unlisted triple` |
| Lift, on an open row | `lift N.NN` · below 0.5: `lift 0.NN · typical price less than half with this modifier` · on a `3/4` row: `no lift: one triple has no listing` |
| Hover words of `lift N.NN` | `The typical price of the three triples with this modifier, divided by the price of the triple that leaves it out. Typical means the geometric mean.` |
| Hover words of `coherence 0.NN` | `The lowest triple price divided by the highest. The closer to 1, the more the prices agree.` |
| Count of scarce sets, while their control is on | `N sets with one unlisted triple follow the M full sets.` · one scarce: `1 set with one unlisted triple follows the M full sets.` · one full: `N sets with one unlisted triple follow the 1 full set.` · no scarce: `No set with one unlisted triple follows the M full sets.` · no full: `N sets with one unlisted triple, and no full set.` |
| No-price group | `+ N without a price` |
| Meaning of a price, in the footer | `The price of a triple is for a jewel with at least its three modifiers. The jewel can have a fourth.` |
| Accessibility label of ↗ on a triple | `Open the trade search for <Jewel Type> jewels with at least <modifiers>` |
| Statement, state 52 | `No rare-jewel prices are published yet.` |
| Statement, state 53 | `No triple has a price from <league> yet.` |
| Statement, state 54 | `N of M triples have a price from <league> so far.` |
| Statement, state 55 | `Nothing matches these filters at N.NN div.` |
| Statement, state 61 | `A magic jewel holds at most two modifiers. For three, see the Leaderboard.` |
| Statement, state 62 | Leaderboard, with four: `The Leaderboard prices three modifiers at a time. For four, see Jackpots.` · Craft, with four: `A magic jewel holds at most two modifiers. For four, see Jackpots.` · both, with more: `No jewel can have all of these modifiers.` |
| Statement, state 63 | `N of M triples have a price from <league> so far. No set has four usable prices yet.` |
| Statement, state 64 | `Shows the sets that hold all N chosen modifiers. A set has two prefixes and two suffixes.` |
| Mode failure, state 57 | `Rare Jewels cannot be shown. Reload the page, or use Crafting Bases.` · action `Reload` |

A slot split prints as `2 prefixes, 1 suffix` or `1 prefix, 2 suffixes`.

**Strings of the stash search.** `<Search>` is `Jackpot` or `Good`. `<Types>` is
`Ruby and Sapphire` or `Ruby, Emerald and Sapphire`. `X.XX` is the value of the row, and `Y.YY` a price.

| Place | String |
|---|---|
| Title | `Copy a stash search` |
| Hint | `Click a button, then paste into the search box of a stash tab that holds only jewels. Good follows the value set above. A triple is a set of three modifiers.` |
| Value of a row | `≥ X.XX div` |
| Button after a copy, for 2 s | `Copied` |
| Accessibility label of a button | `Copy the jackpot search for <Type>` · `Copy the search for good <Type> jewels` · none while the button reads `Copied` |
| Text not ready, once at the end of its row | `Preparing…` |
| Coverage line, no button in use and one can work | `Point at a button to see what its search finds.` |
| Coverage, all found | `<Type> <Search>: finds all N triples with a price of X.XX div or more.` · one: `<Type> <Search>: finds the one triple with a price of X.XX div or more.` |
| Coverage, some left out | `<Type> <Search>: finds N of M triples with a price of X.XX div or more. The highest price it misses is Y.YY div.` |
| Then, triples without a price | `N more have no price.` · one: `1 more has no price.` |
| Then, accuracy | `About 1 in N of the jewels that can light up has such a triple, so check each one.` · N is 1: `Most of the jewels that can light up have such a triple, but check each one.` |
| Then, `Good` only | `A jewel that stays dark can still be valuable.` |
| Off, no price | `<Type> is off: no prices yet.` · more than one: `<Types> are off: no prices yet.` |
| Off, nothing at the value, one line for each button | `<Type> <Search> is off: no triple has a price of X.XX div or more.` Then, when some have none: `N <Type> triples have no price yet.` · one: `1 <Type> triple has no price yet.` |
| Off, no text | `<Type> <Search>: no search text works for these prices.` |
| Jackpot with a gap | `<Type> Jackpot misses N triples. The highest price among them is Y.YY div.` · one: `<Type> Jackpot misses 1 triple, with a price of Y.YY div.` |
| Copy refused | `Copy failed. The text below is selected: press Ctrl+C.` |
| Searches not available, state 70 | `Stash searches are not available. Reload the page to try again.` |
| Credit | `Affix names from poe.re.` |

### States

The numbers continue *State Patterns*.

| # | State | Where | Treatment |
|---|---|---|---|
| 51 | Prices of the previous league, no price from the active league yet | Crafting Bases | The frozen label takes the place of the league. The frozen statement shows in `{components.list-statement}`. It names the active league as `data/config.json` spells it, so the player also sees a mistyped name (FR-32). It stands above the statement of state 25, 35 or 50 and replaces none of them. Prices, order and links stay those of the previous league. One link can go before its price does: after a search of the active league that gave no price, the stored search is no longer of the league on the label, so the line keeps its old price and has no ↗. Age marks still apply, so a price of 3 days or older reads `rough`. The first price of the active league ends this state for the whole page: the league name returns, the frozen statement goes, only prices of that league rank, and each entry with only an old price reads as not yet synced (FR-31, AD-19) |
| 52 | No rare-jewels data published | Rare Jewels | The tracked list or the prices are absent. The statement shows, and no list |
| 53 | League reset | Rare Jewels | No active triple has a price in the active league. The statement shows, and the no-price group holds every triple |
| 54 | First pass not finished | Rare Jewels | Some triples have a price, and others have no search in the active league yet. The rows that exist rank as usual. The statement gives the count. Craft gives the count of each type in its own section instead (state 73) |
| 55 | Filters match nothing | Any view | The statement shows. The filters stay as they are |
| 56 | A file refused or not received | Rare Jewels | The failure screen of states 26 and 28, under the mode switch, with its retry |
| 57 | The mode's code did not load, or failed while it drew the page | Rare Jewels | The mode-failure string and its action, under the mode switch |
| 58 | Retired on 2027-01-01 with the synergy summary | | |
| 59 | Lift below 0.5 | Jackpots, open row | The words of the lift string, in `{colors.trust-rough}`. A lift from 0.5 up to 1 shows with no words |
| 60 | Scarce row | Jackpots | It follows the full rows. The closed and the open row show the scarce string. The mark comes from the three priced triples. The fourth triple prints `no listings`, never a figure |
| 61 | Three modifiers chosen | Craft | The statement shows in place of state 55, and no list. State 53 goes before it. The choices stay as they are |
| 62 | More than three modifiers chosen | Leaderboard and Craft | As state 61, with its own statement. Jackpots hold sets of four, so there state 64 shows |
| 63 | First pass, and no set has enough prices | Jackpots | Some triples have no search in the active league yet, and no set makes a row even with no filter. The statement shows in place of state 55, and no list. State 53 goes before it |
| 64 | Three or more modifiers chosen | Jackpots | The statement shows on its own line, with or without a row. It says what the filter does, so it also explains the empty list of five choices, or of three prefixes |
| 65 | Stash search ready | Strip | The button is on. With the pointer or the focus on it, it gives the coverage line. The last one clicked gives it only while the page still offers exactly the text that the click copied |
| 66 | No price, nothing at the value, or no text | Strip | The button is off. The reason shows as a line at all times, not only on hover. It is not an error |
| 67 | Text not ready | Strip | The button is off, and `Preparing…` ends its row. After a change of `Items worth ≥` this holds for the three `Good` buttons until the new texts arrive, and the old text is never offered. `Jackpot` stays on |
| 68 | A Jackpot search leaves a triple out | Strip | The gap line shows at all times, before the copy too |
| 69 | Copy refused, or no clipboard | Strip | The text shows in a read-only field, selected. The field goes after a good copy, or when the page no longer offers that text |
| 70 | The code or the jewel pool of the searches did not load, or a build failed | Strip | One line replaces the strip. The views work |
| 71 | First chances not ready | Craft | The statement shows in place of the list. After a change of `Items worth ≥` the last list stays, with the limit of that list in its heading, until the new one arrives |
| 72 | The code or the jewel pool of the chances did not load, or the calculation failed | Craft | The statement shows in place of the list. The other views work |
| 73 | Jewel Type still being priced | Craft | The type has its own section below the ranked list, with its count and its own ranks. The section ends when enough triples have an answer (PRD PA-15) |
| 74 | Jewel Type without a price | Craft | The heading and the sentence show, and no list. State 53 replaces this when no type has a price |
| 75 | Two chosen modifiers that no magic jewel can hold | Craft, both lists | The statement shows in place of states 55 and 76. This holds for two prefixes, for two suffixes, for a pair that excludes each other, and for modifiers of two Jewel Types |
| 76 | Two modifiers chosen that one magic jewel can hold | Craft, `Single modifiers` | The statement shows in place of state 55, when the chances are there. So `Pairs` never answers with state 75 |

### Interactions

The numbers continue *Interaction Primitives*.

11. **Switch the mode.** A click on the inactive segment changes the page and its
    address. It adds no step to the browser's Back.
12. **Filter.** Each change applies at once to the active view. Archetypes match any,
    and modifiers match all. The Payout Threshold works as in Interaction 1, but its range is
    `0` to `2` Divine. The modifier list has one text field above it. It looks in
    the printed names and in the trade texts, and it keeps each modifier that holds all the
    typed words or parts of words, in any order and in any case. It ignores a typed word with
    no letter, such as `12%`. It hides names and changes no choice. It is empty again each
    time the list opens. `clear choices` stands beside the field while the filter has a
    choice. It also removes the choices that the search hides.
13. **Change the view or the switch.** The tabs and the switch of the Craft tab are reading
    state. They start at `Leaderboard` and `Pairs`.
14. **Show scarce rows.** Off at first, on each load. While it is on and the list has a
    row, one line directly above the list counts the scarce and the full sets that match the
    filters. The scarce rows can start far below the first 20 rows.
15. **Read what `lift` and `coherence` mean.** `[ASSUMPTION]` Each figure has the dotted
    underline and the help cursor. On hover its words open above it, as the odds of an
    expansion line do. A row still opens on a click there. No keyboard path exists, as for
    each tooltip of the page (Accessibility Floor).
16. **Copy a stash search.** A click copies the finished text, with no other step. Tab moves
    through the buttons that are on, in reading order, and Enter or Space copies. The button
    reads `Copied` for 2 s. After a second copy only the last button reads it. After a copy the
    coverage line speaks of the copied button, until the pointer or the focus moves to another
    one. Else it speaks of the button with the pointer, else with the focus, else of the last one
    copied. It speaks of a copied button only while the page still offers exactly that text.
17. **Open the trade search for a magic jewel.** `Search ↗` opens a new tab with a search for
    uncorrupted magic jewels of that type with the modifiers of the row. Tab moves through the
    links in reading order, and Enter opens one.

**What survives a reload:** the mode, through the address, and this mode's own Payout
Threshold. Every other control starts over. The two modes never share a threshold.

### Flows

- **UJ-11, UJ-12, UJ-13:** pick a Jewel Type, open the tab, read the first rows, open one
  row or its ↗. **Failure path:** state 54, 55 or 63 says why the list is
  short, and state 64 what the choice of modifiers asks for.
- **UJ-12, UJ-18 in the Craft tab:** the player opens the tab, sets `Items worth ≥`, reads the
  first pairs, and opens `Search ↗` on one. The player buys many of these jewels, crafts each one
  to four modifiers and checks the batch as in UJ-17. **Failure path:** the type is still being
  priced (state 73), so its chances read `at least` and stand below the ranked list.
- **UJ-16:** after a league change, the mode shows state 53, then state 54. Crafting Bases
  shows state 51 until its first price of the new league arrives. **Failure path:** the
  league setting is still old, and the league in the header is the signal.
- **UJ-17:** the player puts a batch of jewels into a stash tab that holds only jewels, clicks
  Jackpot for the Jewel Type and pastes the text into the search box of the stash. Then the
  player does the same with Good, and checks each jewel that lights up against the
  Leaderboard. **Failure path:** the button is off and its line says why (state 66), or the
  copy is refused and the text shows selected (state 69).

## Coverage Self-Check

- **Flow coverage: complete.** All seven PRD journeys (UJ-1 to UJ-7) have a Key Flow
  with numbered steps, a climax beat and a failure path. UJ-5's
  partial support and UJ-6's labelled old prices are stated as such. The
  protagonist is "the player" by override.
- **Rare Jewels coverage: provisional.** States 51–76, interactions 11–17 and the
  journeys UJ-11 to UJ-13 and UJ-16 to UJ-18 live in *Rare Jewels mode*. UJ-14 and UJ-15 have no
  screen.
- **State coverage of Crafting Bases: 52 numbered rows, 50 live.** States 1–50 plus 12a and 15a.
  States 19 and 36 are retired. States 42 and 43 cover one published recipe
  and none. States 44–47 cover the filter modal. State 48 covers a switch of the
  Crafting Item Level, state 49 a not-counted line, and state 50 a unit with no
  row.
- **Component coverage.** Every component in DESIGN.md's token sheet has a row in
  the Component Patterns index under the same name: mode-switch, header-bar, recipe-toggle,
  level-toggle, threshold-control, filter-button, filter-modal, sync-button, sync-report-panel, list-statement, column-header,
  ev-tooltip, ranked-row, trust-mark, estimate-mark, mark-tooltip, odds-tooltip, chase-cell,
  expansion-panel, expansion-line, show-more, trade-link, unrankable-appendix,
  footer-legend and failure-screen.
- **Token references.** Every brace reference in this document resolves to a token
  that DESIGN.md declares. Copy placeholders use angle brackets (Copy Deck). A
  retired token name is written without braces.
- **Open items:** Foundation.
