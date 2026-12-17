---
title: 'Sync searches every listing currency and converts each listing with the rate file'
type: feature
ticket: ''
created: '2026-12-17'
status: built
baseline_revision: 'b4bb42c0409d569765397378cdb290e205401e52'
route: full
route_source: pinned
risk: medium
review: thorough
review_source: auto
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment, deferred-ledger-audit, must-discharge-audit, ocr-delegate]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md
  - docs/domain/game-mechanics.md
warnings: []
deferred:
  - summary: >-
      A priced pair in two non-divine currencies records only the first one's exchange observation.
    evidence: |-
      AD-16's one-observation rule predates the change; before it a pair held at most one non-divine currency. The rates are refreshed together, so their asOf agree today.
    location: >-
      packages/sync/src/pricing/price-entry.ts priceOf
    severity: medium
  - summary: >-
      web shows no unrated-listing-currency record, and EXPERIENCE.md's no-exchange-rate text names one currency.
    evidence: |-
      UX-owned; ledgered in docs/stories/deferred-work.md as a NOTE FOR UX.
    severity: medium
---

<intent-contract>

## Intent

**Problem:** In the PoE 2 1.0 league most listings ask chaos orbs. AD-16 sends the trade price option `exalted_divine` (GM-34), so every chaos listing is invisible: samples are thin, and a base listed only in chaos shows `no-listings`.

**Approach (owner decision, 2026-12-17):** The search sends no price option, the trade site's default, so a listing in any currency is returned. `sync` converts each fetched listing to divine with the rates of `data/currencies.json` (AD-20). **Revised by the owner on PR #289 (2026-12-17):** a listing in a currency with no current rate is not skipped. It counts as worth 0 divine and takes part in the cheapest-two choice like any other listing, and the sync report names each such currency with the number of listings counted as 0. The owner accepts the consequence: an entry with two or more unrated-currency listings prices at about 0 (the 0.0001 floor).

## Boundaries & Constraints

**Always:**
- The same requests as today: one search, one fetch of the first `FETCH_LIMIT` (10) result ids, no top-up. Pacing, the governor, POESESSID (AD-30) and the hold-off are unchanged.
- The search body has no `trade_filters` key (the price option was its only filter). The rest of the body is byte-identical.
- An unrated listing's divine value is 0. The price is the mean of the two cheapest listings by unrounded divine value (stable order, so ties keep result order), or the one listing's value, published at least at the 0.0001 floor (`roundPrice`). The exchange observation is the rate of the first of those two that is rated and not divine, else divine's rate.
- `sampleSize` counts every readable listing, rated or not.
- Unrated counts as 0 only while divine has a current rate, which means the rate file is for the active league. With no current divine rate, every rate is from another league (AD-19), and pricing everything at 0 would wipe the board after a league reset. In that case, an entry with readable listings stays `not-yet-synced` / `no-exchange-rate`. Zero readable listings → `no-listings`, as today.
- New sync-report record `unrated-listing-currency`: subject `currencyId` and `league` (the active league), observation `listingsCountedAsZero` (running total in the chunk, since a repeat record replaces the last; the field is renamed from `skippedListings`, never released). `SYNC_REPORT_SCHEMA_VERSION` 1.4.0 → 1.5.0.
- Owner docs: spine AD-16, AD-20 and the *Logging* convention, revision 60, memlog `[USER]` row; PRD FR-23's missing-rate bullet, revision 49, memlog row; `epics.md` lines that assert the old body, result-order pricing or the whole-entry `no-exchange-rate`; `game-mechanics.md` GM-64 (measured: the price option's default, `id: null`, is labelled "Exalted Orb Equivalent", and the option list) and GM-65 (owner, 2026-12-17: no price option returns listings in every currency). GM-34 and GM-35 stay.

