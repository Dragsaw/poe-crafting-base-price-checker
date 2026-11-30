---
title: 'End-to-end test for pnpm tracked:regenerate'
type: chore
ticket: ''
created: '2026-11-30'
status: built
baseline_revision: 'dc5a4a97860a2cb5cad7c10f5f57d8d9781c0d8b'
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

**Problem:** `main` of `.claude/skills/tracked-json/scripts/regenerate.ts` (the schema guard, the `JSON.stringify(file, undefined, 2) + '\n'` write, the exit code) has no test, because the script always writes `data/tracked.json` under the repository root (deferred entry from the spec-7-3 review).

**Approach:** Give the script an optional `--root <dir>` argument (default: the repository root) that names the folder holding `data/tracked.json` and `data/weights.json`. Add `regenerate.end-to-end.test.ts` that copies the frozen fixtures `test/fixtures/frozen-data/tracked.json` and `weights.json` into a temp root, spawns the script with `execFile` like `lookup.end-to-end.test.ts`, and checks the fixed point, the output format and the schema-failure exit.

</intent-contract>

## Implementation Notes

Oneshot: one small argument parse in the script and one new test file, about 90 lines. The test reads only the frozen fixtures and a temp folder, never `data/` (AGENT-WORKFLOW.md: a test that needs different data uses a fixture). Any argument other than `--root <dir>` exits 1 with a usage line on stderr, so a mistyped root never writes the live file.

Files touched: `.claude/skills/tracked-json/scripts/regenerate.ts` (`--root <dir>` parse, usage line on a `UsageError`), `.claude/skills/tracked-json/scripts/regenerate.end-to-end.test.ts` (new). Surprise: Serena `replace_symbol_body` and `replace_content` wrote CRLF on Windows each time; the lint-on-edit hook caught it and the file was converted back to LF. The only `data/` read in the test is the "writes nothing" guard on `data/tracked.json`, which AGENT-WORKFLOW.md allows.

## Plan Change Log

## Review Triage Log

### 2026-11-30 — Review pass
- verdicts: 4 findings — high 0, medium 1, low 1, false 2, maybe-false 0
- findings:
  - `[medium]` `[patch]` The end-to-end tests pass even if the script ignores `--root`, because nothing checks that the temp copy changed (quick lens) — verified: a run on the frozen fixture changes it (split 37, sibling 99, rebandedSingle 10). Patched: the first test now asserts the fixture differs from the expected output, the written text equals `regenerateEntries` on the fixture serialized with two spaces and a trailing LF, and stdout equals its summary. This also covers the weak `toBeTypeOf('object')` stdout check, which shared the root cause and is now replaced.
  - `[low]` `[patch]` No test guards the live `data/tracked.json` against a write (quick lens) — patched: the happy-path and unknown-argument tests compare `data/tracked.json` before and after the run.
  - `[false]` `[reject]` The resolved ledger entry is still in `docs/stories/deferred-work.md` (quick lens) — the intent forbids this run to edit the ledger; the caller removes the entry in the last commit of the branch.
  - `[false]` `[reject]` The deferred-ledger, must-discharge and OCR lenses reported zero findings; the OCR lens discarded a cosmetic `./lookup` import without the `.ts` extension, which matches `lookup.end-to-end.test.ts`.

## Auto Run Result

Status: built

- Summary: `pnpm tracked:regenerate` takes an optional `--root <dir>` (default: the repository root). A new end-to-end test spawns the script against a temp copy of the frozen `tracked.json` and `weights.json`, and checks the written file and summary against `regenerateEntries`, the two-space JSON with one trailing LF, the fixed point on a second run, the schema-failure exit 1 with the file unchanged, the usage exit 1 on an unknown argument, that `data/tracked.json` stays unchanged, and the `package.json` script name.
- Files changed: `.claude/skills/tracked-json/scripts/regenerate.ts` — `--root` argument and usage line; `.claude/skills/tracked-json/scripts/regenerate.end-to-end.test.ts` — new end-to-end test.
- Review: 2 patches (1 medium, 1 low), 0 deferred, 2 rejected as false (see the triage log).
- Follow-up review recommendation: false. One medium and no high patched, so no unverified risk is left.
- Verification: `pnpm vitest run .claude/skills/tracked-json/scripts/regenerate` passed, 26 tests in 2 files. `pnpm check` passed, 8 of 8 gates.
- Residual risks: none known. Agent browser checks do not apply: the change touches only `.claude/skills/` and `docs/stories/`.

## Verification

**Commands:**
- `pnpm vitest run .claude/skills/tracked-json/scripts/regenerate` -- expected: the unit test and the new end-to-end test pass. The end-to-end test covers: a first run exits 0, prints a JSON summary on stdout, and writes a file whose text equals `JSON.stringify(JSON.parse(text), undefined, 2) + '\n'` with LF endings and a valid tracked schema; a second run leaves the file byte-identical (fixed point); a `tracked.json` that fails the schema exits 1 with `fails the contracts schema` on stderr and the file unchanged; an unknown argument exits 1 with the usage on stderr; `package.json` maps `tracked:regenerate` to the script.
- `pnpm check` -- expected: exit 0.
