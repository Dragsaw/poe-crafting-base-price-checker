---
id: 3
type: story
title: "Complete the first live rare-jewels pass on the sync host"
parent: epic-exact3-trade-sync
covers: [E03-REQ-10, E03-REQ-11]
okrs: [OKR-1, OKR-2]
invariants: [INV-5, INV-7, INV-13, INV-14]
context:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - ops/pi/README.md
  - ops/pi/tick.sh
  - packages/sync/src/auth-status/auth-status.ts
after: [2, "1.1", "1.4"]
refined: true
hitl: true
risk: medium
---

# Complete the first live rare-jewels pass on the sync host

## Description

Everything before this story runs offline. This story proves the product on the real sync host and reads the first measurements.

**Owner steps.** Only the owner has access to the host and its `.env` file. The owner does the switch, the authenticated session, and the rollback if one is necessary.

**Agent steps.** After the tick publishes the prices, an agent reads the public files, computes the measures and writes the record.

An unattended build stops at this story. No other story waits for it.

## Requirements

- **E03-REQ-10 — Switch (owner):** The owner shall switch the host by the switch procedure of `ops/pi/README.md`.
- **E03-REQ-10 (OKR-1) — Pass time (agent):** The record shall state OKR-1 from the published `lastAttemptedAt` values, with the method in *Notes*.
- **E03-REQ-10 (OKR-2) — Yield (agent):** The record shall state OKR-2 from the source in the spine's *Telemetry* table.
- **E03-REQ-10 — Penalties (owner):** The owner shall count the journal lines of 24 hours that contain `the trade API answered 429`, for CM-1.
- **E03-REQ-10 — Frozen files (agent):** The record shall show that no root tracked, dataset, report or progress file changed during the pass.
- **E03-REQ-11 — Allowance (owner):** The owner shall give the search limits that `pnpm sync:auth-status` prints after an authenticated search.
- **E03-REQ-11 — Closed question (agent):** The agent shall write the allowance into OQ-49 of the PRD and of the spine.
- **E03-REQ-11 — Other jewel types (agent):** The agent shall test GM-69 on published `Ruby` and `Emerald` prices and record the result for A-9.
- **E03-REQ-10 — Failed gate:** IF OKR-1, OKR-2, CM-1 or the A-9 test fails, THEN the agent shall first report it to the owner.

## Invariants & Boundaries

- Binding invariants:
  - `INV-5` (Exactly three modifiers)
  - `INV-7` (Trade limits hold across a switch)
  - `INV-13` (Frozen crafting-base snapshot)
  - `INV-14` (One sync at a time)
- Touched files: the story record, OQ-49 in the PRD and in the spine, and GM-69 in `docs/domain/game-mechanics.md` with source and date.
- `data/rare-jewels/` changes only through the publish tick of the host.
- Must not change: code, `ops/pi/`, root `data/*.json`.
- Secret rule: nobody copies `.env`, the cookie or a journal line with a header into the record or a chat.
- Rollback: the owner switches the profile back. No data restore is necessary (spine, *Structural seed and operations*).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E03-REQ-10, INV-14 | The host after the switch | `pnpm sync:auth-status` names the rare-jewels profile, and one sync service runs | Owner, on the host |
| E03-REQ-10 | The published `data/rare-jewels/dataset.json` | Each active key has the active league as `lastSearchLeague`, or the state `unresolvable`. The record lists the second group | Agent, script over the published file |
| E03-REQ-10 | OKR-1 and OKR-2 | A number for each, with the band of the PRD | Agent, same script |
| E03-REQ-10, INV-7 | The journal of 24 hours | The number of lines with `the trade API answered 429`. The target is 0 | Owner |
| E03-REQ-10 | A result of OKR-1, OKR-2, CM-1 or A-9 that fails | The owner has the report first, and the record names the failed gate. If none fails, the record says so | Agent |
| E03-REQ-10, INV-13 | `git log` of the four root files over the pass | No commit from the switch to the switch back. *Notes* names one exception | Agent |
| E03-REQ-11 | OQ-49 | The limits, the date and the band that is in reach | Agent, from the owner's output |
| E03-REQ-11, INV-5 | One `Ruby` and one `Emerald` link from the published data | Each listing on the trade page has exactly three modifiers | Owner or agent, browser |

Verify: the record holds a value for each row above.

### Checks by hand, in this order

A step that names a row above adds only its time or its extra check.

1. Before the switch (owner): story 1.4 is on the host, and one tick under the old profile exits 0. Before the profile line is edited, `data/currencies.json` on the host holds a `mirror` entry. Story 4.3 adds it with the second tick after its merge, because a tick refreshes the rates before it pulls. If the entry is absent, run the tick again. If the tick prints a warning that names `mirror`, poe2scout has no Mirror price, and the owner decides whether to wait.
2. After *Pause syncing*, before the profile line is edited (owner): `systemctl is-active poe-sync` prints `inactive`. If it does not, pause again. After the switch (owner): do the row *The host after the switch*. No old pause is active.
3. First requests (owner): the first league check and the first search succeed. Then read the limits for the row *OQ-49*.
4. As soon as one `Ruby` and one `Emerald` price is published: do the `INV-5` row. Do not wait for the full pass. If a listing does not have exactly three modifiers, the owner switches back.
5. First published report (agent): read the `unrated-listing-currency` records, and compare some prices with the trade page. A listing in a currency with no rate counts as 0 (AD-20).
6. First tick (agent): its commit holds only the three rare-jewels output files and `data/currencies.json`, and the page deploys. The Rare Jewels page then shows `N of M triples have a price from <league> so far.`, and N agrees with the published file. With no price in the file it shows `No triple has a price from <league> yet.`, and with no price at the threshold `Nothing matches these filters at N.NN div.` Jackpots can still be empty and say that no set has four usable prices yet.
7. After 24 hours (owner): do the row *The journal of 24 hours*. Also check how long the journal is kept, and the CPU and memory use of the host.
8. After the pass (owner): switch back once. Then the agent does the row *`git log` of the four root files*.

