---
title: 'Build the stash search texts from the triple prices'
type: feature
ticket: '1'
created: '2027-01-01'
status: done
baseline_revision: '89bef90252c091bf1d4591bb9a84154841ad41fb'
route: full
route_source: auto
risk: medium
review: 'thorough'
review_source: 'auto'
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: true
context:
  - docs/initiative-rare-jewels/tickets/epic-stash-search/tickets/story-build-the-stash-search-texts-from-the-triple-prices.md
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md
  - docs/domain/game-mechanics.md
  - packages/core/src/rare-jewels/legality.ts
  - packages/core/src/rare-jewels/priced-triples.ts
  - packages/advisor/fixtures/magic-jewel.txt
warnings: [oversized]
deferred:
  - summary: >-
      Check the tag words, the rare jewel name and the price notes of the rebuilt jewel text against real copied rare jewels.
    evidence: |-
      The repository has no source for these three. A missing tag word or note form lets a piece mark wrong jewels. The check needs copies from the game.
    location: >-
      packages/core/src/rare-jewels/jewel-text.ts
    severity: medium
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
- A search has a fourth state, `no-text`: triples are at the limit, and no text holds one of them within the limits. For Good, the share can be the cause too.
- The repository has no source for the tag words, for the name of a rare jewel and for the price notes. `jewel-text.ts` holds a wide list of tags, `?` as the name, and two forms of a note.
- *Broken guards* after the review patches. Each break was made once and taken back:

  | Break | Failing test |
  | --- | --- |
  | Good: worst pass kept, order reversed, or stop after the first triple | "keeps the dear triples", and the floor in the data test |
  | Good: last step left out | "spends the characters that are left" |
  | Jackpot: worst try kept | the floor in the data test, all three types |
  | One group in place of ten | "stops at ten groups", and the data test |
  | A range mismatch does not throw | "keeps both signs open" |

## Plan Change Log

- 2027-01-01, a change of the intent by the owner, before the review: 10 Divine in place of 5, 1 in 5 in place of 1 in 3, and no page filter. The contract above holds the new values. `stashSearchTriples` lost its two filters. KEEP: the builder itself did not change.
- The timed case is in `stash-search-budget.data.test.ts`, because `pnpm test:budget` runs only files with `budget.data` in the name.
- The internal parts are in a subdirectory, because a directory holds at most 25 TypeScript files.

## Review Triage Log

### 2027-01-01 — Review pass

