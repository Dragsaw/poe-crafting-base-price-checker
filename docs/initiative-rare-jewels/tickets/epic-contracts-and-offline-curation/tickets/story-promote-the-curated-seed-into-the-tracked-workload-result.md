---
title: 'Promote the curated seed into the tracked workload'
type: feature
ticket: '3'
created: '2026-12-31'
status: built
baseline_revision: '19cfa0ff42cd986a0d8b4e68d8e1e1d1d9e6fbed'
route: oneshot
route_source: auto
risk: medium
review: quick
review_source: auto
lenses_ran: [quick, deferred-ledger-audit, must-discharge-audit, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/domain/game-mechanics.md
  - docs/initiative-rare-jewels/seed/README.md
  - docs/initiative-rare-jewels/seed/curated-jewel-pools-final.json
  - packages/web/src/list/tracked.data.test.ts
  - vitest.config.ts
  - test/directory-structure.test.ts
warnings: []
deferred: []
---

<intent-contract>

## Intent

**Traces:** E02-REQ-09, E02-REQ-10, OKR-1, OKR-2, INV-1, INV-2, INV-3, INV-4, INV-15, INV-19

**Problem:** The approved seed is evidence in `docs/`. The sync and the page need it as a list in the format of AD-47.

**Approach:** Convert the seed one time, without a decision or an AI call, into `data/rare-jewels/tracked.json`. Add one data test for the rules that stay true after a later curation. Prove that the list does not reach the published page.

</intent-contract>

## Implementation Notes

Route `oneshot`: the hand-written code is one small test. The list is generated.

- **Conversion:** a throwaway Node script, not committed, as the story asks. It refused a seed whose SHA-256 is not the one in the seed `README.md`. It mapped the fields as the story states, sorted by canonical key, parsed the result with `RareJewelTrackedFileSchema` and wrote it with `serialiseList` of the curation tool. No AI call, no run of `pnpm jewels:curate`, no read of `.env`.
- **Data test:** `packages/sync/src/rare-jewels/tracked.data.test.ts` holds the four lasting rules and no exact count. It imports only `@poe/contracts` and `@poe/core`, because of the AI fence.

### Evidence of the one-time comparison

A second pass of the script read the written file again and built each key without the repository's key function.

| Check | Result |
| --- | --- |
| Seed SHA-256 | `e9f9b181…a172`, equal to the README |
| Equal to the seed on key, tags, status, split and reason | 3,892 entries |
| Active | 2,982: 858 Ruby, 1,162 Emerald, 962 Sapphire; 1,629 `2P+1S`, 1,353 `1P+2S` |
| Pruned | 910, each with a reason: 645, 147 and 118, as in the README |
| Archetypes equal `tools/jewels-curate/pools.json` | 25 |
| Candidate step of story 2.2 on those pools | The same keys, tags and order, 3,892 |
| `2P+2S` sets with four active triples | 3,628, of which 3,627 inside one archetype |
| `pnpm rare-jewels:check` | Exit 0, 0 violations, 48 unvalidated, all `partial-pool` on Sapphire |
| File | 1,362,776 bytes, 31,246 with gzip, SHA-256 `a5676b39…069e` |

### Page and deploy

- `pnpm build` prints `rare-jewels/tracked.json` in the removed files. `packages/web/dist/rare-jewels` does not exist after the build. The seven published artifacts are the same as before.
- The new data test takes about 0.25 s of test time. `pnpm test:budget` does not select it.
- **A later weights update:** temporary changes of `data/weights.json`, each restored after its run.
  - Two Ruby modifiers in one mod group: the test fails. The message names both files, says that the page does not deploy, gives `pnpm rare-jewels:check`, and lists each triple with its check and stats.
  - An unknown major version: the test fails with the file, the version found and the version expected.
  - A file that is not valid JSON: the test fails with the name of the file.
  - No Weights File: the test passes, because nothing can be judged (AD-47).
  - A stat that leaves a `partial` pool makes its triples unvalidated and does not block, as the 48 triples of GM-70 show.

## Plan Change Log

## Review Triage Log

### 2026-12-31 — Review pass
- verdicts: 5 findings — high 0, medium 0, low 5, false 0, maybe-false 0
- findings:
  - quick
    - `[low]` `[patch]` A file that is not valid JSON fails without its name — true. The test now names the file and says that the page does not deploy.
    - `[low]` `[patch]` Two of the three failure types do not say that the deploy is blocked, and the comment promises a way out — each message says it now, and the comment promises only the file name.
    - `[low]` `[patch]` The refusal message hides issues without a count — it now ends with `and N more`. The legality message does too.
    - `[low]` `[reject]` The record holds no conversion command — the story puts the command in the commit message, and it is there.
  - deferred-ledger-audit, must-discharge-audit: zero findings.
  - ocr-delegate
    - `[low]` `[patch]` A file that is not valid JSON fails without its name — as above.

## Verification

**Commands:**
- `pnpm rare-jewels:check` -- expected: exit 0, 2,982 active, 0 violations, 48 unvalidated with `partial-pool`
- `pnpm test:data` -- expected: all pass
- `pnpm check` -- expected: exit 0
- `pnpm build` -- expected: the prune step removes `rare-jewels/tracked.json`
- `git status --short data docs/initiative-rare-jewels/seed tools` -- expected: only `data/rare-jewels/`

No agent browser list: the page cannot change. The build prunes the list, no code in `packages/web/src` reads it, and no root data file changes.

## Auto Run Result

Status: built

- **Summary:** the approved seed is now `data/rare-jewels/tracked.json`, with all 3,892 entries and no changed decision. One data test guards the rules that stay true.
- **Files changed:**
  - `data/rare-jewels/tracked.json`: the list
  - `packages/sync/src/rare-jewels/tracked.data.test.ts`: the lasting data test
  - this record
- **Review:** 5 findings from four lenses, all low. 4 were patched as 3 fixes. 1 was rejected with its reason in the triage log. Nothing was deferred.
- **Follow-up review:** false.
- **Verification:** `pnpm check` 8 of 8 passed after the last fix. `pnpm rare-jewels:check` exits 0 with 0 violations and 48 unvalidated. After `pnpm build` the list is not in `packages/web/dist`. Each failure message of the data test was seen with a temporary edit, and the files were restored: the list has the SHA-256 of the table above. The root data files, the seed and `tools/` are unchanged.
- **Residual risks:**
  - A weights update that makes an active triple illegal stops the deploy of the whole page, Crafting Bases included, until the list or the Weights File is corrected. E02-REQ-10 asks for this check, and `deploy.yml` runs `pnpm check` before the build.
  - The 48 triples of GM-70 stay active under PA-2, which is a working default. The owner has not decided it.
- **Story acceptance:** skipped. `sprint-status.yaml` has no key for this initiative, and its `2-3-` key belongs to an older story.