## References

- parent — docs/initiative-rare-jewels/tickets/epic-exact3-trade-sync/epic-exact3-trade-sync.md, Requirements
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md, AD-45, AD-46, A-9, OQ-49, Telemetry
- prd — docs/initiative-rare-jewels/prd-rare-jewels/prd-rare-jewels.md, OKR-1, OKR-2, CM-1, UJ-15, R-21, R-25
- ops — ops/pi/README.md, 3. Operate
- domain — docs/domain/game-mechanics.md, GM-69

## Notes

- Before the switch: the change for the lost pause of a `429` must be on the host. Pull request #314 made it. The tick of step 1 brings it, with the later login changes (#322, #325, #329).
- `pnpm test:data` checks the three published files (`packages/sync/src/rare-jewels/published.data.test.ts`).
- Decision: 2026-12-31, the story is `hitl: true`, because an agent has no access to the host or its secrets. It is the only such story.
- Assumption: PA-1. The bands of OKR-1 and OKR-2 are proposals. If the owner changes them, only the reading of this record changes.
- Open question: OQ-49, the search allowance with the session cookie. This story closes it.
- Method for OKR-1: the start is the earliest `lastAttemptedAt` in the first tick commit after the switch. The end is the latest first attempt over the tick commits, up to the first commit in which every active key is complete. A key is complete when its `lastSearchLeague` is the active league or its state is `unresolvable`. The record names both commits. A later commit alone reads too short, because the next pass overwrites early times.
- If `Ruby` or `Emerald` fails the A-9 test, their prices are wrong. The owner then decides whether to switch the profile back.
- A pass takes about 46 h with the session cookie and about 92 h without it, at the modelled rates of `AD-45`, plus the stops for each publish tick. Only the first is inside the Passable band of OKR-1, so the pass needs the cookie.
- The owner's own searches on the trade site share the limit of the home address with the host. During the pass, the owner notes the time of each larger set of price checks, so that a `429` can be compared with it.
- Decision: 2026-12-31, the owner lowered the target share of the trade pace from 88% to 65%. `AD-45` holds the reason and the rates.
- Live pace of story 1.1: OKR-1 alone does not test the pacer. For each tick window of the pass, also count the entries whose `lastAttemptedAt` is after the previous tick commit, and divide by the hours. Compare that rate with the modelled rate of `AD-45` for the limits that were in force.
- The limits can change during the pass, because a refused cookie starts a hold-off of 24 h. A refused login can also stop all pricing for up to 6 h. A first Cloudflare challenge pauses for up to 6 h and starts no hold-off (AD-30). Both make the pass longer, so the record names them. The owner therefore gives the output of `pnpm sync:auth-status` at the start and at the end, and the time and the outcome word of each cookie outcome in the journal, for example `unauthenticated (expired)`. The owner does not copy the rest of the line, because it holds header values. State which windows ran with the cookie.
- Before the count for CM-1, the owner checks that the oldest line of `journalctl -u poe-sync` is older than the 24 hours. A log in memory ends at a reboot, and a count of 0 would then prove nothing.
- Pace before the pass: the crafting-base ticks after 2026-12-31 04:00 (+01:00) already use the new pacer, so the same count over `data/dataset.json` gives a first live rate with no work on the host. The retrospective of E01 holds the rates before that.
- Cookie: OQ-49 needs an authenticated search. Before the switch, the owner reads the `hold-off:` line of `pnpm sync:auth-status`. During a hold-off no search uses the cookie, also after a rotation. The first authenticated search is possible when that time is past, or after *Use a new cookie at once* in `ops/pi/README.md`. Start with `hold-off: none` if you can: after a switch, sync can take a time that is `past` for a challenge, and one real challenge then holds off a good cookie for 24 h (`docs/stories/deferred-work.md`, *Let a live login also end an ended hold-off*).
- Exception to the row *`git log` of the four root files*: step 5 of *Use a new cookie at once* commits `data/sync-progress.json` as `chore(data): end the login hold-off`. It removes one or two times and no price. The record names such a commit. The owner has not confirmed this exception (INV-13).
- OQ-49 has a first answer: GM-71 holds the limits that the host saw on 2026-12-31, 600 searches in 21,600 s with a login. This story confirms or corrects it, and then closes OQ-49.
- A complete key can have no price although its search found items, when no listing was readable (AD-9). Its state is then `not-yet-synced` with a `lastSearchId`. OKR-2 counts only `priced` keys. The record lists these keys apart.
- From the E05 retrospective, a recommendation and not a gate: the owner step of epic E05 (UJ-11 to UJ-13, and the time for OKR-3) shows the page best before the switch back, or within three days after it. After that, every rare-jewel price is marked as rough.
- From the E04 retrospective, not a gate: after the pass, the agent can count the jackpots with a lift below 0.5 and those with a rough price. The entry *Count the low-lift warnings and the rough marks of Jackpots again* in `docs/stories/deferred-work.md` holds the question.