**Never:**
- No change to `tools/currencies-refresh`, `data/currencies.json`, rate rounding, `resolveRates`, or the trade client.
- No hand-written, renamed or edited trade fixture. The captures were re-recorded by a human at 1e11c5a; use them as they are.
- No `openwiki/` edit. No claim about the trade site's cross-currency sort in `game-mechanics.md`.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E1 | Chaos listings | 5, 7, 9 chaos; chaos rate 0.0433 | priced `roundDivine((5+7)/2 × 0.0433)`; `sampleSize` 3; exchange observation chaos | none |
| E2 | Mixed, out of value order | result order: 1 divine, 20 chaos, 1 exalted (0.002012) | pair = exalted 0.002012 and chaos 0.866; divine not priced | none |
| E3 | Unrated among rated | 1 regal, 2 chaos, 3 chaos; chaos 0.0433 | pair = regal 0 and 2 chaos 0.0866 → 0.0433; `sampleSize` 3; exchange observation chaos; record regal `listingsCountedAsZero` 1 | none |
| E4 | Only unrated | 2 regal, 4 vaal | priced 0.0001; `sampleSize` 2; exchange observation divine; records regal 1, vaal 1 | none |
| E5 | No readable listing | fetch result empty or all null | `no-listings` | none |
| E6 | Rates of another league only | divine and exalted rates in `Standard` | `no-exchange-rate`; no price at 0 | none |
| E7 | Search body | any entry | no `trade_filters`; rest unchanged | none |

</intent-contract>

## Code Map

- `packages/sync/src/pricing/search-body.ts` -- remove `TRADE_FILTERS`, the `trade_filters` type member and its four uses.
- `packages/sync/src/pricing/search-body.frozen.snapshot.json` -- regenerate by deleting the substring `,"trade_filters":{"filters":{"price":{"option":"exalted_divine"}}}` from every value; nothing else may change.
- `packages/sync/src/pricing/search-body.test.ts`, `search-body.hybrid-and-summed.test.ts`, `search-body.test-support.ts` -- expectations that name `exalted_divine`.
- `packages/sync/src/pricing/price-entry.ts` `priceOf` / `priceEntry` -- skip, count, order, and return records on the `completed` result (`StepResult.records`; `step-loop.ts:51` already collects them).
- `packages/sync/src/pricing/price-entry.test.ts` (lines ~150-171 assert the old whole-entry rule), `price-entry.test-support.ts` (`listings`, `rate`, `setup`) -- E1-E6.
- `packages/sync/src/pricing/normalise.ts` `meanOfFirstTwo` -- unchanged; it takes values in the order given.
- `packages/contracts/src/sync-run-report.ts` -- record schema, union, type export, `RECORD_SUBJECTS`, version; `packages/contracts/src/index.ts` export; tests `index.test.ts`, `sync-run-report.test.ts`, `sync-run-report/is-same-record.test.ts`, `sync-run-report/record-kinds.test.ts`.
- Fixture-backed: `price-entry.fixtures.test.ts`, `fixture-port.test.ts`, `dry-run*.test.ts`, `pnpm test:data`. They key on the request digest and go red until a human re-records; record which ones in Implementation Notes.
- Docs: `ARCHITECTURE-SPINE.md` lines ~949-960, ~1037-1043, ~1049-1060 (AD-16), ~1468-1476 and the missing-rate sentence (AD-20), the *Logging* row; `.memlog.md`; `prd.md` FR-23; `prd/.memlog.md`; `docs/epics.md` ~810, ~830-844; `docs/domain/game-mechanics.md` *Trade site and pricing*.

## Tasks & Acceptance

**Execution:**
- [x] `packages/contracts/src/sync-run-report.ts` (+ index, tests) -- the record kind and version 1.5.0 -- the report must carry the skip count.
- [x] `packages/sync/src/pricing/search-body.ts` (+ tests, snapshot) -- no price option (E7).
- [x] `packages/sync/src/pricing/price-entry.ts` (+ tests) -- E1-E6.
- [x] Docs listed in the Code Map -- owner documents follow the decision.

