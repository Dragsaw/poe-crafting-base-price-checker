---
title: 'Sync session-auth diagnostics: evidence on every outcome line, and a read-only auth status command'
type: chore
ticket: ''
created: '2026-12-14'
status: built
baseline_revision: '7bcc1d2401b4edc9b9718718ba5517d065bdebdb'
route: full
route_source: auto
risk: medium
review: thorough
review_source: auto
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, must-discharge-audit, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: true
context:
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - ops/pi/README.md
warnings: []
deferred:
  - summary: >-
      The runbook gives no sanctioned step for an active authHoldOffUntil after a cookie rotation.
    evidence: |-
      set-poesessid.sh does not clear authHoldOffUntil, so a fresh cookie stays held off (seen 2026-12-13 08:52:14). The owner chose no auto-clear on 2026-12-14; whether a manual clear is allowed is the owner's call.
    location: >-
      ops/pi/README.md
    severity: medium (unverified)
---

<intent-contract>

## Intent

**Problem:** On the Pi, sync logs only `unauthenticated (expired)` when it drops the POESESSID, so the operator can't tell a real sign-out from a one-off 401/403 (Cloudflare or GGG) or a missing rule name. Two cookies died within hours (2026-12-13 09:00:39, 2026-12-14 00:16:47), and nobody could tell why.

**Approach:** Diagnostics only. Each session-auth outcome line gets a redacted evidence suffix built from the response that settled it. The held-off line gets its due time and the time it was written. The last outcome is also kept in a gitignored local status file. A new read-only `pnpm sync:auth-status` reports the auth state without printing the cookie.

## Boundaries & Constraints

**Always:**
- AD-30 behaviour is unchanged: the same predicate, the same settle and expire transitions, the same hold-off actions and interval, the same number of probes, and the same requests.
- The cookie value never appears in any log line, in the status file or in the command's output, in any encoding the holder redacts. Each evidence string passes through the holder's scrub.
- Evidence reads only an allow-list of response headers: `x-rate-limit-policy`, `x-rate-limit-rules`, `cf-ray`, `server`, `cf-mitigated`, `content-type`. It never reads `set-cookie`, `cookie` or any other header.
- No rule or policy name is compiled in (AD-8, `test/no-hardcoded-rate-limits.test.ts`).
- A failure to write the status file never changes the run's outcome or exit code.

**Never:**
- No re-probe, no hold-off length change, no automatic clearing of the hold-off, no notification.
- No change to the `sync-progress.json` or `sync-report.json` schema (contracts).
- No status file under `data/`, because the tick commits `data/`.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E1 | expired on a cookie fetch 403 (Cloudflare) | fetch answers 403, `server: cloudflare`, `cf-mitigated: challenge`, `content-type: text/html`, an HTML body | `unauthenticated (expired): leg=fetch status=403 policy=- rules=- baseline=Ip cf-ray=… server=cloudflare cf-mitigated=challenge content-type=text/html body="<!DOCTYPE…"` | none |
| E2 | expired on a 2xx search with fewer rules | search 200 under the baseline policy, rules `Ip` | `… leg=search status=200 policy=trade-search-request-limit rules=Ip baseline=Ip …` and no body snippet (JSON) | none |
| E3 | probe outcomes | probe 2xx live, 2xx not elevated, 401/403, 5xx | `authenticated: leg=probe status=200 … rules=Account,Ip baseline=Ip`, and the same for `not-elevated`, `probe-rejected` and `probe-failed` | probe throw → `probe-failed: leg=probe error=<Error name>`, and no message |
| E4 | held-off | `authHoldOffUntil` in the future | `unauthenticated (held-off): until <iso>, written <until − 24 h>` | none |
| E5 | the response echoes the cookie | the body, `set-cookie` or another header quotes the canary | no canary substring of 8 or more characters in stderr or the status file | the holder scrubs |
| E6 | `pnpm sync:auth-status` | `.env` with or without POESESSID; `sync-progress.json` with or without a hold-off; a status file present or absent | prints the cookie as present or absent and its shape as valid or malformed, the hold-off as none or `until X (written Y), active|past`, and the last outcome line with its time and command, or `none recorded` | a missing or unreadable file is reported as absent; exit 0 |

