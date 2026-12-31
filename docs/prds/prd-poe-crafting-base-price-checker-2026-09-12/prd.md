---
title: PoE2 Crafting Base Price Checker
status: final
revision: 55
created: 2026-09-12
updated: 2026-12-31
sources:
  - docs/briefs/brief-poe-crafting-base-price-checker-2026-09-12/brief.md
  - docs/briefs/brief-poe-crafting-base-price-checker-2026-09-12/addendum.md
  - docs/sprint-change-proposal-2026-09-13.md
  - docs/sprint-change-proposal-2026-09-19.md
  - docs/stories/archive/sprint-change-proposal-2026-10-11.md
  - docs/stories/archive/spec-poesessid-sync/SPEC.md
  - docs/stories/archive/spec-tracked-hybrid-mods/SPEC.md
  - docs/forge/loot-filter-integration/forged-idea.md
  - docs/sprint-change-proposal-2026-11-14.md
  - docs/domain/game-mechanics.md
inherits:
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/WEIGHTS-FILE-SCHEMA.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/AGENT-WORKFLOW.md
---

# PRD: PoE2 Crafting Base Price Checker

## 0. Document Purpose

This PRD is the requirements layer for a single-player tool that answers one question: *is this base worth picking up?* It is written for the agents that build the tool and for the workflows that turn it into epics and stories.

**Altitude.** This document states what the player gets and why it matters, including the business rules that decide the ranking or what the player can rely on, such as how an Item Class's EV is computed. It states each such rule once, with its formula or predicate when that is the clearest form. It never states how the rule is implemented. File shapes, field rules, mechanism predicates, thresholds the architecture chose, and every version number live in `ARCHITECTURE-SPINE.md` and its companions, and this document points at them by stable id. A sentence here that would change if the architect chose a different mechanism for the same player need is a defect in this document, not a requirement.

**Words and controls.** `EXPERIENCE.md` owns every string the page prints and every control mechanic. This document states the promise that each string keeps. A copy edit therefore never needs a PRD edit.

**Inheritance.** `ARCHITECTURE-SPINE.md` is settled and its decisions are inherited, not re-decided. A citation `(AD-n)` names the decision and its rationale. Under **AD-0**, a companion section an AD delegates to binds exactly as that AD, so a citation to `WEIGHTS-FILE-SCHEMA.md` is a citation to the architecture. The spine's *Retired AD map* is the authority for any id that no longer resolves.

**Conventions.** §3 defines every domain noun and the rest of the document uses those terms verbatim. FRs are numbered globally, FR-1 to FR-38, and a number is never reused or reassigned. A bullet marked *(PRD-owned)* is a product decision this document owns, and the architecture does not adjudicate it. A heading marked *Architecture-owned* names a capability whose acceptance conditions live in the cited decision rather than here; a workflow turning this document into stories reads the cited decision for acceptance rather than the bullets below it. Revision history lives in `.memlog.md` and git, not here.

## 1. Vision

Farming crafting bases is among the most reliable ways to make currency in Path of Exile 2's endgame, and memory gates the method entirely. The method only pays once the player knows which Item Classes are worth crafting on, which Base Types are worth selling raw, and which modifier combinations sell. The player buys that knowledge with weeks of picking up everything, crafting on it, price-checking the result, and slowly committing the answers to memory. League resets destroy that learned knowledge several times a year (GM-38), at exactly the moment the knowledge is worth the most.

This tool replaces the memorisation with a ranked list. A background sync prices a curated set of base-and-modifier combinations against the official trade API. A static web view ranks **Item Classes** by expected payout per craft, beside the Base Types worth selling uncrafted. The view counts only outcomes above a threshold that the player sets, and subtracts the expected cost of the craft, failures included (FR-26). The player reads the list before a play session, or whenever the economy is worth a look. The list is precomputed, so it never blocks on a live API call.

The ranking is not "most expensive base," and everything else in the system exists to make that distinction hold. An Item Class with one jackpot Combination and an Item Class with many moderate Combinations swap places as the threshold moves. For that reason the threshold is a dial the player turns, rather than a constant that someone compiled in. The sync, the schemas and the view all exist to make that one number right, and to make that number honest about what it rests on.

## 2. Target User

### 2.1 Jobs To Be Done

- **Decide, at a glance, what to pick up this week.** Functional: convert a live market into a short ordered list of what is worth inventory space — the Item Classes worth crafting on and the Base Types worth selling raw.
- **Stop paying the memorisation tax.** Emotional: the relief of not holding a top-five list in your head, and of not losing that list at every league start.
- **Know when a figure cannot be trusted.** The player must be able to tell figures apart, row by row. A figure that rests on measured odds and a current price must read differently from one that rests on something weaker. If the tool does not tell the player, the player will trust the placeholder six months later.
- **Spend time playing, not crafting.** Contextual: the binding constraint is the player's own time. Outcomes below the player's threshold are worth nothing to him, because that much currency turns up simply from playing. Such outcomes must therefore contribute nothing to the ranking.
- **Keep a tool alive for a year without the tool becoming a second job.** The maintenance surface is a first-class concern: no credential the product requires, no server to patch, no account system. The one optional credential, a sync session cookie (FR-20), never gates a run and rots harmlessly.

### 2.2 Non-Users (v1)

- **Anyone who is not the author.** The author publishes the tool openly but does not advertise it. Friends with the link and passers-by are welcome and explicitly not courted — no growth goal, no monetisation, no advertising.
- **Players wanting advice on an item already in hand.** The augment decision is excluded by design (§6).
- **Rare-item crafters.** This PRD stays scoped to normal and magic bases (GM-10). Rare `Ruby`, `Emerald` and `Sapphire` jewels are owned by the separate [Rare Jewels PRD](../../initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md).
- **Anyone needing their own settings.** No account, no per-user persistence, no sharing (AD-15). The tool may assume one player's thresholds, one player's playstyle, and one player's judgement about when to trust the tool. That freedom is load-bearing.

### 2.3 Key User Journeys

There is a single operator, a single role, no authentication and no multi-device handoff. These journeys are therefore written in the template's lighter form.

- **UJ-1. The pre-session read.** The player is about to map for two hours. The player opens the view, glances at the top five rows under his current threshold — Item Classes to craft on, Base Types to sell raw — notes the two or three Chase Combinations on each crafted row, and closes the view. He picks up accordingly for the rest of the session.
- **UJ-2. The threshold turn.** The player is now richer than at league start. He sets a higher threshold. The list follows at once. Steady moderate rows fall and jackpot rows rise. He re-reads the new top five.
- **UJ-3. The drill-down.** The player is unsure why an unfamiliar Item Class ranks third. He expands that row and reads the full tracked Combination list. The list shows which Combinations have a price, at what price, whether each price can be trusted, and which Combinations returned no listings.
- **UJ-4. The trust check.** The player notices a row that ranks suspiciously high. The row itself says that its price is not current enough to act on, and that its odds are estimated. He discounts that row rather than acting on it.
- **UJ-5. The curation pass.** The player reviews deliberately after a few weeks, working through the Combinations he tracks against each Item Class. He sees three Combinations that have returned no listings all league, and one Combination flagged unresolvable since the last patch. He opens `data/tracked.json`, tombstones the dead Combinations with a reason, pins one Combination he wants watched closely, and commits. The next sync run reflects the edit.
- **UJ-6. The league reset.** A new league starts. The player edits the active league in `data/config.json` and commits. The ranking shows the previous league's prices under a label that names their league, and never as prices of the new league. The first price of the new league ends them (FR-31). The ranking then refills in about a day and a half (about 36 hours) when sync uses the optional session cookie. Without it, the refill takes an estimated three days (about 70 hours), inferred from about 50 searches an hour and not measured. The player accepts both paces (FR-20, SM-C1).
- **UJ-7. The filter refresh.** After the pre-session read, the Payout Threshold and Craft Recipe stay where he left them. The player saves a fresh Pick-up Filter over last session's and reloads it in the game. For the rest of the session, his Base Filter hides what he never wants. The bases worth picking up show in a treatment that says whether to craft on them, sell them raw or identify them and check the rolls. He reads no list in the middle of a map.

## 3. Glossary

Downstream readers and workflows use these terms exactly. A synonym introduced anywhere is a discipline violation. Each entry is a definition; the shape and the rules behind it are the cited decision's, and the spine's *Core entities* section carries the entity diagram.

- **Item Class** — one of the classes of item the game distinguishes, and the unit the tool's crafted branch ranks (FR-3). A modifier pool belongs to a class (GM-17), so the class is the level at which a Combination is curated, priced and valued (AD-5, AD-11). It is the finest unit the crafted branch values: a class holds several Base Types, and the branch does not descend to them (FR-1). The view names a class by the name the player already uses for it *(PRD-owned; naming in `EXPERIENCE.md`)*.
- **Base Type** — a specific item base in PoE2, identified by the trade API's own id and never re-encoded (AD-5). A Base Type is what the **raw** branch ranks (FR-3).
- **Modifier Reference** — the canonical identity of what a curator tracks in one affix slot. It is either one **Stat Line**, or every Stat Line of one **Hybrid Modifier** (AD-5, FR-34). Each Stat Line in it is a trade stat id with a closed value band, or a stat id with no value at all for a line that rolls no number. A Modifier Reference names what the trade API can filter on: its Stat Lines, never a game modifier's own identity.
- **Hybrid Modifier** — a game modifier that publishes more than one Stat Line. A curator tracks it as one Modifier Reference, and the tool prices it as that modifier, not as one of its Stat Lines (FR-34).
- **Tracked Entry** — one unit of the curated workload, of exactly one of two kinds, each carrying a declared **Item Level Floor** and a **Curation Status** (AD-5, AD-12):
  - a **crafted** entry names an Item Class, a prefix Modifier Reference and a suffix Modifier Reference. Both affixes are required (FR-34);
  - a **raw** entry names a Base Type and no affixes.

  The two kinds are told apart by **what the entry names**, never by craftedness inferred from absent fields, so a crafted entry and a Raw Base are never confused (AD-5). Each Modifier Reference carries a hand-written, display-only **Accepted Tier** label (FR-22).
