---
id: 3
type: story
title: "Complete the first live rare-jewels pass on the sync host"
parent: epic-exact3-trade-sync
covers: [E03-REQ-10, E03-REQ-11]
okrs: [OKR-1, OKR-2]
invariants: [INV-5, INV-7, INV-13, INV-14, INV-23]
context:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - ops/pi/README.md
  - ops/pi/tick.sh
  - packages/sync/src/auth-status/auth-status.ts
after: [2, 4, "1.1", "1.4"]
refined: true
hitl: true
risk: medium
---

# Complete the first live rare-jewels pass on the sync host

## Description

Everything before this story runs offline. This story proves the product on the real sync host and reads the first measurements.

**Coordinator steps.** The coordinator is the agent that works with the owner. It runs each command on the host over `ssh`, as `ops/pi/README.md` allows. After the tick publishes the prices, it reads the public files, computes the measures and writes the record.

**Owner steps.** Only the owner reads or writes `.env`. The owner writes the profile line at the switch and at the switch back, sets a new cookie if one is necessary, looks at the listings on the trade site, and decides each failed gate.

An unattended build stops at this story. No other story waits for it.

**The pass starts again.** The host was switched and its pass was running when story 3.4 changed the search. The results until then belong to the earlier search and do not count (INV-23). The host takes the new search at its next tick, with no step by hand. The steps for the switch are done and stay as a record. Do *After the change of the search* below, and read every measure from the new pass only.

## Requirements

- **E03-REQ-10 — Switch (coordinator, owner):** The coordinator and the owner shall switch the host by the switch procedure of `ops/pi/README.md`.
- **E03-REQ-10 (OKR-1) — Pass time (agent):** The record shall state OKR-1 from the published `lastAttemptedAt` values, with the method in *Notes*.
- **E03-REQ-10 (OKR-2) — Yield (agent):** The record shall state OKR-2 from the source in the spine's *Telemetry* table.
- **E03-REQ-10 — Penalties (agent):** The agent shall count the journal lines of 24 hours that contain `the trade API answered 429`, for CM-1.
- **E03-REQ-10 — Frozen files (agent):** The record shall show that no root tracked, dataset, report or progress file changed during the pass.
- **E03-REQ-11 — Allowance (agent):** The agent shall read the search limits that `pnpm sync:auth-status` prints after an authenticated search.
- **E03-REQ-11 — Closed question (agent):** The agent shall write the allowance into OQ-49 of the PRD and of the spine.
- **E03-REQ-11 — Other jewel types (agent):** The agent shall record for A-12 what the search returns on each jewel type.
- **E03-REQ-10 — Failed gate:** IF OKR-1, OKR-2, CM-1 or the A-12 test fails, THEN the agent shall first report it to the owner.

## Invariants & Boundaries

- Binding invariants:
  - `INV-5` (At least the three modifiers)
  - `INV-7` (Trade limits hold across a switch)
  - `INV-13` (Frozen crafting-base snapshot)
  - `INV-14` (One sync at a time)
  - `INV-23` (Results of the present search only)
- Touched files: the record (`story-complete-the-first-live-rare-jewels-pass-on-the-sync-host-result.md`, beside this ticket), OQ-49 in the PRD and in the spine, A-12 in the spine, and a new fact in `docs/domain/game-mechanics.md` with source and date.
- `data/rare-jewels/` changes only through the publish tick of the host.
- Must not change: code, `ops/pi/`, root `data/*.json`.
- Secret rule: nobody copies `.env`, the cookie or a journal line with a header into the record or a chat.
- Rollback: the coordinator and the owner do *Switch the profile* back to crafting bases. No data restore is necessary (spine, *Structural seed and operations*).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E03-REQ-10, INV-14 | The host after the switch | `pnpm sync:auth-status` names the rare-jewels profile, `systemctl is-active poe-sync poe-sync-tick.timer` prints `active` two times, and no sync runs on the PC | Coordinator, on the host |
| E03-REQ-10 | The published `data/rare-jewels/dataset.json` | Each active key starts with `["rare-jewel-min3",`. Each has the active league as `lastSearchLeague`, or the state `unresolvable`. The record lists the second group | Agent, script over the published file |
| E03-REQ-10 | OKR-1 and OKR-2 | A number for each, with the band of the PRD | Agent, same script |
| E03-REQ-10, INV-7 | The journal of 24 hours | The number of lines with `the trade API answered 429`. The target is 0 | Coordinator, on the host |
| E03-REQ-10 | A result of OKR-1, OKR-2, CM-1 or A-12 that fails | The owner has the report first, and the record names the failed gate. If none fails, the record says so | Agent |
| E03-REQ-10, INV-13 | `git log` of the four root files over the pass | No commit from the switch to the switch back. *Notes* names one exception | Agent |
| E03-REQ-11 | OQ-49 | The limits, the date and the band that is in reach | Agent, from `pnpm sync:auth-status` |
| E03-REQ-11, INV-5 | One link for each jewel type from the published data | Each listing on the trade page is an uncorrupted rare jewel of that type with the three modifiers of the row. Some can have a fourth. The record states how many do | Owner, on the trade site |