**Acceptance Criteria:**
- WHEN `sync` builds any search, the body shall carry no `trade_filters` key.
- WHEN a fetched listing's currency has no current rate and divine has one, `sync` shall count the listing as 0 divine in the cheapest-two choice and in `sampleSize`, and the sync report shall carry an `unrated-listing-currency` record for that currency with the count.
- WHEN a fetch holds listings in several rated currencies, the price shall be the mean of the two lowest divine values among them.

## Implementation Notes

- Red until a human `pnpm fixtures:record`, because the six `fixtures/trade-search-*.json` captures key on the old body's digest: all 8 tests of `packages/sync/src/pricing/price-entry.fixtures.test.ts`, and `packages/sync/src/dry-run/repository-snapshot.test.ts` > "prices every non-pruned entry of the fixture workload from the recorded captures". `fixture-port.test.ts`, the other `dry-run*.test.ts` and `pnpm test:data` pass.
- After the re-record, `price-entry.fixtures.test.ts` may still need a human edit: it asserts `sampleSize === captured.length` and `state === 'priced'` (both false when a capture asks a currency its pinned rates lack), and its hand-worked price list is from the old exalted-only captures.
- The step's records reach the report through `step-loop.ts` and `carryRecords`; two steps that skip one currency in one chunk leave one record with the last step's count (`figures-and-carry-over.test.ts`).
- GM-64's option list and labels are read from the committed `data/catalogue/filters.json` (2026-12-13).
- `PriceObservation`'s `priceDivine` and `sampleSize` descriptions and the `run-chunk.ts` step-records comment follow the new rule.

## Plan Change Log

### 2026-12-17 — Owner revision on PR #289: an unrated listing counts as 0
- **Trigger:** owner decision. Do not skip a listing in a currency the rate file lacks (regal, alch, vaal, annul, aug, transmute, mirror, and so on). Count it as 0 divine.
- **Amended (intent, by the owner):** Approach, the price, `sampleSize`, the `no-exchange-rate` and record bullets, E3, E4, E6 and AC2. The record field is renamed `listingsCountedAsZero`.
- **Code to change:**
  - `price-entry.ts` `priceOf` gives an unrated listing value 0 when `rates.has('divine')`, and the exchange observation skips unrated listings.
  - `sync-run-report.ts` renames the field and its description.
  - `price-entry.test.ts` and `price-entry.unrated-and-floor.test.ts` cover E3, E4 and E6 and the chunk total.
  - `price-entry.fixtures.test.ts`: `sampleSize` counts all readable captures again. The worked list becomes `[0.0001, 0.001, 0.004, 0.4426, 1.2424, 1.4386]`. The 1 alch + 1 exalted capture is (0 + 0.002012)/2 → 0.001. The 1 regal + 1 regal capture is 0, floored to 0.0001. The other four are unchanged.
  - `figures-and-carry-over.test.ts` follows the field name.
- **Docs to change:**
  - AD-16 (the effect sentence about skipped listings becomes the at-about-0 consequence) and AD-20 (the missing-rate rule), with a spine memlog row (no new revision: rev 60 is unmerged).
  - FR-23 (PRD memlog row, no new revision: rev 49 is unmerged) and the `epics.md` lines.
  - The `deferred-work.md` NOTE FOR UX now says `no-exchange-rate` is left only for rates of another league.
- **Avoids:** a sample that hides cheap unrated listings and prices high.
- **KEEP:** the search body, the value sort, the 0.0001 floor, the chunk running total, and the re-recorded captures as they are.

