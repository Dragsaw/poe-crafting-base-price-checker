---
title: 'Send a message when no new price arrives'
type: feature
ticket: ''
created: '2027-01-02'
status: built
baseline_revision: '236284402b2150f8a10af535fea77cb12037e878'
route: full
route_source: auto
risk: medium
review: thorough
review_source: auto
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, must-discharge-audit, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/AGENT-WORKFLOW.md
warnings: [oversized]
deferred: []
---

<intent-contract>

## Intent

**Problem:** Nobody is told when the Pi, the publish tick, sync or a deploy stops. Since 2026-12-01 there were two gaps of more than 30 hours.

**Approach:** A scheduled GitHub workflow reads both published datasets from the live page, takes the one newest `observedAt` of both, and fails when it is older than 14 hours. The owner already gets GitHub's mail for a failed run, so the failed run is the message.

## Boundaries & Constraints

**Always:**
- The signal is the one newest `observedAt` over both files together. The file of the inactive profile is frozen, so its own age says nothing.
- A file that cannot be read, or is refused by its schema, fails the run with a text that differs from the "too old" text.
- The script owns the default limit of 14 hours. The workflow does not repeat it.
- A new directory under `tools/` needs no edit in `tsconfig.tools.json`, `vitest.config.ts` or the coverage test. The coverage test stays.

**Never:**
- No commit age, `generatedAt` or `lastAttemptedAt` as the signal. No test of each dataset alone. No other message channel.
- No call to the trade site, no contact with the Pi, no start of a workflow.
- No edit in `packages/`, `tools/currencies-refresh`, `tools/json-files`, `tools/entry-guard`, `ops/pi/*.sh`, `ops/pi/*.service`, `package.json` or `pnpm-lock.yaml`: parts of these run on the Pi.
- No other runbook edit than the two places named below. Another open change edits the log table there.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E1 | Fresh | Newest price 13 h old | Exit 0, prints the newest time, its age and the limit | none |
| E2 | On the bound | 14 h old to the millisecond | Exit 0 | none |
| E3 | Too old | 14 h and 1 ms, and 15 h | Exit 1 | Names the newest time, the age, the limit and the runbook |
| E4 | Frozen profile | One file 42 h, the other 1 h, in both orders | Exit 0 | none |
| E5 | Position | Newest price first, middle, last in its file | That price decides | none |
| E6 | One file without prices | Other file fresh / other file old | Exit 0 / exit 1 | as E3 |
| E7 | No price in both files | Only states without an observation | Exit 1 | Says that no file holds a price |
| E8 | Unreadable file | HTTP 404, network error, body not JSON, schema refusal, in either file, the other file fresh | Exit 1 | Names the URL and the reason |
| E9 | One failed try | The first GET fails, the second works | Exit 0 | One more try for each file after a pause |
| E10 | Price in the future | Newest `observedAt` later than now | Exit 1, because such a time would silence the alert | Says that the time is in the future |
| E11 | Limit given | `--limit-hours 0` with a fresh price; `--limit-hours 1.5` | Exit 1; limit 1.5 h | as E3 |
| E12 | Limit absent or empty | No option, or `--limit-hours ''` | 14 h | none |
| E13 | Limit wrong | `abc`, `-1`, `NaN`, an unknown option | Exit 1, no GET | Usage text |
| E14 | Other times | Fresh `generatedAt` and `lastAttemptedAt`, price 15 h old; times with and without fractions of a second | Exit 1; compared as instants, not as text | as E3 |

</intent-contract>

## Code Map