- **Raw Base** — a raw Tracked Entry: an uncrafted white base, the one case where selling the base may beat crafting on it. The Raw Bases of an Item Class are also the bases of that class the player would craft on. For this reason, they are the bases the Pick-up Filter names (FR-36) *(PRD-owned)*.
- **Combination** — the outcome a Tracked Entry describes: this Item Class carrying this prefix and this suffix. A Raw Base describes the degenerate Combination of an uncrafted base, and the Payout Threshold applies to it exactly as to any other (FR-3, AD-17).
- **Chase Combination** — one of the most expensive Combinations that count toward an Item Class's EV. The collapsed ranked row shows it, so the player knows what to look for without expanding the row (FR-2).
- **Tracked List** — the complete curated set of Tracked Entries, held in `data/tracked.json`. It is at once what the tool watches and the tool's entire request budget (AD-12).
- **Item Level Floor** — the lowest item level at which a Tracked Entry's outcome can roll, declared per entry by the curator from its Accepted Tier (FR-22). A crafted entry counts toward its Item Class's EV only when its floor is at or below the Crafting Item Level (FR-38). A Raw Base's floor scopes its price (FR-3).
- **Crafting Item Level** — the item level the player crafts at, chosen in the view. It scopes the Eligible Pool of every crafted EV and decides which crafted entries count. It is a cap: no Tracked Entry whose Item Level Floor is above it shows anywhere (FR-38, AD-17).
- **Accepted Tier** — for a modifier, the one tier worth chasing, expressed as the Modifier Reference's band and labelled beside it as a string such as `T1` or `T2` (AD-5, AD-11). The label is display-only: nothing derives it, validates it, joins it to the Weights File, or keys on it (FR-22).
- **Curation Status** — exactly one of `active`, `pinned` or `pruned` (AD-12). A `pinned` entry is refreshed ahead of the rotation as AD-7 orders it, within the cap AD-7 sets; a `pruned` entry is a tombstone carrying its reason, excluded from sync and from the ranking (AD-7, FR-15).
- **Refresh Rotation** — the deterministic order in which Chunks refresh the Tracked List over many runs (AD-7, FR-17).
- **Price Observation** — an observed price for a Tracked Entry, normalised to Divine and stamped with its observation time, league and exchange observation (AD-16, AD-19, AD-20). It exists only where there is an observation; attempt-scoped facts live on the Dataset entry instead (AD-9).
- **Price State** — exactly one of `priced`, `no-listings`, `not-yet-synced` or `unresolvable`; absence is never zero, null or a missing key (AD-9). `not-yet-synced` carries a reason (FR-9).
- **Divine** — the single currency denomination that crosses every boundary: every price, every Craft Cost and the Payout Threshold (AD-20, AD-17).
- **Payout Threshold** — the player-set gross price, in Divine, below which a Combination's outcome contributes nothing to a ranking (AD-17).
- **Craft Recipe** — a named crafting currency composition. Which recipe is active changes the ordering, not only the cost. v1 ships two: greater transmute plus greater augment, and perfect transmute plus perfect augment *(PRD-owned; FR-26)*.
- **Craft Cost** — the expected Divine cost of one Craft Recipe attempt on an Item Class, computed from synced exchange rates (AD-20) under the stop-early rule (FR-26).
- **Expected Value (EV)** — the ranking figure: the threshold-truncated expected payout of an Item Class under a Craft Recipe at the Crafting Item Level, less Craft Cost (FR-1, AD-17). A Raw Base's EV is its price (FR-3).
- **Stat Line** — one trade-API-visible stat that a game modifier publishes; a modifier may publish several, and they roll together (GM-14, AD-11). A Modifier Reference names one Stat Line, or every Stat Line of a Hybrid Modifier (FR-34).
- **Modifier Weight** — one entry of the Weights File: one tier of one modifier in one Item Class and affix slot, carrying its spawn weight and its Stat Lines as published (AD-11, `WEIGHTS-FILE-SCHEMA.md`).
- **Weights File** — the externally produced file of Modifier Weights that `WEIGHTS-FILE-SCHEMA.md` defines. It is a v1 prerequisite, not an enrichment: it is the only source of pool membership, tier value ranges and item-level availability (AD-11, FR-30).
- **Trade Catalogue** — the committed mirror of the trade API's own data endpoints, refreshed on command at patch cadence. It is an identity and validation authority only and contributes nothing to the Eligible Pool (AD-25).
- **Eligible Pool** — the set of Modifier Weights that can roll in one Item Class and slot, scoped to the Crafting Item Level before any probability is computed (AD-11, AD-17). A pool declared anything other than `complete` makes its Item Class Unrankable.
- **Provenance** — what a derived figure rests on, in a three-value order from weakest to strongest: `absent` (an upper bound from a partial pool, not an estimate), `uniform-prior` (an invented weight), `measured` (a weight someone measured, never ground truth; R-3) (AD-10). Every derived figure carries the weakest Provenance and the oldest timestamp of its inputs.
- **Unrankable** — an Item Class the tool excludes from the ordering because its Eligible Pool is incomplete or absent, because its Tracked List entries contradict the Weights File, or because a slot has nothing to roll, under every Craft Recipe or under one; it appears in a separate group with the reason (AD-17, FR-4).
- **Chunk** — one bounded, resumable unit of sync work, sized at runtime and never configured (AD-7).
- **Dataset** — the published snapshot of the latest Price Observation per Tracked Entry, together with the current exchange rates (AD-19, AD-20).
- **Base Filter** — the player's own third-party item filter, which decides everything the Pick-up Filter does not name. The tool neither reads nor edits it.
- **Pick-up Filter** — the in-game item filter the view generates from the ranking under the current Payout Threshold, Craft Recipe and Crafting Item Level. It names bases and says what each is for, never Combinations (FR-35).
- **Sync Report** — the published structured record of a sync run: requests consumed per source, unresolvable entries, entries not reached in this Chunk *(PRD-owned)*, pinned-starvation records, the measured pool-coverage fraction with its denominator, and the date of the last Tracked List edit (AD-7, AD-12, AD-27, FR-25).

## 4. Features

### 4.1 The Ranked List

**Description.** The Ranked List is the product's first screen. In most sessions the player reads nothing else. It is one ordered list, most profitable first, spanning both of the product's ranked units (FR-3). A crafted row carries its EV and the Combinations worth chasing on it. Every row says what its figure rests on. The browser ranks on every input change, so the Payout Threshold reorders at once (AD-4). Realises UJ-1, UJ-2, UJ-3.

**Functional Requirements:**

#### FR-1: Rank by threshold-truncated expected value

The player sees one list, spanning both ranked units FR-3 defines, ordered by EV under the active Craft Recipe, the current Payout Threshold and the Crafting Item Level (FR-38). Realises UJ-1.

**Consequences (testable):**
- For a crafted Item Class, the ranking figure is (AD-17):

```
EV = ( Σ P(combo) × price(combo) over Combinations that are priced and whose price ≥ Payout Threshold ) − Craft Cost
```

- The Payout Threshold compares against a Combination's gross price, never its price net of Craft Cost; Craft Cost is subtracted once per Item Class, not once per Combination (AD-17).
- A Combination whose Price State is not `priced`, or whose Curation Status is `pruned`, contributes nothing to the sum — not zero, nothing. Pruning therefore changes the ranking (AD-9, AD-12).
- An Item Class whose priced Combinations all fall below the Payout Threshold is still ranked, at an EV of minus its Craft Cost; it is not Unrankable (AD-17).
- An Item Class with no priced Combination has no EV and is not ranked, because a missing price is not zero. The list shows it after every ranked row *(PRD-owned)* (FR-9, AD-17).
- A crafted row's payout term describes the **Item Class, not any one base in it**: the price behind a Combination is the asking price for that Combination across every Base Type in the class, so a strong base in the class is understated and a weak one overstated (FR-13). The probability term carries no such spread, because the modifier pool genuinely is the class's. This is an accepted property of the figure rather than a defect — the player crafts on whatever the class gives him, so the class is the decision the number is for — and the view does not claim otherwise *(PRD-owned)* (AD-16, AD-17).
- **No Base Type outside the Item Class contributes to that price** *(PRD-owned)*. An Item Class is valued against its own Base Types alone, so an Item Class the player would never craft on can neither inflate nor depress one he would. The spread above is therefore bounded by a single Item Class, and the ranking separates two Item Classes that a coarser unit would have averaged into one row (AD-16, AD-17).
- Changing the Payout Threshold reorders the list without a sync (AD-4).
- The player chooses which Craft Recipe is active, and changing it reorders the list without a sync, as the Payout Threshold does. The ranking is read under one recipe at a time and is not recipe-invariant: the same Item Class can sit at a different rank under each recipe *(PRD-owned)* (FR-26, AD-17).
- The price of a Combination is the asking price of any item in the Item Class whose rolls satisfy the Combination, at any item level, because a buyer pays for rolled values and not for item level *(PRD-owned)*. The probability of the Combination is scoped to the Crafting Item Level, because the level the player crafts at sets what can roll (GM-11). A Combination whose Item Level Floor is above the Crafting Item Level contributes nothing to the sum — not zero, nothing (AD-17, FR-22, FR-38).
- A Tracked List in which two Tracked Entries on one Item Class could be satisfied by a single item is refused at load, because the sum is over a partition (AD-17, FR-16).

