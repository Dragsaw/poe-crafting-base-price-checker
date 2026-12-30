# Approved rare-jewel seed

This folder holds the approved seed for the Rare Jewels workload and the record of how it was made. The files are evidence. Do not edit them. `AD-52` in the [architecture spine](../arch-spine-rare-jewels/arch-spine-rare-jewels.md) owns the curation method.

| File | Bytes | SHA-256 |
| --- | --- | --- |
| [curated-jewel-pools-final.json](curated-jewel-pools-final.json) | 5,342,189 | `e9f9b181f38f4e9b3524e55ad2a0366ebaf3595dcdef3c18e1539d041707a172` |
| [jev-curation-report.md](jev-curation-report.md) | 25,799 | `82c827b234624bee6c3709868d4ad6ddcc30afdb9236406503cb008b7917c4da` |

## Counts

These counts come from a recount of the JSON file on 2026-12-31.

| Jewel type | Candidates | Active | Active `2P+1S` | Active `1P+2S` | Pruned | Archetypes |
| --- | --- | --- | --- | --- | --- | --- |
| Ruby | 1,240 | 858 | 480 | 378 | 382 | 7 |
| Emerald | 1,275 | 1,162 | 649 | 513 | 113 | 9 |
| Sapphire | 1,377 | 962 | 500 | 462 | 415 | 9 |
| Total | 3,892 | 2,982 | 1,629 | 1,353 | 910 | 25 |

- The 25 archetypes are the 24 of the Broad Meta preset and one Duelist archetype, `ruby-duelist-banner-sand`.
- The 2,982 active entries are 2,958 that passed the primary gate and 24 that the hole-heal gate promoted.
- The 910 pruned entries are 645 `borderline_synergy_below_0_70`, 147 `split_or_weak_synergy` and 118 `mechanic_clash`.
- No triple occurs twice. In every entry, the archetype tags equal membership of the archetype's modifier pools.

## Quadruples

A `2P+2S` quadruple has four constituent triples. The counts below use the active triples only.

| Case | Count | Effect on the 4-Mod Jackpot view |
| --- | --- | --- |
| All four active, in one archetype | 3,627 | Can become a row |
| All four active, in no single archetype | 1 (Sapphire) | Can become a row |
| Three active, the fourth pruned | 416 | Never a row, because the fourth triple is not priced |
| Three active, the fourth never a candidate | 91 | Never a row, because the fourth triple is not tracked |

The curation report calls the 416 quadruples "`3/4` scarce candidates". That name is wrong for this product. INV-20 of the [PRD](../prd-rare-jewels/prd-rare-jewels.md) excludes them.

## One stat to watch

48 active Sapphire triples use `explicit.stat_3102607795` as a suffix. `data/weights.json` does not list that stat on Sapphire at present. `GM-70` in [game-mechanics.md](../../domain/game-mechanics.md) records the evidence that the modifier still rolls. The 48 triples stay in the seed and count as unvalidated until the Weights File lists the stat again.

## Cost of the run

The run used 54 requests and 1,170,818 input tokens, calibration included. The standard price of that run is about 0.05 USD. The 25 calibration cases all separated as expected before the full run.

## Differences between the report and the current documents

The report is a record of 2026-12-30, and some of its statements are out of date.

- Its sync times assume exactly 88% of the bucket ceiling. The PRD's OKR-1 uses the modelled rate, which is lower.
- It counts 3,627 full quadruples, because it counts inside one archetype. The view also accepts the cross-archetype quadruple.
