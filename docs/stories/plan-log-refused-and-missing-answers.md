---
title: 'Log each refused or missing answer of the trade API'
type: feature
ticket: ''
created: '2027-01-02'
status: built
baseline_revision: '236284402b2150f8a10af535fea77cb12037e878'
route: 'oneshot'
route_source: 'auto'
risk: 'medium'
review: quick
review_source: auto
lenses_ran: [quick, deferred-ledger-audit, must-discharge-audit, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: false
context: []
warnings: []
deferred:
  - summary: >-
      The Logging row of the spine says that the auth state line is the one console-only fact. That is not true.
    evidence: |-
      The line of a 429 and the line of a long wait were console-only before this change, and the new line is too.
      The architect owns the spine, and step 4 of the improvement plan corrects it. Named in the report of this run.
    location: >-
      docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md:1938
    severity: low
---

<intent-contract>

## Intent

**Problem:** A `503` and a timeout leave the same session log, without a status or an error name, and a `405` loses
its headers and body. About 15 `405` answers since November have no known cause. This is step 6 of the improvement plan.

**Approach:** The governor writes one line for each answer that is not a success and for each missing answer, when no
other line already carries its evidence. The line has the status or the error name, `server`, `cf-ray`,
`cf-mitigated` and the start of the body. The cookie is redacted before anything is cut.

- WHEN a request gets an answer that is not 2xx and not `429`, and the answer neither settles nor ends the login, sync
  shall log one line with its evidence, on each lane, with or without a cookie.
- WHEN a request that does not settle the login gets no answer, sync shall log one line with the error name, and the
  cause code when there is one, and never the error message.
- WHEN a login search gets no success, a challenge is forgiven or a login ends, sync shall keep its one present line
  and write no second one. A `429` keeps its own line (AD-30).
- The new line shall not hold the cookie or a part of it, also when the cookie crosses the cut of the body or a header.
- The new line shall not match a search of `ops/pi/README.md`, such as `the login check is still open`.
- Results, pauses, retries, answer classes and the error that the caller gets shall not change.
- A `503`, a timeout, a network failure, a `405` and a challenge without a cookie shall give five different lines.

</intent-contract>

## Implementation Notes

Oneshot: about 30 lines of code in one folder, and tests.

- The audit says "each answer that is not a success". Its source (ST-2) and AD-30 leave out the `429`, which has its
  own line. This plan follows them.
- A JSON body still gives only its `error.code`, as in the present evidence lines: the rest can quote the request.
- The audit plan does not name its "five failure kinds". The last bullet above names them.
- The page cannot change: no file under `packages/web`, `core`, `contracts` or `data` is touched. So there are no agent
  browser checks.
- No ledger entry lands here. The `405` entry asks for another rule (should a `4xx` defer only its entry), which step 5 owns.

### Broken once (Review brief, rule 4)

Each break ran against `trade/client` and `session-auth-canary`, and each was restored:

| Break | Failed tests |
| --- | --- |
| Evidence cut before the redaction | 5 |
| Body not redacted before the cut | 19 |
| Headers not redacted before the cut | 4 |
| Redaction in place, so the caller's answer changes | 0 at first: the test compared one object with itself. 2 after the test was fixed |
| Second line for a login search with an error answer | 3 |
| Second line for a login search with no answer | 2 |
| Line also for a 2xx | 8 |
| Line of a missing answer not redacted | 1 |
| Cause code not filtered | 1 |
| Prefix `the login check is still open` | 16 |
| Error message in place of the error name | 9 |

After the leak review, against `failure-evidence.test.ts`:

| Break | Failed tests |
| --- | --- |
| No rule for the cookie's name | 1 |
| No rule for a piece of the cookie | 6 |
| A piece is 9 characters, or 7, in place of 8 | 1, 1 |
| The last piece of the text not read | 1 |
| Letter case kept | 4 |
| Whitespace kept | 0 at first. 1 after a test with lines of 6 characters was added |
| A literal `\n` kept | 1 |
| The name rule also for `POESESSID=[redacted]` | 4, in `session-auth-canary` |
| Old redaction for the headers, for the body | 8, 8 |
| Old redaction for the cause code | 1 |

No command block of the runbook changed, so rule 5 has nothing to run.

## Plan Change Log

## Review Triage Log

### 2027-01-02 — Review pass
- verdicts: 5 findings — high 0, medium 2, low 3, false 0, maybe-false 0. Three lenses reported no finding.
- findings:
  - `[low]` `[defer]` The Logging row of the spine calls the auth state line the one console-only fact — true, and older than this change: the `429` line and the long-wait line break it too. The architect owns the spine.
  - `[medium]` `[patch]` The new runbook row says "Nothing" where the `a rejected request` row says to ask the agent — the row now sends the reader to the next `waiting` line and its row.
  - `[medium]` `[patch]` A `waiting until` line does not follow each missing answer — an unknown error gives `waiting for an input file`. The row now says `waiting`.
  - `[low]` `[patch]` A body of the server can hold a word that the runbook searches for — real, also for the present evidence lines, and it only shows one more line to the reader. The comment claimed too much and now speaks of the fixed text.
  - `[low]` `[patch]` No test for the league check — test added, with an echoed cookie across the cut.

## Code Review

### 2027-01-02 — cookie leaks only (`bmad-code-review`, medium)

> **Code review complete.** 0 `decision-needed`, 2 `patch`, 0 `defer`, 0 rejected. The second reviewer (`ocr-delegate`) had no finding.

- [x] [Review][Patch] A cookie that the server itself cut or wrapped gets past the redaction, which knows only complete forms [packages/sync/src/trade/session-auth.ts] — high. Older than this change on the login lines, and the new line shows many more bodies. Fixed for all evidence lines: after the redaction, a text that still holds 8 characters in a row of a form, or the cookie's name before anything but `[redacted]`, is withheld whole.
- [x] [Review][Patch] The cookie in another letter case, or in base64 on several lines, gets past the redaction [packages/sync/src/trade/session-auth.ts] — high. Fixed by the same check, which compares letters and digits only. It also reads the error name and the cause code.

The reviewer then attacked the fix two times. After the first time, the check also finds a value that is split by other marks, and the name in JSON or encoded two times. After the second time, a whole JSON body goes to the line builder unchanged: a redaction of a quoted value broke the JSON, and the line then showed its text. A text that only names the cookie is withheld too, which is safe.

Accepted: an encoding of each single character (HTML entities, `%30`, hex) without the cookie's name before it, because no usual server writes a cookie in this way, and pieces of 7 characters or fewer without the name, also when a server puts letters between all pieces of a value. Base64 of `POESESSID=<value>` can show two or three characters at the edges.

In the ledger, not in this step: the line of a long wait and the rule names in `.sync-auth-status.json` keep the redaction of complete forms only. They quote rate-limit headers and no body.

### 2027-01-02 — independent review of the pull request

It called the change safe to merge and found four gaps. Three are closed in the second commit:

- [x] Gap 1, medium, older than this change: the message of a thrown error showed the cookie on the console and in the committed `data/sync-report.json`, in upper case, in cut form, in a `DOMException` and for a frozen error. The text is now checked where the two commands print the error that ended a chunk, and where the report record is made. The thrown error and the reaction of sync stay the same.
- [x] Gap 3, low: a login search with no answer now checks the error name as the other requests do.
- [x] Gap 4, low: the `429` line has the stricter check. With a piece of the cookie in it, only its time and its lane stay.
- Gap 2, low: a value in short pieces or with each character encoded. Not built, in the ledger.

The new tests failed before the change: 12 of 21 in `thrown-message.test.ts` and 3 in `failure-evidence.test.ts`. After it, each place was broken alone: the report record (12 tests fail), the console of `pnpm sync:batch` (6) and of `pnpm sync` (6).

A short review of that commit found four points. Two are fixed in the third commit, each with a test that failed first: a league name from the server went into the report record with no check, and an error whose message is no text ended the session. The console lines of file errors are in the ledger. One wrong sentence in the ledger is corrected.

### 2027-01-02 — found by the builder of step 5

- [x] A block page with status `200` got no line. Pricing now tells the client how to recognise an answer that it can read (`isReadable`), with the same parsers that decide the error. A search or a fetch with an unreadable `2xx` body gets the evidence line. A login search already has the evidence in its own line. The result and the thrown error stay the same. Six of ten tests in `price-entry/unreadable-answer.test.ts` failed before the change; the other four hold what must not change.

## Verification

**Commands:**
- `pnpm vitest run packages/sync` -- expected: all pass
- `pnpm check` -- expected: pass, once before the push

## Auto Run Result

Status: built

- **Change:** the governor writes one evidence line for each answer that is no success and for each missing answer, when no other line has it. Evidence of any line is withheld when a piece of the cookie is left in it after the redaction.
- **Files:** `trade/client/failure-evidence.ts` (new: the two lines), `trade/client/exchange.ts` (calls them), `trade/client/session-cookie.ts` and `trade/session-auth.ts` (the stricter redaction of evidence), their tests, the log table and the field table of `ops/pi/README.md`.
- **Review:** first pass: 4 patches (2 medium, 2 low), 1 deferred, none rejected. Leak review: 2 patches (high). Both lists are above.
- **Follow-up review recommended:** false. The leak review was the follow-up, and its reviewer also attacked each version of the fix. Its last finding has its own test.
- **Verification:** the sync tests, lint and typecheck. The pull request gives the result of `pnpm check`.
- **Residual risk:** the accepted cases under *Code Review*. No live answer was seen, so the real text of a `405` is still unknown.