Verify: the record holds a value for each row above.

### After the change of the search

The first tick after the merge publishes the last results of the earlier search, takes the new code and starts sync again. The page then shows `No triple has a price from <league> yet.` until the next tick, about four hours later. That tick brings the first new prices.

1. After the first tick after the merge (coordinator): in the session log, a line with ` completed: ` has `rare-jewel-min3`. Note the time of the first one. It is `<start>`.
2. After the second tick (coordinator): the published `data/rare-jewels/dataset.json` has no key with `rare-jewel-3mod`, and the page shows `N of M triples have a price from <league> so far.` The report can still hold records of the earlier search, for example its count of listings in a currency with no rate.
3. The `INV-5` row (**owner** or coordinator), once for each jewel type.
4. Count the prices at the published minimum of 0.0001 Divine. A wider search can bring more listings in a currency with no rate, which count as 0 (AD-20). When many triples have such a price, tell the owner.
5. For CM-1, count 24 hours from `<start>`.

### Before the switch

All of this must be true. The section names are those of `ops/pi/README.md`. On the host, this block reads only:

```sh
cd <repo-dir>
echo '== 1'; git merge-base --is-ancestor 634a5a34 HEAD && echo yes
echo '== 2'; systemctl is-active poe-sync poe-sync-tick.timer
echo '== 3'; journalctl -q -u poe-sync-tick --since '-5 hours' | grep -E 'tick: done|WARNING|ERROR|warning:'
echo '== 4'; timedatectl show -p NTPSynchronized
echo '== 5'; COREPACK_ENABLE_DOWNLOAD_PROMPT=0 pnpm sync:auth-status | sed 's/leg=.*//'
echo '== 6'; date -u +%Y-%m-%dT%H:%M:%SZ
grep -sHoE '"notBefore": *"[^"]*"' data/sync-progress.json data/rare-jewels/sync-progress.json
echo '== 7'; grep -c '"mirror"' data/currencies.json
echo '== 8'; df -h .
echo '== 9'; journalctl -q -u poe-sync -o short-iso | head -n 1 | cut -c1-25
echo '== 10'; git ls-files data/rare-jewels
```

| # | What must be true | Expected |
| --- | --- | --- |
| 1 | The host has the sync of #333, and with it #314, #325 and #329 | `yes`. If not, wait for the next tick |
| 2 | Sync and its timer run | `active` two times |
| 3 | The last tick published, with no warning | Only `tick: done`. A line `currencies:refresh: warning:` names a currency that keeps its old rate, or a missing Mirror price: see 7. For `WARNING` or `ERROR`, follow the exit-status table first |
| 4 | The clock is right | `NTPSynchronized=yes` |
| 5 | The cookie works, and no hold-off is active | `cookie: present, valid`. `hold-off:` is `none` or `past`, with no `unreadable`. When it is a time without milliseconds less than 24 hours ago, wait until the 24 hours are over if you can (*Notes*, *Cookie*). `last outcome:` has `authenticated` and not `unauthenticated`. `profile: crafting-bases`. `search limits:` names two rules |
| 6 | No trade pause is active | No `notBefore` later than the first line |
| 7 | The rates have a Mirror price | `1`. For `0`, the owner decides whether to wait |
| 8 | The disk has room for a second set of files | Some hundred MB free |
| 9 | The session log is long enough for the count of 24 hours | A time more than 24 hours ago |
| 10 | No rare-jewel price is published yet, so this is the first pass | Only `data/rare-jewels/tracked.json` |
| 11 | The installed units are those of the repository | The `diff` block at the end of *2. Install the units* prints nothing |
| 12 | The page deploys | On the PC, `gh run list --workflow deploy.yml --branch master --limit 1` shows `completed` and `success` |
| 13 | No sync runs on the PC, and none starts during the pass (*One syncer at a time*) | The PowerShell line below prints nothing |

