---
title: 'Migrate the Serena setup to Serena v2'
type: chore
ticket: ''
created: '2026-12-14'
status: built
baseline_revision: '1299dc7ed3f38489e5a5637e503ee9c9a9ad2079'
route: oneshot
route_source: auto
risk: low
review: quick
review_source: auto
lenses_ran: [quick, deferred-ledger-audit, must-discharge-audit, ocr-delegate]
review_loop_iteration: 0
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The machine now runs serena-agent v2.1.0 (v1 is uninstalled). On first load, v2 rewrites `.serena/project.yml` with new keys and refreshed comments, so every worktree shows a dirty file, written with CRLF on Windows. The repo docs that describe Serena behaviour may also be wrong under v2.

**Approach:** Commit the `project.yml` that Serena v2 generates, normalised to LF, with `language_servers` and every existing value unchanged and `agent_interface` left empty. Check the AGENTS.md MCP tool rule, `AGENT-WORKFLOW.md`, `openwiki/operations/build-typecheck-and-deploy.md` and `tools/lint-on-edit` against v2, and change only what v2 makes wrong. No BMAD change is expected.

**Success signal:** A fresh worktree on this commit that loads Serena v2 leaves `.serena/project.yml` clean in `git status --ignore-cr-at-eol` terms, and `pnpm check` passes.

</frozen-after-approval>

## Implementation Notes

Oneshot: the change is one generated config file plus confirmation checks, well under 100 lines of hand-written change.

- `.serena/project.yml`: the SessionStart hook (Serena v2.1.0) had already regenerated the file in this worktree. Diff against HEAD, ignoring CR: only the language-list comment block, three added comment lines (Astro, external adapters), and the new keys `included_apis: []`, `excluded_apis: []`, `agent_interface:` (empty). `language_servers` and all other values unchanged. Normalised to LF with `git add --renormalize`.
- AGENTS.md MCP tool rule: unchanged. The v2 server instructions still name `initial_instructions` as the first call, and that call now also returns the session id. Under the claude-code context the tool schemas (`replace_content`, `replace_in_files`, `rename_symbol`, `replace_symbol_body`, `insert_after_symbol`, `insert_before_symbol`, `safe_delete_symbol`) take no `session` parameter, so the rule needs no extra wording.
- `AGENT-WORKFLOW.md` (Serena edits write CRLF on Windows): still true. `project.yml` leaves `line_ending` unset, so the global setting applies; its v2 default is `native`, and v2 writes its own config files (`project.yml` included) with native line endings. v2 re-saves `project.yml` only when keys are missing, so the complete committed LF file is not rewritten.
- `openwiki/operations/build-typecheck-and-deploy.md` (PostToolUse runs after Serena symbol edits): still true; the `.claude/settings.json` matcher names are unchanged in v2.
- `tools/lint-on-edit`: reads `file_path` or `relative_path` and special-cases `rename_symbol` and `replace_in_files`. The v2 schemas keep `relative_path` on every matched tool and keep both names; no change.
- BMAD: `_bmad/custom/*.toml` only cite the AGENTS.md rule; the Serena lines under `_bmad/render` are gitignored renders. No change.

## Verification

**Commands:**
- `git diff --cached --ignore-cr-at-eol -- .serena/project.yml` -- expected: only comment refresh and the three new keys
- `file .serena/project.yml` (after checkout) -- expected: no CRLF
- `pnpm check` -- expected: exit 0
- `pnpm exec vitest run tools/lint-on-edit` -- expected: all pass

## Review Triage Log

Pass 1 (quick, deferred-ledger-audit, must-discharge-audit, ocr-delegate): 2 low patched, 1 false, 0 deferred.

- low, patched: Implementation Notes counted two added comment lines; the diff adds three. Fixed the count.
- low, patched: the CRLF note gave the v2 default as the reason; the effective value is the global setting, and v2 writes its own config files with native endings. Reworded the note.
- false: plan file only intent-to-add. The commit step stages it; nothing to fix in the change.
- deferred-ledger-audit, must-discharge-audit, ocr-delegate: no findings.
