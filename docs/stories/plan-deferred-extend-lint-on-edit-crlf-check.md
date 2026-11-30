---
title: 'deferred: the lint-on-edit crlf check covers every edited text file'
type: chore
ticket: ''
created: '2026-11-30'
status: built
baseline_revision: '0d6102a6790df19bf43709d7893eeab851a2426e'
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

**Problem:** The `crlf` check of the PostToolUse hook `tools/lint-on-edit/lint-on-edit.ts` sees only the files the hook selects for lint (`.ts`, `.tsx`, `.css`). Serena edits write CRLF on Windows to any file type, and `.gitattributes` (`* text=auto eol=lf`) normalises every text file to LF, so a CR in an edited Markdown, JSON, YAML or JS file goes unreported (deferred entry from `docs/stories/plan-deferred-guard-against-crlf-in-edited-files.md`).

**Approach:** The selection keeps every edited file inside the repository (outside `node_modules` and `dist`), whatever its extension. `checkedBy` gives lint only the `.ts`, `.tsx` and `.css` files, depcruise keeps its own filter, and `crlf` gets every selected file. The `crlf` check skips a file that git's `text=auto` rule treats as binary (a NUL byte in its first 8000 bytes). The `git diff` cap applies separately to lintable files and to the other files, so a run of edited docs never displaces a TypeScript file from lint. Unit tests cover a Markdown file with a CR, the binary skip, the lint selection and the cap; the e2e test covers a Serena edit of a Markdown file with a CR. `AGENT-WORKFLOW.md` (*The gate runs in four places*) names the wider coverage.

</intent-contract>

## Implementation Notes

Oneshot: one hook file, its two test files and one sentence in the owner document, well under 100 changed lines.

- `selectFiles` drops the extension filter; `checkedBy('lint')` now applies `LINTED_FILE`, so lint sees exactly the `.ts`, `.tsx` and `.css` files it saw before. Depcruise is unchanged.
- The `git diff` fallback caps lintable and other files apart (`MAX_DIFF_FILES` each), so the lint selection of a `rename_symbol` or `replace_in_files` run is the same as before.
- `carriageReturnFindings` now reads bytes and skips a file with a NUL in its first 8000 bytes, git's own `text=auto` binary test, so an edited image or other binary file is not reported.
- Edits went through Edit, not Serena, so the change itself writes no CRLF.
- Files touched: `tools/lint-on-edit/lint-on-edit.ts`, `tools/lint-on-edit/lint-on-edit.test.ts`, `tools/lint-on-edit/lint-on-edit.e2e.test.ts`, `AGENT-WORKFLOW.md` (*The gate runs in four places*).
- Verification: `pnpm exec vitest run tools/lint-on-edit` — 3 files, 65 tests passed; `pnpm exec eslint tools/lint-on-edit` — clean.

- The render of build-auto warned that the `method` module scripts in `_bmad/method/scripts/` are missing or out of date. This run has no ticket, so it never called `tickets.py`.

## Review Triage Log

### 2026-11-30 — Review pass
- verdicts: 8 findings — high 0, medium 0, low 5, false 2, maybe-false 0 (must-discharge-audit and deferred-ledger-audit reported none)
- findings:
  - `[low]` `[patch]` (quick) Gitignored files (`.env`, `.claude/settings.local.json`) now reach the crlf check, so a CR there blocks the agent although git never normalises them. The real `crlf` check now asks `git check-ignore` and skips ignored files. A new e2e case covers a gitignored Markdown file with a CR.
  - `[low]` `[patch]` (quick) The comment and `AGENT-WORKFLOW.md` say the binary test is git's `text=auto` rule, but `text=auto` scans the whole file and also treats a lone CR as binary. Both texts now describe the actual probe (a NUL in the first 8000 bytes, as git's diff probe does). Reporting a lone CR stays on purpose.
  - `[low]` `[patch]` (quick) The JSDoc of `MAX_DIFF_FILES` still says the fallback's total cap. It now names the cap per group.
  - `[low]` `[patch]` (quick) In `AGENT-WORKFLOW.md` the colon put the `eol=lf` rationale on the binary skip. The skip now has its own sentence after the rationale.
  - `[false]` `[reject]` (quick) The ledger entry is not removed. The intent forbids this build to edit `deferred-work.md`; the deferred-work-sweep caller removes it in the last commit of the branch.
  - `[low]` `[reject]` (quick) `wantedFile` stats every changed path before checking the cap. The fallback runs only for `rename_symbol` and `replace_in_files` over the uncommitted diff; the cost is one `stat` per path and is negligible. Fixing it adds a branch.
  - `[false]` `[reject]` (ocr-delegate) `.gitattributes` overrides (`-text`, `eol=crlf`, `.bat`/`.cmd`) would be misreported. The repository's `.gitattributes` holds only `* text=auto eol=lf` and a `merge=union` line, so every text file, `.bat` included, is normalised to LF and a CR in it is a real fault.
  - `[low]` `[reject]` (ocr-delegate) The check reads each whole file synchronously. At most 2 × 20 files per edit is a few milliseconds even for the lockfile, and a file that vanishes before the read throws inside `guarded`, which reports `crlf failed to run: …` under the check's name. Streaming would add complexity for no observed harm.

## Verification

**Commands:**
- `pnpm exec vitest run tools/lint-on-edit` -- expected: all tests pass, including the new non-TypeScript crlf cases.
- `pnpm check` -- expected: passes.

## Auto Run Result

Status: built

- Summary: the `crlf` check of the PostToolUse hook `tools/lint-on-edit` now covers every edited text file of any type (Markdown, JSON, YAML, JS and others). It skips gitignored files and files with a NUL byte in their first 8000 bytes. Lint still sees only `.ts`, `.tsx` and `.css` files, and depcruise keeps its own filter. The `git diff` fallback caps lintable and other files apart.
- Files changed:
  - `tools/lint-on-edit/lint-on-edit.ts` — selection without the extension filter, `checkedBy` per check, the per-group cap, a byte-level binary probe, and the ignored-file skip in the real check.
  - `tools/lint-on-edit/lint-on-edit.test.ts` — selection of other extensions, the per-group cap, a Markdown file with a CR, the binary skip, the lint selection, crlf-only for a non-TypeScript file.
  - `tools/lint-on-edit/lint-on-edit.e2e.test.ts` — the spawned hook reports a Markdown file with a CR and exits 2, and stays silent for a gitignored file with a CR. The layout is now a git repository.
  - `docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/AGENT-WORKFLOW.md` — the sentence on the crlf check names the wider coverage and the skips.
- Review: 4 patches applied (all low). 2 findings rejected as false (ledger removal belongs to the caller; the repository has no `.gitattributes` overrides). 2 low findings rejected as negligible (a `stat` per changed path; reading whole files). Nothing deferred.
- Follow-up review recommendation: false — patched entries: high 0, medium 0, low 4.
- Verification: `pnpm exec vitest run tools/lint-on-edit` — 3 files, 66 tests passed after the patches; `pnpm exec eslint tools/lint-on-edit` — clean; `pnpm check` — 8 passed, 0 failed.
- Residual risks: a future `.gitattributes` override (`-text` or `eol=crlf`) would not be honoured by the check. The `.gitattributes` file of today has none.
