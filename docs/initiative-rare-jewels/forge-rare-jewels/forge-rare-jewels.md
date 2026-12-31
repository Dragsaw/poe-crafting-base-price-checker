---
idea: "Rare jewels price intelligence: price curated three-modifier rare jewels, show which modifiers carry value, and infer four-modifier jackpots"
goal: "Decide what the product does and does not do, before requirements and architecture"
status: hardened
created: "2026-12-30"
updated: "2026-12-31"
sources:
  - docs/domain/game-mechanics.md (GM-15, GM-16, GM-66, GM-67, GM-68, GM-69, GM-70)
  - fixtures/trade-rare-jewel-exact3-search.json
  - fixtures/trade-rare-jewel-exact3-fetch.json
  - docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md
---

# Forged idea: Rare jewels price intelligence

Outcome: **hardened**, 2026-12-30. The owner settled the direction, and a live trade search proved that the site can filter to exactly three modifiers.

## Locked

- **Three jewel types:** `Ruby`, `Emerald` and `Sapphire` only.
- **Three-modifier jewels only:** the product prices uncorrupted rare jewels with exactly three modifiers (GM-67, GM-69).
- **A curated list:** the owner picks modifier pools by hand for the 24 archetypes of the Broad Meta preset. The list also covers Duelist Sand Disk and Banner modifiers.
- **AI judges offline only:** TypeSafe Jev scores whether three modifiers fit one build. Fixed rules then keep or prune the triple. The running product stays deterministic.
- **Three answers from one set of prices:** a leaderboard of triples, a summary of the modifiers that carry value, and jackpots with four modifiers.
- **No crafting value:** the orbs cost little beside the sale price, and no source publishes jewel spawn weights (GM-66).
- **The crafting-base data freezes:** it stays as a snapshot of patch 1.0. Rare jewels keep their own data.
- **One sync host, one switch:** the host prices crafting bases or rare jewels, never both at once.
- **A faster sync pace:** the present pace uses about half of the trade site's allowance. The new pace uses most of it.
- **One web page with two modes:** Crafting Bases stays as it is.

## Rejected

- **A market scan for expensive jewels:** irrational asking prices fill the top of the market.
- **AI in the running product:** it needs a key, costs money on each use and gives answers that change.
- **`Diamond` and `Time-Lost_*` jewels:** they have other pools and other prices, outside the owner's farming.
- **Expected value of Regal and Exalted Orbs:** it needs spawn weights that nobody publishes.
- **Trade searches for four-modifier jewels:** the number of sets is too large for the search budget.
- **A Pick-up Filter or Advisor for rare jewels:** jewels drop unidentified, and the Advisor covers magic items only.
- **A second repository or site:** it would duplicate the trade client, the exchange rates and the sync host.

## Weak points

- **The trade site allows fewer searches than in September:** 300 per 6 hours without a cookie, down from 600. One full pass then takes about three days. The allowance with a cookie is not known for patch 1.0.
- **Good triples outside the list are never priced:** accepted. The owner prefers a clean list, and exceptions by hand protect known good triples.
- **A jackpot is an inference:** a four-modifier jewel can sell far above or below its triples. The view must say so.
- **The price ignores roll quality:** the price is for any roll, not for a perfect one. Accepted.