```powershell
Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object CommandLine -Match 'sync[\\/]src[\\/]sync' | Select-Object ProcessId, CommandLine
```

The owner also confirms two things before the switch. The crafting-base prices stay as they are for two to three days. And the exception for `data/sync-progress.json` in *Notes* is acceptable (INV-13).

### Checks by hand, in this order

A step that names a row above adds only its time or its extra check.

1. Before the switch (coordinator): do the table *Before the switch*, and note the output of row 5 for the record.
2. The switch (coordinator, and the owner for one line): follow *Switch the profile*. After *Pause syncing*, `systemctl is-active poe-sync poe-sync-tick.service` prints no `active`, `activating` or `deactivating`. If it does, pause again. After the tick by hand gives `status 0`, the **owner** writes `POE_SYNC_PROFILE=rare-jewels` in `.env`. After *Resume syncing*, do the row *The host after the switch*, and note the time.
3. First requests (coordinator), after about 10 minutes: the session log has `pnpm sync: authenticated` and `, 1 completed`. Then read the limits for the row *OQ-49*. Their `(at <time>)` must be later than the switch, because the host keeps the limits of the old profile until the first search.
4. The `INV-5` row (**owner**), once for each jewel type. Sync prices the types one after the other: 1,162 `Emerald`, then 858 `Ruby`, then 962 `Sapphire` entries. So the first `Emerald` price comes with the first tick, and the first `Ruby` price about 19 hours after the switch, or two times as long without a login. The coordinator gives the link of a priced entry each time. Do not wait for the full pass. If a listing lacks one of the three modifiers, the owner decides whether to switch back.
5. First published report (coordinator): read the `unrated-listing-currency` records. The **owner** compares some prices with the trade page. A listing in a currency with no rate counts as 0 (AD-20).
6. First tick (coordinator): its commit holds only the three rare-jewels output files and `data/currencies.json`, and the page deploys. The Rare Jewels page then shows `N of M triples have a price from <league> so far.`, and N agrees with the published file. With no price in the file it shows `No triple has a price from <league> yet.`, and with no row at the threshold `Nothing matches these filters at N.NN div.` With the filter on `Ruby` or `Sapphire` this last text is normal until sync reaches that type. Jackpots can still be empty and say that no set has four usable prices yet.
7. After 24 hours (coordinator): do row 9 of *Before the switch* again, and then the row *The journal of 24 hours*. Also do *Measure CPU and memory after the first pass*.
8. After the pass (coordinator, and the **owner** for one line): first note the output of `pnpm sync:auth-status`. Then follow *Switch the profile* back, with `POE_SYNC_PROFILE=crafting-bases`. Then do the row *`git log` of the four root files*.

Commands for the record. `<switch>` is the time that step 2 noted:

```sh
# CM-1: the target is 0
journalctl -q -u poe-sync --since '<switch>' --until '<switch + 24 h>' | grep -c 'the trade API answered 429'
# Each cookie outcome, without the header values
journalctl -q -u poe-sync -o short-iso --since '<switch>' | grep -E 'authenticated|login check is still open|a failed login' | sed 's/leg=.*//'
# INV-13: from the last tick of the old profile to the last tick of the new one
git log --format='%h %cI %s' <last old tick>..<last new tick> -- data/tracked.json data/dataset.json data/sync-report.json data/sync-progress.json
```

The link of an entry is `https://www.pathofexile.com/trade2/search/poe2/<league>/<lastSearchId>`, and its row on the page has the same link.

### Count for PA-12 and PA-13

After the pass (agent), on a checkout of `master` with the published files. The count needs no request to the trade site. It reads the full jackpots at 0.25 Divine, in the order of the page:

