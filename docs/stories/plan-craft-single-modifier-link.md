---
title: 'The link of a single modifier finds jewels with this modifier alone'
type: feature
ticket: ''
created: '2027-01-02'
status: built
baseline_revision: '3f8b7151cf7cd8cdbe343367cf2ceb4dbab1db6f'
route: oneshot
route_source: pinned
risk: low
review: quick
review_source: pinned
lenses_ran: [quick, deferred-ledger-audit, must-discharge-audit, impeccable-design-review, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/domain/game-mechanics.md
warnings: []
deferred: []
---

<intent-contract>

## Intent

**Traces:** E07-REQ-07, E07-REQ-10, INV-21

**Problem:** On the Craft tab, the chance of a single modifier is for a magic jewel with this modifier alone. Its trade link also finds jewels with a second modifier, which have another chance. The owner decided on 2027-01-02 that the link searches for jewels that have only this modifier.

**Approach:** The link of a single modifier also asks for one empty modifier slot: `{"id":"pseudo.pseudo_number_of_empty_affix_mods","value":{"min":1},"disabled":false}`, after the modifier in the same `and` group. The links of pairs do not change. The sentence on the page about a second modifier goes. The PRD, the architecture, the epic, `EXPERIENCE.md`, the game facts and `deferred-work.md` say the same as the page.

</intent-contract>

## Implementation Notes

- **Why oneshot:** one filter in one function, one sentence less, and the documents.
- **UX decision:** no new sentence. The link and the chance now agree, so nothing needs an explanation. The trade site shows "1 Empty Modifiers" on each jewel.
- **Facts:** the coordinator opened two links, signed in. GM-88 has the form, and the new GM-90 has the filter.
- **The owner's words** "does seem useful" stand in the notes of the epic as a first reaction. They accept no single word of the tab.
- **Count with the committed data** (one-off, each magic jewel that can exist): the filter stands in 53 of 53 Ruby, 76 of 76 Emerald and 60 of 60 Sapphire links of a single modifier. It stands in 0 of 696, 0 of 1427 and 0 of 883 links of a pair. Each link holds exactly the modifiers of its row.
- **Breaks:** no filter, the filter on pairs too, `min: 2`, and the filter before the modifier. A test failed on each, in `web` and in `test/trade-links`.

### Agent browser checks (after review)

Session `poe-934f9176d73e-rev1400`, 2027-01-02 00:58 local, `3f8b7151cf7cd8cdbe343367cf2ceb4dbab1db6f` with a dirty tree that holds this change. Production build, served by `vite preview`, 1400 px. The trade site was blocked, and no link was opened. Screenshots: `C:/Users/ilyal/AppData/Roaming/orca/chat-scratch/d8c1cbd1f2fcb72895dd0c72e7296aea/craft-tab/single-link/`.

| Check | Result |
|---|---|
| 1. `Single modifiers`, all rows | Pass. 76 Emerald and 53 Ruby links, each with one modifier and the filter. No sentence about a second modifier (`02-single-modifiers-1400.png`) |
| 2. `Pairs`, all rows, before and after the switch | Pass. 995 Emerald and 516 Ruby links, each with two modifiers and no filter (`01-pairs-1400.png`, `06-pairs-again-1400.png`) |
| 3. An Archetype, and an Archetype with a modifier | Pass (`03-singles-with-archetype-1400.png`, `04-singles-with-archetype-and-modifier-1400.png`) |
| 4. A choice without a row | Pass. State 55 (`05-singles-nothing-matches-1400.png`) |
| 5. Network | Pass. No request to the trade site |

Sapphire has no price, so the page shows no Sapphire row yet. The count above covers its links.

## Plan Change Log

## Review Triage Log

### 2027-01-02 — Review pass
- verdicts: 4 findings — high 0, medium 1, low 2, false 1, maybe-false 0
- findings:
  - `[medium]` `[patch]` (quick) `EXPERIENCE.md` loses a string and keeps revision 56 — true, by the convention of its memlog. Now revision 57, with a memlog entry and the test that reads the revision.
  - `[low]` `[reject]` (quick) The link promises one modifier for Sapphire too, and GM-90 does not cover Sapphire — true. The owner decided it for each link. GM-90 and the owner check in `deferred-work.md` name the gap, and no Sapphire row exists before its price pass.
  - `[false]` `[reject]` (quick) The diff rewrites an entry of `deferred-work.md` — the task asks to narrow this entry, because two of its links are now opened. No GitHub issue exists for it.
  - `[low]` `[patch]` (quick) The rule stands in full in the epic too — E07-REQ-10 and the epic note now cite the PRD.
  - The four other lenses reported nothing.

## Verification

**Commands:**
- `pnpm vitest run --project web packages/web/src/rare-jewels/craft` -- expected: all pass
- `pnpm vitest run --project root test/trade-links` -- expected: all pass
- a one-off count over the committed data, every row of the three types -- expected: each single modifier has the filter, no pair has it

**Agent browser checks:** built page, 1400 px, trade site blocked, no link opened.
1. `Single modifiers`: no sentence about a second modifier. Each `Search ↗` address of the list, after `show more`, has one modifier and the filter.
2. `Pairs`: each address has two modifiers and no such filter.
3. `Single modifiers` with an Archetype, with a modifier that gives rows, and with both: the lines above the list and the links stay right.
4. `Single modifiers` with a choice that gives no row: state 55, and no line between it and the introduction.
5. The network log holds no request to the trade site.

## Auto Run Result

Status: built

- **Change:** the link of a single modifier on the Craft tab finds only magic jewels with this modifier alone. The sentence about a second modifier is gone.
- **Files:** `magic-search-link.ts` (the filter), `Craft.tsx` and `craft-copy.ts` (the sentence), their tests, `test/trade-links/magic-search-body.test.ts` (both kinds of link against the sync body), and the PRD, the architecture, the epic, `EXPERIENCE.md`, the game facts and `deferred-work.md`.
- **Review:** 4 findings. 2 patched (1 medium, 1 low), 2 rejected with a reason in the log, none deferred.
- **Follow-up review:** not recommended.
- **Verification:** the commands above pass, and the browser list passes after the last fix.
- **Residual risk:** nobody has opened the link of a Sapphire or of a Ruby pair, and nobody has opened one without a login (`deferred-work.md`).