</intent-contract>

## Code Map

- `packages/sync/src/trade/session-auth.ts` -- the holder. `settle(outcome, evidence?)` and `expire(evidence?)` append `: <evidence>` to the line after `scrub`. `onSettle(line, record)` gets a second argument `{ outcome, evidence }`. `rememberBaseline` also keeps the baseline rule names. `settleHeldOffIfDue` adds the until and written times. Move `AUTH_HOLD_OFF_MS` here and export it.
- `packages/sync/src/chunk/run-chunk/publish-artifacts.ts:16` -- import `AUTH_HOLD_OFF_MS` from session-auth instead of defining it.
- `packages/sync/src/trade/client/auth-evidence.ts` (new) -- `describeEvidence(leg, response, baselineRules)` and `describeThrow(leg, error)`. These are pure, and they read only the allowed headers.
- `packages/sync/src/trade/client/session-cookie.ts` -- `settleProbeStatus`, `probe` (the catch) and `expireSession` pass evidence. The leg comes from the lane: `SEARCH_LANE` → search, `FETCH_LANE` → fetch, otherwise the lane. The probe → probe.
- `packages/sync/src/trade/rate-limit-headers.ts` -- export `ruleNames(headers)` (reuse `ruleNamesOf`). `ruleNameCount` stays.
- `packages/sync/src/trade/client.ts` (the `TradeGovernorAuth['holder']` type) -- widen the holder type for the new optional parameters.
- `packages/sync/src/auth-status/status-file.ts` (new) -- `AUTH_STATUS_PATH = '.sync-auth-status.json'` and `recordSettle(fs, clock, command, line, record)`, which swallows errors.
- `packages/sync/src/sync.ts:231`, `packages/sync/src/sync-batch.ts:43` -- `onSettle` also calls `recordSettle`.
- `packages/sync/src/auth-status.ts` (new) -- the `pnpm sync:auth-status` entry. It reads `process.env` (it runs with `--env-file-if-exists=.env`), `PROGRESS_PATH` and `AUTH_STATUS_PATH`, then prints. It follows the shape of `dry-run.ts` (`isInvokedDirectly`, `REPO_ROOT`).
- `package.json` -- add the `sync:auth-status` script. `.gitignore` -- add `.sync-auth-status.json`.
- `ops/pi/README.md` -- a "Check the session cookie" subsection near *Rotate POESESSID*: the command, a journal grep, and how to read the evidence fields.
- Tests: `packages/sync/src/session-auth-canary/test-support.ts` (`CANARY`, `leaksIn`, `runSession`, `capturing`) is the leak harness to reuse. `packages/sync/src/trade/client/test-support.ts` holds the probe fixtures.

## Tasks & Acceptance

**Execution:**
- [x] `packages/sync/src/trade/rate-limit-headers.ts` -- export `ruleNames` -- the evidence and baseline names
- [x] `packages/sync/src/trade/client/auth-evidence.ts` -- the new evidence formatter, plus unit tests for E1–E3 -- one place for allow-listed fields
- [x] `packages/sync/src/trade/session-auth.ts`, `client.ts`, `publish-artifacts.ts` -- evidence-carrying settle and expire, the held-off times, the moved constant -- E3, E4
- [x] `packages/sync/src/trade/client/session-cookie.ts` -- pass evidence at each settle and expire -- E1–E3
- [x] `packages/sync/src/auth-status/status-file.ts`, `sync.ts`, `sync-batch.ts` -- record the last settle -- E6 input
- [x] `packages/sync/src/auth-status.ts`, `package.json`, `.gitignore` -- the read-only command, plus a test with a fake fs and env -- E6
- [x] a canary test (in `packages/sync/src/session-auth-canary/`) -- a cookie-echoing 403 fetch and a probe, with the canary in the body, `set-cookie` and other headers; assert no leak in stderr or the status file -- E5
- [x] `ops/pi/README.md` -- the operator doc