- verdicts: 38 findings — high 0, medium 14, low 18, false 6, maybe-false 0
- findings:
  - `[medium]` `[defer]` Ledger audit: no entry for the unsourced tag words, rare name and price notes — confirmed. Entry added to `deferred-work.md`.
  - `[medium]` `[patch]` Verification gap: the Good search can drop dear triples with no failing test — filed evidence. Two tests added, and three breaks fail them (see *Broken guards*).
  - `[medium]` `[patch]` Verification gap: the Jackpot search can lose its accuracy with no failing test — filed evidence. An exact count on a small pool and a floor on the committed pools added.
  - `[false]` `[reject]` Intent: expectations are proven on rebuilt texts, and the builder, check and tests share one matcher — true and stated in the research note, *Limits*. The matcher has its own tests with hand-written texts and the in-game results. It names no wrong outcome.
  - `[medium]` `[patch]` Intent: the Good search can leave out a dearer triple for cheaper ones, and the story says "highest first" — the PRD, the story and AD-53 now state the highest total price.
  - `[false]` `[reject]` Intent: "about 1 in 5" is a hard floor in the code — the PRD states "at least 1 in 5", and the owner accepted about that value.
  - `[low]` `[reject]` Intent: a triple that no jewel can hold goes to `leftOut` whatever its price — correct: no text can find it, and INV-24 wants it named.
  - `[low]` `[patch]` Intent: `no-text` is a fourth state that the story does not name — comment, UX text and story 6.2 cover it.
  - `[false]` `[reject]` Intent: lists in place of counts — the caller takes the length. No wrong outcome.
  - `[false]` `[reject]` Intent: documents beyond *Touched files* — the task asked for them.
  - `[false]` `[reject]` Intent: the story itself was edited — by decision of the owner.
  - `[low]` `[reject]` Intent: the results table drops the split of wrong kinds — the owner chose the share on the older split. A new split changes no decision.
  - `[low]` `[patch]` Edge case: a stat in both slots silently takes one — throws now, with a test.
  - `[low]` `[patch]` Edge case: an archetype stat that is `not-in-game` comes back into the pool — it stays out now, with a test.
  - `[medium]` `[patch]` Edge case: 30 tries for each step can miss a fitting group — 100 tries now. A longer retry after the bisection changed the result of none of 431 random lists, so it is not in the code.
  - `[medium]` `[patch]` Edge case: the fitting group is thrown away, so `no-text` can be wrong — the group is now a candidate in each try.
  - `[medium]` `[patch]` Edge case: `no-text` also means "no text at the share" — comment and UX text corrected.
  - `[low]` `[reject]` Edge case: `excludedPairs` with an unknown stat — only `jewelPool` makes the pairs, from the same modifiers.
  - `[low]` `[reject]` Edge case: a negative `more` value — no pool text has one, and GM-53 covers only `increased`.
  - `[low]` `[patch]` Blind: `not-in-game` stat comes back — same as above.
  - `[low]` `[patch]` Blind: a stat in both slots — same as above.
  - `[medium]` `[patch]` Blind: the fitting group is thrown away — same as above.
  - `[medium]` `[patch]` Blind: "does not fit" is a heuristic — same as above, and AD-53 says so.
  - `[medium]` `[patch]` Blind: `no-text` has a second cause — same as above.
  - `[low]` `[patch]` Blind: the data test claims a fourth modifier that it never adds — it adds one now.
  - `[low]` `[reject]` Blind: the test of found triples shares code with the check — known limit, and a real rare jewel is the cure (deferred entry).
  - `[low]` `[patch]` Blind: the comment on `TAG_WORDS` is false and `Area` is missing — both corrected.
  - `[low]` `[patch]` Blind: a range mismatch is silent — throws now, with a test. Negative `more`: rejected as above.
  - `[medium]` `[patch]` Blind: a stat outside the pool throws only when its triple is dear, and both texts are lost — such a triple now goes to `leftOut`.
  - `[medium]` `[patch]` Blind: the Good search leaves characters unused — a last step adds groups. The real Emerald text went from 210 to 234 characters and from 20.0% to 20.9% right.
  - `[medium]` `[patch]` Blind: the PRD and the builder follow different Good rules — same as the intent row.
  - `[low]` `[patch]` Blind: the budget times only 0.25 Divine — it times 0 now.
  - `[low]` `[reject]` Blind: `Math.exp` can differ between engines — each engine still gives a checked text.
  - `[low]` `[reject]` Blind: the affix names have no age check — a new name can only add a wrong mark. The table states its source and patch.
  - `[low]` `[patch]` Blind: AD-53 lacks the piece minimum of five letters for one word — added.
  - `[false]` `[reject]` Blind: PRD and spine became final without a new version — the drafts were never on `master`.
  - `[medium]` `[patch]` OCR: the Jackpot search can leave out triples that would fit — same as the edge-case row.
  - `[low]` `[patch]` OCR: the data test never adds a fourth modifier — same as the blind row.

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

## Auto Run Result

Status: built

- **Change:** pure functions in `packages/core/src/rare-jewels/` make the Jackpot and the Good search text of one Jewel Type, with the triples that each text finds and leaves out. Nothing changes on screen.
- **Files:** the affix names (`jewel-affix-names.ts`), the pool (`jewel-pool.ts`), the rebuilt item text (`jewel-text.ts`), the pieces (`search-pieces.ts`), the public function (`stash-search.ts`), its parts (`stash-search/`), a test beside each module, and the exports in `index.ts`.
- **Review:** 38 findings. 24 rows are patched (medium 13, low 11), 1 is deferred and 13 are rejected. The reasons are in the log above.
- **Follow-up review:** recommended, because more than one medium finding was patched. The risk is the last step of the Good search and the changed fit search, which no reviewer has read yet.
- **Verification:** `pnpm check` passes. Unit and data tests of `rare-jewels`: 216 pass.
- **Budget:** all six texts at a threshold of 0 took 12 s during `pnpm check`. A long list now gets fewer full rebuilds, and the same case takes 3.5 s alone. The texts for real prices did not change.
- **Residual risks:** the match is proven on rebuilt item texts, with one real copied jewel as evidence. Ruby and Sapphire have no prices yet. GM-84 is open.