- `tools/currencies-refresh/currencies-refresh.ts` and its test -- the pattern to follow: `getJson`, `Result`, injected `now`/`out`/`error`, `isInvokedDirectly`, `process.exitCode`, MSW through `server` of `test/setup.ts`. Do not edit. jscpd checks for copies, so write the fetch part differently and not as a copy.
- `tools/json-files/json-files.ts` -- reuse `parseJson` and `parseData(path, data, { schema })`; the `path` argument can be the URL. `tools/json-files/result.ts` has `Result` and `Output`.
- `@poe/contracts` `DatasetFileSchema` -- both files use it. The price is at `entries[].price.observation.observedAt` when `price.state === 'priced'`. Keep times as `Date.parse` numbers.
- Live files: `https://dragsaw.github.io/poe-crafting-base-price-checker/dataset.json` and `…/rare-jewels/dataset.json`, without `data/`. 4 MB and 3 MB. `packages/advisor/src/shell/local-data/artifacts.ts` holds the same base address. The root does not import a package it does not depend on, so the tool has its own constant.
- `tsconfig.tools.json`, `vitest.config.ts` -- twelve hand-kept `tools/<directory>` entries each. `tools/prune-pages.mjs` stays listed by name.
- `test/hand-listed-coverage.test.ts` -- `directoryTarget` builds one entry per directory. The checks compare `tsInclude`/`vitestInclude` with the config and drop that entry to prove the check works.
- `.github/workflows/deploy.yml` -- the setup steps (checkout, pnpm, node 24, frozen install) to copy.
- `ops/pi/README.md` -- "Nothing sends an alert" (*The prices are old*) and the *Pause syncing* block (*3. Operate*).

## Tasks & Acceptance

**Execution:**
- [x] `tsconfig.tools.json`, `vitest.config.ts` -- replace the `tools/<directory>/*.ts` entries by `tools/*/*.ts` and the root project's entries by `tools/*/*.test.ts` -- first, before the new directory exists. Compare the file lists of `tsc` and of the root project before and after: they must be the same.
- [x] `test/hand-listed-coverage.test.ts` -- take the tool directories from the disk, and give them the shared globs. Keep each positive and each drop-one check, and the check that finds a nested directory which the glob misses. Correct comments and messages that describe hand-kept tool entries.
- [x] `tools/price-alert/price-alert.ts` -- the check, as an exported function with injected clock, pause and outputs, plus the command line.
- [x] `tools/price-alert/price-alert.test.ts` -- each row of the matrix.
- [x] `.github/workflows/price-alert.yml` -- name `Price alert`; `schedule` with `37 */8 * * *`; `workflow_dispatch` with an optional string input `limit-hours`; `permissions: contents: read`; `timeout-minutes: 10`. Pass the input through `env:`, quoted in the shell, with no `||` default. A short header says what a red run means and why the schedule is so.
- [x] `ops/pi/README.md` -- replace the sentence "Nothing sends an alert" by what the mail is; after the *Pause syncing* paragraph that ends with "after a reboot", add how to switch the alert off for a long pause and on again. Do not wrap neighbouring lines again.

**Acceptance Criteria:**
- AC1: WHEN the script runs against the live page with no option, it shall exit 0 while the newest price there is at most 14 hours old.
- AC2: WHEN the script runs against the live page with `--limit-hours 0`, it shall exit 1 and name the newest time.
- AC3: WHEN a directory with a source and a test file is added under `tools/`, `tsc`, the root Vitest project and the coverage test shall cover it with no edit.
- AC4: The runbook shall say how to switch the alert off before a planned pause and when to switch it on again.

## Implementation Notes