### 2026-12-17 — Follow-up after the advisor's pre-report check
- **Trigger:** (1) a per-step `skippedListings` reads "1" after 200 entries skipped one currency each, which does not answer the owner's "log how many"; (2) `DivineAmountSchema` refuses a `priceDivine` of 0, and one listing in a currency rated below 0.00005 (greater-orb-of-transmutation has been 0.0000422) rounds to 0, which would make the whole dataset unwritable.
- **Amended:** the intent's record bullet now pins a chunk running total (owner's ask, not a new scope). `priceOf` floors a positive price at 0.0001 (`roundPrice`), as AD-20 already floors a rate; AD-20 states it. Tests in `price-entry.unrated-and-floor.test.ts`.
- **Avoids:** an understated report; an `unrecoverable-error` run over one cheap listing.
- **KEEP:** everything else in the reviewed diff.

## Review Triage Log

### 2026-12-17 — Review pass
- verdicts: 31 findings — high 0, medium 9, low 15, false 7, maybe-false 0
- findings:
  - blind-hunter
    - `[medium]` `defer` A pair of two non-divine currencies records only one exchange observation — AD-16's existing one-observation rule, now reachable more often; rates are refreshed together so their `asOf` agree today. Deferred.
    - `[medium]` `patch` Skipped cheap currencies bias the price upward and no doc says so — AD-16 effect sentence added; rate seeding reported to the owner.
    - `[low]` `reject` `skippedListings` is the last step's count, not a chunk total — the plan pins per-step; the schema description now says so. A total needs summing logic across carry-over.
    - `[low]` `reject` A record has no timestamp, so a stale one looks current — same as every existing record kind (`currency-rate-fallback`); acknowledgement is the existing mechanism.
    - `[low]` `patch` `league` description says "converted with" — reworded.
    - `[false]` `reject` `priceDivine` description wrong for one listing — it says "or the one listing's value".
    - `[medium]` `defer` Player cannot see the record in web; EXPERIENCE.md `no-exchange-rate` text — UX-owned; ledgered as [NOTE FOR UX].
    - `[medium]` `patch` Re-record follow-up not ledgered — deferred-work.md entries added.
    - `[low]` `patch` Spine still says "Four further effects" — count fixed.
    - `[low]` `patch` GM-35 narrowed inside AD-16 and the code comment calls the order "unmeasured (GM-35)" — both now cite GM-35 as is.
    - `[medium]` `patch` No test skips one currency twice — test added.
    - `[low]` `reject` No test prices two non-divine currencies — the mean of two values is covered by E2; the observation choice is the deferred item above.
    - `[low]` `reject` Carry-over test could build a record with count 0 — a test-local helper; the schema refuses 0 in production.
    - `[low]` `reject` E6 points the player at "add a rate" when the cause is a league mismatch — the `league-mismatch` record and the rate's own league already name it.
    - `[false]` `reject` Plan Code Map/frontmatter mismatches — names no defect in the code.
  - edge-case-hunter
    - `[false]` `reject` All ten ids unrated overwrites a priced entry — intended (`no-exchange-rate` per the intent); before the change a single unrated listing did the same.
    - `[false]` `reject` Divine skipped when the league has no divine rate — then every rate is from another league (AD-19); E6 is the intended outcome.
    - `[low]` `reject` Per-step count understates the chunk — duplicate of the blind-hunter row above.
    - `[low]` `patch` `meanOfFirstTwo` comment stale — reworded.
  - verification-gap
    - `[medium]` `patch` Exchange-observation test no longer exercises `find` — input changed so divine is the cheaper listing.
    - `[medium]` `patch` No multi-skip count test — same patch as above.
    - `[medium]` `patch` Fixture test pins the old `sampleSize` rule — filtered to rated currencies; price list waits for the re-record (ledgered).
    - `[low]` `patch` `meanOfFirstTwo` comment — same patch.
    - `[low]` `patch` Fixture test comment — reworded.
  - intent-alignment (descriptive)
    - `[low]` `defer` The live outcome (chaos bases priced) is not exercised until the re-record — ledgered.
    - `[low]` `reject` Rate coverage excludes regal/alch/vaal/annul/aug/transmute — the intent forbids touching `data/currencies.json`; reported to the owner.
    - `[false]` `reject` R3/R4/R5 reading divergences — the diff follows the pinned reading.
  - deferred-ledger-audit
    - `[medium]` `patch` Re-record entry missing from deferred-work.md — added.
    - `[low]` `patch` Fixture test follow-up missing — folded into the same entry.
  - must-discharge-audit: zero findings (no epic).
  - ocr-delegate
    - `[false]` `reject` Same-subject records merge — by design (`isSameRecord`), documented in the description.
    - `[false]` `reject` `toSorted` needs ES2023 — typecheck and the Node in use pass.