#### FR-2: Show Chase Combinations on each collapsed row

Each crafted row names the Combinations most worth chasing on that Item Class, without the player expanding the row. Realises UJ-1.

**Consequences (testable):**
- Chase Combinations are ordered by price, highest first; a tie breaks by contribution to EV, then by Combination (AD-17). A price-first order could advertise a Combination the player will essentially never roll, which FR-8 answers.
- The collapsed row shows a small, scannable number of Chase Combinations. The player expands the row to see the rest. `EXPERIENCE.md` sets the number *(PRD-owned)*.
- Only Combinations at or above the Payout Threshold appear, so the set changes with the Payout Threshold.
- An Item Class whose priced Combinations all fall below the Payout Threshold shows no Chase Combination, and its EV is negative by its Craft Cost.

#### FR-3: Rank Raw Bases on a separate branch, visibly labelled

Uncrafted white Base Types rank in the same list, valued as a sale rather than a craft, and labelled as uncrafted.

**Consequences (testable):**
- The two branches rank **different units**: the crafted branch ranks Item Classes and the raw branch ranks Base Types. The rest of the document cites this statement. The list is therefore mixed. Each row tells the player whether to craft on it or to sell the base uncrafted. That way a reader never takes a class for a base or a base for a class *(PRD-owned; treatment in `EXPERIENCE.md`)*.
- A Raw Base's EV is its observed price with zero Craft Cost. A Raw Base is never a summand in any Item Class's EV sum (AD-17).
- The Payout Threshold applies to a Raw Base as to any Combination: a Raw Base priced below it leaves the ordering, and is not ranked at its price (AD-17).
- Colour alone never carries the distinction between a Raw Base row and a crafted row (NFR-10).
- A Raw Base is priced as a white base in its as-dropped condition (AD-16).

#### FR-4: Surface Unrankable Item Classes outside the ordering

Item Classes that `core` cannot rank honestly appear in a separate group, each with its reason. They are neither dropped silently nor ranked anyway.

**Consequences (testable):**
- An Item Class whose Eligible Pool for either slot is not `complete`, or for which the Weights File publishes no pool at all, is Unrankable and leaves the ordering. `core` never substitutes an invented pool (AD-17).
- An Item Class whose Tracked List entries fail a cross-file check against the Weights File is Unrankable for that reason and leaves the ordering, **even though its pool is `complete` and published**. This is a third cause, not a variant of the first two: the producer published what it promised and the curation disagrees with it (AD-17).
- Unrankability governs the crafted branch only. A Raw Base needs no Eligible Pool and ranks regardless, so an Item Class can sit in the Unrankable group while Base Types belonging to that class rank on the raw branch, each labelled for what it is (AD-17, AD-11, FR-3).
- The view shows a reason for each Unrankable Item Class *(PRD-owned)*. The reason tells apart exactly five causes:
  - the producer declared a pool it could not guarantee
  - the producer never published the class
  - the producer published the class, and the tracked entries contradict it
  - a slot of the class's pool holds nothing that can roll, either in the published pool or after a Craft Recipe's restriction at the Crafting Item Level (AD-17)
  - under a Craft Recipe at the Crafting Item Level, the augment has nothing left to add after the transmute (AD-17)

  FR-9's rule against collapsing distinct causes into one state applies here too. `EXPERIENCE.md` owns the words.
- A cause that holds under one Craft Recipe only reads differently from a cause that holds under every recipe *(PRD-owned)*. The player can tell that such a class may rank under another recipe.
- **One reason covers every cross-file check** *(PRD-owned; the checks: AD-17)*. The failed check and the failed entry are diagnosis, not a player-facing reason. The player asks which classes he cannot rank. He does not ask why each one broke. `EXPERIENCE.md` decides where the diagnosis shows.
- The count of Unrankable Item Classes is visible without expanding the group *(PRD-owned)*.
- A probability derived from a `partial` pool renders as unknown, not as a number, because it carries Provenance `absent` (AD-17, AD-10, FR-10).
- Coverage — the share of tracked Item Classes with a complete pool — is measured before any view work, re-measured on every Weights File regeneration, and published in the Sync Report with its denominator (AD-27, FR-25). It is **reported, not a gate**: no threshold and no layout binds to it, and how prominently the Unrankable group sits beside the ranking is UX's (`EXPERIENCE.md`) *(PRD-owned)*.

#### FR-5: Bound the ranked list to a readable length

The list answers a question rather than presenting an inventory.

**Consequences (testable):**
- The ranked list opens at about one screen of rows. That length comfortably exceeds the "top five" that the player acts on. The remaining rows sit behind an explicit expand control. `EXPERIENCE.md` sets the count and the control *(PRD-owned)*.
- Where no ordering exists between the two ranked units that FR-3 defines, the bound applies to each unit separately (FR-3, FR-26).
- The bound is a display concern only. The Payout Threshold still reorders across the whole Tracked List (AD-4).

### 4.2 The Payout Threshold Control

**Description.** The Payout Threshold sets what counts as a win. It is a control rather than a constant: about a quarter of a Divine in early endgame, a Divine or more once the player is richer, and rising through a league. An outcome below it is worth nothing to him, because that much currency turns up simply by playing. Realises UJ-2.

**Functional Requirements:**

#### FR-6: Set the Payout Threshold and see the list reorder immediately

The player sets the Payout Threshold directly, and the list follows at once with no round trip. Realises UJ-2.

**Consequences (testable):**
- The control is denominated in Divine, the same unit as every price and every Craft Cost it filters (AD-17, AD-20).
- The list follows the value as the player changes it, with no separate commit step *(PRD-owned)*. `EXPERIENCE.md` owns the control and its input behaviour.
- A change needs no network request and no sync (AD-24, NFR-6).
- A change also changes which Chase Combinations a collapsed row shows (FR-2, AD-17).
- A Raw Base is subject to the threshold exactly as a crafted Combination is (FR-3, AD-17).

#### FR-7: Remember the Payout Threshold between visits

The Payout Threshold survives a page reload. No other view state is promised persistence. Realises UJ-2.

**Consequences (testable):**
- The value persists only in the viewer's own browser storage: no backend, no account, no authenticated request (AD-15).
- Open panels, toggles and the expanded list may reset on reload. UX decides whether any of them survives (`EXPERIENCE.md`).

### 4.3 Combination Detail and Segregated Unknowns

**Description.** The player expands a ranked row and sees every Tracked Entry on it, priced and unpriced alike: what the ranking is built from, and what it deliberately excludes. A Combination with no listings is either a jackpot or junk, and listings cannot tell which, so the unknowns stay out of the ranking without being called worthless. Realises UJ-3, UJ-5.

**Functional Requirements:**

#### FR-8: Expand a ranked row to its full tracked Combination list

Opening a row shows every Combination behind its figure, each with whether its price can be trusted. Realises UJ-3, UJ-5.

**Consequences (testable):**
- Every Tracked Entry on a crafted row's Item Class appears, whether or not it cleared the Payout Threshold (AD-17; treatment `EXPERIENCE.md`). A raw row expands to the single entry it names (FR-3).
- `pruned` tombstones are included, set apart from live entries and each showing its prune reason, so UJ-5's review need not open the file (AD-12; treatment `EXPERIENCE.md`).
- Each entry shows its Combination, its Price State, its price in Divine where priced, and the listing count the estimate rested on. It also shows whether its price can be trusted (AD-9, AD-16, FR-12).
- Each entry below the Payout Threshold is visibly marked as contributing nothing to the EV; it is shown, never hidden (AD-17; treatment `EXPERIENCE.md`).
- Each entry that counts toward the EV shows its odds per attempt and its share of the payout before Craft Cost. An entry that counts for nothing, or has no price, shows no odds (AD-17; treatment `EXPERIENCE.md`).

#### FR-9: Never present a missing price as worthless, and make the cause knowable

The four Price States stay four different things as data, and the view never collapses one into another. Realises UJ-3, UJ-5.

**Consequences (testable):**
- No Price State reads as worthless: never as zero, as a blank, or as a bare dash (AD-9).
- `no-listings` is presented as an open question, never as an answer that the Combination is junk (AD-9).
- `unresolvable` entries are shown, not merely omitted; their presence is the symptom of a game patch (AD-9).
- `not-yet-synced` carries a reason that the player can learn, not merely a stored one. The reason is exactly one of three causes: the entry was never synced, its observation is from another league (FR-31), or its currency has no exchange rate (FR-23).

### 4.4 Provenance and Freshness Surfacing

**Description.** Every price is an asking price, and the system never observes a sale. A probability rests on whatever the Weights File's producer could source, which is expected to be uneven. A view that renders a placeholder identically to a well-founded figure keeps the player's trust months after the figure stopped deserving it; this feature exists to prevent that. Realises UJ-4.

**Functional Requirements:**

#### FR-10: Say when a figure rests on something weaker than a measured, current price

Every figure says when it rests on something weaker than a measured, current price. Realises UJ-4.