- **File lists.** The lists of `tsc` (996 files), the root project (67) and the data project (16) were the same before and after the globs.
- **Retry.** Each kind of failure gets the one more try, after 30 s. Each GET has 60 s.
- **Limit text.** Only digits with an optional decimal part count. `Infinity` and a single space are refused too: the first would silence the alert, the second would read as 0.
- **Age text.** The age rounds up to a minute, so 14 h and 1 ms prints as 14 h 1 min.
- **Guards broken once in `price-alert.ts`, each with a red test:** `>` to `>=`; default limit 13 and 15; `generatedAt`, `lastAttemptedAt` and the rate's `asOf` in place of `observedAt`; first entry, last entry, first file and second file only; oldest in place of newest; text comparison; future check removed, and its bound moved by 1 ms; retry removed; pause removed; one unreadable file ignored; HTTP status ignored; no-price check removed; empty limit not the default; `Number` without the pattern; infinite limit accepted; age rounded down; unknown options accepted.
- **Coverage test.** It is red without the `tsc` glob, without the Vitest glob, with a nested directory and with a `.mjs` helper. It is green with a new directory of a source and a test file and no other edit (AC3).
- **After the review:** one more break, the exit code not set, turned the child process test red. `node tools/price-alert/price-alert.ts` and `gh workflow list --all` of the runbook were run.
- **Seen once:** in the run with the nested directory, the test of the data project in the coverage file was red too, without a printed reason. It was green in both clean runs after that. A time limit under load is likely, but not shown.
- **Not tested:** `gh workflow disable` and `gh workflow enable`, and the workflow itself. GitHub knows the workflow only after it is on `master`.

## Plan Change Log

## Review Triage Log

### 2027-01-02 — Review pass
- verdicts: 31 findings — high 0, medium 9, low 15, false 7, maybe-false 0
- findings:
  - `[medium]` `[patch]` blind: the pause limit of 8 hours is too high — 4 h (old price) + pause + 4 h (next tick) must stay under 14 h; the runbook now says 5 hours.
  - `[medium]` `[patch]` blind: a forgotten alert stays off without a sign — the first-check section now names `gh workflow list --all`, and the pause section warns. The table row *Resume syncing* stays as it is: the intent allows two places only.
  - `[low]` `[reject]` blind: GitHub stops schedules after 60 days without activity — by then about 180 mails were sent.
  - `[medium]` `[patch]` blind: "mails the owner" is not exact — header and runbook now name the account that last changed the schedule or switched the workflow on.
  - `[low]` `[patch]` blind: a red run can come from a setup step — header and runbook say so.
  - `[low]` `[reject]` blind: a schema change can refuse the live file until its deploy — one mail with the text "is refused", and it ends with the deploy.
  - `[low]` `[reject]` blind: only one message names the runbook — the workflow header names it, and the runbook steps are for old prices.
  - `[low]` `[patch]` blind: "at most 22 hours" ignores GitHub's delay — now "usually".
  - `[low]` `[reject]` blind: the addresses are a copy — a moved page or a third profile makes the run fail, so it does not go unseen.
  - `[medium]` `[patch]` blind: the command-line entry has no test — a child process test was added; it is red when the exit code is not set.
  - `[low]` `[reject]` blind: the fetch time limit has no test — without it the job limit of 10 minutes still fails the run.
  - `[low]` `[patch]` blind: the same drop check starts Vitest 13 times — one collection for each dropped entry now.
  - `[low]` `[reject]` blind: the nested check sees only `.ts` — as before this change, and no such file exists.
  - `[low]` `[patch]` blind: the `data` project names one tool directory — now `tools/*/*.data.test.ts`.
  - `[low]` `[reject]` blind: one red run without a cause — the probe was repeated twice and that test passed in 0.5 s. A direct run has Vitest's 5 s limit, and the gate has 30 s.
  - `[false]` `[reject]` blind: the plan metadata is not complete — it is written during the review.
  - `[medium]` `[patch]` edge: a missed tick starts at once after a resume and has no new price — the runbook now asks for a newest price later than the resume, read with the script.
  - `[low]` `[reject]` edge: 60 days without activity — as above.
  - `[medium]` `[patch]` edge: another account can get the mail — as above.
  - `[low]` `[patch]` edge: a setup step can fail — as above.
  - `[medium]` `[patch]` verification gap: no test of the exit status of the process — as above.
  - `[false]` `[reject]` intent 1: the proof on GitHub is missing — the intent puts it after the merge.
  - `[medium]` `[patch]` intent 2: the recipient is stated and not shown — text corrected, details in the pull request.
  - `[false]` `[reject]` intent 3: a manual and a scheduled run can mail different accounts — true, and no defect of the code; the pull request says it.
  - `[low]` `[reject]` intent 4: `--limit-hours=0` has no case — the same parser, and run by hand on the live page.
  - `[false]` `[reject]` intent 5: the coverage test reads the disk — wanted by the intent.
  - `[false]` `[reject]` intent 6: the order of work is not visible — the globs are their own commit.
  - `[false]` `[reject]` ledger: no entry for the check on GitHub — the coordinator of the plan starts these runs after the merge, and the pull request lists them.
  - `[false]` `[reject]` ledger: no entry for the red run seen once — settled above.
  - `[medium]` `[patch]` OCR: the alert is switched on one tick too early — as above.
  - `[low]` `[patch]` OCR: the same Vitest collection runs 13 times — as above.

