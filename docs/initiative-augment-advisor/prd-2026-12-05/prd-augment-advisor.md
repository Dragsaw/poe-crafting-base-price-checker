---
title: "Augment advisor"
template: prd
version: 1.5.0
status: draft
created: "2026-12-05"
updated: "2026-12-05"
sources:
  - docs/initiative-augment-advisor/forge-augment-advisor/forge-augment-advisor.md
  - docs/initiative-augment-advisor/options-2026-12-04/options-augment-advisor.md
  - docs/initiative-augment-advisor/opportunity-2026-12-04/opportunity-augment-advisor.md
  - docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md (§3, FR-1, FR-9, FR-26, FR-31, FR-33 to FR-36, FR-38, §6)
  - docs/domain/game-mechanics.md (GM-1 to GM-43)
  - PRODUCT.md
  - ops/pi/README.md
depends_on:
  - docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md (the Pick-up Filter carries the Settings Line; see Scope)
---

# PRD: Augment advisor

## Table of Contents

- [Problem and users](#problem-and-users): two calls per item at the vendor, made from memory
- [OKRs](#okrs): inventory sort time, tap-to-badge time, verdict coverage
- [Scope and non-goals](#scope-and-non-goals): in, later, never; the one change to the price checker
- [Invariants](#invariants): terms-of-service limits, the two verdict rules, no verdict without grounds
- [Shared nouns and seams](#shared-nouns-and-seams): Verdict, Badge, Settings Line, Local Data
- [Journeys](#journeys): the vendor batch, settings follow the filter, something is missing
- [Capabilities Matrix](#capabilities-matrix)
- [Epic map](#epic-map): E01 to E04, E01 first
- [Deferred decisions and risks](#deferred-decisions-and-risks): open questions and owners
- [Assumptions](#assumptions): A-1 to A-8, each tied to an open question

## Problem and users

**Readers and inputs.** This document is for the agents that design, slice and build the Advisor. The main input is the [hardened forge](../forge-augment-advisor/forge-augment-advisor.md). Its evidence is in the [options doc](../options-2026-12-04/options-augment-advisor.md) and the [exploration](../opportunity-2026-12-04/opportunity-augment-advisor.md). The Advisor is a separate initiative beside the [price checker PRD](../../prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md). It uses the price checker's §3 Glossary verbatim and cites its FRs. Game facts are cited by `GM-n` from [game-mechanics.md](../../domain/game-mechanics.md).

**The problem.** At the vendor, the player makes two calls on each magic item, in sequence:

1. **One modifier:** augment it, or vendor it.
2. **Two modifiers, after the augment:** sell it to another player, or vendor it.

The player makes these calls in a batch at the vendor, never inside a map, and from memory. When memory fails, a trade tool or the trade site takes much longer than the 3 s the player spends today. Neither one answers the first call. Sorting one full inventory takes about 30 s, about 7 min of each hour of play. A reasonable answer in under a second beats a perfect answer in several seconds (exploration, *How big*).

**What this is.** A desktop app for the player's own machine. The player hovers an item and taps one hotkey. The app copies the item's text from the game and shows a one-word Verdict over the item: augment, sell or vendor. The Verdict comes from data the price checker already publishes and from the settings in the player's Pick-up Filter. Nothing on the tap path waits on the network.

**Why now.** The price checker named this work its strongest v2 candidate "if the pickup list proves its value" (price checker PRD §6). The player says the Pick-up Filter works, and the vendor is now the bottleneck (exploration, *Why now*).

**Who it serves.** The owner alone, as for the price checker (price checker PRD §2.2). Other players are not designed for. Rare items are out (GM-10, price checker §6).

## OKRs

**Objective 1 — The vendor stops being the bottleneck.** The player sorts an inventory in seconds, without recall.

| Id | Measure | Today | Passable | Good | Excellent | How measured, when read | Epics |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **OKR-1 — Inventory sort time** | Time to sort one full inventory of about 10 items at the vendor | about 30 s | under 30 s | about 5 s | 3 s or less | The player times five full inventories with a stopwatch in the first week of use. Read once, at the end of that week. | E02, E03 |
| **OKR-2 — Tap to badge** | Time from the hotkey tap to the Badge on screen, 95th percentile | none | 0.2 s | 0.1 s | 0.05 s | The Advisor records each tap's time to Badge on the player's machine. Read after the first session, then when a release changes the tap path. | E02, E03 |

**Objective 2 — The player acts on the Badge without checking it.**

| Id | Measure | Today | Passable | Good | Excellent | How measured, when read | Epics |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **OKR-3 — Verdict coverage** | Share of taps on magic items with one or two modifiers that end in a Verdict, not in a No-Verdict | none | 90% | 98% | 100% | The Advisor counts Verdicts and No-Verdicts by cause on the player's machine. Read after the first week, then after each league start. | E02, E03, E04 |

The bands are best answers (A-1). OKR-1 is graded, not a kill bar. The forge rejected a kill bar on field time, because the player's hand time is not the Advisor's to control (forge, *Rejected*). OKR-2's Passable band is the forge's locked budget.

**Counter-metrics.**

- **CM-1 — Good pairs vendored.** The player notices an item that sold well on the trade site after the Advisor marked it vendor. Each case is a pair outside the Tracked List (R-15). Keeps OKR-1 and OKR-3 honest: a Verdict in 0.2 s that throws away value is not a win. Read by the player's recollection, at each curation pass (price checker UJ-5).
- **CM-2 — Account standing.** Zero warnings or actions from GGG on the player's account. Keeps OKR-1 and OKR-2 honest: no speed gain may come from automation (INV-1 to INV-5).

## Scope and non-goals

**In now.**

- Magic items with one or two explicit modifiers, from any source: the player's own transmute, or a magic drop (exploration, *Problem*).
- The two Verdict rules (INV-11, INV-12), and No-Verdict with its cause (INV-15).
- One hotkey tap per item, one copy of the item's text per tap, and a Badge over the item (INV-1, INV-8).
- Local Data: the published data files of the price checker, fetched at start and refreshed at least every 4 h (INV-6, INV-16, INV-17).
- Settings read from the Settings Line of the Pick-up Filter (INV-13).
- **The one change to the price checker:** the Pick-up Filter carries the Settings Line (E01). This PRD does not edit the price checker PRD. It records the change as a cross-initiative dependency, below.

**Later, and what would bring each in.**

- **Show why on the Badge** (the Combination behind a sell or augment). Brought in if CM-1 or the player's own doubt shows a need to check the Badge.
- **Platforms other than Windows.** Brought in if the player plays on another platform (A-8).
- **Scope candidates that could wait** (headless, nothing cut): E04's periodic refresh, because a restart of the app also refreshes Local Data. See OQ-38.

**Never.**

- The Advisor sells or vendors the item, or performs any in-game action other than the one copy (INV-2).
- A copy with no keypress, on a timer, or one copy per item while the player holds the hotkey and sweeps the inventory (INV-3).
- Reading the screen (INV-4).
- A fixed mini window, sound only, a web page or a CLI. Each one takes the player's eyes off the item or out of the game (forge, *Rejected*).
- A third Verdict for a pair outside the Tracked List. The Advisor assumes every good Combination is in the Tracked List (forge, *Locked*). The coverage of the Tracked List is a separate problem (price checker R-2).
- Settings kept a second time in the Advisor, or handed over by a manual step (forge, *Rejected*).
- A live trade-site query, or any price check of the item as it is. The Advisor is not a trade tool.
- Rare items (GM-10).

**What changes in the existing product.** The Advisor is a new app. The price checker changes in one place only.

| What | Stays | Changes | Added | Must not change |
| --- | --- | --- | --- | --- |
| Ranking, Craft Cost, purposes of the Pick-up Filter (FR-1, FR-26, FR-36) | yes | | | The Advisor reads these rules. It never redefines them. |
| The Pick-up Filter file (FR-35, AD-31) | | It carries one Settings Line. | | How the game treats the filter: a `#` line is a comment (GM-43). |
| Published data files (FR-33) | yes | | A second reader: the Advisor | Their shape and their cadence. |
| Price checker statements that it gives no advice on an item in hand (price checker §2.2, §6, FR-26; `PRODUCT.md`) | | They go stale when E02 lands. | | |

**Cross-initiative dependency.** E01 needs the price checker's owner documents to accept the Settings Line. The affected statements are:

- AD-31: the generated file holds only `Show` blocks and the `Import` line. The serialiser test's allowed-line rule enforces it.
- FR-35: "The filter never names a Combination, a modifier or a price." The Payout Threshold is not a Combination's price, but the line carries it.

The price checker's §6 non-goal "Advising whether to augment an item already in hand" names this work as its v2 candidate. When E02 lands, that bullet, §2.2's non-user line, FR-26's "no advice on an item in hand" bullet and `PRODUCT.md` need a citation to this PRD. Their owners make those edits, not this PRD (OQ-37).

## Invariants

Every epic inherits these rules. The terms are the price checker's §3 Glossary and this PRD's Shared nouns.

**Terms of service.** The limits come from GGG staff statements, summarised in the options doc, *Terms of service*.

- **INV-1 — One tap, one copy:** WHEN the player taps the Advisor hotkey once, the Advisor shall send the game's copy command for the hovered item exactly once (GM-41).
- **INV-2 — No game action:** The Advisor shall perform no in-game action other than the copy of INV-1.
- **INV-3 — No copy without a tap:** IF the player has not tapped the hotkey again, THEN the Advisor shall send no copy. A held hotkey counts as one tap.
- **INV-4 — Item text only:** The Advisor shall read the item only from the Item Text, never from the screen or the game's own files.
- **INV-5 — Read-only toward the game:** The Advisor shall write no file in the game's folders.

**Speed and the Badge.**

- **INV-6 — No network on the tap path:** WHEN the player taps the hotkey, the Advisor shall decide from Local Data and the Settings Line only, with no network request.
- **INV-7 — Tap-to-badge budget:** WHEN the player taps the hotkey, the Advisor shall show the Badge within OKR-2's Passable band (0.2 s).
- **INV-8 — Badge never in the way:** The Badge shall never take keyboard focus from the game. The Badge shall never block a mouse click.
- **INV-9 — Badge lifetime:** WHEN the Advisor shows a Badge, the Advisor shall keep that Badge visible at the item for 5 s.
- **INV-10 — Badges stack:** WHILE an earlier Badge is visible, the Advisor shall keep that Badge visible when the Advisor shows a new Badge.

**The Verdict rules.**

- **INV-11 — Augment rule:** WHEN the Item Text shows a magic item with one modifier, the Advisor shall show augment for a useful transmute (FR-26), else vendor.
  - "Useful" is FR-26's test, under the Payout Threshold and the Craft Recipe of the Settings Line. A Combination counts as FR-1 states, under the Crafting Item Level of the Settings Line.
  - The augment that completes the Combination must be able to roll at the item's own item level (GM-11).
  - The Craft Recipe's augment orb sets the Minimum Modifier Level (GM-5 to GM-8). The first modifier's exclusions apply (GM-15, GM-16).
  - The Settings Line's Crafting Item Level decides which Combinations count, through FR-38's cap. The item's own item level decides what the augment can still roll (A-3).
  - The modifier is identified by Item Class, slot, tier and roll ranges together, never by the tier number alone (GM-42).
- **INV-12 — Sell rule:** WHEN the Item Text shows a magic item with two modifiers, the Advisor shall show sell for a tracked Combination that counts, else vendor.
  - The two modifiers must satisfy the Combination as its price does: by the item's rolled values, read as the trade site reads them (FR-1, FR-34, GM-31, GM-33).
  - A Combination counts when it is not pruned, its Price State is `priced`, and its price is at or above the Payout Threshold (FR-1, FR-15). The Craft Recipe's reach and FR-38's cap do not gate a sell (A-4).
  - A pair that satisfies only tracked Combinations that are not `priced` gets vendor, as the forge's two marks require. FR-9's tension is OQ-33.
- **INV-13 — The filter's settings:** The Advisor shall take the Payout Threshold, Craft Recipe and Crafting Item Level only from the Settings Line.
  - With the same settings and the same Local Data, INV-11 and FR-36 use the same Combinations that count, so the Advisor and the filter do not disagree.
  - The agreement covers settings, not prices. The filter is a snapshot from its last save (FR-35), and Local Data can be newer (A-3).
- **INV-14 — No trust marks on the Badge:** The Badge shall carry no FR-10 to FR-12 mark. Like the Pick-up Filter (FR-35), the Badge is a snapshot, and the web view stays the place for those marks (A-7).

**No Verdict without grounds.**

- **INV-15 — No-Verdict, never a guess:** IF the Advisor cannot apply INV-11 or INV-12, THEN the Advisor shall show a No-Verdict Badge with its cause.
  - A No-Verdict is never vendor. The causes include at least these:
  - The Item Text does not parse, or the item is not magic, or it is unidentified.
  - A modifier matches no tier, or more than one tier, in the Weights File (GM-42). INV-11 only.
  - No Local Data yet, or Local Data from another league (FR-31).
  - No Pick-up Filter, or a Pick-up Filter with no Settings Line.
  - The Item Class is Unrankable (FR-4), so INV-11 cannot apply the first modifier's exclusions. INV-11 only (A-5).
  - An Item Class with no tracked Combination is not a cause. Its items get vendor, as INV-11 and INV-12 state.
- **INV-16 — Refresh interval:** WHILE the Advisor runs, the Advisor shall fetch the published data files at start and at least every 4 h.
  - The interval bounds how far Local Data lags behind the published files, which the price checker publishes every 4 h (`ops/pi/README.md`). It does not bound the age of a price, which FR-12 governs.
- **INV-17 — Stale Local Data shows:** IF the last successful fetch of Local Data is more than 24 h old, THEN the Advisor shall mark each Badge as stale (A-6).

## Shared nouns and seams

The price checker's §3 nouns (Item Class, Combination, Tracked List, Dataset, Weights File, Payout Threshold, Craft Recipe, Crafting Item Level, Pick-up Filter, Price State, Unrankable) keep their meaning here. This table adds only the nouns more than one epic of this initiative touches.

| Noun | What it is | Major states | Record held by |
| --- | --- | --- | --- |
| **Advisor** | The desktop app this initiative builds | stopped, running | the player's machine |
| **Item Text** | The game's advanced copy of one item (GM-41) | parsed, not parsed | the clipboard, for one tap |
| **Matched Tier** | The one Weights File tier that a modifier's Item Class, slot, tier and roll ranges identify (GM-42) | one match, no match, several matches | derived per tap, never stored |
| **Verdict** | augment, sell or vendor (INV-11, INV-12). `EXPERIENCE.md` for the Advisor owns the words. | | derived per tap |
| **No-Verdict** | The Badge result when no Verdict applies, with one cause (INV-15) | one state per cause | derived per tap |
| **Badge** | The mark shown at the item for 5 s (INV-9) | visible, gone; stale-marked or not (INV-17) | the Advisor |
| **Settings Line** | One `#` comment line in the Pick-up Filter (GM-43) that carries the Payout Threshold, the Craft Recipe and the Crafting Item Level | present, absent, unreadable | the Pick-up Filter file, written by the price checker's web view |
| **Local Data** | The Advisor's local copy of the published Tracked List, Dataset and Weights File, with the time of its last fetch | none, current, stale (INV-17), other league | the player's machine |

**Seams.**

| System | What crosses | Owner of the other side |
| --- | --- | --- |
| The game client | The Advisor sends the copy command (INV-1). The game puts the Item Text on the clipboard. | GGG |
| The price checker's web view | It writes the Settings Line into the Pick-up Filter that the player saves (E01). | Price checker PRD and spine (AD-31) |
| The game's filter folder | The Advisor reads the Pick-up Filter's Settings Line. It writes nothing (INV-5). | The player, who saves the file there |
| The published data files (FR-33) | The Advisor fetches the Tracked List, Dataset and Weights File. | The price checker's sync and publish (`ops/pi/README.md`) |

```mermaid
flowchart LR
  Web[Price checker web view] -- Settings Line --> Filter[Pick-up Filter file]
  Filter -- read only --> Adv[Advisor]
  Pub[Published data files] -- fetch at start and every few hours --> Adv
  Adv -- one copy command per tap --> Game[Game client]
  Game -- Item Text on the clipboard --> Adv
  Adv -- Badge --> Player((Player))
```

## Journeys

The price checker's journeys are UJ-1 to UJ-7. These continue the numbering.

- **UJ-8 — The vendor batch.** The player is at the vendor with a full inventory. The player hovers an item and taps the hotkey (E02). The Badge shows at the item (E02): sell or vendor for two modifiers (E02), augment or vendor for one (E03). The player sells, vendors or augments by hand and moves to the next item. An augmented item gets a second tap. The player does not read the stats.
- **UJ-9 — Settings follow the filter.** The player is richer, so the player raises the Payout Threshold in the web view and saves the Pick-up Filter again (price checker UJ-7). The saved file carries the new Settings Line (E01). The next tap uses the new settings (E02), with no step in the Advisor.
- **UJ-10 — Something is missing.** The player starts the Advisor at league start, or with an old Pick-up Filter. A tap shows a No-Verdict that names the cause: no Local Data, other league, or no Settings Line (E02, E04). The player saves the filter again, or waits for the next publish, and taps again.

```mermaid
flowchart TD
  T[Tap on hovered item] --> C[One copy, Item Text]
  C --> P{Parsed, magic, settings and Local Data present?}
  P -- no --> NV[No-Verdict with cause]
  P -- yes --> N{How many modifiers?}
  N -- one --> D1{Useful transmute? INV-11}
  D1 -- yes --> A[augment]
  D1 -- no --> V[vendor]
  N -- two --> D2{Satisfies a tracked Combination that counts? INV-12}
  D2 -- yes --> S[sell]
  D2 -- no --> V
```

## Capabilities Matrix

| ID | Capability | Owning Epics | OKRs Moved |
| --- | --- | --- | --- |
| **CAP-1 — Tap to read** | One hotkey tap copies the hovered item once and parses its Item Text. | E02, E03 (Matched Tier) | OKR-2, OKR-3 |
| **CAP-2 — Badge** | A Badge at the item, never in the way, for 5 s. | E02 | OKR-1, OKR-2 |
| **CAP-3 — Verdict rules** | INV-11 and INV-12 over Local Data and the Settings Line, with No-Verdict causes. | E02 (sell rule), E03 (augment rule) | OKR-1, OKR-3 |
| **CAP-4 — Settings handoff** | The Pick-up Filter carries the settings, and the Advisor reads them. | E01 (write), E02 (read) | OKR-3 |
| **CAP-5 — Local Data and freshness** | Local Data fetched, kept and refreshed, with stale and other-league states. | E02 (fetch at start), E04 (refresh, stale, league) | OKR-2, OKR-3 |
| **CAP-6 — Self-measurement** | The Advisor records each tap's time to Badge, and counts Verdicts and No-Verdicts by cause, on the player's machine (A-2). | E02 | OKR-2, OKR-3 |

## Epic map

### E01: Settings Line in the Pick-up Filter

Owns CAP-4 (write side). Delivers, for the player, a Pick-up Filter that states the settings it was made with, as one comment line the game ignores (GM-43). Done when a saved Pick-up Filter carries the Payout Threshold, Craft Recipe and Crafting Item Level on screen at save time, and the game still loads it. Moves OKR-3. Needs the price checker's owners to accept the cross-initiative change (AD-31, FR-35).

Saved for this epic:
- The web view writes threshold, recipe and item level as a comment line in the Pick-up Filter file (forge).
- The line's format, and how the Advisor recognises it, are for architecture (OQ-36).

### E02: Sell or vendor at the vendor

Owns CAP-1, CAP-2, CAP-3 (sell rule), CAP-4 (read side), CAP-5 (fetch at start), CAP-6. Delivers the first working Advisor: tap, one copy, a parsed Item Text, and a sell, vendor or No-Verdict Badge for a two-modifier item. Done when the player sorts an inventory of two-modifier items by Badge alone, within INV-7. Moves OKR-1, OKR-2, OKR-3. Needs E01's Settings Line.

Saved for this epic:
- The Badge is a small window that never takes focus and lets clicks through, not a full-screen layer. Several Badges can show at once (forge).
- It works over a game in a borderless window, which is how the owner plays (forge).
- The hotkey is Ctrl+A, once per item (forge). Whether the game binds Ctrl+A is OQ-39.
- Precedent for the copy: Exiled Exchange 2 and the Mobalytics extension (forge).
- The sell rule needs no Weights File: the Tracked List and Dataset decide it.

### E03: Augment or vendor

Owns CAP-1 (Matched Tier), CAP-3 (augment rule). Delivers augment, vendor or No-Verdict for a one-modifier item. Done when, for a sample of one-modifier items, the Badge matches FR-26's useful-transmute test under the Settings Line. Moves OKR-1, OKR-3. Needs E02's tap path and E01's Settings Line.

Saved for this epic:
- Only yes or no is needed, no odds figure (options doc, *Core reuse*).
- The Craft Recipe tells which augment orb is used, so the Minimum Modifier Level is not in the Item Text (options doc, *Input*).
- Example of the tier pitfall: on Wands, prefix T4 is both the spell damage and mana hybrid and flat spell damage (GM-42).
- A jewel takes a basic augment (GM-9, GM-7).
- A corrupted magic item: whether it can still be augmented is unconfirmed (OQ-40).

### E04: Stays current unattended

Owns CAP-5 (refresh, stale, league). Delivers Local Data that refreshes every few hours while the Advisor runs, a stale mark past INV-17's bound, and a No-Verdict across a league change. Done when a day of running needs no restart and a league change shows the other-league cause. Moves OKR-3. Needs E02.

Saved for this epic:
- Fetch at start and every few hours, and keep a local copy, so no tap waits on the network (forge).
- Up to about 4 h old is fine (forge).

**First epic: E01.** It is small, it is the only change to the existing product, and E02 needs its Settings Line. E02 starts as soon as E01's line format is fixed, because E02 carries the two critical risks: the Badge over the game and the 0.2 s budget. E02 is the epic this document is least sure of.

## Deferred decisions and risks

The price checker uses OQ-n up to OQ-28 and R-n up to R-13 across its documents. These continue the numbering.

| Id | Decision or question | Who settles it | Needed by |
| --- | --- | --- | --- |
| **OQ-29 — Desktop shell** | Electron or Tauri. Both can run `core`'s TypeScript. | Architecture | Before E02 |
| **OQ-30 — Finding the filter** | How the Advisor finds the game's filter folder and the Pick-up Filter in it. `EXPERIENCE.md` names a fixed file name and a folder path. | Architecture | Before E02 |
| **OQ-31 — Item level in INV-11** | What the Settings Line's Crafting Item Level does in INV-11, and what "the Advisor and the filter never disagree" covers. Recommendation: A-3. | Owner | Before E03 |
| **OQ-32 — "Counts" for sell** | Whether the Craft Recipe's reach and the Crafting Item Level cap gate a sell. Recommendation: A-4, they do not. | Owner | Before E02 |
| **OQ-33 — Tracked pair with no price** | INV-12 gives vendor to a pair whose tracked Combinations are not `priced`, as the forge's two marks require. FR-9 says a missing price is never worthless. Option: a No-Verdict with cause "no price". Recommendation: keep vendor. A `no-listings` pair is jackpot or junk (price checker R-5), and the case is rare. | Owner | Before E02 |
| **OQ-34 — Stale bound** | The age at which INV-17 marks a Badge stale. Recommendation: A-6, 24 h. | Owner | Before E04 |
| **OQ-35 — Badge words** | The Verdict words (the forge uses AUGMENT, SELL, VENDOR), the No-Verdict wording per cause, and the stale mark. | UX: an `EXPERIENCE.md` for the Advisor | Before E02 |
| **OQ-36 — Settings Line format** | The line's syntax and how the Advisor recognises it. An amendment to AD-31. | Architecture | Before E01 |
| **OQ-37 — Price checker citations** | The price checker's §2.2, §6 and FR-26 statements on advice for an item in hand, and `PRODUCT.md`, cite this PRD. | Price checker PRD owner | When E02 lands |
| **OQ-38 — Scope cut** | Whether E04 waits until after first use, since a restart also refreshes Local Data. Nothing is cut here. | Owner | Before E04 |
| **OQ-39 — Hotkey** | Whether the game binds Ctrl+A, and whether the hotkey can be changed. | Owner, then UX | Before E02 |
| **OQ-40 — Corrupted items** | Whether a corrupted magic item can take an augment. If not, INV-11 needs a vendor or No-Verdict case. A confirmed fact goes to `game-mechanics.md`. | Owner | Before E03 |
| **OQ-41 — OKR bands and self-measurement** | Whether A-1's bands and A-2's in-app measurement hold. | Owner | Before E02 ships |
| **OQ-42 — Unrankable class** | Whether an Unrankable Item Class gives INV-11 a No-Verdict (A-5) or vendor, as the Pick-up Filter names no craft for it (FR-36). | Owner | Before E03 |
| **OQ-43 — Trust marks** | Whether the Badge carries a weak-price or old-price mark (FR-10 to FR-12). Recommendation: A-7, no mark. | Owner, then UX | Before E02 |
| **OQ-44 — Platform** | Whether Windows is the only platform (A-8). | Owner | Before OQ-29 |

**Risks to the whole.**

- **R-14 — Terms of service rest on practice.** No GGG statement allows an app that sends the copy keystroke. The safe form rests on tolerated practice and precedent tools (options doc). Action: INV-1 to INV-5 keep the Advisor inside the forms staff have described. CM-2 watches the outcome.
- **R-15 — Good pairs outside the Tracked List get vendored.** Accepted in the forge. Action: CM-1 feeds the player's curation pass (price checker UJ-5).
- **R-16 — Reading the filter folder.** A staff statement warns against tools that "interact with the game files directly". The Pick-up Filter is the player's own file, and the Advisor only reads it. Action: INV-5. Revisit if GGG states otherwise.
- **R-17 — A patch changes the Item Text or the modifiers.** GM-39 and GM-41 can move under the parser or the Weights File. Action: INV-15 turns a mismatch into a No-Verdict, never a wrong vendor. OKR-3 shows the drop.
- **R-18 — The filter in the game and the file differ.** The player saves a new Pick-up Filter but does not reload it in the game. The Advisor then follows the saved file. Accepted: the player's own step, as in price checker UJ-7.

## Assumptions

Each entry is a best answer made without the owner. It stays open until the owner confirms it, and the body cites it by id.

| Id | Assumption | Where | Open question |
| --- | --- | --- | --- |
| **A-1 — OKR bands** | Every band except OKR-2's Passable band (forge) and OKR-1's "today" (exploration). OKR-2's Good band follows the options doc's estimate. | OKRs | OQ-41 |
| **A-2 — Self-measurement** | The Advisor measures OKR-2 and OKR-3 itself, on the player's machine (CAP-6). | OKRs, E02 | OQ-41 |
| **A-3 — Item level and filter agreement** | The Settings Line's Crafting Item Level decides which Combinations count. The item's own item level decides what the augment can roll. The agreement with the filter covers settings, not prices. | INV-11, INV-13 | OQ-31 |
| **A-4 — "Counts" for sell** | A sell needs a non-pruned, `priced` Combination at or above the Payout Threshold. The Craft Recipe's reach and FR-38's cap do not gate it. | INV-12 | OQ-32 |
| **A-5 — Unrankable class** | An Unrankable Item Class is a No-Verdict cause for INV-11. | INV-15 | OQ-42 |
| **A-6 — Stale bound** | 24 h, six missed 4 h publish ticks. | INV-17 | OQ-34 |
| **A-7 — No trust marks** | The Badge carries no FR-10 to FR-12 mark, as the Pick-up Filter carries none (FR-35). | INV-14 | OQ-43 |
| **A-8 — Windows only** | The owner plays on Windows. The folder path in `EXPERIENCE.md` is a Windows path. | Scope | OQ-44 |
