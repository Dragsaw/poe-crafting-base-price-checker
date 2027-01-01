---
title: "Stash search — proposed text for EXPERIENCE.md"
status: draft
created: "2027-01-01"
---

# Stash search: proposed text for EXPERIENCE.md

The PRD owns the two values (OQ-55, OQ-56). Story 6.2 puts this text into `EXPERIENCE.md`, *Rare Jewels mode*, after the owner confirms it. Until then `EXPERIENCE.md` does not change, because tests pin its revision.

## Region

One strip stands directly under the filters and above the view tabs. It shows in all three views, so no click on a tab is needed.

```text
Copy a stash search
Jackpot  ≥ 10.00 div  [ Ruby ]  [ Emerald ]  [ Sapphire ]
Good     ≥ 1.00 div   [ Ruby ]  [ Emerald ]  [ Sapphire ]
Emerald jackpot: finds all 21 triples. 193 have no price yet. About 1 in 7 marked kinds is worth it, so check each one.
```

- One click on a button copies its text. No filter has to change first.
- All six buttons always show. The Jewel Type, Archetype and modifier filters do not change them or their texts (OQ-57).
- The value of `Good` is the value of `Items worth ≥`. The value of `Jackpot` is fixed.
- The strip speaks of the stash only. The owner has not tested a merchant tab or the inventory (GM-84).
- The player needs a tab that holds only jewels. The first line says so, because an Emerald Ring can light up too (GM-85).
- The last line speaks of the button that has the pointer or the focus, or else of the last one copied. Before that it reads: `Copy one, then paste it into the search box of a stash tab with only jewels.`

## Strings

| Place | String |
| --- | --- |
| Title | `Copy a stash search` |
| Button after a copy, for 2 s | `Copied` |
| Accessibility label of a button | `Copy the jackpot search for Emerald` · `Copy the search for good Emerald jewels` |
| Hint, before the first copy | `Copy one, then paste it into the search box of a stash tab with only jewels.` |
| Coverage, all found | `<Type> <search>: finds all N triples.` |
| Coverage, some left out | `<Type> <search>: finds N of M triples. The dearest one left out is worth N.NN div.` |
| Triples without a price | `N have no price yet.` |
| Accuracy | `About 1 in N marked kinds is worth it, so check each one.` |
| Good search, always | `No mark does not mean worthless.` |
| No triple at this value | `No <Type> triple has a price of N.NN div or more.` |
| No text holds a triple, or none is accurate enough | `No useful search text for these <Type> triples.` |
| No price at all | `No <Type> price yet.` |
| Text not ready | `Preparing…` |
| Copy refused by the browser | `Copy failed. Select the text and copy it.` with the text in a field |
| Credit, when the page holds the affix names | `Affix names from poe.re.` |
| Jewel pool file missing | `Stash searches are not available: a data file did not load.` |

## States

| State | Trigger | Treatment |
| --- | --- | --- |
| 65 | Text ready | The button is active |
| 66 | No triple at this value, no price, or no text that fits | The button is off. Its reason shows under the strip, not only on hover |
| 67 | Text not ready | The button is off with `Preparing…`. The old text is never copied after a change of `Items worth ≥` |
| 68 | Jackpot search leaves a triple out | The coverage line starts with `⚠` and the count, before the copy |
| 69 | Copy refused | The text shows in a field, selected |
| 70 | Jewel pool file missing | One line replaces the strip. The views stay |

## Interaction 16

Tab moves through the six buttons in reading order. Enter or Space copies. A screen reader hears `Copied` and the coverage line.
