# `fixtures/`

Real captured trade-API responses (AD-13, NFR-2). Every offline test path runs
against what lives here, so what lives here has to be what the API actually
returned.

## How a fixture gets here

`pnpm fixtures:record`, invoked by a human, with `POE_SYNC_USER_AGENT` set (see
`.env.example`). The command issues live requests through the one governed trade
client and writes the payloads below. It is referenced by no vitest config and
by no test, and no agent runs it unattended.

Its output is a **diff against the committed files**, and that diff is the whole
point: a patch that changes the shape of a response shows up as a change a human
reviews, rather than as a production incident.

## The rules this directory holds itself to

- **Nobody writes a fixture by hand.** A hand-written mock records what the team
  believes the API returns, not what it returns — and it keeps passing on the
  day the belief becomes wrong.
- **One fixture per distinct shape of interaction**, named for the interaction
  and never for the test that reads it. A second test that needs the same shape
  reads the same file.
- **Remove bulk, never structure.** A field no code uses stays, because the day
  it disappears is a signal. Trimming a 500-entry list to 5 entries is fine;
  deleting the key that held it is not.
- **Every personal identifier is stripped at record time**, not at read time.
  Account names and character names are personal identifiers. The recorder
  replaces the value with `[redacted]` and keeps the key, so the shape survives.
- **UTF-8 without BOM, LF line endings, two-space JSON, trailing newline**
  (Consistency Conventions), so a re-record diffs as changed data rather than as
  reserialisation noise.

## What is recorded today

The leagues endpoint and the four `data/*` endpoints, as `trade-data-*.json`.
Since Story 1.7, also the POST search and its fetch leg for every non-pruned
entry of `tracked.json` in this directory, in the league `data/config.json`
names, as `trade-search-<digest>.json` and `trade-fetch-<digest>.json`. The
search body is built by the same builder the pricing step sends, and each file
is named for a digest of its own request (method, URL and body), so
`pnpm sync:dry` serves back only the answer to exactly that request. A search
that found nothing has no fetch file.

The current captures are of the league Conquerors of Wraeclast. The unit tests
that read them pin that name in `packages/sync/src/test-support/recorded-league.ts`.
`pnpm sync:dry` and its data test use the league of `data/config.json`, so a
league switch there needs a new recording and a matching change to that constant.

The workload includes one summed-`statId` entry, an Amulets rarity T1 prefix and T1
suffix. Its search carries the one summed filter, and its fetch leg is the capture that
GM-33 (`docs/domain/game-mechanics.md`) rests on.

`trade-rare-jewel-exact3-search.json` and `trade-rare-jewel-exact3-fetch.json` are
unauthenticated live captures recorded on 2026-12-30 in `Conquerors of Wraeclast` for an
uncorrupted rare `Sapphire` (`category: "jewel"`, `rarity: "rare"`, `corrupted: "false"`)
matching three unbounded explicit modifiers (`explicit.stat_2482852589`,
`explicit.stat_2974417149`, `explicit.stat_3556824919` with `value: {}`) plus
`pseudo.pseudo_number_of_affix_mods` `{ min: 3, max: 3 }`. Rare Jewels no longer sends that last
filter (AD-48), so these are not captures of the present search. Each listing in them has the three
modifiers and would also be a result of the present search, but the present search can find more
and cheaper jewels, also with a fourth modifier. The search id and the total belong to the old
search. The files therefore prove how a price is made from an answer, and nothing about what the
present search returns. Personal identifiers were
stripped with `stripPersonalIdentifiers` from `packages/sync/src/fixtures-record.ts`.
They are named outside the `trade-(search|fetch)-<digest>.json` pattern so crafting-base
re-recordings do not remove them, and they ground GM-68 and GM-69
(`docs/domain/game-mechanics.md`). `POE_SYNC_PROFILE=rare-jewels pnpm sync:dry` serves
both files as the answer to the present search of that one triple, in the league of the capture only.
`pnpm fixtures:record` does not record them. After a league switch the triple is
`unrecorded` until a new manual capture replaces both files. Change `CAPTURED_LEAGUE` and
`CAPTURED_SEARCH_NAME` in `packages/sync/src/rare-jewels/captured-fixtures.ts` only with that
capture. There is one exception: after a change of the search body, `CAPTURED_SEARCH_NAME` can change
alone when each captured listing still satisfies the new body, as here. `captured-fixtures.test.ts`
prints the new name. The tests calculate the expected price from the capture.

`poe2scout-currencies.json` is the `pnpm currencies:refresh` response for the league
Forbidden Rites (slug `forbiddenrites`), captured 2026-10-11. No command records it.
To re-capture it by hand, GET
`https://api.poe2scout.com/poe2/Leagues/forbiddenrites/Currencies/ByCategory?Category=currency&Page=1&PerPage=100`,
cut each `PriceLogs` to its first entry, and write it as two-space JSON.

`tracked.json` is the one hand-edited file here. It is the recorder's input,
not a capture: a small fixed workload, one entry per distinct search shape,
that the fixture-backed tests own. Its bands and item levels are chosen so that each
search finds listings; that is why the raw Utility Belt entry asks for item level 1, not
the 82 of `data/tracked.json`. It is deliberately not `data/tracked.json`,
so the player's list can grow with no new recording. `pnpm sync:dry` skips a
real tracked entry whose search this workload does not cover and lists it as
`unrecorded`. An edit to `tracked.json` changes the digests, so it needs a new
`pnpm fixtures:record`.