**Acceptance Criteria:**
- WHEN a cookie request downgrades the holder, the console line shall name the leg, status, policy, rule names, baseline rule names, cf-ray, and the server, cf-mitigated and content-type hints, plus a body snippet of at most 160 characters when the body is not JSON.
- WHEN any session-auth line or status file is written, the canary value shall not appear in it.
- WHEN existing session-auth tests run, they shall pass unchanged, except for assertions on the exact text of an outcome line.

## Design Notes

- The evidence is a string suffix: `<state>: k=v k=v …`. The state prefix stays the same, so `grep 'pnpm sync: unauthenticated (expired)'` still matches. A missing value prints `-`. The body snippet has its whitespace collapsed, is cut to 160 characters, and is JSON-quoted.
- `onSettle(line, record)`: the shells keep printing `line`, and `record` feeds the status file `{ at, command, line, outcome, evidence }`. The line is already scrubbed.
- The written time of the hold-off is derived as `until − AUTH_HOLD_OFF_MS`. The reason is not persisted in `sync-progress.json` (no schema change). The status file carries it.

## Verification

**Commands:**
- `pnpm vitest run packages/sync/src/trade packages/sync/src/session-auth.canary.test.ts packages/sync/src/session-auth-canary packages/sync/src/auth-status` -- expected: pass
- `pnpm check` -- expected: green

## Implementation Notes

- "Not JSON" means `JSON.parse` of the body fails. An empty body gets no snippet either.
- `evidenceOf` in `session-cookie.ts` runs the response headers and body through `holder.redact` before `describeEvidence` cuts the body, so the 160-character cut cannot leave an unscrubbed piece of the cookie. The holder scrubs the finished evidence again. `evidence.test.ts` places the canary across the cut; with the pre-scrub removed, five tests fail.
- A header value with whitespace or a double quote is JSON-quoted, so `k=v` stays splittable.
- The holder type in `client.ts` is the `SessionAuth` class, so the new optional parameters needed no change there.
- The shells chain the status writes and await them before they return, so the last write lands before exit. A write that rejects or throws is swallowed.
- Existing tests: only the expected outcome-line text changed, through `withEvidence` in `packages/sync/src/test-support/outcome-line.ts` (the old line followed by `: <evidence>`), plus the exact held-off line in `session-auth.test.ts`.

## Plan Change Log

- The command lives at `packages/sync/src/auth-status/auth-status.ts`, not `packages/sync/src/auth-status.ts`: `test/directory-structure.test.ts` caps `packages/sync/src` at 27 files. `curation/check.ts` is the precedent for an entry in a subdirectory.
- `AUTH_HOLD_OFF_MS`, `SessionAuthReason`, `SettleRecord` and `SettleListener` live in `packages/sync/src/trade/auth-settle.ts`, not in `session-auth.ts`: `test/session-cookie-shells.test.ts` (AD-30) allows only the shells to import the holder. `publish-artifacts.ts` and `status-file.ts` import them from there. The auth-status command must still import the holder for the shape check and the scrub, so that guard's `MAY_IMPORT` now names it. AD-30 says that only the `sync` and `sync:batch` shells read the cookie, so the spine wording needs a follow-up.

- The status file records only outcomes that a probe or a cookie response settled. `absent`, `malformed`, `held-off` and `not-probed` are printed but not recorded. Reason: each restart within the hold-off settles `held-off` and would overwrite the `expired` evidence within one tick. Recording `absent` or `not-probed` also broke the existing tests that assert the shells write nothing, or only the report, on a refusal or a deferral. `pnpm sync:auth-status` shows those states from `.env` and `sync-progress.json`.

## Review Triage Log