```sh
node --input-type=module -e '
import { readFileSync } from "node:fs";
import { inferFourModJackpots } from "./packages/core/src/index.ts";
const read = (path) => JSON.parse(readFileSync(path, "utf8"));
const tracked = read("data/rare-jewels/tracked.json");
const { league, entries } = read(process.argv[1]);
const rows = inferFourModJackpots({ tracked, dataset: entries, activeLeague: league, now: new Date().toISOString(),
  weights: read("data/weights.json"), filter: { archetypeTags: [], statIds: [], threshold: 0.25 } });
const seen = ({ price }) => price.observation;
const count = (list) => {
  const n = { rows: list.length, sameOne: 0, sameSeveral: 0, warnings: 0, twoCheapest: 0, all: 0 };
  for (const { coherenceRatio, constituents, lift } of list) {
    const four = constituents.map(seen);
    if (coherenceRatio >= 0.99 && four.every((o) => o.sampleSize === 1)) n.sameOne += 1;
    if (coherenceRatio >= 0.99 && four.every((o) => o.sampleSize > 1)) n.sameSeveral += 1;
    for (const [index, { lift: value }] of lift.entries()) {
      if (value >= 0.5) continue;
      n.warnings += 1;
      const out = four[index];
      const others = four.filter((_, other) => other !== index);
      const fits = out.sampleSize === 1 || others.every((o) => o.sampleSize > 1 && o.priceDivine <= out.priceDivine * 1.01);
      if (fits) n.twoCheapest += 1;
      if (fits && others.every((o) => o.sampleSize >= out.sampleSize)) n.all += 1;
    }
  }
  return n;
};
console.table({ "all rows": count(rows), "first 20": count(rows.slice(0, 20)) });
' data/rare-jewels/dataset.json
```

The published data holds the price, the number of readable listings (10 at most) and the search id of each triple. It does not hold which jewels were listed or their modifiers. So each count is a hint or an upper limit:

| Column | What it counts | What it proves |
| --- | --- | --- |
| `sameOne` | Rows with four prices within 1% and one listing each | Probably one jewel in all four searches |
| `sameSeveral` | The same, with two or more listings each | A hint only. It misses a jewel that is the cheapest in all four searches while the second listings differ |
| `warnings` | Lifts below 0.5 | Exact |
| `twoCheapest` | Warnings where the listings that set the price of the left-out triple can all have the modifier | Upper limit. With two listings or more, such jewels are also in the other three searches, so no other price is higher |
| `all` | Warnings where all read listings of the left-out triple can have the modifier | Upper limit. No other triple then has fewer listings |

The limits are loose. In a test with invented prices, `all` was 501 of 617 warnings, because most triples had 10 listings. The searches of one set can also be many hours apart, and a listing can come or go between them. A low number is therefore a result. A high number is not one.

The true number cannot be counted from the published data. For a sample, use the trade site by hand (**owner** or coordinator), for the first 20 rows:

1. Open ↗ of the triple that leaves out the modifier with the warning. Note the number of matches.
2. Add the left-out modifier to the filters of that search, and search again. The new number counts the listed jewels with all four modifiers. If it is equal to the first number, no jewel without the modifier is listed, and the warning is wrong.
3. If the new number is not 0, each of these jewels is a result of all four searches. Compare the two cheapest jewels of step 1 with this list, because only they set the price.

The record states the table, the result of the sample and the date. The owner then decides on PA-12 and PA-13.

## References

- parent — docs/initiative-rare-jewels/tickets/epic-exact3-trade-sync/epic-exact3-trade-sync.md, Requirements
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md, AD-45, AD-46, AD-47, A-12, OQ-49, Telemetry
- prd — docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md, OKR-1, OKR-2, CM-1, UJ-15, R-21, R-25
- ops — ops/pi/README.md, 3. Operate
- domain — docs/domain/game-mechanics.md, GM-67

## Notes

