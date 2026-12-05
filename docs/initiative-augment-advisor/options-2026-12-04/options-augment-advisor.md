---
title: "Augment advisor: options and risks"
status: final
created: "2026-12-04"
updated: "2026-12-05"
sources:
  - docs/initiative-augment-advisor/opportunity-2026-12-04/opportunity-augment-advisor.md
  - https://www.pathofexile.com/forum/view-thread/3474232
  - https://www.pathofexile.com/forum/view-thread/3491960/filter-account-type/staff
  - https://www.pathofexile.com/forum/view-thread/3415059
---

# Augment advisor: options and risks

Stage: forging, the evidence for [the forged idea](../forge-augment-advisor/forge-augment-advisor.md). It follows the [exploration](../opportunity-2026-12-04/opportunity-augment-advisor.md), which set the bar: about 0.5 s per item, inside the game window, within the terms of service. The forge replaced the per-item bar with a budget for the app alone: tap to badge in at most 0.2 s.

## Terms of service

What GGG staff have said on the forum (all from 2023 to 2024, and about Path of Exile, not Path of Exile 2 specifically):

| Statement | Who, when | Source |
| --- | --- | --- |
| "Each button press on your end can only perform a single server side action." Automation "includes anything that reads the screen, repeats itself on a timer, etc." | Chulainn_GGG, 2024-01-04 | [thread 3474232](https://www.pathofexile.com/forum/view-thread/3474232) |
| "Refraining from creating or using any programs that automates or does more than one action with a keystroke or mouse click." Also advises against tools that "provide information that isn't normally visible." | Nichelle_GGG, 2024-02-15 | [thread 3491960](https://www.pathofexile.com/forum/view-thread/3491960/filter-account-type/staff) |
| "We cannot comment on the legality of third-party tools." | Nichelle_GGG, 2024-02-15 | [thread 3491960](https://www.pathofexile.com/forum/view-thread/3491960/filter-account-type/staff) |
| Not using tools that "offer an in game advantage, interact with the game files directly or automate gameplay." | ShaunB_GGG, 2023-08-23 | [thread 3415059](https://www.pathofexile.com/forum/view-thread/3415059) |

No staff statement found addresses clipboard-reading overlays (the kind of tool the owner's trade tool is) or vendoring by a tool.

| Form | Verdict | Why |
| --- | --- | --- |
| Player presses a hotkey; the tool sends the copy keystroke, reads the clipboard, shows a mark | Safe | A copy is client-side, not a server-side action. Trade tools that work this way (Exiled Exchange 2, the Mobalytics extension) are in common use (owner, 2026-12-04). |
| The tool copies the item under the cursor with no keypress | Out | It repeats on a timer. |
| The player holds the hotkey and the tool copies each item the cursor crosses | Out | Several actions on one keystroke. The precedent tools copy one item per press (owner, 2026-12-05). |
| The tool sells the item to the vendor | Out | A server-side action on top of the copy. Not needed: the player sells with one press once the mark shows (owner, 2026-12-04). |
| The tool reads the screen | Out | Staff name it as automation. |

Residual risk: the safe form rests on tolerated practice, not on a staff statement.

## Input

Two advanced copies (Ctrl+Alt+C) of magic Wands, pasted by the owner on 2026-12-04, were checked against `data/weights.json`:

| Item text | Lines | `weights.json` (Wands) | Match |
| --- | --- | --- | --- |
| `Suffix Modifier "of the Augur" (Tier: 5)` | `+20(17-20) to Intelligence` | suffix T5, Intelligence, 17–20 | one tier |
| `Prefix Modifier "Warlock's" (Tier: 4)` | `32(30-34)% increased Spell Damage`, `+29(29-33) to maximum Mana` | prefix T4, SpellDamageAndMana, 30–34 and 29–33 | one tier |
| `Suffix Modifier "of Osmosis" (Tier: 7)` | `Gain 4(4-5) Mana per enemy killed` | suffix T7, ManaGainedFromEnemyDeath, 4–5 | one tier |

What the text gives: `Item Class` (equal to the class name in `weights.json`), `Rarity`, `Item Level`, and for each modifier its slot, tier, name, tags and stat lines with roll ranges.

What it does not give: which augment orb the player will use, so the Minimum Modifier Level (GM-5 to GM-7) is not in the text.

Pitfall: the tier number alone is not unique. On Wands, prefix T4 is both SpellDamageAndMana (30–34%) and WeaponCasterDamagePrefix (65–74%). The roll ranges decide.

## Platform

| Option | What the player sees | Time from press to mark | Verdict |
| --- | --- | --- | --- |
| A. Overlay badge at the cursor | "AUGMENT", "SELL" or "VENDOR" next to the item | under 0.1 s | **Chosen** (owner, 2026-12-05) |
| B. Always-on-top mini window | the last verdict at a screen edge | under 0.1 s, plus a glance away | Out: the glance breaks the batch rhythm |
| C. Sound only | nothing; one tone per verdict | under 0.1 s | Out: no "why", tones to learn |
| D. Web page or CLI on a second screen | the verdict in a tab or terminal | fast, plus a head turn | Out: a tab cannot read the clipboard in the background; leaves the game window |

A needs a small window, not a full-screen layer: borderless, always on top, never focused, click-through, placed at the cursor and hidden after about 1 s. The extra work over B is the cursor position and display scaling across monitors. An always-on-top window shows over a game in a borderless window, which is how the owner plays (owner, 2026-12-05). A and B run `core`'s TypeScript in a desktop shell (Electron or Tauri); the choice between them is for architecture.

## Core reuse

| Need | What `core` has | Gap |
| --- | --- | --- |
| Tier from item text | `weights.json` per class, with slot, tier label, mod group and roll ranges per line (checked in *Input*) | A text parser, keyed on class + slot + tier + ranges |
| Decision 1: is the first modifier a useful transmute (FR-26)? | `combinationSplit` returns the `useful` first draws of a Combination, under a `RecipeScope` (item level, Minimum Modifier Level); `secondDraw` applies the exclusions (GM-15, GM-16) | Run it with the item's own item level, not the Crafting Item Level, over the Combinations that count. Only yes or no is needed, no odds figure. |
| Decision 2: do two modifiers fall in a Combination that counts (FR-1)? | `isContaining` and `containedIn` test a tier against a tracked entry; the ranking prices entries against the threshold | Test the pair against each counting entry |
| Settings | Payout Threshold, Craft Recipe and Crafting Item Level live in the web view's `localStorage` | The advisor reads them from the Pick-up Filter file (see *Data freshness*) |

`core` is TypeScript with no browser dependency, so a desktop shell (Electron or Tauri) can import it. The decisions above are a lookup over local data, well inside the 0.2 s budget.

## Data freshness

| Data | Source | Age | Verdict |
| --- | --- | --- | --- |
| Prices, weights, tracked list | The same published data files the web view loads; the Pi syncs every 4 h (`ops/pi/README.md`) | up to about 4 h | Fine (owner, 2026-12-05). The app fetches at start and every few hours, and keeps a local copy, so no lookup waits on the network. |
| Threshold, recipe, item level | A comment line the web view writes into the Pick-up Filter file; the app reads it from the game's filter folder | as of the last filter download | Chosen (owner, 2026-12-05). The advisor matches the filter the player plays with. |

Rejected settings sources: settings kept again in the app (two copies drift), and a manual "copy settings" step in the web view (one more habit).

## Open questions

- Which desktop shell (Electron or Tauri), and how the app finds the game's filter folder: architecture.
- What the badge shows when the app has no filter file or no data yet: UX.