### 2026-12-14 — Review pass
- verdicts: 29 findings — high 0, medium 7, low 18, false 3, maybe-false 1
- findings:
  - `[low]` `[reject]` must-discharge: no epic, nothing to audit — not a defect.
  - `[medium]` `[patch]` deferred-ledger: AD-30 spine follow-up has no deferred-work entry — appended a [NOTE FOR ARCHITECT] entry to `docs/stories/deferred-work.md`.
  - `[low]` `[patch]` ocr: header-derived evidence values uncapped — `field` caps every value at 160 characters.
  - `[low]` `[patch]` ocr: `rules=`/`baseline=` bypass `field` quoting — routed through `field`.
  - `[medium]` `[patch]` verification-gap: nothing ties `AUTH_STATUS_PATH` to `.gitignore`; an untracked file trips the tick drift guard (`ops/pi/tick.sh` check_drift exit 3) — added a `git check-ignore` test.
  - `[medium]` `[patch]` intent-alignment 2a: the held-off line carries no hold-off reason — the recorder prints a `hold-off reason:` line from the last recorded outcome.
  - `[low]` `[patch]` intent-alignment 2b: the written time is derived, not recorded — README says it is derived (merged with the blind finding below).
  - `[low]` `[reject]` intent-alignment 2c: held-off/absent/not-probed are not recorded — by design, so the evidence behind a hold-off survives restarts; the command shows the other states from `.env` and `sync-progress.json`.
  - `[low]` `[reject]` intent-alignment 1e: a cookie echoed HTML-entity- or `\u`-encoded would not be scrubbed — no evidence that GGG or Cloudflare echo the cookie at all; an extra encoding layer adds complexity for an unlikely case.
  - `[low]` `[reject]` intent-alignment: the direct-invocation block and the `package.json` script are untested — the implementer ran `pnpm sync:auth-status` live on this checkout; thin glue that matches `dry-run.ts`.
  - `[low]` `[patch]` blind: the runbook grep misses `pnpm sync:batch:` lines — the grep is now `pnpm sync(:batch)?: (un)?authenticated`.
  - `[medium]` `[patch]` blind: spine AD-30 not updated — the same root cause as the deferred-ledger finding; recorded as a [NOTE FOR ARCHITECT] (a builder does not edit the spine).
  - `[medium]` `[patch]` blind: no deferred-work entry — the same as above.
  - `[false]` `[reject]` blind: Review Triage Log empty — this entry is it; the lenses ran.
  - `[low]` `[patch]` blind: `written` is not the failure time — README wording fixed.
  - `[medium]` `[patch]` blind: a probe throw prints only `error=TypeError` — adds `cause=<code>` when the code matches `^[A-Z][A-Z0-9_]*$`.
  - `[medium]` `[patch]` blind: a JSON error body gives no evidence — adds `error-code=<n>` from a numeric `error.code`.
  - `[low]` `[patch]` blind: the last outcome may predate a cookie rotation — the command marks a line older than the `.env` mtime.
  - `[maybe-false]` `[defer]` blind: the runbook has no step for an active hold-off after rotation — whether the operator may clear `authHoldOffUntil` by hand is the owner's call (the owner chose no auto-clear); recorded in deferred-work.
  - `[low]` `[reject]` blind: the status write is not atomic — the fs port has no rename; a torn write needs a kill mid-write and only loses diagnostics.
  - `[low]` `[reject]` blind: the status file keeps `outcome`/`evidence` beside `line` — structured fields for tooling; no drift risk, because all three come from one settle.
  - `[low]` `[reject]` blind: `withEvidence` checks only a suffix — the exact text is pinned in `session-evidence.test.ts`, `auth-evidence.test.ts` and `evidence.test.ts`.
  - `[low]` `[patch]` blind: narrating comments in the new files — reduced to the non-obvious why.
  - `[false]` `[reject]` blind: the plan's Code Map and Verification disagree with the build; `session-auth.canary.test.ts` missing — the file exists at `packages/sync/src/session-auth.canary.test.ts`; Code Map deviations are logged in the Plan Change Log, and the plan file names no code defect.
  - `[low]` `[patch]` edge: `rules=` unquoted — the same as the ocr finding.
  - `[false]` `[reject]` edge: `toISOString` RangeError near the minimum Date — `authHoldOffUntil` is schema-validated ISO from the progress write, so it is never near the minimum Date.
  - `[low]` `[reject]` edge: an unparseable `clock.now()` — the system clock always returns ISO.
  - `[low]` `[reject]` edge: the status write is not atomic — the same as the blind finding.
  - `[low]` `[reject]` edge: the snippet grows past 160 characters after JSON escaping — the cap is on the source text; escaping only adds visible quoting.

