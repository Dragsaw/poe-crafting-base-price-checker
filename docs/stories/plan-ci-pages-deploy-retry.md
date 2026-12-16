---
title: 'Split the Pages workflow into build and deploy jobs and retry the deploy once'
type: bugfix
ticket: ''
created: '2026-12-16'
status: built
baseline_revision: '20dfd3eec1b2b3558d53106a7be1db3a807fbf10'
route: oneshot
route_source: pinned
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
      The build job inherits the workflow-level `pages: write` and `id-token: write` permissions although only the deploy job needs them.
    evidence: |-
      deploy.yml sets both at workflow level; `build` runs `pnpm install`, `pnpm check` and `pnpm build` (third-party package code) and never calls deploy-pages. Pre-existing: the old single job held the same permissions. The intent keeps permissions as they are; the split now makes per-job scoping possible.
    location: >-
      .github/workflows/deploy.yml:21
    severity: medium
---

<intent-contract>

## Intent

**Problem:** `.github/workflows/deploy.yml` runs checks, build, `upload-pages-artifact` and `deploy-pages` in one `deploy` job. In runs 49878831538 and 49780938478 (2026-12-16) and one run on 2026-12-14 19:41 UTC, the upload succeeded (the run keeps a 1.7 MB `github-pages` artifact), but `deploy-pages` failed with "Fetching artifact metadata failed" and "No artifacts named github-pages were found for this workflow run". About 3 of the last 16 runs failed this way. The site then stays stale until the next 4-hourly data push. A manual re-run fixed it. The logs show `deploy-pages` listed the run's artifacts about 0.2 s after the upload finalized, found 0, did not retry, and failed before it created a deployment: a read-after-write race, so a later attempt finds the artifact.

**Approach:** Use GitHub's standard Pages layout: a `build` job (checkout, setup, `pnpm check`, `pnpm build`, `configure-pages`, `upload-pages-artifact`) and a `deploy` job (`needs: build`, environment `github-pages`, `deploy-pages`). In `deploy`, the first `deploy-pages` step has `continue-on-error: true`. When its outcome is `failure`, the job waits 60 s and runs `deploy-pages` a second time. The job fails only when the second attempt fails. The environment URL takes the `page_url` of whichever attempt succeeded. `deploy-pages` moves to `@v5` (Node 24, polling backoff), the version GitHub's starter Pages workflow (`actions/starter-workflows` `pages/static.yml`) pairs with `upload-pages-artifact@v3` and `configure-pages@v5`, so those two stay. Triggers, permissions, the `pages` concurrency group and the pre-build checks stay as they are. Other actions keep their versions.

</intent-contract>

## Implementation Notes

Oneshot route: one workflow file, no product code, no runtime behavior of the site changes. The change is outside the agent-browser trigger paths, so no agent browser list is needed.

- Files: `.github/workflows/deploy.yml` (split into `build` and `deploy`, retry steps, `deploy-pages@v5`).
- Evidence for the retry design: in both failed runs of 2026-12-16 the listing ran about 0.2 s after the upload finalized and failed before a deployment was created.
- actionlint 1.7.12 (release binary) reports no findings; `pnpm check` passes (8/8).

## Plan Change Log

## Review Triage Log

### 2026-12-16 — Review pass
- verdicts: 3 findings — high 0, medium 1, low 2, false 0, maybe-false 0
- findings:
  - `[low]` `[patch]` Environment URL `||` picks the first attempt's `page_url` even when that attempt failed after creating a deployment (deploy-pages sets the output before `check()`) — patched: the URL now takes the first attempt's output only when its `outcome` is `success`.
  - `[medium]` `[defer]` The `build` job inherits `pages: write` and `id-token: write` — pre-existing (the old single job held them too) and the intent keeps permissions unchanged; recorded in `deferred`.
  - `[low]` `[reject]` No `timeout-minutes` on either job — pre-existing; deploy-pages has its own 600 s timeout and the added sleep is 60 s, so a hang is unlikely, and the fix adds new guard configuration.

## Verification

**Commands:**
- `actionlint .github/workflows/deploy.yml` (run with `go run github.com/rhysd/actionlint/cmd/actionlint@latest` or the release binary when not installed) -- expected: no findings
- `pnpm check` -- expected: pass (the workflow file is not linted by it, so this only confirms nothing else broke)

**Manual checks (if no CLI):**
- Pages deploys only from `master`: environment `github-pages` has a custom deployment branch policy whose only entry is `master` (checked with `gh api .../environments/github-pages/deployment-branch-policies`), so the PR branch cannot run the deploy. After merge, the first push to `master` runs the new layout; the run shows a `build` job then a `deploy` job, and a transient metadata failure shows a failed first attempt followed by a successful retry with the job green.

## Auto Run Result

Status: built

- Summary: `deploy.yml` now has a `build` job (checks, build, configure-pages, upload-pages-artifact) and a `deploy` job (`needs: build`, environment `github-pages`) that runs `deploy-pages@v5`, waits 60 s and runs it once more when the first attempt fails.
- Files changed: `.github/workflows/deploy.yml` (job split and retry); this plan.
- Review: 1 patch (low), 1 deferred (medium, per-job permissions), 1 rejected (low, job timeouts, see triage log). Lenses: quick, deferred-ledger-audit (0), must-discharge-audit (0), ocr-delegate.
- Follow-up review recommendation: false (patched: 0 high, 0 medium, 1 low).
- Verification: actionlint 1.7.12 on all workflows, no findings; `pnpm check` 8 passed. The deploy cannot run from a PR branch: environment `github-pages` allows only `master`.
- Residual risk: the retry path runs only after a real transient failure on `master`; it is checked by lint and by reading the deploy-pages v5 source, not by a run.