### 2026-12-17 — Review pass 2 (owner revision: unrated counts as 0)
- verdicts: 24 findings — high 0, medium 10, low 8, false 6, maybe-false 0
- findings:
  - blind-hunter
    - `[low]` `patch` Plan cites f581a1c for the re-record; it is 1e11c5a — citations fixed.
    - `[medium]` `patch` The guard tests divine, but FR-23/AD-20 say "no rate current" — wording aligned to "divine has no current rate"; the live file always carries divine.
    - `[medium]` `defer` A currency `resolveRates` skips now counts as 0 — needs a non-positive rate with no last good rate, so only on a currency's first appearance; ledgered.
    - `[medium]` `defer` `sampleSize` counts 0-valued listings, so the trust rule can call a near-0 price well sampled — the owner asked that they count like any listing; ledgered.
    - `[low]` `reject` No record when divine has no current rate — the published rates carry their own league (AD-19), which names the cause.
    - `[medium]` `patch` Dropped cross-league single-currency test — re-added (case b).
    - `[medium]` `patch` No test for a single unrated listing or an unrated+divine pair — added (cases c, d).
    - `[low]` `patch` AD-16 omits the one-listing case; over-long lines — fixed.
    - `[low]` `reject` An all-unrated pair records divine's asOf — the floor price carries the rate set it was priced under; AD-10 ages it with that set.
    - `[medium]` `patch` Rate seeding unowned — ledgered.
    - `[false]` `reject` Plan status fields disagree — Finalize writes both.
    - `[low]` `reject` Memlog rows restate AD-20 — a memlog records the decision, as earlier rows do.
  - edge-case-hunter
    - `[medium]` `patch` Divine-missing with current non-divine rates — same root as the guard-wording row.
    - `[low]` `reject` No record in that case — duplicate.
    - `[false]` `reject` Fixture `sampleSize` filter ignores unreadable captures — the re-recorded captures hold none, and the test asserts against them.
    - `[medium]` `patch` Deleted cross-league test — duplicate of case b.
    - `[low]` `patch` One-listing doc claim — duplicate, fixed.
    - `[false]` `reject` "Every rate is another league's" claim — true of a file `currencies:refresh` writes (divine always present); the wording now names divine.
  - verification-gap
    - `[medium]` `patch` No test pins `no-listings` over the divine guard — added (case a).
    - `[false]` `reject` Plan status line — as above.
  - intent-alignment (descriptive): the divine guard narrows the owner's literal words; kept and stated in the PR (it keeps a league reset from pricing the board at 0).
  - deferred-ledger-audit
    - `[medium]` `patch` Exchange-observation deferral unledgered — added.
    - `[low]` `patch` Rate seeding unledgered — added (same patch).
  - must-discharge-audit: zero findings (no epic).
  - ocr-delegate
    - `[false]` `reject` Strict-schema rename breaks stored reports — 1.5.0 is unreleased; no report carries `skippedListings`.
    - `[false]` `reject` Name the bare 0; compute `rate === undefined` once — style only.

## Design Notes

Why order by divine value: with any currency, a result set can span up to a dozen currencies, and the trade site's ordering across them is unmeasured (GM-35 is the owner's reading under `exalted_divine`). Ordering the ten fetched listings is right under either reading and costs no request. It replaces AD-16's accepted "does not re-sort" effect.