## Auto Run Result

Status: built

**Summary:** Diagnostics only. AD-30 behaviour is unchanged: the same predicate, transitions, hold-off actions and interval, and the same requests.
- Each session-auth outcome line (authenticated, not-elevated, probe-rejected, probe-failed, expired) carries redacted evidence: leg, status, policy, rule names, baseline rule names, cf-ray, server, cf-mitigated, content-type, and, when present, `error-code=` from a JSON body, a non-JSON body snippet, or `error=`/`cause=` for a throw.
- The held-off line carries `until X, written Y` (Y derived as until − 24 h), followed by a `hold-off reason:` line from the last recorded outcome.
- The last outcome is kept in the git-ignored `.sync-auth-status.json`.
- The new read-only `pnpm sync:auth-status` prints the cookie as present/absent and valid/malformed, the hold-off, and the last outcome. It marks an outcome older than the `.env` mtime.

**Files changed:**
- `packages/sync/src/trade/client/auth-evidence.ts`: the evidence formatter (allow-listed headers).
- `packages/sync/src/trade/client/session-cookie.ts`: passes evidence at the probe, the probe throw and the downgrade, scrubbed before the body cut.
- `packages/sync/src/trade/session-auth.ts`: evidence-carrying `settle`/`expire`, the `onSettle(line, record)` signature, baseline names, the held-off times.
- `packages/sync/src/trade/auth-settle.ts`: shared types and `AUTH_HOLD_OFF_MS` (moved from `publish-artifacts.ts`).
- `packages/sync/src/trade/rate-limit-headers.ts`: exports `ruleNames`.
- `packages/sync/src/auth-status/status-file.ts`: the status-file recorder and the hold-off reason line.
- `packages/sync/src/auth-status/auth-status.ts`: the `pnpm sync:auth-status` command.
- `packages/sync/src/sync.ts`, `packages/sync/src/sync-batch.ts`: wire in the recorder.
- `package.json`: the new script.
- `.gitignore`: the status file.
- `ops/pi/README.md`: a "Check the session cookie" section.
- `docs/stories/deferred-work.md`: two human-needed notes.
- `test/session-cookie-shells.test.ts`: `MAY_IMPORT` now includes the auth-status command.
- Tests: new evidence, canary, status and gitignore tests; outcome-line text updated in the existing tests.

**Review:**
- 29 findings: 0 high, 7 medium, 18 low, 3 false, 1 maybe-false.
- Patched: 5 medium entries and 7 low.
- Deferred: 1 (no runbook step to clear a hold-off; the owner's call).
- Rejected: 11, each with its reason in the Review Triage Log.

**Follow-up review:** recommended (`true`), because five medium entries were patched. The unverified risks:
- The status-file write and read, and the async `hold-off reason` line, have run only against the fake filesystem port. Their first real Node-fs run will be on the Pi.
- The deferred-work entries record the AD-30 wording follow-up.

**Verification:** `pnpm check` passed 8/8 after the patches (typecheck, depcruise, knip, lint, build, test:data, test). The matrix audit found E1–E6 covered by passing tests in `auth-evidence.test.ts`, `session-evidence.test.ts`, `session-auth-canary/evidence.test.ts` and `auth-status/auth-status.test.ts`.

**Residual risks:** the AD-30 spine still says only the two shells read POESESSID (a [NOTE FOR ARCHITECT] is filed). No agent browser checks apply: the diff touches no `packages/web`, `packages/core`, `packages/contracts` or `data/` path. No story key, so acceptance is skipped.

