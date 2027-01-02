---
title: 'The sync age is the age of the newest price'
type: bugfix
ticket: ''
created: '2027-01-02'
status: in-review
baseline_revision: '236284402b2150f8a10af535fea77cb12037e878'
route: oneshot
route_source: auto
risk: low
review: 'quick'
review_source: 'auto'
lenses_ran: [quick, deferred-ledger-audit, must-discharge-audit, impeccable-design-review, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md
warnings: []
deferred: []
---

<intent-contract>

## Intent

**Problem:** The page takes the sync age from the start of a run when the run has no finish time. A sync that stops before its first price therefore looks fresh, in both modes.

**Approach:** The sync age is the age of the newest `observedAt` in the dataset of the mode on screen. The sync report only decides if there was a sync. This holds for the sync button and `Last synced` in Crafting Bases, and for the header of Rare Jewels. A report beside a dataset without any price gives the existing text for an unknown sync time. No new words.

</intent-contract>

## Implementation Notes

- **Why oneshot:** one function gets a second input, and its three callers pass it on.

- **The text of today does not change** (committed data, 2027-01-02). Crafting Bases: run finished 2026-12-31T16:46:27Z, newest price 16:46:25Z. Rare Jewels: run finished 2027-01-02T10:58:36Z, newest price 10:58:35Z. Crafting Bases is frozen and shows its real age of almost two days. With the data of `a6489dad` the run started 2026-12-10T23:00:15Z and never finished; the newest price is from 2026-12-07T22:01:46Z, so the page shows 3 days.
- **A report beside a dataset without any price** reads `Not synced yet`, and `Last synced unknown`. The time of the run would again look fresh.
- **Prices of an earlier league count.** After a league change the age is that of the old prices on screen, until the first price of the new league.
- **Breaks:** the old rule, the first price, the last price, the oldest price, and no check of the report. A test failed on each.
- **Ledger:** the entry about the `league-mismatch` record gives way to a new one. The record is carried forward, so a line that reads only the record is a false alarm today.
- **UX:** EXPERIENCE.md revision 58, *An age names its clock*, was committed before the build.

## Plan Change Log

## Review Triage Log

### 2027-01-02 — Review pass
- verdicts: 2 findings — high 0, medium 1, low 1, false 0, maybe-false 0
- findings:
  - `[medium]` `[patch]` (quick) The new ledger entry names a condition that still gives a false alarm — true: `carryRecords` drops no record, and any failure leaves `runFinishedAt` out. The entry now also asks for the league of `data/config.json`, and names the case that remains.
  - `[low]` `[patch]` (quick) The new sentence in `EXPERIENCE.md` stands apart from the rule that an age names its clock, and seems to contradict it — true. It now stands in that rule and names the clock of `Synced` and `Last synced`.
  - The four other lenses reported nothing.

## Verification

**Commands:**
- `pnpm vitest run --project web packages/web/src/frame packages/web/src/App/sync-report.test.tsx packages/web/src/rare-jewels/rare-jewels.test.tsx` -- expected: all pass
- `pnpm check` -- expected: pass, once before the push

**Agent browser checks:**
1. Crafting Bases with the committed data: the button shows the compact age of the newest price in `data/dataset.json`, and `Last synced` in the sync report shows the same age in words.
2. Rare Jewels with the committed data: the header shows the age of the newest price in `data/rare-jewels/dataset.json`.
3. Both modes with an aborted report from a minute ago, and the committed prices: the age stays that of the prices.
4. Crafting Bases without `sync-report.json`: `Not synced yet`.
5. Both modes: no console error.
