---
title: "Rare jewels price intelligence"
template: prd
version: 1.13.0
status: final
created: "2026-12-30"
updated: "2027-01-02"
sources:
  - docs/initiative-rare-jewels/forge-rare-jewels/forge-rare-jewels.md
  - docs/initiative-rare-jewels/seed/README.md
  - docs/domain/game-mechanics.md (GM-15, GM-16, GM-22, GM-23, GM-30, GM-35, GM-38, GM-39, GM-40, GM-65, GM-66, GM-67, GM-68, GM-69, GM-70, GM-73 to GM-85, GM-87)
  - docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md (§2.2, §3, FR-5, FR-10, FR-12, FR-23, FR-31, NFR-10)
  - PRODUCT.md
---

# PRD: Rare jewels price intelligence

## Table of Contents

- [Problem and users](#problem-and-users): what the player cannot see today, why now, and who is out
- [OKRs](#okrs): full-pass time, curated signal yield, lookup time, counter-metrics
- [Scope and non-goals](#scope-and-non-goals): in now, later, never, and what changes in the existing product
- [Invariants](#invariants): INV-1 to INV-25, rules that every epic inherits
- [Shared nouns and seams](#shared-nouns-and-seams): Jewel Type, Archetype, Jewel Triple and others, then the price and view rules with the jackpot formulas
- [Journeys](#journeys): UJ-11 to UJ-18
- [Capabilities Matrix](#capabilities-matrix): CAP-1 to CAP-8
- [Epic map](#epic-map): E01 to E07, first epic and least-sure epic
- [Deferred decisions and risks](#deferred-decisions-and-risks): OQ-49 and R-19 to R-28
- [Owner decisions](#owner-decisions): what the owner settled
- [Assumptions](#assumptions): PA-1 to PA-15, defaults that the owner can change

## Problem and users

**Readers and inputs.** This document is for the agents that design, slice and build Rare Jewels. Its inputs are the [forge](../forge-rare-jewels/forge-rare-jewels.md) and the [approved seed](../seed/README.md). The [architecture spine](../arch-spine-rare-jewels/arch-spine-rare-jewels.md) owns every mechanism. [game-mechanics.md](../../domain/game-mechanics.md) owns every game fact, cited here as `GM-n`.

**The problem.** The player collects hundreds of `Ruby`, `Emerald` and `Sapphire` jewels. Each jewel modifier has one tier (GM-66), and the orbs that finish a jewel cost little beside its sale price. Market knowledge is therefore the limit, not the cost of a craft. The player cannot answer three questions quickly:

1. Which sets of three modifiers on a rare jewel sell above the player's Payout Threshold?
2. Which magic jewels are worth buying, because a craft often ends in a valuable set of three?
3. Which four-modifier jewels combine modifiers that all hold value together, with no dead fourth modifier?

Checks by hand on the trade site are slow. A scan of expensive listings fails, because irrational asking prices fill the top of the market. A blind product of all modifiers fails too, because most of its combinations fit no build. Each league reset erases what the player learned (GM-38).

**What this is.** Rare Jewels is a second mode of the existing web page. It shows prices for a curated list of sets of three modifiers. From those prices it derives three views: the 3-Mod Leaderboard, the Craft tab and the 4-Mod Jackpot view.

**Why now.** The owner freezes the crafting-base data at patch 1.0. The one sync host is then free to price jewels.

**Who it serves.** The owner alone, who is the player, the curator and the operator (price checker PRD §2.2).

**Non-users.** Other players, and a player who wants a verdict on one jewel in hand. The stash search (CAP-7) marks jewels to look at. It gives no price and no verdict for one jewel.

## OKRs

The curated list holds 2,982 active Jewel Triples. Every band below uses that count. The bands are PA-1.

**Objective 1: replace memorised jewel prices with current market prices.**

| Id | Measure | Today | Passable | Good | Excellent | How measured, when read | Epics |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **OKR-1 — Full-pass time** | Hours to price every active Jewel Triple once | none | 72 h | 36 h | 18 h | From the published price times, over the first full live pass and after each league reset | E01, E02, E03 |
| **OKR-2 — Curated signal yield** | Share of active Jewel Triples with at least one listing that holds their three modifiers | none | 50% | 70% | 85% | From the published prices, after the first full live pass and after each curation pass | E02, E03 |

The search allowance sets the OKR-1 band. The rates are modelled, not measured.

| Search allowance | Modelled rate | Modelled time for 2,982 triples | Band |
| --- | --- | --- | --- |
| 300 searches per 6 h, with no session cookie | 32.3 per hour | 92.3 h | Below Passable |
| 600 searches per 6 h, with the session cookie | 64.8 per hour | 46.0 h | Passable |
| 1,200 searches per 6 h, with the session cookie | 129.8 per hour | 23.0 h | Good |

Passable is the release gate, and it now needs the session cookie. It equals the age at which a price becomes unreliable (price checker FR-12). The margin with the cookie is 26 h. OQ-49 decides whether Good is in reach. No allowance in this table reaches Excellent.

Both measures read the first full pass of the present search (INV-23). Results of the search before it do not count.

**Objective 2: turn those prices into a decision before a session.**

| Id | Measure | Today | Passable | Good | Excellent | How measured, when read | Epics |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **OKR-3 — Pre-session lookup time** | Time to find the best triples, magic jewels to buy and jackpots for one Jewel Type | minutes of manual search | 60 s | 30 s | 15 s | The owner's timed check, in the first week of E05 use | E04, E05, E07 |

OKR-4 is retired. INV-13 and INV-15 state its rule. The id is never reused.

**Counter-metrics.**

- **CM-1 — Rate-limit penalties.** The faster pace must not cause penalties. Target: no penalty in 24 h of normal sync. It keeps OKR-1 honest.
- **CM-2 — False confidence in jackpots.** The player prices a four-modifier jewel from an inferred row and is wrong. The owner reviews such cases at each curation pass (UJ-14). It keeps OKR-3 honest.

## Scope and non-goals

**In now.** E01 to E05 ship in the first release. E06 and E07 follow.

- Uncorrupted rare `Ruby`, `Emerald` and `Sapphire` jewels (GM-22, GM-66, GM-67).
- A hand-curated list of Jewel Triples. It covers the 24 archetypes of the Broad Meta preset and one Duelist archetype for Sand Disk and Banner modifiers.
- Live asking prices for jewels with at least the three modifiers of a triple, in Divine.
- The three views, and one page that holds both modes.
- A faster sync pace that stays inside the trade site's limits.
- One switch on the sync host that selects crafting bases or rare jewels.
- Two stash searches for each Jewel Type that the player copies with one click (E06).
- The chance that a magic jewel becomes a valuable rare jewel, for each magic jewel worth a look (E07).

**Later, and what brings each in.**

- **Advice on one rare jewel in hand.** A price or a verdict for a pasted jewel. When the stash search of E06 leaves too many jewels to check by hand.
- **The most to pay for a magic jewel.** The sync host looks up what the magic jewels of the Craft tab cost, and the tab shows the most that the player should pay. This is an idea of 2027-01-01, with no plan yet.
- **Price trends between snapshots.** When the owner wants week-over-week movement.

**Never.**

- **`Diamond` and `Time-Lost_*` jewels.** The owner excluded them.
- **A market scan to discover modifiers.** Irrational asking prices spoil the signal.
- **AI in the running product.** AI judgments happen only in offline curation (INV-17).
- **Measured odds of jewel modifiers.** The owner takes equal odds as good enough (GM-87).
- **Trade searches for four-modifier jewels.** They multiply the search budget.
- **A Pick-up Filter for rare jewels.** Rare jewels drop unidentified (GM-23, GM-30).

**What changes in the existing product.**

| What | Stays | Changes | Added | Must not change |
| --- | --- | --- | --- | --- |
| Crafting-base list and prices | yes, frozen for patch 1.0 | | | Any byte, while rare jewels sync (INV-13) |
| Crafting Bases view | yes | After a league change, it shows the old prices under their own label until the first new price (INV-22) | A mode switch above the page | Ranking, Pick-up Filter, Settings Line |
| Augment Advisor | yes | | | Everything. After a league change it gives a No-Verdict, as its own PRD states |
| Shared league, exchange rates, weights and trade catalogue | yes | | A second reader | Their format |
| Sync pace | yes | Faster (AD-45) | | The trade site's limits and pauses |
| Sync host | yes | One switch between two workloads (AD-46) | | One sync at a time |
| `PRODUCT.md` | yes | It names rare jewels as a separate initiative | | Its other statements |

## Invariants

Every epic inherits these rules. Ids are stable.

**Scope and curation.**

- **INV-1 — Three jewel types only:** The rare-jewels workload shall accept only `Ruby`, `Emerald` and `Sapphire` jewels.
- **INV-2 — Legal triples only:** The rare-jewels workload shall refuse a triple that breaks GM-15 or GM-16.
- **INV-3 — One price per triple:** The rare-jewels sync shall price each Jewel Triple at most once per pass.
- **INV-4 — Curated workload only:** The rare-jewels sync shall search only for triples on the curated list.

**Prices and trade limits.**

- **INV-5 — At least the three modifiers:** The rare-jewels sync shall price each triple from uncorrupted rare jewels that have at least its three modifiers.
- **INV-6 — Every currency, shown in Divine:** The rare-jewels sync shall accept listings in every currency (GM-65) and state each price in Divine.
- **INV-7 — Trade limits hold across a switch:** IF the trade site orders a pause, THEN each Sync Profile shall wait until that pause ends.
- **INV-8 — A missing price is never zero:** The rare-jewels views shall show the Price State of a triple that has no price, not a figure.

**Honest valuation.**

- **INV-9 — Derived on read:** The rare-jewels views shall derive every row from the published prices at read time.
- **INV-10 — Inferred is visible:** The 4-Mod Jackpot view shall mark every row as inferred, with its count of priced triples.
- **INV-11 — Equal odds, and the page says so:** The rare-jewels views shall use no spawn weight (GM-66). WHEN they show a chance, they shall say that it assumes equal odds (GM-87).
- **INV-25 — A chance without all prices is a minimum:** IF triples without a price could raise a chance to a higher whole percent, THEN the Craft tab shall show the chance as a minimum.
- **INV-12 — Active league only:** IF an observation belongs to another league, THEN the rare-jewels views shall leave it out (price checker FR-31).

**Coexistence.**

- **INV-13 — Frozen crafting-base snapshot:** WHILE the rare-jewels profile runs, the sync shall leave every crafting-base data file unchanged.
- **INV-14 — One sync at a time:** The two Sync Profiles shall share one lock.
- **INV-15 — Crafting Bases and Advisor untouched:** The initiative shall keep all Crafting Bases and Advisor behaviour, except where INV-22 applies.
- **INV-16 — No cost to Crafting Bases:** WHILE the player uses Crafting Bases, the page shall load no rare-jewels code and no rare-jewels data.

**Added rules.**

- **INV-17 — Offline AI only:** The curation tool shall be the only part that calls an AI model or holds its key.
- **INV-18 — Never colour alone:** The rare-jewels views shall state each mark and warning in visible text or shape (price checker NFR-10).
- **INV-19 — Pruned is out:** The rare-jewels sync and views shall leave out every pruned triple.
- **INV-20 — Tracked constituents only:** The 4-Mod Jackpot view shall show a row only when its four triples are active on the curated list.
- **INV-21 — Links open the active league:** IF the last search of a triple ran in another league, THEN the view shall offer no link.
- **INV-22 — Frozen prices carry their label:** WHILE Crafting Bases shows prices of a league that is not active, it shall label them as price checker FR-31 states.
- **INV-23 — Results of the present search only:** IF an earlier form of the search gave a price or an empty result, THEN the rare-jewels sync and views shall treat that triple as not searched yet.

- **INV-24 — A search never claims more than it covers:** WHEN the page offers a stash search, it shall state how many valuable triples the search finds, how many it leaves out, and that a marked jewel still needs a check.

## Shared nouns and seams

The nouns of price checker PRD §3 keep their meaning. This table adds the nouns of Rare Jewels.

| Noun | What it is | States | Record held by |
| --- | --- | --- | --- |
| **Jewel Type** | `Ruby`, `Emerald` or `Sapphire` | fixed | Curated list |
| **Archetype** | A named patch 1.0 build theme on one Jewel Type. It seeds modifier pools and labels triples. | fixed per curation | Curated list |
| **Jewel Triple** | Three modifiers on one Jewel Type: two prefixes and one suffix, or one prefix and two suffixes (GM-67) | active, pruned | Curated list. Its price is in the rare-jewels prices |
| **Magic Jewel** | What the player buys to craft: one modifier, or one prefix and one suffix, on one Jewel Type. It has a chance of a hit | derived | nobody, derived on read |
| **Inferred Jackpot** | Two prefixes and two suffixes, valued from four Jewel Triples | four priced, or scarce with three | nobody, derived on read |
| **Stash Search** | A text that the player pastes into the stash search box of the game. It marks the jewels of one Jewel Type that can hold a valuable triple. | Jackpot, Good | nobody, derived on read |
| **Sync Profile** | The workload that the sync host runs | crafting bases, rare jewels | Sync host setting |

```mermaid
erDiagram
  JewelType ||--o{ Archetype : "has"
  Archetype }o--o{ JewelTriple : "labels"
  JewelTriple }o--o{ MagicJewel : "can come from"
  JewelTriple }o--o{ InferredJackpot : "is one of four in"
```

**Seams.**

| System | What crosses | Owner of the other side |
| --- | --- | --- |
| Path of Exile 2 trade site | Searches and listings for curated triples | Grinding Gear Games |
| TypeSafe Jev | Candidate triples out, compatibility scores back, in offline curation only | TypeSafe |
| Price checker shared data | Active league, exchange rates, modifier pools, modifier names | Price checker |
| Sync host | One workload at a time, published every 4 hours | Operator |
| Published site | Frozen crafting-base data and rare-jewels data | Price checker delivery |

```mermaid
flowchart LR
  Owner((Owner)) -- pools and exceptions --> Curation[Offline curation]
  Curation -. candidate triples .-> Jev[TypeSafe Jev]
  Curation -- curated list --> Sync[Sync host, rare-jewels profile]
  Shared[Price checker shared data] --> Sync
  Sync -- searches --> Trade[Trade site]
  Sync -- prices --> Site[Published site]
  Site --> Mode[Rare Jewels mode]
  Site --> Bases[Crafting Bases and Advisor]
```

### Price and view rules

**Price of a triple.** The search finds uncorrupted rare jewels that have at least the three modifiers of the triple. A jewel can have a fourth modifier (GM-67). The price is the mean of the two cheapest listings, in Divine (GM-35). It thus answers what the player must pay now for these three modifiers, and not what the three are worth without a fourth. A listing in a currency with no rate counts as price checker FR-23 states. Mirror has a rate for rare jewels only (OQ-54). Roll quality does not change the search (OQ-52).

**Filters.** The table states which filter applies to which view.

| Filter | 3-Mod Leaderboard | Craft tab | 4-Mod Jackpot view |
| --- | --- | --- | --- |
| Jewel Type | the triple's type | the magic jewel's type | the jackpot's type |
| Archetype, one or more | triples with any chosen Archetype | magic jewels whose modifiers stand together in an active triple with any chosen Archetype. No chance changes | jackpots whose four triples all carry the same chosen Archetype |
| Modifier, one or more | triples that hold every chosen modifier | magic jewels that hold every chosen modifier. No chance changes | jackpots that hold every chosen modifier |
| Payout Threshold | price at or above it | decides which triples are hits | Jackpot Score at or above it |

Each view first shows its top 20 rows and can show the rest, as price checker FR-5 does. The Payout Threshold of this mode survives a reload. The filter rules and the row limit are PA-6.

**3-Mod Leaderboard.** It lists every active triple with a price in the active league that passes the filters. The highest price comes first. A second group counts and lists the triples that have no price, with the reason for each. Trust marks follow price checker FR-10 and FR-12.

**Craft tab.** The player buys a magic jewel with one good modifier or a good pair, and crafts it until it has two prefixes and two suffixes. Each row is one such magic jewel: one modifier, or one prefix and one suffix (GM-10) that one jewel can hold (GM-15, GM-16). Pairs show first, and one action shows the single modifiers.

- **Hit:** the finished jewel holds at least one Jewel Triple with a price at or above the limit.
- **Chance of a hit:** the limit is the Payout Threshold. A second chance uses the jackpot limit of OQ-55.
- **How a craft runs:** the orbs cost nothing beside the jewel, so each craft goes to four modifiers. One modifier joins at a time, until the jewel has two prefixes and two suffixes.
- **Equal odds:** each addition takes one of all modifiers of the Jewel Type that can still join the jewel. Each one is equally likely (GM-87). A full slot and the modifiers on the jewel (GM-15, GM-16) decide what can still join.
- **Exact:** the chance is the sum over every way to finish the jewel. It is no sample.
- **Every build:** a hit of any Archetype counts, because the player sells the jewel.
- **Order:** the higher chance of a hit comes first, then the higher chance of a jackpot.
- **Best third modifiers:** the three modifiers that make the dearest hits with the magic jewel, each with the price of its triple. A single modifier shows the two others of each of its three dearest hits.
- **No chance:** a magic jewel that leads to no hit has no row.
- **Trade link:** each row links to the trade search for the magic jewels that its chance describes. The link of a single modifier finds only jewels with this modifier alone.

Example with three prefixes `P1` to `P3` and three suffixes `S1` to `S3`. The magic jewel holds `P1` and `S1`. Only the triple `P1 + P2 + S1` is a hit.

| Case | Ways to finish | Chance of a hit |
| --- | --- | --- |
| Every modifier fits every other | Four finished jewels, each with a chance of 1 in 4. Two hold `P2` | 50% |
| `P2` and `S2` exclude each other | `P2 + S3` and `P3 + S2` at 3 in 8 each, and `P3 + S3` at 1 in 4. One holds `P2` | 37.5% |

**A missing price makes a chance a minimum.** A triple without a price counts as no hit. So each chance has an upper bound: the chance if each of these triples were a hit. A row says "at least" when that bound is a higher whole percent than the chance. On 2027-01-01 this holds for 27 of 995 Emerald pairs, and for 500 of 516 pairs of the half-priced Ruby.

**A Jewel Type that is still being priced** never ranks among the others. It has its own list below them, with the count of its priced triples. This holds while more than 1 in 20 of its active triples have no answered search in the active league (PA-15).

**4-Mod Jackpot view.** A jackpot `Q` is a legal set of two prefixes and two suffixes on one Jewel Type. It has four triples, one for each modifier left out. The four can come from different Archetypes.

A jackpot belongs to each Archetype that all four of its triples carry, because that build can use all four modifiers. A jackpot with no such Archetype is **mixed**. It shows while no Archetype is chosen, and it matches no chosen Archetype.

With four positive prices `v1` to `v4`:

```text
Jackpot Score    J(Q)    = sqrt( min(v) * (v1 * v2 * v3 * v4)^(1/4) )     in Divine
Coherence Ratio  B(Q)    = min(v) / max(v)                                from 0 to 1
Lift             lift(m) = geometric mean of the three triples with m
                           / price of the triple without m
```

| Prices of the four triples | J(Q) | B(Q) | Lift |
| --- | --- | --- | --- |
| 4, 4, 4, 4 | 4.00 | 1.00 | 1.00 for each modifier |
| 10, 1, 1, 1 | 1.33 | 0.10 | 0.10 for the modifier that the 10 Divine triple leaves out, 2.15 for the others |

The second set holds one dead modifier. Its score falls far below its best triple. A lift below 1 means that the triples with the modifier cost less, as a rule, than the triple that leaves it out. The view warns on a modifier only when its lift is below 0.5. A lift of exactly 0.5 gives no warning.

**What a listed jewel with all four modifiers does.** It is also a result for each of the four triples. The cheapest listing of a triple therefore never asks more than this jewel. The price of a triple can be above it, because it is a mean of two listings. Three examples, with listings in Divine:

| Case | Two cheapest listings of each triple | Prices | J(Q) | B(Q) | Lift |
| --- | --- | --- | --- | --- | --- |
| A jewel with all four asks 8, beside cheaper jewels | 3 and 5 · 8 alone · 6 and 8 · 2 and 3 | 4, 8, 7, 2.5 | 3.49 | 0.31 | 1.30, 0.52, 0.62, 2.43 |
| A jewel with all four asks 8, and nothing else is listed | 8 alone, four times | 8, 8, 8, 8 | 8.00 | 1.00 | 1.00 for each modifier |
| A jewel with all four asks 100, and it is the only listing of the first triple | 100 alone · 1 and 1 · 1 and 1 · 1 and 1 | 100, 1, 1, 1 | 1.78 | 0.01 | 0.01, 4.64, 4.64, 4.64 |

In the second case, four prices rest on one listing. The high coherence then says nothing about the market. The trust mark shows this in part, because a price on one listing is thin. The same jewel can also be the cheapest of several listings of each triple, and then no mark shows it (PA-12).

In the third case, the lift of the first modifier is wrong. The price "without" the modifier comes from a jewel that has it. No jewel without it was priced, and the view still warns that the modifier lowers the price (PA-13).

The score still orders the sets by the prices that a player meets. The page says that one jewel can set several of the prices.

- **Default rows:** all four triples have a price. The highest Jackpot Score comes first.
- **Scarce rows:** three triples have a price, and the last search in the active league found no listing for the fourth. No jewel with all four modifiers was then listed either. The player turns these rows on. They follow the default rows.
- **Score of a scarce row:** the same formulas over the three prices, with the geometric mean of three. No lift exists, because each lift needs all four. The row says that the score leaves out the missing triple and can be much too high (PA-11).
- **Trust mark:** a closed row shows the worst trust mark of its priced triples, so that an old or thin price shows without a click (PA-10).
- **Never a row:** a set whose fourth triple is pruned, not on the list, not searched yet, or broken by a patch (INV-20).
- **Hidden:** a default or scarce set that holds a price of almost 0. That is the smallest price that the sync publishes (price checker AD-20). It usually comes from listings in a currency with no rate. A real price that small is hidden too. The other two views still count such a price.

INV-20 has a visible effect on the approved list. 416 sets have three active triples and a pruned fourth, and 91 more have a fourth that was never a candidate. None of these 507 sets can become a row, scarce or not. 3,628 sets have four active triples. Only those can become a row.

### Stash search

The player crafts a batch and then asks two questions. Each Jewel Type has one Stash Search for each question.

- **Jackpot:** does a jewel hold a triple with a price of at least 10 Divine (OQ-55)? The search finds **every** such triple. When no jewel is marked, no jewel in the tab holds a triple that the page prices at that value.
- **Good:** does a jewel hold a triple with a price of at least the Payout Threshold? The search holds the triples with the highest total price that it can find a text for, while at least 1 in 5 of the kinds of jewel that it marks is worth the threshold (OQ-56). A dear triple can therefore give way to several cheaper ones. The owner prefers more good jewels over fewer wrong marks.
- **Kind of jewel:** one legal set of two prefixes and two suffixes (GM-15, GM-16, GM-67). Each kind counts once, because no source gives spawn weights (GM-66). The share of marked kinds is therefore not a chance in the game.
- **Real prices only:** both searches use the prices of triples, never a Jackpot Score. A Jackpot Score is never above the highest of its triple prices. A set with a score of at least 10 Divine therefore always holds a triple that the Jackpot search finds.
- **Every build:** both searches cover all triples of their Jewel Type. No filter of the page changes them, apart from the Payout Threshold for the Good search (OQ-57).
- **No fit:** IF the Jackpot search cannot hold every triple, THEN it drops the lowest prices first, and the page says so before the copy (INV-24).
- **Jewels only:** the player searches a tab that holds only jewels (owner, 2027-01-01). The searches do not try to leave out other items, such as an Emerald Ring.
- **No price:** a triple without a price is in no search. The page states their number.

### Frozen Crafting Bases prices

Price checker FR-31 owns this rule: which league's prices Crafting Bases shows after a league change, their label, and their end. The rule is the same at every league change.

While the host syncs rare jewels, no crafting-base price of a new league can arrive. The frozen prices therefore stay under their label until the host syncs crafting bases again. The first new price then ends about 3,300 frozen prices at once, and the list starts almost empty. The owner confirmed this.

## Journeys

The price checker holds UJ-1 to UJ-7, and the Augment Advisor holds UJ-8 to UJ-10. The person in each journey is the owner.

- **UJ-11 — Scan before a session.** The player opens Rare Jewels and picks a Jewel Type and an Archetype (E05). The leaderboard shows the most valuable triples (E04) from the last synced prices (E03). The player opens a trade link to see the listings (E05).
- **UJ-12 — Decide on a jewel with one or two modifiers.** The player finds a magic Sapphire with two good modifiers. The Craft tab shows how often that pair ends in a hit or a jackpot, and with which third modifiers (E07). The player decides whether to finish the jewel.
- **UJ-13 — Hunt a jackpot.** The player opens the 4-Mod Jackpot view and reads the best sets (E04, E05). The four triples and the lift of each modifier help to find a dead modifier (PA-13 names a case where lift is wrong). The player can turn on scarce rows.
- **UJ-14 — Curate the list.** After a meta shift, the player edits the pools or the exceptions (E02). The offline tool proposes a new list, and the player reviews the difference and commits it (E02). The next sync uses it (E03).
- **UJ-15 — Switch the sync host.** The player publishes the last crafting-base prices, sets the rare-jewels profile and restarts the sync (E01). Rare-jewel prices then publish every 4 hours (E03). The crafting-base data stays as it was.
- **UJ-16 — League reset.** The player sets the new league. Rare Jewels shows that no triple has a price yet, and the rows return as the sync finds them (E03, E04, E05). Crafting Bases shows the prices of the previous league under their own label (E05). When the host syncs crafting bases again, the first price of the new league ends them.

- **UJ-17 — Check a batch after a crafting session.** The player finishes a batch of jewels. One click copies the Jackpot search for that Jewel Type, and the player pastes it into the stash (E06). Nothing is marked, so there is no known jackpot. A second click copies the Good search. It marks a few jewels, and the player checks each one against the leaderboard.
- **UJ-18 — Buy magic jewels in bulk.** The player opens the Craft tab and reads the pairs with the best chance (E07). A link opens the trade search for magic jewels with that pair. The player buys many of them, crafts each one to four modifiers, and checks the batch as in UJ-17.

## Capabilities Matrix

| ID | Capability | Owning Epics | OKRs Moved |
| --- | --- | --- | --- |
| **CAP-1 — Faster safe pace and one-switch host** | The sync uses a fixed share of the trade site's allowance and leaves room for the owner's own searches, and the host runs one of two workloads | E01 | OKR-1 |
| **CAP-2 — Curated list** | A legal list with no duplicates and with Archetype labels, made and changed offline | E02 | OKR-1, OKR-2 |
| **CAP-3 — Live prices for triples** | Prices of jewels with at least the three modifiers of a triple, kept apart from the crafting-base data | E03 | OKR-1, OKR-2 |
| **CAP-4 — Leaderboard** | The ranking of triples. Until E07 it also had a summary of modifiers and pairs | E04, E05 | OKR-3 |
| **CAP-5 — Jackpot inference** | Four-modifier sets valued from their triples | E04, E05 | OKR-3 |
| **CAP-6 — Rare Jewels mode** | One page with two modes, at no cost to Crafting Bases | E05 | OKR-3 |
| **CAP-7 — Stash search** | Two searches for each Jewel Type that mark valuable jewels in the stash, with their coverage in words | E06 | none |
| **CAP-8 — Craft tab** | The magic jewels to buy, ranked by the chance that a craft ends in a valuable jewel | E07 | OKR-3 |

## Epic map

The split follows the package seams, so that separate agents can build in parallel. E04 therefore shows nothing on screen until E05.

### E01: Shared pacer speedup and sync profile plumbing

Owns CAP-1. Delivers a faster sync pace and the switch between two workloads on one host. Done when tests prove three things. Both profiles share one lock, each publishes only its own files, and a pause that one receives also holds the other (INV-7). The first real run on the host belongs to E03. Moves OKR-1. Needs nothing.

Saved for this epic:

- The existing sync runner serves both profiles. The change that makes it general comes first and changes no behaviour (AD-46).
- The pace target is 65% of the longest limit, by owner decision on 2026-12-31. AD-45 holds the reason and the modelled rates.
- A switch publishes the last output of the old profile first (AD-46).
- The operator command that shows the session state must also show the search allowance, so that OQ-49 has evidence.

### E02: Rare-jewel contracts, offline Jev curation and workload seeding

Owns CAP-2. Delivers the curated list from the approved seed, and the offline tool that can change it. Done when the list matches the seed entry by entry, holds no illegal triple and no duplicate, and the running product contains no AI call. Moves OKR-1, OKR-2. Needs nothing.

Saved for this epic:

- The approved seed is in the repository. The tool does not run again to make the first list.
- The method that made the seed is the method of the tool (AD-52).
- 48 `Sapphire` triples use a modifier that the Weights File does not list at present (GM-70). They stay on the list as unvalidated (PA-2).
- The exact seed counts are promotion evidence. The lasting check is legality and a list size from 1,800 to 3,600.

### E03: Three-modifier trade2 sync pipeline

Owns CAP-3. Delivers live prices for the curated list. Done when the pipeline passes offline and the operator completes one full live pass on the host. That pass reads OKR-1, OKR-2 and CM-1. Moves OKR-1, OKR-2. Needs E01 and E02.

Saved for this epic:

- The general runner comes from E01. This epic adds the rare-jewels side of it (AD-46).
- The live pass is a human step. It also answers OQ-49.

### E04: Pure valuation core (leaderboard, synergy, 4-mod inference)

Owns CAP-4 and CAP-5 with E05. Delivers the ranking, the anchors and the jackpots as rules that a test can check without a page. Done when tests prove the *Price and view rules*, and both worked examples hold. Moves OKR-3. Needs E02. It can run beside E03.

Saved for this epic:

- E07 replaced the anchors on 2027-01-01.
- The views must answer without delay on 3,600 triples (AD-49).
- The rules must work when the Weights File is absent.

### E05: Lazy-loaded Rare Jewels web mode and Pages delivery

Owns CAP-6, and CAP-4 and CAP-5 with E04. Delivers the mode switch, the three views and the label on frozen Crafting Bases prices. Done when the player completes UJ-11 to UJ-13 on the published site, and Crafting Bases loads nothing new. Moves OKR-3. Needs E02 and E04 to build. Its last check needs live prices from E03.

Saved for this epic:

- `EXPERIENCE.md` owns every word and control, and `DESIGN.md` owns the look. Both hold provisional entries for this mode.
- A failure in Crafting Bases data must not block Rare Jewels, and the reverse.

### E06: Stash search for valuable jewels

Owns CAP-7. Delivers two searches for each Jewel Type, each copied with one click. Done when the player completes UJ-17 in the game, and a test proves that the Jackpot search finds every triple that it claims. Moves no OKR: OKR-3 measures the lookup before a session, and this epic serves the check after it. Needs E04 and E05. The in-game test of 2027-01-01 confirmed what the searches need (GM-74, GM-77, GM-81, GM-82).

Saved for this epic:

- The page does not load the modifier pool today. Story 6.2 settles how it gets one (AD-53).
- Ruby and Sapphire had no price on 2027-01-01. Their searches stay off until the first prices arrive.

### E07: Craft tab for magic jewels

Owns CAP-8. Replaces the Mod-Synergy Summary of E04 and E05 with the Craft tab. Done when tests prove the *Craft tab* rule with its worked example, the player completes UJ-18 on the published site, and Crafting Bases loads nothing new. Moves OKR-3. Needs E04, E05, and the jewel pools of E06.

Saved for this epic:

- The jewel pools and the background worker of E06 already hold what the calculation needs (AD-53, AD-54).
- A Jewel Type without prices, and one with half of them, must read well. Both occurred on 2027-01-01.

**Order.** Take up E01 and E02 first, side by side. E02 is the first choice if only one can start, because three epics need its contracts. E03 and E04 follow, side by side. E05 can start its page shell after E02. This document is least sure of E03, because it holds the first full live pass and OQ-49.

## Deferred decisions and risks

| Id | Decision or question | Who settles it | Needed by |
| --- | --- | --- | --- |
| **OQ-49 — Search allowance with the session cookie** | How many searches the trade site allows in 6 hours with the cookie in patch 1.0. The answer decides which OKR-1 band is in reach. | Operator | The first live pass of E03 |

**Risks to the whole.**

- **R-19 — Tighter trade limits.** The allowance without a cookie fell from 600 to 300 searches per 6 h, as measured on 2026-12-30. Action: the faster pace, a list under 3,600 triples, and the optional cookie.
- **R-20 — A list that is too large or too thin.** Niche modifiers multiply triples and return no listings. Action: offline curation, OKR-2, and UJ-14.
- **R-21 — Penalties from the faster pace.** One block of the shared address came on 2026-12-31, and the faster pace is a possible cause. Action: the owner lowered the target share to 65% (AD-45), and CM-1 shows the result.
- **R-22 — An inferred price read as a real one.** A four-modifier jewel can sell far above or below its score, and one listed jewel can set all four prices. Action: INV-10, the count of priced triples as `k/4`, lift, the trust mark, and the words of PA-12. Lift can itself be wrong (PA-13).
- **R-23 — A patch changes modifiers or the trade search.** GM-39 can move. Action: a lost modifier shows as broken (AD-46).
- **R-24 — The AI model misjudges a triple.** A good triple can be pruned. Action: a pinned model version, a fixed set of test cases, exceptions by hand, and review of each difference (AD-52).
- **R-25 — Prices age past 72 h.** A pass without a cookie takes about 92 h, so the oldest rows are marked as unreliable before the next price. The mark is then true. A pass with the cookie has a margin of 26 h. Action: the cookie, OQ-49 and list size.
- **R-26 — League change freezes the wrong thing.** Both modes share one active league. Without a rule, a new league would empty Crafting Bases. Action: INV-22.
- **R-27 — A search that marks nothing is read as "worthless".** The search knows only triples with a price, and a game patch can change the search box. Action: INV-24, the count of triples without a price, and the in-game test of 2027-01-01.

- **R-28 — A chance read as a promise.** No source confirms equal odds (GM-87), and the prices are asking prices. Action: INV-11, INV-25, and the words on the tab.

## Owner decisions

The owner settled these on 2026-12-30, except where a row names another date. Closed ids are never reused.

| Topic or id | Decision |
| --- | --- |
| Jewel types | `Ruby`, `Emerald` and `Sapphire` only. |
| Workload | Three-modifier sets only, curated by hand. Broad Meta preset with 24 archetypes, plus Duelist Sand Disk area and Banner area and Glory modifiers. The approved seed has 2,982 active triples. |
| AI | TypeSafe Jev in offline curation only. The running product stays deterministic. |
| Four-modifier jackpots | Pieced together from three-modifier prices. |
| Search for a triple | 2026-12-31: jewels with at least the three modifiers. This replaces the search of 2026-12-30 for jewels with exactly three. Of the first 77 triples searched, 44 had no listing, and 22 of the 33 prices rested on one listing. The owner declined a comparison test first. The old search does not stay as an option. |
| Views | A three-modifier leaderboard and a synergy summary, beside the jackpots. On 2027-01-01 the Craft tab replaced the synergy summary. |
| Coexistence | Crafting-base data is a frozen snapshot of patch 1.0. Rare jewels have their own data. The host switches between the two. |
| **OQ-48 — Jackpot score and rows** | Four priced triples by default, with scarce rows behind a switch, ordered by Jackpot Score. |
| **OQ-50 — Synergy order** | Median price by default, with one action to order by qualifying count. This ended on 2027-01-01 with the synergy summary. |
| Trade pace (2026-12-31) | The sync aims for 65% of each search limit, at most 65 searches per hour with the session cookie. AD-45 holds the reason. |
| **OQ-51 — Link to the mode** | The page address can open Rare Jewels directly. |
| **OQ-52 — Roll quality** | Prices only. Roll quality is not recorded in the first release. |
| Listing in a currency with no rate | 2026-12-31: it counts as 0 for rare jewels too, as for crafting bases (price checker FR-23). |
| End of the frozen prices | 2026-12-31: the first price of the active league ends them, without a code change (price checker FR-31). The owner confirmed that about 3,300 prices then disappear at once. |
| **OQ-53 — Later league changes** | 2026-12-31: Crafting Bases shows the previous league's prices with a label, until the first price of the new league (price checker FR-31). This also settles PA-4. |
| Warning on a low lift | 2026-12-31: only below 0.5 (*4-Mod Jackpot view*). This settles PA-7. |
| Jackpot with a price of almost 0 | 2026-12-31: hidden (*4-Mod Jackpot view*). Mirror gets a rate. Each other currency with no rate still counts as 0. |
| **OQ-54 — Mirror in Crafting Bases** | 2026-12-31: no. Mirror counts at its real value in Rare Jewels only, and a Mirror listing still counts as 0 for crafting bases (price checker FR-23). This settles PA-9. |
| Rates for more currencies | 2026-12-31: none for regal, alch, vaal, annul, aug, transmute, or the greater and perfect chaos, exalted and regal orbs. They stay under price checker FR-23 in both modes. |
| Archetype filter on jackpots | 2026-12-31: only jackpots where the build can use all four modifiers (*4-Mod Jackpot view*). |
| Payout Threshold of Rare Jewels | 2026-12-31: the control ends at 2 Divine. The Crafting Bases control does not change. |
| Alert for a stopped sync | 2026-12-31: none. The owner gets no alert when the sync host stops publishing or its trade login fails. |
| **OQ-55 — Jackpot limit of the stash search** | 2027-01-01: a triple price of 10 Divine or more. |
| **OQ-56 — Accuracy of the Good search** | 2027-01-01: about 1 in 5 marked kinds is worth the threshold. |
| **OQ-57 — Filters and the stash search** | 2027-01-01: the searches always cover all builds. They do not follow the Archetype filter or the modifier filter. |
| Stash tab of the stash search | 2027-01-01: the tab holds only jewels. The search spends no characters on other items. |
| Craft tab | 2027-01-01: one tab replaces the synergy summary, as in the mockup that the owner approved. The owner buys magic jewels in bulk, crafts them to rare, and used the summary for this only. |
| Crafting value | 2027-01-01: the page shows the chances of a craft. This reverses the decision of 2026-12-30 against an expected value of Regal or Exalted Orbs on this page. |
| Cost of a craft | 2027-01-01: nothing, for jewels. A craft therefore always goes to four modifiers. |
| Link of a single modifier | 2027-01-02: it searches for jewels that have only this modifier. |
| Odds of a craft | 2027-01-01: each modifier is equally likely, and nobody measures it. The owner is fairly sure, and no source confirms it (GM-87). |

## Assumptions

The owner did not decide these. Each is a working default that the owner can change.

- **PA-1 — OKR bands.** The bands of OKR-1 to OKR-3 are proposals. OKR-1 uses the modelled rates in its table. The owner lowered the pace on 2026-12-31 and did not decide on the bands, so their hours stay. `[ASSUMPTION]`
- **PA-2 — The disputed `Sapphire` modifier stays.** The evidence in GM-70 says that it still rolls. Its 48 active triples stay and count as unvalidated. `[ASSUMPTION]`
- **PA-3 — No row from a triple that is not tracked.** INV-20 follows from this. The alternative is to track more triples, which costs searches. `[ASSUMPTION]`
- **PA-6 — Filter meaning and row limit.** One matching Archetype of several chosen is enough, modifiers match all, and each view starts with 20 rows. When a jackpot matches an Archetype is an owner decision. `[ASSUMPTION]`
- **PA-8 — No pinned triples.** The curated list has active and pruned triples only. The present sync settings allow no pinned entry. `[ASSUMPTION]`
- **PA-10 — Worst trust mark on a closed jackpot row.** The coordinator set this default. On a scarce row, the missing triple does not count, because the words of PA-11 name it. `[ASSUMPTION]`
- **PA-11 — A scarce row warns about its score.** The coordinator set this default. `[ASSUMPTION]`
- **PA-12 — Jackpot formulas stay after the change of the search.** Score, coherence, lift and the warning below 0.5 keep their formulas, and one sentence above the list says that one listed jewel can set several of the prices. No row is hidden or marked for it. The alternative is a mark on each row whose four prices are equal and rest on one listing each. That mark does not find one jewel that is the cheapest of several listings in all four searches. `[ASSUMPTION]`
- **PA-13 — The lift warning stays, although it can blame the wrong modifier.** When the price of the left-out triple comes from jewels that have the modifier, the lift compares nothing, and the warning below 0.5 is wrong. The published data does not show when this is so. Open question for the owner after the first full pass, together with PA-12: shall the warning stay, have a mark, or not show when the left-out triple has few listings? Story 3.3 counts both cases first. `[ASSUMPTION]`

- **PA-14 — One search for each Jewel Type.** One search for all three types finds fewer valuable jewels, and none of the modelled Sapphire jackpots. The owner said on 2027-01-01 that separate searches are fine. A second Good search for one type is possible later. `[ASSUMPTION]`
- **PA-15 — When a Jewel Type counts as still being priced.** The coordinator set the bound of 1 in 20. A bound of zero would move a whole type down when a curation pass adds a few triples, or when one search fails again and again. The rule for "at least" holds in both lists. `[ASSUMPTION]`

PA-4, PA-7 and PA-9 are settled (*Owner decisions*). PA-5 ended with the synergy summary. Their ids are never reused.
