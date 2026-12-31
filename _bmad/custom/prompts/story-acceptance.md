# Story acceptance

1. **The story key.** A run builds a story when its intent names `Story N.M`, or its plan file name starts with `plan-N-M-`. The story key is the key of `development_status` in `docs/stories/sprint-status.yaml` that starts with `N-M-`. A run with no such story, or with no such key, has no story key: skip acceptance. A ticket under `docs/initiative-*/` never has a story key. Its number can match the key of an older story, for example `1-4-`.
2. **What accepting does.** Set `development_status[<story key>]` to `done` and update `last_updated`. Preserve comments and structure. A story that is built but not accepted is set to `review` in the same way.
3. **The epic key.** The story key starts with its epic number N (`N-<n>-…`). When every key of `development_status` that starts with `N-` now reads `done`, set `epic-N` to `done` in the same edit. Do not change `epic-N-retrospective`. Never set an epic key back from `done`.
4. **The commit.** Commit only `docs/stories/sprint-status.yaml`, with the message `docs(stories): accept <story key>` (or `docs(stories): <story key> to review`). When rule 3 closed the epic, add a body line `Closes epic-N.`
5. **Who accepts.** bmad-build asks the human. bmad-build-auto accepts on its own when its run ends `done` (AGENT-WORKFLOW.md, *Story acceptance*).
