# Stash search: method and numbers

Facts about the search box are `GM-74` to `GM-85` in `docs/domain/game-mechanics.md`. This note holds only the method and the numbers. The numbers of *Result* come from the code of story 6.1. The sections after it compare designs. They come from a throwaway script with an older rule for pieces, a jackpot limit of 5 Divine and a goal of 1 in 3.

## Method

- Prices: the committed data of 2027-01-01, 10:59 UTC. It has 969 priced triples, all of them Emerald, and 193 active Emerald triples have no price. The comparison of designs used the data of 06:59 UTC, with 719 prices.
- **Ruby and Sapphire have no price yet. Every number marked INVENTED uses prices that the script made up**, with a spread like the one of Emerald. They show whether the design fits. They do not show what a real search finds.
- Jewels: every set of two prefixes and two suffixes that can exist (GM-15, GM-16). Emerald has 480,247 kinds, Sapphire 180,939 and Ruby 111,504. Impossible sets do not count as wrong.
- A kind counts as right when one of its triples has a price at or above the limit. A jewel with only three modifiers is found in the same way.
- "Right" is a share of kinds, not of jewels in a real stash. No source gives spawn weights (GM-66).

## Result

The owner chose 10 Divine for the Jackpot search and about 1 in 5 for the Good search (OQ-55, OQ-56). Real Emerald prices:

| Search | Prices of | Limit | Length | Triples found | Right | Dearest one left out |
| --- | --- | --- | --- | --- | --- | --- |
| Jackpot | 10:59 | 10 | 170 | 21 of 21 | 15% | none |
| Good | 10:59 | 1 | 234 | 128 of 144 | 21% | 1.8 Divine |
| Good | 10:59 | 0.25 | 248 | 232 of 280 | 20% | 2.5 Divine |
| Jackpot | 06:59 | 10 | 185 | 14 of 14 | 39% | none |
| Good | 06:59 | 1 | 230 | 104 of 114 | 21% | 1.0 Divine |
| Good | 06:59 | 0.25 | 242 | 201 of 224 | 20% | 1.0 Divine |

The throwaway script had found 87 of 114 at 1 Divine for the same share.

Ruby and Sapphire have no price, so they have no text. The next table uses INVENTED prices for every triple of the type. They follow no modifier: each triple gets its own random price. That is harder than a real market, where a good modifier raises many triples at once.

| Type, INVENTED prices | Jackpot found, length, right | Good at 1 Divine | Good at 0.25 Divine |
| --- | --- | --- | --- |
| Ruby | 17 of 17, 242, 7% | 24 of 87 | 113 of 230 |
| Emerald | 20 of 20, 248, 6% | 18 of 112 | 129 of 322 |
| Sapphire | 17 of 17, 242, 6% | 32 of 94 | 76 of 259 |

## Choice of accuracy for the Good search (throwaway script, Emerald, real prices, limit 1)

| Goal | Length | Triples found | Kinds found | Dearest one left out |
| --- | --- | --- | --- | --- |
| 1 in 2 right | 174 | 46 of 114 | 40% | 26.5 Divine |
| 1 in 3 right | 195 | 76 of 114 | 66% | 20.0 Divine |
| **1 in 5 right** (chosen) | 249 | 87 of 114 | 76% | 16.5 Divine |

## Other designs

- **One text for all three types** (INVENTED prices for Ruby and Sapphire, goal 1 in 3). At 1 Divine: 235 characters, 40% of the valuable kinds found, and Sapphire only 25 of 696. At 5 Divine: 229 characters, 52%, and Sapphire 0 of 122. This run used an earlier rule for pieces, which was slightly looser.
- **A list of good prefixes and a list of good suffixes** (Emerald, real, 1 Divine). 48 characters find 41% at 46% right. 73 characters find 68% at 12% right.
- **One exact group for each triple.** All marked kinds are right, but only 3% to 11% of the valuable kinds fit.
- **Two texts for one type** (Emerald, real). At 1 Divine, two texts find 80% of the kinds. This costs a second paste, so it waits.

## Type word

`emerald` costs 8 characters with its space, `sapphire` 9 and `ruby` 5. It also matches an Emerald Ring (GM-85). The tab holds only jewels, so this does no harm.

## Example texts (real prices, 2027-01-01, 10:59 UTC)

Jackpot, Emerald, 10 Divine:

```text
emerald "ts d|d mo|es o" "ts d|e of a|ck y|d un" "d mo|d im|al h|f poi|o in" "ts d|y rate$|d im|d bo" "ts d|y rate$|es o|d bo" "ts d|d mo|e of a" "ts d|y rate$|d im|d un"
```

Good, Emerald, 1 Divine:

```text
emerald "ts d|d mo|s yo|d un|o ma" "ts d|d mo|o in|d im|f poi|tal d|d un" "ts d|y rate$|s yo|d bo|k da|a ta|e bo|o ma|d un|ck s" "d mo|d im|al h|o in|f poi|e bo|s yo|o ma|ck s" "ts d|d mo|e of a|ck y|k da|g sk" "d mo|e of a|ck s|al d"
```

## Limits of the result

- "Finds every jackpot triple" is proven on rebuilt item texts only. The wording comes from the trade catalogue. The repository has one real copied jewel, with one modifier. A line that the game prints in another way, for example in the singular after a value of 1, could hide a jewel.
- A random name of a rare jewel can hold a piece by chance and light up (poe2.re issue 214). No list of these names is in the repository.
- The affix names come from the public data of poe.re, patch 1.0.1. A name can only add a wrong mark. It cannot hide a jewel.
- One listed jewel can set the price of several triples (PRD PA-12). A single wrong asking price can therefore put a triple into the Jackpot search.
- The task named about 900 jackpot sets. The data does not show that number: 3,628 sets have four active triples, and 428 of them have four prices.