**Consequences (testable):**
- Each derived figure carries the weakest Provenance and the oldest timestamp of every input, with no exception; the three-value order is §3 *Provenance*'s (AD-10).
- Provenance is derived only from the sources AD-10's table names, and the view never prints the words of the Weights File's per-tier source marker on screen (AD-10).
- Provenance belongs to an Item Class under one Craft Recipe. One invented tier among the tiers that a recipe can roll on an Item Class makes every probability of that class under that recipe read `uniform-prior`. Two recipes on one Item Class can therefore carry different labels, and a recipe switch can change the mark on a class's row. That is the consequence FR-11 turns on, and it is deliberate (AD-10).
- A `measured` figure is plain. A figure that rests on anything weaker is visibly degraded. The view shows `absent` as unknown, never as a number (AD-10, AD-17). `EXPERIENCE.md` owns the treatment. Colour alone carries neither distinction (NFR-10).
- The exchange observation that normalised a price participates in Provenance like any other input (AD-20).

#### FR-11: Show which figures rest on estimated roll odds

The player can tell which figures rest on estimated roll odds. Realises UJ-4.

**Consequences (testable):**
- The condition is read from the loaded data, never assumed of v1 or fixed at build time (FR-30, AD-10).
- The per-row mark is required (FR-10). It discriminates between ranked rows, never within one (AD-10).
- A `uniform-prior` mark means something in this pool was invented; it does not mean the pool is invented throughout (AD-10).
- No mixed-Provenance indicator is required. `EXPERIENCE.md` owns the treatment.

#### FR-12: Say per row whether the price is current enough to act on

Each row says whether its price is current enough to act on, and an unpriced row's answer is as meaningful as a priced row's. Realises UJ-4.

**Consequences (testable):**
- A single dataset-level timestamp is never the only freshness signal; rows refresh at different times (AD-7, AD-10).
- The age is the observation's where one exists, the last attempt's otherwise (AD-9, AD-10).
- Observation age and attempt age are different facts. A price that is three days old and a search that has found nothing for three days never read as the same fact (AD-9).
- What counts as current enough is a cut-off. AD-10 owns its existence and the clock it reads. `EXPERIENCE.md` owns its value and every display rule *(PRD-owned)*.
- The view never presents a never-synced row as aged or current. The player can tell it was never attempted (AD-9).
- A partially refreshed Dataset renders normally; per-row freshness makes that honest (AD-19).

#### FR-13: Never present an asking price as a sale

The page never presents an asking price as a sale, and never implies that the player achieved a price. Realises UJ-4.

**Consequences (testable):**
- Prices are current asking prices from live instant-buyout listings (AD-12, AD-16).
- No copy implies an observed sale or an achieved price. `EXPERIENCE.md`, *Voice and Tone*, owns the wording rules.
- This rule is the *only* mitigation in the system for Risk R-1 (§9). The player's manual loop had a real-sale correction, and the tool discards it; a copywriting rule does not replace it *(PRD-owned)*.

### 4.5 The Curated Tracked List

**Description.** The Tracked List is two things at once: what the tool watches, and the tool's entire request budget. Curation discipline is therefore a permanent operating requirement. The Tracked List is a hand-owned, committed file that the browser never writes (AD-15, AD-3). The tool cannot discover a Combination nobody told it to watch; v1 records that limitation. Realises UJ-5.

**Functional Requirements:**

#### FR-14: Bound every request to one of three declared sources

Exactly three declared sources may generate a trade API request, and nothing else may; the Tracked List is one of them, which is why it is also the request budget (AD-12).

**Consequences (testable):**
- The Sync Report records requests consumed per source, so budget drift is attributable to a cause (AD-12, FR-25).
- A run validates its premise before spending budget; a failure that invalidates the run aborts it and is visible in the Sync Report rather than only in an exit code (AD-12, FR-25).
- Adding a fifth source is an architecture amendment, never an implementation detail (AD-12).

#### FR-15: Honour Curation Status as schema-level behaviour

`active`, `pinned` and `pruned` are schema members with defined effects, not conventions (AD-12). Realises UJ-5.

**Consequences (testable):**
- A `pinned` entry is selected ahead of `active` entries whenever AD-7 makes it due, and never waits its turn behind them. The number of `pinned` entries is capped, and a Chunk that cannot fund the pinned set plus at least one `active` entry truncates the pinned set and records that in the Sync Report (AD-7; FR-25).
- A `pruned` entry leaves both the sync workload and the ranking sum; its last-good price never contributes (AD-12, AD-17).
- A `pruned` entry carries its reason, and the view shows that reason, so a curator does not re-add a dead Combination and relearn the same lesson each league *(PRD-owned)* (FR-8).

#### FR-16: Reject an overlapping Tracked List at load

*Architecture-owned.* Tracked Entries for one Item Class must describe mutually exclusive outcomes, because the ranking sums over a partition rather than a list. An overlapping Tracked List is refused at load and never reconciled at ranking time (AD-17).

**Consequences (testable):**
- Two entries overlap when one item could satisfy both. AD-17 binds the predicate that decides this, and its branch order.
- The rejection names both offending entries and the slot on which they overlap (AD-17).
- Overlap covers Hybrid Modifiers and a Stat Line named in both affixes (FR-34; AD-17).
- A curator cannot track two Stat Lines of one game modifier as two entries in one slot: the two roll together (GM-14), so one item would be counted twice. The curator tracks that modifier as one Hybrid Modifier reference instead (FR-34).
- Where the Weights File cannot answer the co-occurrence question, the Tracked List still loads; the affected Item Class is already Unrankable (AD-17, FR-4).
- The check runs wherever the list is read: the view, `sync` and the curator's check (AD-17, AD-12).

#### FR-17: Refresh the Tracked List in a defined, deterministic rotation

*Architecture-owned.* The player asks *how often does a row get re-priced?* of every figure on screen, so the Refresh Rotation is a requirement rather than an incidental scheduling choice; its order is AD-7's. Realises UJ-5.

**Consequences (testable):**
- Every Chunk selects entries in one deterministic order, and a `pruned` entry is never selected (AD-7, FR-15, FR-23).
- A never-synced entry is reached before any entry that has been attempted (AD-7).
- An `unresolvable` entry neither disappears from the rotation nor monopolises it, and it rejoins the ordinary rotation the moment its id resolves again (AD-7, FR-24).
- A full pass takes many Chunks; the Sync Report states how many due entries this Chunk did not reach (AD-7, FR-25).

#### FR-18: Surface the Tracked List's age

The player can tell when the Tracked List last changed. A list with no date reads as unknown. Realises UJ-5.

**Consequences (testable):**
- The Sync Report records the date of the last tracked-list edit, and the view shows it unconditionally, so a list running unattended for months is visible as such (AD-12).
- The date never depends on a field a curator must remember to update (AD-12).
- The player never reads an uncommitted date as a committed edit. A list with no date at all reads as unknown, never as a placeholder date (AD-12, AD-9). `EXPERIENCE.md` owns the wording.

**Notes:** The tool cannot show a Combination nobody told it to watch (Risk R-2, §9). FR-18 prompts a periodic deliberate review; it does not close the gap.

#### FR-34: Price Hybrid Modifiers and summed Stat Lines as the player reads them

A curator can track the outcomes the game actually rolls. A Hybrid Modifier is one outcome, and a stat that rolls in both affixes reads to the player as one summed value. The tool prices both as the player reads them, so the high-value Combinations that carry them are priced and ranked *(PRD-owned)*. Realises UJ-1, UJ-5. The capabilities are those of `SPEC-tracked-hybrid-mods` CAP-1 to CAP-8.

**Consequences (testable):**
- A tracked affix can be one Hybrid Modifier. The tool prices it, and derives its probability, as that modifier and never as one of its Stat Lines (AD-5, AD-16, AD-17; CAP-1, CAP-2, CAP-3).
- A crafted entry that names one stat in both its prefix and its suffix, for example % increased Rarity of Items, is priced on the player's summed value of that stat (AD-16; CAP-6). The priced population is therefore wider than the tracked tiers; AD-16 states the accepted effect.
- The ranked list shows a Hybrid Modifier as one affix, with its Accepted Tier label and all of its Stat Lines *(PRD-owned)*. A hybrid label can read like two affixes. This is accepted. `EXPERIENCE.md` owns the format, the overrun and the fallback (CAP-7).
- Every tracked crafted entry has a prefix and a suffix. An entry that lacks either is refused at load (AD-5; CAP-8).
- A malformed Hybrid Modifier reference is refused at load, and the message names the offending Stat Line (AD-5, AD-17; CAP-1, CAP-4).
- Conjunctions of separate modifiers, beyond one stat summed across both affixes, stay out of scope (§7.2).

### 4.6 Background Price Sync

**Description.** Sync works in bounded Chunks, run either by a long-running sync session the player starts once or by a one-Chunk command the player's own scheduler starts again (AD-7). No figure the player sees is computed on a user-facing path, so a slow full refresh is acceptable. This section fixes what a price *is*, because every downstream number inherits the estimate method (AD-16).

**Functional Requirements:**

#### FR-19: Run as a bounded, resumable, single-instance Chunk runner

*Architecture-owned.* The sync process performs one Chunk at a time, invoked by the long-running sync session or by the player's own scheduler (AD-7).

**Consequences (testable):**
- A batch run exits quietly while another run holds the lock, and the session waits for the lock (AD-7); a lock left by a crashed run is recovered and reported rather than wedging the product (AD-7).
- An unattended run that fails is visible in the Sync Report rather than only in an exit code (AD-7, FR-25).

#### FR-20: Route all outbound trade traffic through one rate-limit-adaptive client

*Architecture-owned.* Exactly one adapter issues trade API requests, and it paces itself from the live rate-limit headers so the tool is never throttled or banned (AD-8).

