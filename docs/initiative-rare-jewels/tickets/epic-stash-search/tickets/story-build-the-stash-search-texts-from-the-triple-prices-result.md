---
title: 'Build the stash search texts from the triple prices'
type: feature
ticket: '1'
created: '2027-01-01'
status: in-review
baseline_revision: '01013ef84fa48dd4909e04221c83677c810c743f'
route: full
route_source: auto
risk: medium
review: 'thorough'
review_source: 'auto'
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - docs/initiative-rare-jewels/tickets/epic-stash-search/tickets/story-build-the-stash-search-texts-from-the-triple-prices.md
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
  - docs/domain/game-mechanics.md
  - packages/core/src/rare-jewels/legality.ts
  - packages/core/src/rare-jewels/priced-triples.ts
  - packages/advisor/fixtures/magic-jewel.txt
warnings: [oversized]
deferred: []
---

<intent-contract>

## Intent

**Traces:** E06-REQ-01, E06-REQ-02, E06-REQ-03, E06-REQ-04, E06-REQ-05, INV-8, INV-10, INV-12, INV-15, INV-19, INV-24

**Problem:** The player checks a tab of new jewels by eye. No code can say which short stash search marks the valuable ones, or what such a search leaves out.

**Approach:** Pure functions in `packages/core/src/rare-jewels/` turn a list of priced triples and a jewel pool into two search texts for one Jewel Type. Each text comes with the triples that a second check proves it finds and leaves out. Nothing changes on screen.

## Boundaries & Constraints

**Always:**

- INV-8, INV-10, INV-12, INV-15, INV-19 and INV-24 hold. No Jackpot Score is an input.
- `AD-53` owns the form of a text and the rules for a piece. The PRD's *Stash search* owns the two rules for what a search finds.
- The jackpot limit is 10 Divine (OQ-55) and the Good share is 1 in 5 (OQ-56). Each is one named constant, and both stand in one file.
- The searches cover every active triple of the type. No filter of the page changes them (OQ-57).
- The same input gives the same text. No clock, no time limit and no unseeded random number decides the result.
- The reported counts come from a match of the finished text against rebuilt item texts.

**Never:**

- A change to `data/`, `packages/web`, `packages/sync` or `packages/advisor`. The buttons and the way the pool reaches the page belong to story 6.2.
- `^emerald$` or any other form that the in-game test did not prove.
- Work to leave out rings, magic items or other item types.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E06-REQ-01 | Jackpot search | Triples at, above and below 10 Divine | The text finds each triple at 10 or more. A price of exactly 10 counts | None |
| E06-REQ-01, INV-24 | Jackpot triples do not fit | No text within the limits holds them all | The lowest prices go first. `leftOut` names each one | None |
| E06-REQ-02 | Good search | Many triples at or above the threshold | At least 1 in 5 marked kinds is worth the threshold. `leftOut` names the rest | None |
| E06-REQ-04, INV-8 | No price at all | Each triple unpriced | No text, and the state says "no price". The count of unpriced triples shows | Not an error |
| E06-REQ-04 | No price at the limit | Prices, all below it | No text, and the state says "none at the limit" | Not an error |
| E06-REQ-04 | One priced triple | One triple at the limit, all others unpriced | A text that finds it | None |
| E06-REQ-04 | Empty list | No triple | No text, "no price", 0 unpriced | Not an error |
| E06-REQ-03 | Limits | Any input | At most 250 characters and ten groups after the type word | None |
| E06-REQ-03 | Fixed value | A modifier with the range 1 to 1 | The rebuilt line has no range (GM-51) | None |
| E06-REQ-03 | Negative roll | A modifier with the range -6 to -6 | The rebuilt line reads `6% reduced` (GM-53) | None |
| E06-REQ-03 | Leading sign | A stat text `#% to …` | A piece matches the line with and without `+`, or not at all | None |
| E06-REQ-03 | Affix name | A piece inside the affix name of a modifier whose line does not hold it | The piece is refused | None |
| E06-REQ-04 | Impossible jewel | Two modifiers that GM-15 or GM-16 exclude | No count holds the set | None |
| E06-REQ-05, A-4 | Tracked stat that the pool does not list | The `Sapphire` modifier of GM-70 | It is in the pool, and its triples can be found | None |
| INV-12, INV-19 | Other league or pruned | A price of another league, and a pruned triple | The first counts as unpriced. The second is not in the list | None |
| E06-REQ-05 | Missing name or text | A pool modifier without an affix name or without a catalogue text | No silent gap | Throws an error that names the stat |

</intent-contract>

## Code Map

- `packages/core/src/rare-jewels/priced-triples.ts` -- `activeTriples`, `hasChosenArchetype`, `hasChosenModifiers`: reuse for the list of triples with resolved prices.
- `packages/core/src/rare-jewels/legality.ts` -- `rareJewelPairLegality`: the only pair check. `legal` and `unknown` both mean "can exist".
- `packages/core/src/probability.ts` -- `poolOf(weights, 'jewel', jewelType)`, `isUntrackable`.
- `packages/core/src/rare-jewels/jackpots.ts` -- an example of how a module caches pair verdicts. Do not change it.
- `packages/contracts/src/trade-catalogue.ts` -- `flattenStatCatalogue`. Texts can hold `[Tag|Shown]` and `[Shown]` markup, and the game shows `Shown`.
- `packages/core/src/rare-jewels/budget.data.test.ts` -- the pattern of a timed data test (`RANK_BUDGET_TIMING`).
- `packages/core/src/rare-jewels/test-support.ts`, `../cross-file/test-support.ts` -- helpers for fixtures.
- `packages/core/src/index.ts` -- add the public names.
- `packages/advisor/fixtures/magic-jewel.txt` -- the one real copied jewel. `core` cannot import `advisor`, so a test copies the text.

