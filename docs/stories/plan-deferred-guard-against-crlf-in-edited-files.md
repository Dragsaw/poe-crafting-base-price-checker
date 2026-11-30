---
title: 'deferred: lint-on-edit reports a carriage return in an edited file'
type: chore
ticket: ''
created: '2026-11-30'
status: built
baseline_revision: 'f6dff3e6aed8a40889e8984577a972af1ab31241'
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
      Extend the lint-on-edit crlf check to edited files outside the .ts/.tsx/.css selection (Markdown, JSON, YAML, JS), without changing which files lint and depcruise see.
    evidence: |-
      The crlf check in tools/lint-on-edit/lint-on-edit.ts runs on the files the hook already selects (LINTED_FILE: .ts, .tsx, .css). Serena replace_content writes CRLF on Windows to any file type despite .gitattributes eol=lf (BH10 of docs/stories/archive/spec-retro-4-2-state-23-verdict-and-recipeless-order.md). Done when the crlf check gets its own file selection that covers every text file .gitattributes normalises to LF, lint and depcruise keep their selection, and a unit test covers a non-TypeScript file with a carriage return.
    location: >-
      tools/lint-on-edit/lint-on-edit.ts
    severity: medium
---

<intent-contract>

## Intent

**Problem:** Serena `replace_content` writes CRLF on Windows although `.gitattributes` sets `eol=lf`. Nothing reports it at edit time, so a raw-source scan in `packages/web/src/list/display-rows.test.ts` failed on a trailing `\r` (deferred entry from `docs/stories/archive/spec-retro-4-2-state-23-verdict-and-recipeless-order.md`, BH10).

**Approach:** Add a third check, `crlf`, to the PostToolUse hook `tools/lint-on-edit/lint-on-edit.ts`. It reads each edited TypeScript or CSS file the hook already selects and reports each file that holds a `\r`, so the hook exits 2 with the finding on the edit. Unit tests cover the check and its place in the report. `AGENT-WORKFLOW.md` (owner of the hook's description) names the new check.

</intent-contract>

## Implementation Notes

Oneshot: one new check in an existing hook, its tests and one sentence in the owner document (well under 100 lines). The check covers the files the hook already selects (`.ts`, `.tsx`, `.css`), which includes the file type of the evidence; widening the selection to other extensions would change which files lint and depcruise see, so it stays out of scope.

Files touched: `tools/lint-on-edit/lint-on-edit.ts`, `tools/lint-on-edit/lint-on-edit.test.ts`, `tools/lint-on-edit/lint-on-edit.e2e.test.ts`, `AGENT-WORKFLOW.md` (*The gate runs in four places*).

Surprise: a shell heredoc turned the `\r` and `\n` escapes of the first edit into raw characters, which the parser rejected; the edits were redone from a script file. Edits went through Edit and plain scripts, not Serena, so the change itself writes no CRLF.

## Review Triage Log

### 2026-11-30 — Review pass
- verdicts: 8 findings — high 0, medium 1, low 5, false 2, maybe-false 0
- findings:
  - `[false]` `[reject]` (quick) The ledger entry is not removed from `docs/stories/deferred-work.md` — the intent forbids this build to edit the ledger; the deferred-work-sweep caller removes the entry in the last commit of the branch.
  - `[low]` `[patch]` (quick) The check matches any `\r` but the message says "has CRLF line endings" — reworded to "holds a carriage return. Convert its line endings to LF." in code, unit and e2e tests.
  - `[low]` `[patch]` (quick) The concurrency test asserts only `order.slice(0, 2)` with three checks — now slices `CHECK_NAMES.length`.
  - `[low]` `[patch]` (quick) `checkedBy('crlf', …)` has no direct test — added the expectation to the `checkedBy` test (CSS and a file outside `packages/`).
  - `[low]` `[patch]` (quick) The JSDoc restates the rationale that `AGENT-WORKFLOW.md` owns — JSDoc now cites the owner section.
  - `[medium]` `[defer]` (deferred-ledger-audit) The check does not cover edited non-TS/CSS files — the intent asks for the smallest change and names a CR check in lint-on-edit; a separate file selection is new structure. Deferred to the `deferred` list.
  - `[low]` `[patch]` (ocr-delegate) Message says CRLF for a lone CR — same root cause as the quick finding; same fix.
  - `[false]` `[reject]` (ocr-delegate) `readFileSync` throws on a file removed between selection and check — `selectFiles` keeps only paths that `kindOf` reports as a file a moment earlier, and `guarded` turns any throw into a reported finding, which lint and depcruise would also report for a vanished file; no silent failure, and the race needs a concurrent delete inside one hook run.

## Auto Run Result

Status: built

- Summary: the PostToolUse hook `tools/lint-on-edit` has a third check, `crlf`. It reports each edited `.ts`, `.tsx` or `.css` file that holds a carriage return, and the hook exits 2 with a `== crlf ==` section. `AGENT-WORKFLOW.md` names the check.
- Files changed:
  - `tools/lint-on-edit/lint-on-edit.ts` — `crlf` in `CHECK_NAMES`, `carriageReturnFindings`, and the real check that reads each file.
  - `tools/lint-on-edit/lint-on-edit.test.ts` — unit tests for `carriageReturnFindings`, the report, the selection and concurrency with three checks.
  - `tools/lint-on-edit/lint-on-edit.e2e.test.ts` — the spawned hook reports a CRLF file from a Serena edit and exits 2.
  - `docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/AGENT-WORKFLOW.md` — one sentence on the new check.
- Review: 5 patches applied (all low), 1 item deferred (medium: other file types), 2 findings rejected as false (ledger removal belongs to the caller; vanished-file race is reported, not silent).
- Follow-up review recommendation: false — patched entries: high 0, medium 0, low 5.
- Verification: `pnpm exec vitest run tools/lint-on-edit` — 3 files, 59 tests passed after the patches; `pnpm exec eslint tools/lint-on-edit` — clean; `pnpm check` — 8 passed, 0 failed.
- Residual risks: CR in edited files of other types is not reported (deferred).

## Verification

**Commands:**
- `pnpm exec vitest run tools/lint-on-edit` -- expected: all tests pass, including the new `crlf` cases.
- `pnpm check` -- expected: passes.