**Consequences (testable):**
- The tool's traffic is paced so that access is never lost; losing it ends the product (R-7).
- No component but the governed client issues a trade request (AD-8, AD-25).
- The mechanism is AD-8's single governed client (AD-8, NFR-9).
- **Sync may use the operator's POESESSID session cookie, and never needs it** *(PRD-owned)*. The cookie is an opt-in that lets a long refresh finish in fewer hours. With no cookie, or with one that has stopped working, sync runs unauthenticated at no cost beyond one console warning, and the run's outcome is unchanged. The console says whether the run was authenticated, and no output or artifact carries the cookie value (AD-30; SPEC-poesessid-sync CAP-1 to CAP-5). The view stays free of credentials (AD-15).

#### FR-21: Estimate a price from the cheapest live instant-buyout listings

*Architecture-owned.* For each Tracked Entry, one search and one fetch produce one Price Observation: the mean of the two cheapest live instant-buyout listings matching that entry, in Divine, or the one listing's price when only one is found (AD-16).

**Consequences (testable):**
- What a search may be built from, and its shape, is AD-16's. The product requirement is only that a search reaches the Tracked Entry's own unit and nothing wider: a crafted entry's search prices its Item Class alone (FR-1), a raw entry's its Base Type alone (FR-3).
- A sample smaller than the full one is valid and the true count is recorded; a search that finds zero listings means `no-listings`, never a price, and nothing else does (AD-16, AD-9).
- Every Price Observation carries when it was taken, which league it was taken in, and the exchange observation used (AD-19, AD-20).
- Whenever the trade site answers a search, the entry records that search's identifier so the view can offer a link to it. The identifier lives on the entry, not the observation, so a `no-listings` row can link as readily as a `priced` one (AD-9, AD-16, AD-24, FR-33).
- Because a curated band may span adjacent tiers, the priced population is deliberately wider than the weighted one; the player accepts the effect on the ordering (FR-29, AD-16, AD-11).

#### FR-22: Declare each entry's Item Level Floor from its Accepted Tier

Each Tracked Entry declares the lowest item level at which its outcome can roll. A stated curation rule gives that level, not a global constant, and the curator writes it by hand *(PRD-owned)* (AD-5).

**Consequences (testable):**
- The Accepted Tier of a modifier is one tier. Where a modifier's tier 1 first appears above the lower Crafting Item Level, the curator tracks tier 1 and tier 2 as separate entries, so that the Combination still ranks at the lower level *(PRD-owned)* (FR-38).
- Where both affixes have such a tier 1, the curator tracks all four pairings of tier 1 and tier 2 *(PRD-owned)*.
- A band covers one tier. This is a curation rule, not a check: the tool does not enforce it *(PRD-owned)*.
- For a Hybrid Modifier, the Accepted Tier and its label apply to the modifier as a whole, never to one of its Stat Lines (FR-34).
- Each entry's floor is the item level its bands need, so the crafted entries on one Item Class can have different floors (AD-5, AD-17). A Raw Base's floor scopes its price (FR-3).
- Choosing the Accepted Tier and writing the Modifier Reference's band are one act. A band never contains one tier and clips another (AD-5, AD-17).
- A band that spans tiers still loads. The tool prices it at its cheap end, it counts only at or above the floor of its highest tier, and below the Payout Threshold it can zero a jackpot (AD-17).
- The Accepted Tier is also a hand-written, display-only label. It lets a ranked row read as tiers rather than value spreads. A missing label still loads and ranks, with a visibly marked fallback (AD-5).

#### FR-23: Normalise every price to Divine at the sync boundary

Raw listing currency never enters valuation; every price the player sees is a Divine figure (AD-20).

**Consequences (testable):**
- `sync` normalises each listing to Divine once, at the sync boundary, and records the exchange observation used (AD-20).
- A listing whose currency has no current rate counts as worth 0 Divine in the price and in the sample size, is never stored unnormalised, and the Sync Report names each such currency with the number of listings counted as 0 (AD-20, FR-25). So an entry with two or more such listings among those fetched prices at about 0 until the currency gets a rate. A Mirror listing counts as 0 for crafting bases, although Rare Jewels has a rate for Mirror (Rare Jewels PRD, OQ-54). When divine has no current rate for the active league, an entry with readable listings is written as `not-yet-synced` for lack of an exchange rate instead (FR-9).
- Currency rates are refreshed before any priced entry in the same Chunk (AD-7, AD-20).

#### FR-24: Fail loudly on an unresolvable stat id or Base Type

A patch that breaks a tracked entry is loud: the player learns of it without going to look. A sync run never silently skips a Tracked Entry whose stat id or Base Type the trade API no longer exposes (AD-9).

**Consequences (testable):**
- Such an entry's Price State becomes `unresolvable` and the Sync Report records it. The entry is never skipped, defaulted or left at its previous value, so a patched-out modifier cannot keep ranking on its last-good price (AD-9).
- Detection is validation against the committed Trade Catalogue before any request is issued, never inference from results; an empty result set is `no-listings`, never `unresolvable` (AD-9, AD-25).
- An unresolved id in the Weights File is reported only; `sync` reads that file and never rewrites it (AD-9, AD-3).
- The Trade Catalogue is refreshed by an explicit command at patch cadence, never by a sync run; its diff is how a renamed id becomes visible (AD-25).
- The ranking excludes `unresolvable` entries, and the player learns that they exist without going to look (AD-9, FR-9, FR-25).
- Whether a row can offer a trade link depends on whether a search identifier is present, never on Price State (AD-24, FR-21).

#### FR-25: Publish a structured Sync Report

A sync problem is visible without going to look for it.

**Consequences (testable):**
- The Sync Report carries what the player needs to judge the run:
  - the budget spent per source
  - the entries that cannot be priced
  - the age of the Tracked List
  - the pool coverage, with its denominator
  - any failure that stopped the run

  The spine owns the fields (AD-12, AD-9, AD-27, AD-17).
- It records the number of due entries not reached in this Chunk, so a partially refreshed Dataset is distinguishable from a stalled one *(PRD-owned; acknowledged in AD-7)*. *Not reached* is a normal rotation outcome, never a skip (AD-7, AD-9).
- Where a Chunk could not fund the pinned set plus at least one `active` entry, it carries a pinned-starvation record that makes the shortfall diagnosable — the declared yardstick beside the observed allowance (AD-7). Starvation is a curation defect the player must correct; *not reached* is not *(PRD-owned)*.
- The player learns of a starvation record, an unresolvable entry or a failed run without going to look. Together with the tracked-list age, these tell a player the list is not doing what he thinks *(PRD-owned)* (AD-7, FR-18, FR-24).
- A run leaves its output in the player's working tree and commits nothing; what reaches the site is what the player commits and pushes (AD-3).

### 4.7 Craft Cost

**Description.** Craft Cost is the term that makes the ranking account for failures: the player pays for a transmute on every attempt, and most attempts produce nothing worth selling. FR-26 states how an attempt is costed. Currency prices move during a league, so Craft Cost is computed from synced rates and never configured as a constant. Realises UJ-1.

**Functional Requirements:**

#### FR-26: Compute Craft Cost in valuation, from synced rates

`core` derives Craft Cost from synced exchange rates; `sync` never computes or stores one. Realises UJ-1.

**Consequences (testable):**
- A Craft Recipe is a currency composition the player declares by hand, and adding one is a data edit that needs no code change (AD-3).
- v1 ships exactly **two** Craft Recipes: one greater transmute plus one greater augment, and one perfect transmute plus one perfect augment *(PRD-owned)*. Larger currency quantities are not modelled.
- The player stops early, because the transmute's result shows before the augment is bought (GM-4). He always pays for the transmute and buys the augment only when the transmute is **useful**: the modifier it rolls can still complete, with the augment, a Combination that counts in FR-1's sum, which means priced and at or above the Payout Threshold *(PRD-owned)*. For an Item Class under a recipe at the Crafting Item Level (AD-17):

```
Craft Cost = transmute + P(useful transmute) × augment
```

- Craft Cost therefore belongs to an Item Class, not only to a recipe. It moves with prices and with the Payout Threshold, because they decide which Combinations count. An Item Class with no Combination that counts pays for the transmute alone, so its EV is minus the transmute *(PRD-owned)*.
- A transmute that is useful for several Combinations buys one augment. The stop-early rule changes what an attempt costs and never what it can pay: every outcome that FR-1 counts begins with a useful transmute *(PRD-owned)*.
- The rule prices what a player who stops early spends. The tool still gives no advice on an item in hand (§6) *(PRD-owned)*.
- A recipe whose currency has no current rate for the active league is reported as uncostable, never costed at zero (AD-20).
- An uncostable recipe removes no row from the list and makes no Item Class Unrankable. FR-4's reason enum is not extended for it, because a missing currency rate says nothing about the class's pool or what its recipes reach, so none of FR-4's causes is true of it *(PRD-owned)* (FR-4, AD-17).
- While the active recipe is uncostable the player still sees each of FR-3's two ranked units in its own order, and no ordering between them. The page states that limit and never implies an order across the two that it cannot compute *(PRD-owned)* (FR-1, FR-3, FR-5).
- A jewel's Craft Cost is 0 under every recipe, because jewels are crafted with basic currency (GM-9) *(PRD-owned)*.
- A Craft Recipe changes which outcomes are reachable, not only what an attempt costs. Two recipes over the same Tracked List therefore produce genuinely different orderings — not one ordering shifted by a constant — and an Item Class's Chase Combinations can differ between them (AD-17).
- A greater or perfect recipe keeps every modifier in the Eligible Pool, as GM-8 states: where every tier of a modifier that can roll at the Crafting Item Level is below the orb's minimum modifier level (GM-5, GM-6), the best of those tiers stays *(PRD-owned)*.
- An outcome that a recipe cannot reach at the Crafting Item Level contributes nothing under that recipe, and it is not a curation defect (AD-17).
- Craft Cost is shown in Divine, the unit of every price and the Payout Threshold (AD-20). The page shows the full price of the recipe's orbs. It never shows an Item Class's own Craft Cost *(PRD-owned)*.