Why a record and not a figure: the player acts on it (add the currency to `data/currencies.json`), and a record survives until acknowledged (Consistency Conventions, *Logging*).

Agent browser checks: not required. `web` renders no generic report record (`problem-summary.ts` reads only `pinned-starvation`), and `dataset.json`'s shape does not change, so no page can change.

## Verification

**Commands:**
- `pnpm vitest run packages/sync/src/pricing packages/contracts/src` -- expected: pass, except the fixture-backed `price-entry.fixtures.test.ts` cases named in Implementation Notes.
- `pnpm check` -- expected: pass except the fixture-digest failures awaiting a human `pnpm fixtures:record`.

## Auto Run Result

Status: built

- **Change:** the trade search sends no price option (no `trade_filters`), so listings in every currency come back. Each fetched listing converts to divine with `data/currencies.json`. A listing in an unrated currency counts as 0 divine in the cheapest-two choice and in `sampleSize` (owner revision on PR #289), and the report records `unrated-listing-currency` per currency with `listingsCountedAsZero` (sync-report 1.5.0). With no current divine rate (rates of another league only), an entry with readable listings stays `no-exchange-rate`. The listings are ordered by divine value before the two cheapest are averaged. Requests, pacing and auth are unchanged.
- **Files:** `search-body.ts` (+ tests, frozen snapshot), `price-entry.ts` (+ tests, fixture test), `normalise.ts` (comment), `sync-run-report.ts` (+ index, tests), `price-observation.ts` and `run-chunk.ts` (descriptions), the run-chunk carry-over test; spine rev 60 + memlog, PRD rev 49 + memlog, `epics.md`, `game-mechanics.md` GM-64/65, `deferred-work.md`.
- **Review:** 31 findings; 13 patch rows applied (tests for the exchange observation and multi-skip count, comments, the spine effects paragraph and GM-35 citation, schema descriptions, the fixture test's sampleSize filter, since reverted by the owner revision, ledger entries); 3 deferred (two above, the live-capture measurement in the ledger); the rest rejected with reasons in the triage log.
- **Follow-up review recommended:** false (no high patched; medium patches were test and doc gaps, now verified).
- **Review pass 2 (owner revision):** 24 findings; patches: four tests (no-listings under the divine guard, a cross-league rate, one unrated listing, unrated+divine pair), the guard wording in FR-23/AD-20/epics, AD-16's one-listing case, plan citations, four ledger entries; deferred to the ledger: rate seeding, two exchange observations, a resolveRates-skipped currency counted as 0, the trust rule on near-0 prices; the rest rejected in the triage log. Follow-up review: false.
- **Verification:** after the owner revision, `pnpm check` passes all 8 stages against the re-recorded captures (1e11c5a), `price-entry.fixtures.test.ts` included.
- **Follow-up:** chunk running total for `skippedListings`; price floor at 0.0001 (Plan Change Log). Min-price, sanity or outlier logic: none exists in `core` or `sync` (grep for min price, outlier, sanity, exalted), so nothing else assumed exalted/divine.
- **Owner revision (PR #289):** implemented in `price-entry.ts`, `sync-run-report.ts` (field rename), `price-observation.ts` descriptions, the tests (E3, E4, E6, chunk total; the fixture test's `sampleSize` counts every readable capture and its worked list is `[0.0001, 0.001, 0.004, 0.4426, 1.2424, 1.4386]`), AD-16, AD-20, FR-23, `epics.md`, both memlogs and the NOTE FOR UX.
- **Residual risks:** the trade site's order across currencies under the default option is unmeasured; currencies without a rate (regal, alch, vaal, annul, aug, transmute, mirror, greater/perfect chaos/exalted/regal) price at 0 until the owner adds them to `data/currencies.json`, so an entry with two such listings shows about 0.