## Design Notes

- **Schedule.** While prices stay stopped, each run is one mail, so three runs give three mails a day at most. The mail comes at most 22 hours after the last price (14 + 8), plus GitHub's own delay. Every 4 hours gives six mails a day, and once a day can need 38 hours. Ticks run at 23, 3, 7, 11, 15 and 19 UTC in winter and one hour earlier in summer, so 0, 8 and 16 UTC come at least one hour after a tick. Minute 37 avoids the start of the hour, when GitHub delays scheduled runs.
- **Limit trap.** `inputs` is empty on a schedule, and a default with `||` in YAML would turn a numeric 0 into 14. The script turns an empty text into the default.
- **Pause text.** The runbook commands run on the PC and need `gh`. Keep them out of the block for the Pi. They are `gh workflow disable price-alert.yml` and `gh workflow enable price-alert.yml`. Needed for a pause of more than about 5 hours: the newest price can be 4 hours old at the start, and the first tick with a new price can come 4 hours after the resume. Switch on only when the newest price on the page is later than the resume: the timer has `Persistent=true`, so a missed tick starts at once and publishes no new price. GitHub then mails the account that switched it on.
- **No browser check list:** the change touches no trigger path and not the page.

## Verification

**Commands:**
- `pnpm exec vitest run --project root tools/price-alert --maxWorkers=2` -- expected: pass
- `pnpm exec vitest run --project eslint-config test/hand-listed-coverage.test.ts` -- expected: pass
- `pnpm exec tsc -b` and `pnpm exec eslint tools/price-alert test/hand-listed-coverage.test.ts vitest.config.ts` -- expected: no output
- `node tools/price-alert/price-alert.ts` -- expected: exit 0
- `node tools/price-alert/price-alert.ts --limit-hours 0` -- expected: exit 1
- actionlint 1.7.12 (release binary, outside the repository) on `.github/workflows/price-alert.yml` -- expected: no findings
- Full `pnpm check` only once, by the pre-push hook: other builds share this computer.

## Auto Run Result

Status: built

- **Summary:** a scheduled workflow fails when the newest price on the live page is older than 14 hours, or when its age is unknown.
- **Files:** `tools/price-alert/` (check and tests), `.github/workflows/price-alert.yml`, `ops/pi/README.md` (two places), `tsconfig.tools.json`, `vitest.config.ts` and `test/hand-listed-coverage.test.ts` (globs for the tool directories).
- **Review:** 15 findings patched, 0 deferred, 16 rejected with the reasons in the triage log. Patched: 9 medium, 6 low.
- **Follow-up review:** false. The open risk is on GitHub's side, and a review cannot settle it.
- **Verification:** price-alert 41 passed, coverage test 107 passed, `tsc -b`, eslint and actionlint clean. Live page: exit 0 with the default limit, exit 1 with 0.
- **Residual risk:** the workflow and `gh workflow disable/enable` can run only after the merge.