### 4.8 Weights File Consumption

**Description.** Probabilities depend on how likely each modifier is to roll. PoE2 does not publish that likelihood and this app never produces it; it consumes a Weights File from any producer that satisfies `WEIGHTS-FILE-SCHEMA.md`. The trade API exposes none of what the file carries, so the Weights File is a prerequisite, not an enrichment (§7.3, AD-11, AD-25).

**Functional Requirements:**

#### FR-27: Consume a schema-conformant Weights File and never produce one

*Architecture-owned.* `core` reads Modifier Weights from a file conforming to `WEIGHTS-FILE-SCHEMA.md`, normalises them itself, and never writes such a file (AD-11).

**Consequences (testable):**
- A file that trips any hard error in `WEIGHTS-FILE-SCHEMA.md` *Validation* — an unknown schema major version among them — is refused with the failure named, never loaded in part.
- A file at the version `WEIGHTS-FILE-SCHEMA.md` currently declares loads, whichever producer wrote it (AD-11).
- No component of this app writes, patches or regenerates a Weights File (AD-11).

#### FR-28: Enforce the pool-completeness contract in both directions

A producer's completeness claim and the consumer's treatment of it are two halves of one rule; either half alone yields a ranking that is wrong without warning.

**Consequences (testable):**
- A pool declared `complete` enumerates every tier of every modifier that can roll in that slot at any item level, and every Stat Line of each tier. A producer that cannot guarantee that declares `partial`; there is no third option (`WEIGHTS-FILE-SCHEMA.md` *The pool-completeness rule*).
- An unresolved Stat Line is data, not a defect, and never makes a pool `partial` (AD-11, `WEIGHTS-FILE-SCHEMA.md`).
- A `partial` pool makes the Item Class Unrankable, and every probability from it carries Provenance `absent`; this is the only path to `absent` (AD-17, AD-10, FR-4).
- No mechanical check catches a dropped tier or a dropped Stat Line. The ranking rests on the producer's `poolCoverage` assertion, and this PRD states that trust rather than implies it (AD-11).

#### FR-29: Derive probabilities from the Weights File scoped to the Crafting Item Level

*Architecture-owned.* Every probability in a ranking comes from the consumed Weights File, scoped to the Crafting Item Level, by one derivation two implementers cannot diverge on (AD-17).

**Consequences (testable):**
- Where adjacent tiers share values (GM-19), a band on one tier still counts it whole, and its rolls among the shared values are priced with the tier below (AD-11).
- A tier only partly covered by a curated band contributes nothing to the probability, and that is not an error (AD-11, AD-17).
- A Tracked Entry a Weights File cannot support is reported at load with the offending entry named, rather than ranked on a guess (AD-17).
- The view reports such a failure at load and still renders the unaffected rows; a sync run treats the same check as a run-start gate and aborts before spending budget (AD-17, AD-12).
- Whole-tier containment understates probabilities unevenly and can reorder the list. The player accepts this: a band that only partly covers a tier is rare, and a band on the tiers it tracks avoids it (AD-11).
- A Combination's probability follows one crafting act on the Item Class (AD-17).

#### FR-30: Depend on an externally produced Weights File as a v1 prerequisite

v1 ranks against a real file that satisfies the real contract, produced by the external scraper project. There is no fallback.

**Consequences (testable):**
- Until a conforming Weights File exists, every Item Class is Unrankable and Raw Bases still rank. What the player sees is a white-base price list, and the view names the absence (AD-11, AD-17, AD-24).
- The dependency is accepted rather than worked around: nothing in this system can source pool membership or item-level availability, and `core` must not invent a pool *(PRD-owned)* (AD-11, AD-25).
- A uniform-prior file is a legal weighting placeholder but never a sourcing one. Every figure it influences carries Provenance `uniform-prior`, and FR-11 applies to every figure it influences (AD-11, AD-10).
- The probability code path runs from day one; the ranking formula does not change shape when measured weights arrive *(PRD-owned)*.
- Where the producer cannot guarantee completeness it declares `partial`, and the resulting coverage is measured before view work (FR-28, FR-4, AD-27).

### 4.9 League Lifecycle

**Description.** League resets wipe prices entirely (GM-38), and the tool is least useful at league start, when the knowledge is worth most. The requirement is honesty: last league's numbers under their own label are correct, a short or empty ranking is correct, and last league's numbers served as current are not. Realises UJ-6.

**Functional Requirements:**

#### FR-31: Refuse to value an observation from a different league

The ranking shows the prices of one league at a time, and never presents a price of another league as one of the active league (AD-19). Realises UJ-6.

**Consequences (testable):**
- The player sets the active league in a committed config file, and the edit is the whole act (AD-19).
- Every Price Observation and every currency rate records the league it was taken in (AD-19, AD-20).
- A **new price** is a price found in the active league for an entry that is not pruned. A search with no listings is not a new price. No setting of the view changes what counts as one.
- After a league change, the ranking shows the prices of the previous league until the first new price arrives. The previous league is the league of the newest price of an entry that is not pruned. Prices of older leagues never show.
- The page labels these old prices with their league and the date of the newest one.
- The first new price ends the old prices at once for the list, the Craft Cost, the trade links and the Pick-up Filter. From then on, an observation from another league is valued as `not-yet-synced` because of the league mismatch (AD-19, FR-9).
- The list is therefore almost empty after the first new price. It refills without anyone rewriting or purging the Dataset (AD-19).
- The labelled old prices are for Crafting Bases only. The Augment Advisor and Rare Jewels treat an observation from any league but the active one as absent.
- When no entry that is not pruned has a price from any league, the ranking is honestly empty and carries no label.
- League filtering happens once, at ranking time; `sync` does not filter the Dataset on write, so the site is not blanked while a re-sync runs (AD-19).
- The rule is the same at every league change, also while the crafting-base prices are frozen for Rare Jewels ([Rare Jewels PRD](../../initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md), INV-22).

#### FR-32: Validate the configured league against the live leagues endpoint

*Architecture-owned.* `sync` checks that the configured league is real before spending any budget against it (AD-19). Realises UJ-6.

**Consequences (testable):**
- The check runs once per run and costs one request (AD-12).
- On a mismatch the run aborts, records the failure in the Sync Report and releases its lock, so a mistyped league name is visible on the surface the player already reads rather than wedging the sync (AD-12, AD-7).
- The player-visible consequence is FR-31's: the tool fails loudly, and no price shows as a price of the wrong league.

### 4.10 Dataset Delivery

**Description.** How data reaches the view looks like an implementation detail and is not one. The delivery method decides whether a data commit refreshes the site on its own or needs an application rebuild, and so whether fresh prices reaching the site is a background fact or a chore. Realises UJ-1, UJ-6.

**Functional Requirements:**

#### FR-33: Load published artifacts at runtime as one consistent set

`web` reads its data at runtime, never at build time, so a data commit updates the site without a rebuild. Realises UJ-1.

**Consequences (testable):**
- Sync runs update the dataset on the player's machine. Publishing it to the site is the player's own commit and push. That cadence bounds the page's age, and every row still says whether its price is current (AD-3, AD-10, FR-12).
- The view loads one consistent published set and never mixes artifacts across a refresh; a partial set is never rendered (AD-24; treatment `EXPERIENCE.md`).
- An invalid artifact is refused loudly: the page names it and serves nothing stale (AD-3, AD-24; treatment `EXPERIENCE.md`).
- An absent artifact is not an invalid one. Where the set can still render without it, the page renders and names the absence on screen, never presenting a diminished list as whole; where it cannot, it says which file did not arrive (AD-24).
- A cross-file policy failure between individually valid artifacts is reported at load and the page still renders, the affected Item Classes shown as Unrankable with that reason (AD-17).
- Stat text comes from the committed Trade Catalogue; the page makes no runtime call to the trade site (AD-15, AD-25).
- A Tracked Entry offers a trade-site link only when its stored search is valid for the active league, never on a `pruned` tombstone, never keyed on Price State. The link is the player's own act, in a new tab (AD-15, AD-24).


### 4.11 The Pick-up Filter

**Description.** The Ranked List says what is worth picking up. But the player reads it before a session and then plays from memory for two hours. The Pick-up Filter carries the pick-up half of that knowledge into the game. The ground itself then shows which bases to keep and what each one is for. It does not carry the Combinations to chase. The filter cannot express them (GM-30), and the view stays the place to read them. Realises UJ-7.

**Functional Requirements:**

#### FR-35: Generate a Pick-up Filter from the current ranking

The player generates a Pick-up Filter from the view. The filter shows exactly what the ranking says under the Payout Threshold, Craft Recipe and Crafting Item Level on screen at that moment. Realises UJ-7.

