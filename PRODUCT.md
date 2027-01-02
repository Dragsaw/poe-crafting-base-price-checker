# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

pnpm workspaces, React 19, Vite, Mantine v9 (pinned 9.6.1), Zod, Vitest, MSW — TypeScript, no Python in the product itself. Decided in `AGENTS.md` / the architecture spine; not re-decided here.

## Users

The author, and only the author. This is a single-player, single-operator tool (PRD §2.2): no accounts, no per-user settings, no sharing. The tool bakes in one player's thresholds, one player's playstyle, and one player's judgment about when to trust the data. The author publishes the tool openly but does not advertise it or design for other users; friends with the link are welcome but are not a designed-for audience. Players wanting advice on an item already in hand, and rare-item crafters, are explicit non-users of the crafting-base price checker. Two separate initiatives serve the same author: the Augment Advisor for a magic item in hand, and [Rare Jewels](docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md) for prices of rare `Ruby`, `Emerald` and `Sapphire` jewels.

## Product Purpose

A PoE2 (Path of Exile 2) crafting base price checker that answers one question: *is this base worth picking up?* A background sync prices a curated set of base-and-modifier combinations against the official trade API; a static web view ranks Item Classes by expected payout per craft, beside the Base Types worth selling uncrafted, counting only outcomes above a player-set Payout Threshold and net of Craft Cost (PRD §1). It replaces the player's manual memorisation of "what is worth picking up" — knowledge that normally costs weeks to rebuild after every league reset. The view also generates a Pick-up Filter, an in-game item filter that carries the pick-up half of the ranking onto the ground: it names each tracked base worth picking up and whether to craft on it, sell it raw or identify it and check the rolls, and leaves everything else to the player's own Base Filter (PRD §4.11, FR-35 to FR-37). Success is behavioural: the player stops opening the trade site mid-session, stops keeping a mental top-five list, a league start costs days rather than weeks, the ordering visibly beats a naive rank-by-price, and the tool keeps running for a year with no credential it needs and no server to patch (PRD §8, SM-1 to SM-6, SM-4a).

## Positioning

The ranking is expected value per craft, threshold-truncated at a player-adjustable payout floor and net of Craft Cost — not "most expensive base." An Item Class with one jackpot Combination and an Item Class with many moderate Combinations swap rank order as the threshold moves, which is the product's core mechanism (PRD §1). The list carries two units: the crafted branch ranks Item Classes and the raw branch ranks Base Types, and each row states which it names (FR-3). A crafted row's figure describes the Item Class, not any one base in it, and no Base Type outside the class contributes to its price (FR-1). Every displayed figure also carries its Provenance and freshness, so a placeholder-derived number is never presented indistinguishably from a measured one (PRD §4.4), and every price is labelled as an asking price, never a realised sale (FR-13).

## Operating Context

- v1 is built in a five-package workspace (`contracts`, `core`, `sync`, `web`, and `advisor` for the parked Augment Advisor): every epic in `docs/stories/sprint-status.yaml` is done. The Pick-up Filter (PRD rev 35, AD-31) is built. Open work is the deferred-work ledger (`docs/stories/deferred-work.md`).
- The player reads the ranked list before a play session or when the economy is worth a look; the list is precomputed and never blocks on a live API call (PRD §1).
- After that read, the player saves a fresh Pick-up Filter over the last one and reloads it in the game, so the ground carries the ranking for the session and he reads no list mid-map. A later change to the Payout Threshold, the Craft Recipe or a price reaches the game only when he saves again (UJ-7, FR-35).
- The Payout Threshold is set directly by the player, the list follows at once, and it is the only view state the PRD promises will survive a reload (FR-6, FR-7). UX persists more, including the Crafting Item Level. `EXPERIENCE.md`, *What survives a reload*, owns that list.
- Curation is hand-edited, committed JSON files (`data/tracked.json`, `data/config.json`) reviewed periodically by the player — not a UI-driven workflow. The player can tell when the Tracked List last changed, so a list left unattended is visible (FR-18).
- A background sync process (`sync`) is a separate, unattended package from the web view (`web`). It runs as a long-running session the player starts once, or as a one-Chunk command the player's own scheduler starts again (AD-7). It may use the operator's optional POESESSID session cookie to finish a refresh sooner, and never needs it (FR-20, AD-30). A sync run writes to the player's working tree and commits nothing; what reaches the site is what the player commits and pushes, and the view loads data at runtime without a rebuild (FR-25, FR-33).
- League resets and PoE2 game patches both invalidate prior data; the product must never silently serve stale numbers across a reset (PRD UJ-6, FR-31). After a league change, the previous league's prices stay visible under the label of their own league until the first price of the active league arrives.

## Capabilities and Constraints