## Code Review

### 2027-01-01 — extra review, depth high

**Code review complete.** 0 `decision-needed`, 13 `patch`, 0 `defer`, 13 rejected.

Lenses: enclosing-flow, cross-file-history, verification-gap, intent-alignment, standards-and-context, ocr-delegate. Not run: security-concurrency (no such surface) and impeccable-design-review (no page file).

- [x] [Review][Patch] The last step of the Good search did not check the share again. Five lenses found it, and none could make it fail on real pools. The step now keeps the old text when the share would fall, and a test with a built case holds it. [packages/core/src/rare-jewels/stash-search/good-groups.ts:115]
- [x] [Review][Patch] No test covered `no-text` for a Good search that cannot reach the share. [packages/core/src/rare-jewels/stash-search.test.ts:73]
- [x] [Review][Patch] Exact kind counts on live data would block a deploy after a new Weights File. The test now checks that no kind holds a forbidden pair. [packages/core/src/rare-jewels/stash-search.data.test.ts:120]
- [x] [Review][Patch] The form test refused a piece such as `cold r`, which AD-53 allows. [packages/core/src/rare-jewels/stash-search.data.test.ts:98]
- [x] [Review][Patch] The rule for two modifiers on one jewel had three copies. `canCoexist` is the one copy now. [packages/core/src/rare-jewels/legality.ts:108]
- [x] [Review][Patch] The check of the threshold was a copy of `assertThreshold`. [packages/core/src/rare-jewels/stash-search.ts:122]
- [x] [Review][Patch] The runbook for a new Weights File did not name a missing affix name, and the list of timed gates lacked AD-53. [AGENT-WORKFLOW.md:35, 74]
- [x] [Review][Patch] The PRD and AD-53 each said that the other settles how the page gets the pool. Story 6.2 settles it. [prd-rare-jewels.md:396]
- [x] [Review][Patch] The spine gave the pool a place in `contracts`, and the code has it in `core`. Story 6.2 now names the schema as a first change of its own, if the pool travels as a file. [arch-spine-rare-jewels.md:515]
- [x] [Review][Patch] No story carried the credit that poe.re asks for. Story 6.2 and the UX companion have it now. [story-copy-a-stash-search-with-one-click.md]
- [x] [Review][Patch] Two labels still said "E01 to E05", and `game-mechanics.md` had an old date.
- [x] [Review][Patch] Gap sweep: no test held the last step of the Good search after the share check came in. [packages/core/src/rare-jewels/stash-search.test.ts:73]
- [x] [Review][Patch] Gap sweep: the new runbook step gave one wrong remedy for four messages. [AGENT-WORKFLOW.md:79]

Rejected:

- A piece can match the name line of a magic jewel, for example `e of a` in `Sapphire of Acclimatisation` (two lenses). True, and out of scope by the contract: no work to leave out magic items. The loss is one wrong mark.
- The budget inside `pnpm check` is not recorded (standards). The timed case runs there and passed under 8 s after the fix.
- Ten descriptive notes of the intent lens: one layout proof from a magic jewel, one shared matcher, a guessed tag list, invented prices for Ruby and Sapphire, "cannot fit" as a search result, spare characters for accuracy, kind counts from masks, the narrow test of other types, the caller's list, and lists in place of counts. Each one is a documented limit or a choice that the contract allows. None names a wrong result.

Broken guards of this pass: the share check after the last step, the share check for a first triple, and `canCoexist` always true. Each break failed at least one test. The runbook step was tried: without one name, `pnpm test:data` prints `jewel pool: explicit.stat_1004011302 has no affix name`.

## Acceptance

2027-01-01: the owner accepted the story. The copied texts marked the right jewels in the game: Emerald Jackpot, Emerald Good and Ruby Good. Ruby Jackpot and both Sapphire searches had no text yet, so nobody has tested them. GM-84 is confirmed. The first real copied rare jewel is a test now (`real-jewel.test.ts`), and `deferred-work.md` says which copies are still missing. Story 6.2 records a false hit of the Good search.