## Tasks & Acceptance

**Execution:**

- [x] `packages/core/src/rare-jewels/jewel-affix-names.ts` -- the table of affix names by stat id, with a credit to https://poe.re -- already written and staged by the planner. Do not edit its content.
- [x] `packages/core/src/rare-jewels/jewel-pool.ts` -- the jewel pool of one type: slot, possible stat lines, affix name, pairs that can exist -- E06-REQ-05.
- [x] `packages/core/src/rare-jewels/jewel-text.ts` -- possible wordings of a stat line, and the rebuilt text of a whole jewel in the layout of `magic-jewel.txt` -- E06-REQ-03, E06-REQ-04.
- [x] `packages/core/src/rare-jewels/search-pieces.ts` -- the pieces that obey `AD-53` -- E06-REQ-03.
- [x] `packages/core/src/rare-jewels/stash-search.ts` -- the two constants, the builder, the check, and the function that takes triples from a `RareJewelInput` -- E06-REQ-01 to E06-REQ-04.
- [x] `packages/core/src/index.ts` -- exports that story 6.2 needs.
- [x] One test file beside each module -- each row of the matrix, and each new guard broken once.
- [x] `packages/core/src/rare-jewels/stash-search.data.test.ts` -- the committed data: each modifier has a name and a text, each claimed triple is found, no other type is marked, the same text twice, and the timed budget.

**Acceptance Criteria:**

- E06-REQ-01: WHEN the committed data is the input, each Jackpot text shall find every triple at or above the limit, or name it in `leftOut`.
- E06-REQ-03: The rebuilt text of `Recover 1(1-2)% of maximum Life on Kill` shall equal `magic-jewel.txt`, apart from the tags after the tier.
- E06-REQ-03: WHEN the base type of a matching jewel changes to another Jewel Type, the text shall not find it.
- E06-REQ-02: A change of either value shall need an edit of one line.
- INV-15: The suites of Crafting Bases and the Advisor shall pass unchanged.

## Implementation Notes

- The parts of the builder and the check are in `packages/core/src/rare-jewels/stash-search/`. The modules that the plan names are at their planned paths.
- A search has a fourth state, `no-text`: triples are at the limit, and no text can hold one of them. An impossible triple is the only known case.
- The repository has no source for the tag words, for the name of a rare jewel and for the price notes. `jewel-text.ts` holds a wide list of tags, `?` as the name, and two forms of a note.

## Plan Change Log

- 2027-01-01, a change of the intent by the owner, before the review: 10 Divine in place of 5, 1 in 5 in place of 1 in 3, and no page filter. The contract above holds the new values. `stashSearchTriples` lost its two filters. KEEP: the builder itself did not change.
- The timed case is in `stash-search-budget.data.test.ts`, because `pnpm test:budget` runs only files with `budget.data` in the name.
- The internal parts are in a subdirectory, because a directory holds at most 25 TypeScript files.

## Review Triage Log

## Design Notes

**Why groups.** The game needs every group to match, and each line stands alone. If every group holds at least one piece of each chosen triple, every jewel with a chosen triple is marked. That holds for jewels with three and with four modifiers.

**Masks.** Give each modifier a bit mask: bit `g` is set when group `g` has a piece that matches its line. A kind is marked when the OR of its four masks is full. To compare candidate groups, count with two histograms: the OR of each prefix pair, and of each suffix pair. That count may ignore excluded pairs. The reported share must not: it runs over the legal kinds (480,247 for Emerald).

**Groups from triples.** To make a candidate group for a set of triples, take pieces until each triple has one. Prefer a piece that is in many open triples, is short and matches few modifiers. Seeded random weights give different candidates. Then remove pieces that are not needed.

**Text from groups.** Add the candidate that removes the most marked kinds for each character. Stop at the goal share, at the character limit, at ten groups, or when a group removes less than 1%.

**Jackpot:** all triples at the limit, a goal share of 1, and about 80 seeded tries. Keep the text with the best share. **Good:** go through the triples from the highest price down. Keep a triple when a text with it still has the share, and skip it otherwise. Repeat about 10 times with slightly changed orders, and keep the highest total price.

**Pieces.** Lower case. A piece holds only letters and spaces, has at least four characters, and at least five when it has no space. No space at either end. Optional `$` at the end of a line, and `^\d.+` in front. Refuse a piece that matches a fixed line of a jewel (item class, rarity, type, item level, the `{ Prefix Modifier "…" (Tier: 1) — …}` header, the tag words, the last instruction line, `Corrupted`, `Mirrored`, `Unidentified`, price notes). Keep only the shortest piece for each set of modifiers.

**Expected size.** With the data of 2027-01-01 the throwaway model kept 25 of 25 Emerald triples at 5 Divine in about 190 characters, and 76 of 114 at 1 Divine. The corrected wordings can change this a little. A much worse result is a defect.

## Verification

**Commands:**

- `pnpm exec vitest run --project=!data packages/core/src/rare-jewels` -- expected: all pass
- `pnpm exec vitest run --project data packages/core/src/rare-jewels` -- expected: all pass
- `pnpm check:fast` -- expected: pass

**Agent browser checks:** none. `packages/web` does not import the new functions, so the page cannot change. Story 6.2 owns the page.
