---
title: 'Read the Windows process list in UTF-8'
type: bugfix
ticket: ''
created: '2026-11-30'
status: built
baseline_revision: 'd45270f0d5dcfc341767570113e89c15588addf9'
route: oneshot
route_source: auto
risk: low
review: quick
review_source: auto
lenses_ran: [quick, deferred-ledger-audit, must-discharge-audit, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: false
context: []
warnings: []
deferred: []
---

<intent-contract>

## Intent

**Problem:** `powershell()` in `tools/dev-stop/development-stop.ts` decodes stdout as UTF-8, but Windows PowerShell 5.1 writes piped output in the OEM console code page (437 here). Characters outside that code page are lost (→ becomes 0x1A, • becomes 0x07, 中 becomes `?`, Ü becomes an invalid UTF-8 byte), so `planStop` can fail to match a non-ASCII checkout path in a command line and `pnpm dev:stop` can refuse its own Vite.

**Approach:** Set `[Console]::OutputEncoding` to UTF-8 without a BOM at the start of every script `powershell()` runs, so stdout bytes and the `utf8` decode agree. The reader-level test that injects → and • into each command line now asserts the characters come back as they are.

</intent-contract>

## Tasks & Acceptance

**Execution:**
- [x] `tools/dev-stop/development-stop.ts` -- in `powershell()`, prefix the script with `[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false; ` -- one place covers both Windows readers; keep `parsePowerShellJson` and make its comment accurate (a defensive parse, not the code page path).
- [x] `tools/dev-stop/stop-listeners.test.ts` -- the "snapshot with → and • in each command line" case also appends 中 and Ü, and asserts the own process's `commandLine` ends with `→•中Ü`; update its comment.

**Acceptance Criteria:**
- Given a live process whose command line holds →, •, 中 and Ü, when `snapshot` reads the process list on Windows, then that process's `commandLine` holds those characters unchanged.
- Given the existing `tools/dev-stop` tests, when they run, then they pass.

## Implementation Notes

Oneshot: about 15 changed lines in two files. Empirical check before planning (Windows PowerShell 5.1, code page 437): with no prefix, `ConvertTo-Json` of `C:/Users/Ün/→•中` arrives as `C:/Users/\uFFFDn/\u001a\u0007?`; with `[Console]::OutputEncoding` set to `UTF8Encoding($false)` or `Encoding.UTF8` it arrives exactly, and no BOM is written in either case.

- Files: `tools/dev-stop/development-stop.ts` (`UTF8_OUTPUT` prefix in `powershell()`, comment on `parsePowerShellJson`), `tools/dev-stop/stop-listeners.test.ts` (reader-level test injects →, •, 中, Ü and asserts them back).
- The updated reader test fails on the baseline `powershell()` (garbled command line) and passes with the prefix.
- Serena `replace_content` wrote CRLF into both .ts files; converted back to LF (the open ledger entry on CRLF in edited files covers this tool behaviour).

## Plan Change Log

## Review Triage Log

### 2026-11-30 — Review pass
- verdicts: 3 findings — high 0, medium 0, low 1, false 2, maybe-false 0
- findings:
  - `false` `reject` Setting `[Console]::OutputEncoding` leaves the caller's console on code page 65001, and throws with no console attached — refuted empirically: with stdout piped (as `execFileSync` always pipes it), `chcp` reads 437 both inside the PowerShell process after the setter and in the parent console after the child exits; a console program started without DETACHED_PROCESS always has a console, and `pnpm vitest run tools/dev-stop` runs the path.
  - `low` `patch` The new comments in `development-stop.ts` and `stop-listeners.test.ts` misdescribe code page 437 (claim it has no →) and do not say why Ü is in the test — rewrote both comments: → and • become 0x1A and 0x07, Ü becomes 0x9A (not UTF-8), 中 becomes ?.
  - `false` `reject` The ledger entry in `docs/stories/deferred-work.md` is not removed in this diff — the intent forbids this run to edit the ledger; the caller removes it in the branch's last commit.
- Deferred-ledger audit: zero findings. Must-discharge audit: zero findings (no epic). OCR delegate: zero findings above low (none filed).

## Auto Run Result

Status: built

- Summary: `powershell()` in `tools/dev-stop/development-stop.ts` now sets `[Console]::OutputEncoding` to UTF-8 without a BOM before each script, so the Windows process list and listener list reach `snapshot` and `listenersWindows` with non-ASCII command lines unchanged, and `planStop` can match a non-ASCII checkout path.
- Files changed:
  - `tools/dev-stop/development-stop.ts`: `UTF8_OUTPUT` prefix in `powershell()`; `parsePowerShellJson` comment now calls it defensive.
  - `tools/dev-stop/stop-listeners.test.ts`: reader-level test injects →, •, 中 and Ü into each command line and asserts they come back as they are.
- Review: 1 patch applied (low: comment accuracy). 0 items deferred. 2 findings rejected (console code page leak: refuted by `chcp` before and after; ledger removal: the caller owns it).
- Follow-up review recommended: false (patched: high 0, medium 0, low 1).
- Verification: `pnpm vitest run tools/dev-stop` 46 passed; the updated test fails on the baseline `powershell()`. `pnpm check` 8 passed, 0 failed (after the patch).
- Residual risks: none known. `parsePowerShellJson` stays as a defensive parse.

## Verification

**Commands:**
- `pnpm vitest run tools/dev-stop` -- expected: all tests pass, including the updated → and • case.
- `pnpm check` -- expected: exit 0.
