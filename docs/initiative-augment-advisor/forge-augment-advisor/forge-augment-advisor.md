---
idea: "Augment advisor: for a magic item copied from the game, say augment or vendor (one modifier), then sell or vendor (two modifiers), fast enough to beat memory at the vendor"
goal: "Make it better: shape candidate solutions for input, platform, core reuse, data freshness and terms of service, and pick a direction"
status: hardened
sources:
  - docs/initiative-augment-advisor/opportunity-2026-12-04/opportunity-augment-advisor.md
  - docs/initiative-augment-advisor/options-2026-12-04/options-augment-advisor.md
---

# Forged idea: Augment advisor

Outcome: **hardened**, 2026-12-05. Evidence and the option tables are in the options doc. This file keeps only the decisions.

## Locked

- **Trigger:** the player hovers an item and taps Ctrl+A, once per item. The app sends the game's copy (GM-41) and reads the clipboard. Nothing more on that key. Precedent: Exiled Exchange 2 and the Mobalytics extension copy this way.
- **Mark:** a desktop app shows an overlay badge (AUGMENT, SELL or VENDOR) over the item for 5 s, then fades. The badge is a small window that never takes focus and lets clicks through, not a full-screen layer. Several badges can show at once. It works over a game in a borderless window, which is how the owner plays.
- **The player sells by hand.** Once the mark shows, that is one press for the player.
- **Matching:** class + slot + tier + roll ranges find one tier in `weights.json`. The tier number alone is not unique (GM-42).
- **Decision 1** (one modifier): augment when the modifier is a useful transmute (FR-26) under the Pick-up Filter's threshold and Craft Recipe, at the item's own item level. Otherwise vendor. The recipe tells which augment orb is used. The advisor and the filter never disagree.
- **Decision 2** (two modifiers): sell when the pair falls in a tracked Combination that counts (FR-1). Otherwise vendor. Two marks only: the advisor assumes every good Combination is in `tracked.json`.
- **Speed:** tap to badge in at most 0.2 s, with no network call on that path. The player's hand time is not measured: a tap is faster than reading the stats and thinking.
- **Data:** the same published data files as the web view, fetched at start and every few hours and kept locally. Up to about 4 h old is fine.
- **Settings:** the web view writes threshold, recipe and item level as a comment line in the Pick-up Filter file. The app reads that line from the game's filter folder.

## Rejected

- The tool sells to the vendor: a server-side action added to the copy, and not needed.
- Copy on hover with no keypress: automation on a timer.
- Hold Ctrl+A and sweep over items: several actions on one keystroke, against Nichelle_GGG's wording.
- Reading the screen: staff name it as automation.
- A fixed mini window, sound only, a web page or a CLI: each takes the player's eyes off the item or out of the game.
- A third mark for untracked pairs: the list's coverage is a separate problem.
- Settings kept again in the app (they drift), or handed over by hand (one more habit).
- A kill bar on field time per inventory: hand time does not matter.

## Weak points

- That the app may send the copy keystroke rests on tolerated practice. No GGG statement says so.
- A good pair outside `tracked.json` is vendored. Accepted.
- The settings path needs one change in the web view, so the advisor is not fully apart from the price checker.
