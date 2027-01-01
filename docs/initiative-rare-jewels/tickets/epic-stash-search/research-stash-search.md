# Stash search: method and numbers

Facts about the search box are `GM-74` to `GM-84` in `docs/domain/game-mechanics.md`. This note holds only the method and the numbers. The model was a throwaway script and is not in the repository.

## Method

- Prices: the published data of 2027-01-01, 06:59 UTC. It has 719 priced triples, all of them Emerald. 114 are worth at least 1 Divine and 25 at least 5 Divine. 443 active Emerald triples have no price.
- **Ruby and Sapphire have no price yet. Every number marked INVENTED uses prices that the script made up**, with a spread like the one of Emerald. They show whether the design fits. They do not show what a real search finds.
- Jewels: every set of two prefixes and two suffixes that can exist (GM-15, GM-16). Emerald has 480,247 kinds, Sapphire 180,939 and Ruby 111,504. Impossible sets do not count as wrong.
- A kind counts as right when one of its triples has a price at or above the limit. A jewel with only three modifiers is found in the same way.
- "Right" is a share of kinds, not of jewels in a real stash. No source gives spawn weights (GM-66).

## Result for the recommended design

| Search | Prices | Limit | Length | Triples found | Ten dearest found | Right | Wrong kinds: low price / no price yet / not on the list | Share of all kinds that light up |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Jackpot, Emerald | real | 5 | 191 | 25 of 25 | 10 | 17% | 1,138 / 399 / 2,432 | 1.00% |
| Jackpot, Ruby | INVENTED | 5 | 195 | 12 of 12 | 10 | 39% | 194 / 0 / 288 | 0.71% |
| Jackpot, Sapphire | INVENTED | 5 | 41 | 4 of 4 | 4 of 4 | 14% | 172 / 0 / 562 | 0.47% |
| Good, Emerald | real | 1 | 195 | 76 of 114 | 9 | 35% | 1,152 / 478 / 3,018 | 1.49% |
| Good, Emerald | real | 0.25 | 198 | 136 of 224 | 9 | 35% | 953 / 597 / 6,751 | 2.64% |
| Good, Ruby | INVENTED | 1 | 142 | 17 of 46 | 7 | 34% | 664 / 0 / 214 | 1.19% |
| Good, Sapphire | INVENTED | 1 | 247 | 9 of 24 | 5 | 34% | 162 / 0 / 373 | 0.45% |

The Jackpot search for Emerald also marks all 4 sets with a Jackpot Score of at least 2, and 16 of the 17 with at least 1. Only sets with four real prices count here.

All texts have at most ten groups. The accuracy and the count of the Good search depend on the time that the builder gets (`AD-53`, *Budget*). That the Jackpot search finds all triples does not.

## Choice of accuracy for the Good search (Emerald, real prices, limit 1)

| Goal | Length | Triples found | Kinds found | Dearest one left out |
| --- | --- | --- | --- | --- |
| 1 in 2 right | 174 | 46 of 114 | 40% | 26.5 Divine |
| **1 in 3 right** | 195 | 76 of 114 | 66% | 20.0 Divine |
| 1 in 5 right | 249 | 87 of 114 | 76% | 16.5 Divine |

The Jackpot search finds all three of these dearest triples.

## Other designs

- **One text for all three types** (INVENTED prices for Ruby and Sapphire, goal 1 in 3). At 1 Divine: 235 characters, 40% of the valuable kinds found, and Sapphire only 25 of 696. At 5 Divine: 229 characters, 52%, and Sapphire 0 of 122. This run used an earlier rule for pieces, which was slightly looser.
- **A list of good prefixes and a list of good suffixes** (Emerald, real, 1 Divine). 48 characters find 41% at 46% right. 73 characters find 68% at 12% right.
- **One exact group for each triple.** All marked kinds are right, but only 3% to 11% of the valuable kinds fit.
- **Two texts for one type** (Emerald, real). At 1 Divine, two texts find 80% of the kinds. This costs a second paste, so it waits.

## Type word

`^emerald$` costs 10 characters with its space, `^sapphire$` 11 and `^ruby$` 7. The plain word costs 2 fewer. It also matches an Emerald Ring, a `Time-Lost Emerald`, and a modifier text that names the type. The exact line also leaves out magic jewels, which cannot hold a triple.

## Example texts (real prices of 2027-01-01)

Jackpot, Emerald, 5 Divine, 191 characters:

```text
^emerald$ "ts d|d mo|e of a" "ts d|y rate$|d bo|to i|ou c" "nt s|infli" "d mo|to i|e of a|ts o|th h" "ts d|d mo|to i|d im" "al d|d co|e of a|th h|to p" "d mo|to i|de o" "ts d|d co|ts y|bonus"
```

Good, Emerald, 0.25 Divine (the value that the page starts with), 198 characters:

```text
^emerald$ "d mo|ts d|th h|e of a" "ent s|ts d|k da|d im|y rate$|ck y" "d mo|enemi|ts y" "e of a|th h|d co|ts d|to m|d bo" "d mo|al d|enemi|d im" "d mo|th h|e of a|ts o" "d mo|ng a|d at|e of a|recov"
```

Good, Emerald, 1 Divine, 195 characters:

```text
^emerald$ "d mo|ts d|k da|e of a" "d mo|al d|d im|to i|ck s" "d mo|k da|infli" "e of a|th h|d co|ts d|to p" "e of a|d mo|to i|th h|d cr" "d mo|ts d|d im|k da|th s" "e of a|th h|y rate$|ts d|d bo"
```

A second check, apart from the model, ran the Jackpot text and the Good text at 1 Divine on rebuilt item texts. It found 25 of 25 and 76 of 114 triples, and no Ruby with the same modifiers.

## Limits of the result

- "Finds every jackpot triple" is proven on rebuilt item texts only. The wording comes from the trade catalogue. The repository has one real copied jewel, with one modifier. The claim also needs GM-81 and GM-82, which the in-game test decides.
- A random name of a rare jewel can hold a piece by chance and light up (poe2.re issue 214). No list of these names is in the repository.
- The affix names came from a public data set of patch 1.0.1. One Emerald modifier has no name there. A name can only add a wrong mark. It cannot hide a jewel.
- One listed jewel can set the price of several triples (PRD PA-12). A single wrong asking price can therefore put a triple into the Jackpot search.
- The task named about 900 jackpot sets. The data does not show that number: 3,628 sets have four active triples, and 428 of them have four prices.
