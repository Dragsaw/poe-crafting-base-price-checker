# Review of the replanned Rare Jewels tickets

- **Date:** 2026-12-31
- **Content:** the 5 epics and 16 stories in `docs/initiative-rare-jewels/tickets/`, as first written.
- **Lenses:** adversarial, edge-case hunter. A separate validation compared each ticket with the code.
- **Not run:** structure and prose, because the ticket template fixes the shape. Verification gap and design, because no code changed.

All findings were applied, except one that is an open question in story 5.4. A second validation read the fixes and stories 5.2, 5.3 and 3.3. Its 12 corrections are in the tickets too. The tables merge a finding that several reviewers made. **A** is adversarial, **E** is edge case, **V** is validation against the code.

## Tickets that disagreed with the code or an owner document

| Story | Finding | By | Change |
| --- | --- | --- | --- |
| 2.1, 1.4 | `test/` already holds its maximum of 25 files | V | Both new tests have their own folder |
| 1.2 | New status lines change pinned expectations of `auth-status.test.ts` | V | The ticket names that exception |
| 1.2 | The later hold-off must reach `run-chunk.ts`, which was not listed | A | File and descriptor module added |
| 1.2 | `sync:auth-status` has no error output or failure code | V | Stated as an assumption |
| 1.4 | A static import of the sync path map fails the type check | A, V | Computed import, as an existing test does |
| 1.4 | Its proof is a Linux result that does not exist at acceptance | A | Local Linux run, or review state until the job is green |
| 2.1 | One version pin had no exact file name | V | Named |
| 2.2 | The dry run needs `pools.json`, which story 2.3 created | A | The inputs moved to story 2.2 as E02-REQ-14 |
| 2.2 | The test command did not run `hand-listed-coverage` | V | Second Vitest project added |
| 2.3 | A `root` test would read live `data/` | A, V | One-time evidence |
| 3.1 | A listing in an unrated currency counts as 0 Divine by price checker AD-20 | A, E | The row now says so |
| 3.2 | The report has no field for an unvalidated entry | A, V | The run logs it |
| 3.2 | The profile on stdout breaks a consumer that parses one JSON document | V, E | It goes to stderr |
| 5.2 | A keyboard check contradicts the Accessibility Floor | A | Removed |
| 5.4 | A second mount helper and `header-bar.test.tsx` were not listed | A, V | Added |

## Cases that no ticket covered

| Story | Finding | By | Change |
| --- | --- | --- | --- |
| 1.2 | Two writes of the status file can overlap | E | One queue |
| 1.2 | An unreadable progress file looks like no hold-off | E | The status prints its path |
| 2.1 | A stat that is listed only in the other slot | E | Violation |
| 2.1 | A jewel type with no pool in the Weights File | E | Unvalidated |
| 2.1 | A pruned entry that becomes illegal stops every sync | E | The check skips pruned entries |
| 2.1 | Two archetypes with one id | E | Refused at load |
| 2.2 | A misspelt pool stat, or no Weights File | E | Exit `1` before any request |
| 2.2 | A forced prune has no reason | E | The exception carries it |
| 2.2 | A limit stop could write a partial list | E | Exit `1`, no list |
| 3.3 | A later tick overwrites early times, so OKR-1 reads too short | A, E | Method over the tick commits |
| 3.3 | An `unresolvable` entry never gets an attempt | E | It counts as complete and is listed |
| 3.3 | No action for a low OKR-2 or a failed A-9 test | E | Reported to the owner, who decides on the rollback |
| 4.1 | Counts and the no-price group: before or after the filters | A, E | Counts before, group after |
| 4.1 | `no-listings` from an old league | E | `league-mismatch` |
| 4.1, 5.2 | One modifier on two jewel types | E | One anchor for each type (AD-49, `EXPERIENCE.md`) |
| 4.2 | A modifier filter on triples would remove every jackpot | E | Sets are formed first, then filtered |
| 4.2 | Rounding error turns a lift of 1 into a warning | E | Exact 1 |
| 4.2 | The exponent for three prices | E | 1/3, with numeric cases (PRD) |
| 4.2 | A stat that the Weights File does not list | E | The set stays |
| 4.2 | An old price inside a jackpot | E | Each triple carries its trust result |
| 5.1 | No state while code or data loads | E | An empty pending frame with no Crafting Bases control |
| 5.1 | No sync report, so no sync age | E | The not-synced text |
| 5.1 | Empty tabs when live data arrives before the views | A, E | A tab exists only with its view |
| 5.2 | State 54 never ends, because many triples have no listing | A, E | It depends on triples that are not yet searched (`EXPERIENCE.md`) |
| 5.2 | A stat with no catalogue text | E | The stat id, as in Crafting Bases |
| 5.4 | New crafting-base prices after a switch back | E | Open question for the owner in story 5.4. INV-22 and AD-19 stay as they are |
| 5.4 | No price of the snapshot league, so no date | E | Label with no date when the dataset holds no price |
