# Frozen data fixtures

A verbatim snapshot of `data/` at commit 9be103bd4f676c757230ee3b33925d57a8f42cf6, except `weights.json`, which keeps only the base classes that `tracked.json` references. Data-dependent tests in `pnpm test` read these files, not `data/`. Sync never regenerates them, and tests never write to them. Invariants of the live `data/` run in the `data` project (`pnpm test:data`).

One change to the snapshot: `weights.json` declares `schemaVersion` `7.0.0`, and every entry carries empty `addsTags` and `blockedByTags`. Empty arrays mean the `6.1.0` semantics, so each value the file gives is unchanged.

## `test/fixtures/wands-weights.json`

The `weapon.wand` `Wands` pools of `data/weights.json` at commit fe9dd45779d826fd9ee34af8cdaa4a564bcb3eca, copied verbatim with that file's `schemaVersion`, `gamePatch` and `producer`. It is the real-data fixture of the recipe floor per modifier (AD-17, FR-26, NFR-2). Tests never write to it.

## `test/fixtures/jewel-weights.json`

The `jewel` pools `Ruby`, `Emerald` and `Sapphire` of `data/weights.json` at commit efe312a614b09db1897e33f8909220b36fd90da3, copied verbatim with that file's `schemaVersion`, `gamePatch` and `producer`. It is the real-data fixture of the jewel curation tool and the list check (AD-47, AD-52). Tests never write to it.

## `test/fixtures/jewels/`

- `rare-emerald.txt`: the advanced text (Ctrl+Alt+C) of a rare Emerald, copied by the owner in the game on 2027-01-01. The price note and its separator are removed, and nothing else. It is the real-data fixture of the stash search texts (AD-53).
- `rare-emerald-carrion-eye.txt`, `rare-emerald-soul-shine.txt` and `rare-emerald-apocalypse-bliss.txt`: three more rare Emeralds of the owner, copied in the same way on the same day, verbatim. They had no price note. Each one has three modifiers.
- `emerald-stats.json`: the trade texts of the `Emerald` pool in `jewel-weights.json`, from `data/catalogue/stats.json` at commit 41e0a88bd55f573a7230d461c9235eaa52a5689a, verbatim.

Tests never write to them.