- Magic items only (at most one prefix, one suffix), tracked per Item Class, plus Raw (uncrafted) Bases priced in their as-dropped condition — rare items are out of scope for Crafting Bases (PRD §2.2, §7.1). Rare `Ruby`, `Emerald` and `Sapphire` jewels belong to the Rare Jewels mode and its own PRD. A tracked crafted entry always names both a prefix and a suffix (FR-34).
- A Hybrid Modifier is tracked and priced as one modifier, and a stat that rolls in both affixes (for example % increased Rarity of Items) is priced on its summed value. Conjunctions of separate modifiers stay out of scope (FR-34, PRD §7.2).
- Two Craft Recipes in v1 (greater transmute + greater augment; perfect transmute + perfect augment). The active recipe changes the ordering, not just the cost, so the ranking is read under one recipe at a time. Provenance belongs to an Item Class under one recipe, so a recipe switch can change a row's Provenance mark (AD-10). An uncostable recipe shows each ranked unit in its own order and states that no order across them exists (FR-1, FR-26).
- The player chooses the Crafting Item Level: 79 at league start or 82 in the endgame. The crafted ranking re-ranks to it without a sync. The level is a cap: no crafted or raw base whose item level floor is above it shows, in the list or in the Pick-up Filter (FR-38).
- The ranked list is bounded to the top 20 rows by default, behind an expand control; collapsed crafted rows show at most three Chase Combinations (FR-2, FR-5).
- No accounts, no backend, no server, no credential the product requires — static bundle delivery only (NFR-7). The optional sync cookie stays on the operator's machine and is never part of delivery (FR-20, AD-30). Any requirement that appears to need a backend is escalated, not implemented (PRD §6).
- Zero network calls in the test path; all API interaction is tested against committed, real captured fixtures (NFR-1, NFR-2). Every trade endpoint the product depends on is undocumented, so breakage is made loud and cheap rather than prevented (R-7).
- A hard external release dependency: the Weights File (pool membership, tier value ranges, item-level availability), produced by a separate scraper project. Without a conforming file every Item Class is Unrankable and the view is a Raw Base price list that names the absence (FR-30, PRD §7.3).
- Unrankable Item Classes sit in a separate group with a count and one of five reasons, never dropped or ranked anyway (FR-4). Pool coverage is measured and published, but it is reported, not a gate.
- Four-state pricing model (`priced`, `no-listings`, `not-yet-synced`, `unresolvable`) must always render distinctly — never collapsed, never implied to be zero/worthless — and `not-yet-synced` always shows its reason (AD-9, FR-9).
- The Pick-up Filter names bases, never Combinations, modifiers or prices, and gives each one purpose with one quiet treatment per purpose. It only adds visibility: an item it names takes its treatment, and every other item keeps the Base Filter's. It is a snapshot of the ranking, so weak or stale figures enter it unmarked, and the view stays the place for those marks. Generating it makes no request, and the player saves the file himself (FR-35 to FR-37, AD-15, AD-31).
- An entry offers a link to its trade-site search when a valid one exists; following it is the player's own act (FR-21, FR-33).
- Colour alone must never carry a product-meaningful distinction in the view (price trustworthiness, estimated odds, crafted vs. Raw Base) — NFR-10, extended by the PRD beyond AD-24's literal scope. What the game's item filter can express bounds the Pick-up Filter instead (FR-37).
- Domain terminology (Item Class, Base Type, Modifier Reference, Hybrid Modifier, Tracked Entry, Raw Base, Combination, Chase Combination, Tracked List, Item Level Floor, Crafting Item Level, Accepted Tier, Curation Status, Price State, Payout Threshold, Craft Recipe, Craft Cost, Provenance, Eligible Pool, Unrankable, Base Filter, Pick-up Filter, Sync Report, etc.) is fixed by the PRD Glossary (§3) and must be used verbatim, not re-synonymised, anywhere in product or design work. The view names an Item Class by its own name (*Bow*), never prefixed with the word *class*.

## Brand Commitments

No name, logo, or custom visual identity beyond the working title "PoE2 Crafting Base Price Checker." Visual design beyond an off-the-shelf framework (Mantine defaults) is an explicit non-goal — appearance is not a priority for this product (PRD §6). The visual system is owned by `docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/DESIGN.md` ("Field Guide"), which keeps Mantine's component behaviour and replaces its look; design work follows that file.

## Evidence on Hand

Real committed data exists in `data/`: a Weights File from the external producer (a mix of `complete` and `partial` pools), a synced Dataset for the current league, filled and refreshed by the rotation, the Tracked List, and the Trade Catalogue. Use these files for realistic examples. Do not fabricate sample prices, testimonials, or benchmark data; where the data does not cover a case, use the PRD's worked examples and glossary.

## Product Principles

- The Payout Threshold is a dial the player turns, never a constant baked in — the whole system exists to make that one number honest and reorder the list live when it changes.
- Never render a placeholder (uniform-prior) figure with the same visual weight as a measured one; trust must be legible at a glance, months after the fact.
- Segregate what cannot be honestly priced (no-listings, unresolvable, partial pools) rather than guessing or hiding it.
- Fail honestly: a short or empty ranking at league start is correct, and so are last league's numbers under their own label; last league's numbers served as current are not.
- Zero ongoing maintenance burden: no required credential, no server, no account system — a tool that must still run untouched in a year.
- Domain precision over generic UI polish: correct glossary terms, correct state distinctions, and correct provenance beat visual flourish.

## Accessibility & Inclusion

Colour alone must never be the sole carrier of a product-meaningful distinction — this applies to price trustworthiness, estimated odds and crafted-vs-Raw-Base (NFR-10). The rule binds the view; the game's item filter bounds the Pick-up Filter's treatments (FR-37). No other accessibility standard is currently mandated.
