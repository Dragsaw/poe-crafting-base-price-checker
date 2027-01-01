---
type: epic
title: "Stash search for valuable jewels"
parent: initiative-rare-jewels
covers: [CAP-7]
okrs: []
invariants: [INV-8, INV-10, INV-12, INV-15, INV-16, INV-18, INV-19, INV-24]
sources:
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
companions:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/initiative-rare-jewels/tickets/epic-stash-search/research-stash-search.md
  - docs/initiative-rare-jewels/tickets/epic-stash-search/stash-search-test-guide.md
  - docs/initiative-rare-jewels/tickets/epic-stash-search/ux-epic-stash-search/ux-epic-stash-search.md
  - docs/domain/game-mechanics.md
after: []
refined: false
risk: medium
---

# Stash search for valuable jewels

## Description

Delivers PRD E06 (CAP-7). After a crafting session, the player copies one of two searches for a Jewel Type and pastes it into the stash. The first marks jackpots. The second marks good jewels in general.

The in-game test of 2027-01-01 confirmed the form of the searches. The owner settled OQ-55 to OQ-57 on the same day.

## Outcome

The player checks a full tab with one click and one paste for each search, and knows what the search does not cover (UJ-17).

## OKRs

None. No OKR of the initiative measures the check after a session.

## Invariants

- **INV-8 — A missing price is never zero:** The epic shall obey the PRD's `INV-8`.
- **INV-10 — Inferred is visible:** The epic shall obey the PRD's `INV-10`.
- **INV-12 — Active league only:** The epic shall obey the PRD's `INV-12`.
- **INV-15 — Crafting Bases and Advisor untouched:** The epic shall obey the PRD's `INV-15`.
- **INV-16 — No cost to Crafting Bases:** The epic shall obey the PRD's `INV-16`.
- **INV-18 — Never colour alone:** The epic shall obey the PRD's `INV-18`.
- **INV-19 — Pruned is out:** The epic shall obey the PRD's `INV-19`.
- **INV-24 — A search never claims more than it covers:** The epic shall obey the PRD's `INV-24`.

## Requirements

- **E06-REQ-01 — Jackpot search:** The builder shall make one text for each Jewel Type that finds every triple at or above the jackpot limit, or report each triple that it leaves out.
- **E06-REQ-02 — Good search:** The builder shall make one text for each Jewel Type that follows the accuracy rule of the PRD's *Stash search*.
- **E06-REQ-03 — Game rules:** Each text shall keep the form, the pieces and the length of `AD-53`.
- **E06-REQ-04 — Honest coverage:** Each text shall carry its counts from the check of `AD-53`.
- **E06-REQ-05 — Jewel pool:** The builder shall take its modifiers from the jewel pool of `AD-53`, with item text and affix names.
- **E06-REQ-06 — One click:** WHEN the player clicks a button, the page shall copy a finished text.
- **E06-REQ-07 — Words:** The page shall show the coverage, the accuracy and the triples without a price in words.
- **E06-REQ-08 — Off with a reason:** IF a search has no triple, no text yet or no pool, THEN its button shall be off and the reason shall show.

- **E06-REQ-09 — Pool on the page:** Rare Jewels shall get the jewel pool without a fetch of `weights.json`.

## Story Coverage Matrix

| Story | Slice | Requirements covered | Binding invariants | OKRs |
| --- | --- | --- | --- | --- |
| 6.1 | Jewel pool and the search text builder | E06-REQ-01, E06-REQ-02, E06-REQ-03, E06-REQ-04, E06-REQ-05 | INV-8, INV-10, INV-12, INV-15, INV-19, INV-24 | none |
| 6.2 | The six copy buttons and their words | E06-REQ-06, E06-REQ-07, E06-REQ-08, E06-REQ-09 | INV-15, INV-16, INV-18, INV-24 | none |

## Done when

- A test proves that each Jackpot text finds every triple that it claims, on rebuilt item texts.
- The player completes UJ-17 in the game: copy, paste, and a check of the marked jewels.
- A test proves that Crafting Bases loads no new code or data.

## Boundaries

- Non-goal: a price or a verdict for one jewel (PRD, *Later*).
- Non-goal: a search for one build or for chosen modifiers (OQ-57).
- Non-goal: a second Good search for one type (PA-14).
- Non-goal: a search that leaves out rings, magic items or other item types. The tab holds only jewels (owner, 2027-01-01).
- Non-goal: any program that reads or controls the game. The player copies and pastes.
- Touch point: `EXPERIENCE.md` and its pinned revision. Only story 6.2 changes them.

## References

- parent — docs/initiative-rare-jewels/initiative-rare-jewels.md, Capabilities
- prd — docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md, *Stash search*, UJ-17, OQ-55 to OQ-57
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md, AD-53
- domain — docs/domain/game-mechanics.md, GM-74 to GM-85

## Notes

- Decision: 2027-01-01, one text for each Jewel Type. The [research note](research-stash-search.md) holds the numbers.
- Decision: 2027-01-01, the Jackpot search uses triple prices and not Jackpot Scores, because a score is a guess and never above its highest triple price.
- Decision: 2027-01-01, the [in-game test](stash-search-test-guide.md) confirmed GM-81 and GM-82. The design does not depend on `^emerald$` (GM-85).
- Decision: 2027-01-01, no story changes `data/`. The pool is made by a function, and story 6.2 settles how the page gets it.
- Decision: 2027-01-01, the owner accepted the epic after a test of the live page in the game (UJ-17). The copied searches marked the right jewels. They also work in a merchant tab and in the inventory (GM-84). Emerald Jackpot, Emerald Good and Ruby Good were ready at that time. Ruby Jackpot and both Sapphire searches had no text yet, so nobody has tested them. The record of story 6.2 explains one false hit of a Good search.
- Decision: 2027-01-01, the owner settled OQ-55 to OQ-57. The PRD's *Owner decisions* holds them.
- Assumption: Ruby and Sapphire prices will have a spread like the one of Emerald. The first real prices decide.