**Consequences (testable):**
- Generating the filter needs no network request and no sync, as for a Payout Threshold change (AD-15, AD-24, NFR-6).
- The player saves the generated filter himself. The tool writes nothing outside the viewer's own browser storage (AD-15).
- The filter adds visibility and never hides an item. For an item that the filter names, the filter's treatment is final and overrides the Base Filter. Every item it does not name keeps the Base Filter's treatment *(PRD-owned; mechanism: AD-31)*.
- The filter is a snapshot of the ranking, not a second judgement of it. A figure that FR-10 to FR-12 mark as weak or not current enters the filter unmarked. The player reads those marks in the view when he generates the filter. On the ground this gives up SM-C4's guard, which stays in the view *(PRD-owned)*.
- The filter never names a Combination or a modifier, and names no price other than the Payout Threshold in its Settings Line, which carries the settings the filter was made with for the Augment advisor ([Augment advisor PRD](../../initiative-augment-advisor/prd-2026-12-05/prd-augment-advisor.md) E01; mechanism: AD-31).
- A change to the Payout Threshold, the Craft Recipe, the Crafting Item Level or a price reaches the game only when the player saves the filter again *(PRD-owned)*.

#### FR-36: Name each base worth picking up, and what it is for

Each drop the filter names carries exactly one purpose: craft on it, sell it raw, or identify it and check the rolls. The purpose can differ by rarity on the same base. Realises UJ-7.

**Consequences (testable):**
- The bases are the Raw Bases of the Tracked List that are not pruned (FR-15). A jewel kind is the one exception. Jewels never drop white, so the jewel kind itself is the base *(PRD-owned)*.
- A drop qualifies at or above its Raw Base's own Item Level Floor. A Raw Base whose floor is above the Crafting Item Level names no drop. Otherwise the Crafting Item Level changes only the EV that decides a drop's purpose, as it changes the ranking (FR-38, FR-1). A jewel kind qualifies at the lowest Item Level Floor among the non-pruned crafted entries of its Item Class *(PRD-owned)*.
- Two Raw Bases can name one base at different Item Level Floors. A drop belongs to the Raw Base with the highest Item Level Floor that the drop reaches, among those at or below the Crafting Item Level, and only that Raw Base gives the drop its purpose. When that Raw Base gives the drop no purpose, the filter does not name the drop *(PRD-owned)*.
- An Item Class is worth crafting when its EV under the current Payout Threshold, Craft Recipe and Crafting Item Level is above zero *(PRD-owned)*. The filter does not apply the Payout Threshold a second time as a cutoff, because the Payout Threshold already shapes EV (FR-1).
- Crafting on a base forfeits its raw sale. The raw sale is worth its price at or above the Payout Threshold and nothing below it, as FR-3 truncates a Raw Base. Call that raw value(B). For a white Raw Base B of Item Class C *(PRD-owned)*:
  - **craft** when EV(C) > 0 and raw value(B) < EV(C).
  - **sell raw** when raw value(B) > 0 and raw value(B) ≥ EV(C).
- A magic drop of a Raw Base B whose Item Class has EV > 0 is **check the rolls** when its unidentified tier is 4 or 5, the two best (GM-23) *(PRD-owned)*. Any magic jewel whose Item Class (its jewel kind) has EV > 0 is **check the rolls**, because a jewel shows no unidentified tier (GM-23).
- An Item Class with no EV, because it is Unrankable (FR-4) or has no priced Combination (FR-9), has no craft and no check-the-rolls entry. Its Raw Bases are **sell raw** when raw value(B) > 0, as the raw branch ranks them (FR-3).
- While the active Craft Recipe is uncostable, no Item Class has an EV, so every class follows the bullet above (FR-26).
- A Raw Base with no price has no sell-raw entry, because a missing price is never zero (FR-9). It is **craft** when EV(C) > 0, because nothing shows that its raw sale beats the craft. Its check-the-rolls entry depends on EV(C) alone.
- An `unresolvable` Raw Base is a Raw Base with no price, and the bullet above decides its purpose. The filter names it by its Base Type, though the game may no longer know that Base Type (FR-24). A jewel kind differs, because an unresolvable jewel kind leaves its Item Class with no EV *(PRD-owned)*.

#### FR-37: Tell the three purposes apart on the ground

The player can tell craft, sell raw and check the rolls apart at a glance. Realises UJ-7.

**Consequences (testable):**
- Each purpose has one treatment. The filter does not grade a purpose by EV *(PRD-owned)*.
- The treatments are quiet. The filter exists to unhide and label, not to alarm *(PRD-owned)*.
- Each treatment carries the colour meaning that the player's Base Filter, NeverSink's filter through FilterBlade, gives that kind of item. His reading of the colours then carries over if he returns to the Base Filter alone *(PRD-owned)*. The code owns every treatment (AD-31).
- What the game's item filter can express bounds the treatments (NFR-10).

### 4.12 The Crafting Item Level

**Description.** The item level the player crafts at decides which modifier tiers can roll (GM-11), and so which Combinations he can chase. At league start he crafts on lower-level bases than in the endgame, and the crafted ranking follows the level he chooses. Realises UJ-1, UJ-6.

**Functional Requirements:**

#### FR-38: Choose the Crafting Item Level

The player chooses the item level he crafts at, and the crafted ranking follows it. Realises UJ-1 and UJ-6.

**Consequences (testable):**
- The player chooses between two levels: 79, the league-start level, and 82, the endgame level (GM-12, GM-13) *(PRD-owned)*.
- The Crafting Item Level scopes the Eligible Pool of every crafted EV. A crafted entry counts only when its Item Level Floor is at or below the Crafting Item Level (FR-1, FR-22, AD-17).
- Changing the level reorders the list without a sync, as the Payout Threshold and the Craft Recipe do (AD-4).
- The level is a cap: at 79, 79 is the highest item level the player has. A Tracked Entry whose Item Level Floor is above the level, crafted or raw, shows nowhere. It is not ranked, it is in no group after the ranking, it is not in the Unrankable group, and the Pick-up Filter names no drop for it. It returns when the level rises to its floor *(PRD-owned)*.
- A Raw Base at or below the level keeps its price scoped to its own floor (FR-3). A base tracked at several floors keeps each floor at or below the level.
- An Item Class with no entry at or below the level shows nowhere. An Item Class with entries at or below the level, none of which counts because the active Craft Recipe cannot reach them, is treated as one with no priced Combination (FR-1, FR-26).
- The level changes which drops the Pick-up Filter names only through the cap above. Otherwise it changes only the EV behind their purpose (FR-36).

## 5. Cross-Cutting NFRs

These are engineering and workflow requirements. The cited owner states each one. The ids stay so that citations still resolve.

- **NFR-1 — Zero network in the test path.** The hardest requirement in the brief: it lets an agent iterate against a service that would otherwise rate-limit it, and makes a red test mean the code is wrong (AD-13).
- **NFR-2 — Fixtures are real captured responses** (AD-13).
- **NFR-3 — Determinism** (AD-1).
- **NFR-4 — Parallel worktree development** (AD-1; `AGENT-WORKFLOW.md`).
- **NFR-5 — One writer per file** (AD-3).
- **NFR-6 — Read-time budget.** A threshold change reorders the list fast enough to feel immediate (AD-4, AD-24).
- **NFR-7 — Static delivery, zero upkeep.** No server, no secret material, no expiring credential (AD-15). FR-20 and AD-30 cover the optional sync cookie.
- **NFR-8 — Schema versioning at every trust boundary** (AD-3).
- **NFR-9 — Third-party citizenship.** Keeping API access is a standing requirement, because the product depends on it entirely (R-7) *(PRD-owned)*. AD-8 and AD-30 own the mechanism and the one operator-chosen departure that OQ-26 verifies.
- **NFR-10 — Accessibility floor.** Colour alone never carries a product-meaningful distinction: price trustworthiness (FR-12), estimated odds (FR-11) and crafted versus uncrafted (FR-3). AD-24 requires this for Provenance. This PRD extends it to the others *(PRD-owned)*. It binds the view. What the game's item filter can express bounds the Pick-up Filter instead (FR-37) *(PRD-owned)*.
## 6. Non-Goals (Explicit)

- **Producing modifier weight data.** The scraper is a separate project; this app consumes a file and is indifferent to its producer (AD-11). The file is a release dependency, not an optional input (§7.3).
- **Advising whether to augment an item already in hand.** Excluded by design; the strongest v2 candidate if the pickup list proves its value.
- **Combinations in the Pick-up Filter.** PoE2's filter syntax cannot express modifier Combinations, so the filter carries only which bases to pick up and for what (FR-35). The web view stays the place to read what to chase. The view generates the filter, and the filter does not replace the view.
- **Rare items.** This PRD covers normal and magic bases only (GM-10); rare `Ruby`, `Emerald` and `Sapphire` jewels live in the separate [Rare Jewels PRD](../../initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md).
- **Accounts, sharing, per-user preferences, anything multi-user.** Any requirement that appears to need a backend is escalated, not implemented (AD-15).
- **Visual design beyond an off-the-shelf framework.** Appearance is explicitly not a priority *(PRD-owned)*.
- **Price history features.** Git carries the history; no v1 feature reads it (AD-19). UJ-5's "no listings all league" judgement is the player's own recollection plus the current Price State.
- **Market scanning as candidate generation.** Rejected on shallowness and cost; see the brief's addendum.
- **Sell-through speed as a ranking term.** The player was explicit that sell speed is not a factor *(PRD-owned)*.
- **Ranking on variance, median outcome, or an exposed risk preference.** At ~144 crafting decisions an hour, mean-based math is sound *(PRD-owned)*.
- **Discovering Combinations the player did not think to track.** Recorded as Risk R-2 and not addressed.

## 7. MVP Scope

### 7.1 In Scope