- `pnpm test:data` checks the three published files (`packages/sync/src/rare-jewels/published.data.test.ts`).
- Decision: 2026-12-31, the story is `hitl: true`, because only the owner may open `.env` and decide a failed gate. It is the only such story. The coordinator does the other steps over `ssh`; that is a decision of the coordinator from the same day, and `ops/pi/README.md` allows it.
- Assumption: PA-1. The bands of OKR-1 and OKR-2 are proposals. If the owner changes them, only the reading of this record changes.
- Open question: OQ-49, the search allowance with the session cookie. This story closes it.
- Method for OKR-1: the start is the earliest `lastAttemptedAt` in the first tick commit whose keys start with `["rare-jewel-min3",`. The end is the latest first attempt over the tick commits, up to the first commit in which every active key is complete. A key is complete when its `lastSearchLeague` is the active league or its state is `unresolvable`. The record names both commits. A later commit alone reads too short, because the next pass overwrites early times.
- If a jewel type fails the A-12 test, its prices are wrong. The owner then decides whether to switch the profile back.
- Decision: 2026-12-31, the owner changed the search while the first pass ran. The PRD, *Owner decisions*, holds the numbers of its first triples. They belong to the earlier search. The record can name them beside OKR-2, and not as a result of this pass.
- For the owner: after the pass, do *Count for PA-12 and PA-13*.
- A pass takes about 46 h with the session cookie and about 92 h without it, at the modelled rates of `AD-45`, plus the stops for each publish tick. Only the first is inside the Passable band of OKR-1, so the pass needs the cookie.
- The owner's own searches on the trade site share the limit of the home address with the host. During the pass, the owner notes the time of each larger set of price checks, so that a `429` can be compared with it.
- Decision: 2026-12-31, the owner lowered the target share of the trade pace from 88% to 65%. `AD-45` holds the reason and the rates.
- Live pace of story 1.1: OKR-1 alone does not test the pacer. For each tick window of the pass, also count the entries whose `lastAttemptedAt` is after the previous tick commit, and divide by the hours. Compare that rate with the modelled rate of `AD-45` for the limits that were in force.
- The limits can change during the pass, because a refused cookie starts a hold-off of 24 h. A refused login can also stop all pricing for up to 6 h. A first Cloudflare challenge pauses for up to 6 h and starts no hold-off (AD-30). Both make the pass longer, so the record names them. The record therefore holds the output of `pnpm sync:auth-status` at the start and at the end, and the time and the outcome word of each cookie outcome in the journal, for example `unauthenticated (expired)`. It does not hold the rest of the line, because that has header values. State which windows ran with the cookie.
- Row 9 of *Before the switch* protects the count for CM-1. A log in memory ends at a reboot, and a count of 0 would then prove nothing.
- Pace before the pass: the crafting-base ticks after 2026-12-31 04:00 (+01:00) already use the new pacer, so the same count over `data/dataset.json` gives a first live rate with no work on the host. The retrospective of E01 holds the rates before that.
- Cookie: OQ-49 needs an authenticated search. During a hold-off no search uses the cookie, also after a rotation. The first authenticated search is possible when that time is past, or after *Use a new cookie at once* in `ops/pi/README.md`. A `hold-off:` time that is `past` is no reason for that procedure. With milliseconds it has no effect. Without milliseconds it is the time of a Cloudflare challenge. When that is less than 24 h ago, the next challenge starts a hold-off of 24 h (AD-30), so wait until the 24 h are over if you can.
- Exception to the row *`git log` of the four root files*: step 5 of *Use a new cookie at once* commits `data/sync-progress.json` as `chore(data): end the login hold-off`. It removes one or two times and no price. The record names such a commit. The owner has not confirmed this exception (INV-13).
- OQ-49 has a first answer: GM-71 holds the limits that the host saw on 2026-12-31, 600 searches in 21,600 s with a login. This story confirms or corrects it, and then closes OQ-49.
- A complete key can have no price although its search found items, when no listing was readable (AD-9). Its state is then `not-yet-synced` with a `lastSearchId`. OKR-2 counts only `priced` keys. The record lists these keys apart.
- From the E05 retrospective, a recommendation and not a gate: the owner step of epic E05 (UJ-11 to UJ-13, and the time for OKR-3) shows the page best before the switch back, or within three days after it. After that, every rare-jewel price is marked as rough.
- From the E04 retrospective, not a gate: after the pass, the agent can count the jackpots with a lift below 0.5 and those with a rough price. The entry *Count the low-lift warnings and the rough marks of Jackpots again* in `docs/stories/deferred-work.md` holds the question.
- From the E06 retrospective, not a gate: after the pass, an agent reads the six stash searches on the page with the full Ruby and Sapphire prices. It notes how many triples each one misses, and its 1 in N. Epic E06 assumes a spread like the one of Emerald.
- From the E07 retrospective, not a gate: after the pass, an agent reads the Craft tab with the full Ruby and Sapphire prices. Both types must stand in the ranked list, with no section below it. It notes the best pair of each type, and how many rows still say `at least`. No agent opens a `Search ↗` link.
