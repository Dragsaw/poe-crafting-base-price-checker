---
title: 'Tolerate raw control characters in the PowerShell process-list JSON'
type: bugfix
ticket: ''
created: '2026-11-30'
status: built
baseline_revision: 'a8a2c050a5ad40acac0465f13b18d95f5c480a7d'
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
deferred:
  - summary: >-
      Read the Windows process list in UTF-8, so `pnpm dev:stop` sees non-ASCII command lines as they are and not as OEM code page text.
    evidence: |-
      `powershell()` in tools/dev-stop/development-stop.ts decodes stdout as UTF-8, but Windows PowerShell writes it in the console code page (437 on the 2026-11-30 run). Characters outside that code page are changed: → becomes the byte 0x1A and • becomes 0x07, which the stop-listeners.test.ts case "snapshot with → and • in each command line" shows. planStop matches the checkout path in each command line, so a checkout path with non-ASCII characters can fail to match and dev:stop can refuse its own Vite. Not observed yet; found while this run traced the JSON parse failure.
    location: >-
      tools/dev-stop/development-stop.ts:163
    severity: low
---

<intent-contract>

## Intent

**Problem:** `tools/dev-stop/development-stop.ts` parses the output of PowerShell `ConvertTo-Json` with `JSON.parse`. When a live process has a command line with a raw control character, that output holds the character unescaped inside a string literal, `JSON.parse` throws `Bad control character in string literal`, and `tools/dev-stop/stop-listeners.test.ts` (and `pnpm dev:stop`) fail depending on the machine's process state.

**Approach:** Read every PowerShell JSON answer through one parser that escapes each raw U+0000–U+001F character as `\u00XX` before `JSON.parse`. The scripts use `-Compress`, so after a trim no structural whitespace remains, and every raw control character sits inside a string literal. A unit test feeds the parser a command line with control characters.

</intent-contract>

## Tasks & Acceptance

**Execution:**
- [x] `tools/dev-stop/development-stop.ts` -- add exported `parsePowerShellJson(out: string): unknown`; use it in `listenersWindows` and `snapshotWindows` in place of `JSON.parse` -- one parse path for both PowerShell answers.
- [x] `tools/dev-stop/development-stop.test.ts` -- unit tests: a process-list JSON whose `commandLine` holds raw control characters (for example U+0001, U+001B, a raw tab) parses, and the parsed string keeps those characters; output with a trailing CRLF parses; valid JSON parses unchanged.

**Acceptance Criteria:**
- Given PowerShell output whose string holds a raw control character, when the snapshot or listener reader parses it, then it returns the parsed value and does not throw.
- Given the existing `stop-listeners.test.ts` tests, when they run, then they pass unchanged.

## Implementation Notes

Oneshot: about 30 lines in two files. The parser tolerates the text rather than changing the PowerShell script, so the fix does not depend on which characters Windows PowerShell 5.1 leaves unescaped.

- Root cause, found in review: `ConvertTo-Json` escapes U+0001–U+001F itself (an injected `(-join [char[]](1..31))` parsed with plain `JSON.parse`). The raw bytes come from the console code page (437 here): PowerShell writes → as 0x1A and • as 0x07. Injecting `[char]0x2192 + [char]0x2022` into each command line reproduces `SyntaxError: Bad control character in string literal` with the old `JSON.parse`, and passes with `parsePowerShellJson`.
- Files: `tools/dev-stop/development-stop.ts` (parser, both readers), `tools/dev-stop/development-stop.test.ts` (parser unit tests), `tools/dev-stop/stop-listeners.test.ts` (reader-level test through the mocked `execFileSync`).
- The lossy code page transcoding itself is pre-existing and is deferred (frontmatter `deferred`).

## Plan Change Log

## Review Triage Log

### 2026-11-30 — Review pass
- verdicts: 3 findings — high 0, medium 1, low 0, false 2, maybe-false 0
- findings:
  - `medium` `patch` AC 1 is covered only at the helper; no test sends a control character through `snapshot`/`listenersWindows`, so a reader that returns to `JSON.parse` fails no test — added "snapshot with → and • in each command line" to `stop-listeners.test.ts`; it fails with the old `JSON.parse` (the original SyntaxError) and passes with the fix.
  - `false` `reject` Execution tasks still `- [ ]` while status is in-review — the plan names no code defect; Finalize ticks them.
  - `false` `reject` The ledger entry in `docs/stories/deferred-work.md` is not removed in this diff — the intent forbids this run to edit the ledger; the caller removes it in the branch's last commit.
- Deferred-ledger audit: zero findings. Must-discharge audit: zero findings (no epic). OCR delegate: zero findings.

## Auto Run Result

Status: built

- Summary: PowerShell answers in `tools/dev-stop/development-stop.ts` now go through `parsePowerShellJson`, which escapes raw U+0000–U+001F before `JSON.parse`. A command line with a character that the OEM console code page turns into a control byte no longer makes `snapshot` or `listenersWindows` throw, so `stop-listeners.test.ts` no longer depends on the live process list.
- Files changed:
  - `tools/dev-stop/development-stop.ts`: new `parsePowerShellJson`, used by both Windows readers.
  - `tools/dev-stop/development-stop.test.ts`: unit tests for raw control characters, valid JSON and a trailing CRLF.
  - `tools/dev-stop/stop-listeners.test.ts`: reader-level test that injects → and • into each command line.
- Review: 1 patch applied (medium: reader-level test). 0 items from findings deferred. 2 findings rejected (plan ticks, ledger removal: both outside this run's code). One pre-existing issue deferred from the investigation (lossy code page decoding).
- Follow-up review recommended: false (patched: high 0, medium 1, low 0).
- Verification: `pnpm vitest run tools/dev-stop` 46 passed. The new reader test fails with the old parser and passes with the new one. `pnpm check` 8 passed, 0 failed.
- Residual risks: command lines are still decoded lossily (deferred). The fix makes the parse tolerant; it does not restore the original characters.

## Verification

**Commands:**
- `pnpm vitest run tools/dev-stop` -- expected: all tests pass.
- `pnpm check` -- expected: exit 0.