- Magic items (GM-10), tracked per Item Class, at per-entry Item Level Floors derived by the Accepted Tier rule (FR-22), and ranked at the Crafting Item Level the player chooses (FR-38). A tracked crafted entry names both affixes (FR-34).
- Hybrid Modifiers, and one stat summed across both affixes, priced as the player reads them (FR-34).
- Raw Bases, threshold-truncated like any other outcome.
- One ranked list of Item Classes and raw Base Types (FR-3), bounded for readability, with Chase Combinations, expandable to the full tracked Combination list including tombstones.
- Player-set Payout Threshold, re-ranking at read time.
- Background sync: unauthenticated by default, with an optional operator session cookie (FR-20), rate-limit adaptive, bounded, resumable, with a defined Refresh Rotation.
- Four-state pricing with reasons on `not-yet-synced`, and unknowns segregated from the ranking.
- Per-row price trust (FR-10 to FR-12).
- Curation through hand-edited committed files, surfaced read-only in the view with tracked-list age.
- Two Craft Recipes, each with cost computed from synced rates, and a ranking the player reads under one recipe at a time.
- A defined Weights File **schema**, with its pool-completeness contract enforced in both directions. The **file** itself is an external deliverable, and is not in scope here (§7.3).
- Divine normalisation at the sync boundary, with exchange observations carried in Provenance.
- League-scoped observations, with the previous league's prices labelled across a reset (FR-31).
- A Pick-up Filter generated from the current ranking, naming bases and their purpose, never Combinations (FR-35 to FR-37).

### 7.2 Out of Scope for MVP

The spine's *Deferred* section is the register of technical deferrals and their revisit triggers, and this document does not duplicate it. The items below are product-scope calls, or technical deferrals with a product consequence the player will feel.

- **Producing Modifier Weights.** v1 ranks on whatever the scraper project delivers; coverage is measured and reported, never gated (FR-4). The ranking improves as the file improves and the app does not change.
- **Re-seeding the Tracked List from community sources.** The most promising answer to Risk R-2 and the single largest gap v1 leaves open.
- **Conjunctions of separate modifiers.** A curator cannot express two different modifiers as one priced outcome. The one exception is a stat summed across both affixes (FR-34). Recorded here because a curator will plausibly try it and the rejection is not a defect.
- **A hosted syncer, observability beyond the Sync Report, a repository split for the schema.** Spine-owned deferrals with stated revisit triggers; none changes what the player sees. OAuth and any credential flow beyond the pasted cookie are deferred in the spine on the same terms.

### 7.3 Release Dependencies

One dependency sits outside this repository and gates the release rather than enriching it.

- **The Weights File, from the external scraper project (FR-30).** It supplies pool membership, tier value ranges, item-level availability and weights, none of which the trade API exposes (AD-11, AD-25). Until a conforming file exists, every Item Class is Unrankable and what remains is a Raw Base price list, not the product (FR-4). The dependency is accepted rather than worked around: a locally generated file cannot honestly source the fields that matter. The version a file must satisfy is whatever `WEIGHTS-FILE-SCHEMA.md` currently declares; that file, not this one, is where the producer reads it.
- **Its first test is a measurement.** Pool coverage across the Tracked List is measured before any view work and re-measured on every regeneration, published with its denominator (FR-4, AD-27). A file that arrives is not the same as a file that covers enough. The figure informs the release judgement; no threshold and no layout binds to it.
- **Its second gate is an open question owned with the producer.** §10 OQ-19 is a fact about the source data that the producer must verify before its file's edges mean what `sync` thinks they mean. It blocks correctness, not building.
- **It recurs on GGG patch cadence**, alongside the Trade Catalogue refresh (FR-24). Neither is on the Chunk path; a stale file degrades Provenance or display text and surfaces as a reviewable diff rather than a break. **`partial` pools are a recurring state, not a transitional one**: a patch can make freshly scraped Item Classes Unrankable until the source catches up. That is the accepted cost of declining an anonymous-weight escape hatch, and why coverage is re-measured and published rather than measured once (FR-4, FR-25).

## 8. Success Metrics

Behavioural, not numeric. There is one user, and instrumenting the tool would be more work than the signal is worth. Each metric is therefore observed by the player's own recollection — the only instrument available.

**Primary**
- **SM-1: The trade site stays closed mid-session.** The player stops opening the trade site to price-check while mapping. Validates FR-1, FR-2, FR-8. *SM-1 counts whether this page became the **first stop**. Arriving at the trade site through FR-21's link, from a row already read, is not an SM-1 failure; reaching it around the page — to price a class the list already ranks — is. FR-21 mandates that link and no metric validates it, which is why SM-1's list above does not name FR-21.*
- **SM-2: The mental top-five goes away.** The player stops keeping a list of chase Item Classes and Base Types in his head. Validates FR-1, FR-6.
- **SM-3: A league start costs days, not weeks.** The list is useful within days of a reset rather than after weeks of relearning. Validates FR-31, FR-32.
- **SM-4: The list holds up against reality.** Chase decisions made from the list match what actually sells. The player judges this by noticing that his sales agree with the list, because the tool observes no sale (Risk R-1). Validates FR-21, FR-1.
- **SM-4a: The ordering beats the naive one.** Once a season, the player compares the top five by EV against the top five by raw price. If the two lists agree, the product's central bet has not paid, whatever the other metrics say *(PRD-owned)*.

**Secondary**
- **SM-5: The tool is still running in a year.** No credential the product needs expired. No server needed a patch. No maintenance task was skipped until something broke. Validates NFR-7, FR-20.
- **SM-6: Agents ship without a human unblocking them.** Development proceeds with tests passing offline and no live API in the loop. Validates NFR-1, NFR-2, NFR-4.

**Counter-metrics (do not optimise)**
- **SM-C1: Searches per full refresh.** A larger Tracked List makes the tool appear comprehensive and makes every entry's price older, because the rate limit refreshes the list one entry at a time. Held at about 3,500 **searches**, because the player needs all of that data. With the optional session cookie, a full refresh takes about a day and a half (about 36 hours). Without it, the refresh takes an estimated three days (about 70 hours), inferred from about 50 searches an hour and not measured. The player accepts both paces (UJ-6, FR-20, AD-12). It counts searches, the quantity the rate limit actually constrains, because an entry count would miss a curator who splits one entry into two bands (AD-12, FR-22). Counterbalances SM-4.
- **SM-C3: Number of ranked rows shown.** A longer list is not a better one. Bounded by FR-5. Counterbalances SM-2.
- **SM-C4: Apparent confidence.** Suppose the view presents a figure on estimated odds or an old price as cleanly as a measured, current one. That would make the tool feel more authoritative and make it more dangerous. Counterbalances SM-4, and is why FR-10 to FR-12 exist.

## 9. Risks

R-1 through R-6 are carried from the brief, which named them and did not solve them. R-7 is carried from the architecture. v1 closes none of them.

- **R-1 — Listings are supply, not demand.** Every price is what someone asks, filtered to be plausible. **No sale is ever observed.** The manual loop that the tool replaces had a correction that the tool discards: the player actually sold things and learned the result. Mitigation is honesty only (FR-13), not correction.
- **R-2 — The tool cannot discover what it is not told to watch.** A Combination that becomes valuable mid-league stays invisible. The list needs periodic deliberate review rather than unattended running (FR-18). Re-seeding from community sources is the identified answer, and re-seeding is out of v1. A crafted attempt that lands only one affix of a Combination adds nothing to the EV, because no Tracked Entry names that outcome and so it has no price. The player accepts that conservative value for now *(PRD-owned)* (FR-34).
- **R-3 — `measured` weights will carry the same listing bias.** Community weight sources derive from parsing trade listings, which skew toward desirable and higher-tier modifiers. `measured` therefore means *measured by someone*, not *ground truth*, and the honesty apparatus must not imply otherwise.
- **R-4 — Request budget is the permanent binding constraint.** Every Tracked Entry costs a search every refresh. Discipline is an operating requirement, not a one-time tuning exercise (SM-C1).
- **R-5 — Zero-listing Combinations are unresolvable in v1.** A Combination with no listings is either a jackpot or junk, and listings cannot distinguish the two cases. Segregation (FR-9) keeps such Combinations out of the ranking without resolving them.
- **R-6 — League and patch churn.** Resets wipe prices (GM-38), and patches move the modifier data underneath (GM-39). The tool is least useful at league start, which is when the knowledge is worth most. This is the central threat to the one-year horizon.
- **R-7 — Every endpoint the product depends on is undocumented.** GGG's developer documentation covers the OAuth API and makes no mention of the trade endpoints, so search, fetch and the catalogue endpoints are unsupported surface that happens to work and may change without notice (AD-8). The product makes a break **loud and cheap** rather than preventing it: one governed client (FR-20), committed fixtures whose re-record diff exposes a reshape (NFR-2), a committed catalogue whose refresh diff exposes a rename (FR-24), and no user-facing path that calls the API live (NFR-7).

## 10. Open Questions

Spine-owned questions are stated in full in `ARCHITECTURE-SPINE.md` *Open Questions* and are listed here by id and owner, never restated. Closed questions and the defects that shaped the valuation model are recorded in git; ids are never reused, which is why this list is not contiguous.

**Owned by the spine or the weights producer**

- **OQ-12** — The wire shape of a stat filter for a modifier with no value. Owner: the sync builder.
- **OQ-19** — Whether any Stat Line's shape makes a derived band edge inexact. Owner: the weights scraper project.
- **OQ-20** — What a search must declare about listing status. Owner: the sync builder.

**Owned by this document**

- **OQ-7 — Cold-start seeding.** The first Tracked List must be authored from the player's existing knowledge, the very knowledge the tool exists to supply. Not a blocker; the acknowledged price of the curation approach.
