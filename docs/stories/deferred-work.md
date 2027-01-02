# Deferred work

Each entry names work carved out of a spec. Append new entries. Do not rewrite other entries. Remove an entry in the last commit of the branch that lands its work, or in a commit that names the decision to cancel it. `pnpm deferred:issues` opens one GitHub issue for each entry, and the `deferred-work-sweep` skill keeps its run state in that issue, not here. An entry can carry a `retry_when:` line as a precondition: the sweep skips the entry until the condition is true. A `retry_when` is absent or one of the three forms that the sweep can test, never a future planning event (epic 4 retro L2). `tools/deferred-issues/ledger-rules.test.ts` checks each entry.

<!--
    Entry format, read by `pnpm deferred:issues` and `deferred-work-sweep` (tools/deferred-issues/ledger.ts).
    The parser does not skip HTML comments. Every line in here is indented, so none counts as an entry.
    A real entry sits at column 0 under a heading, with a blank line after it, like this (indent removed):

    ## Deferred from: <where it came from> (YYYY-MM-DD)

    - source_spec: `docs/stories/spec-example.md`
      summary: One line, or wrapped lines, saying what work is owed. The issue title is this text cut to 70 characters.
      evidence: Where to look and why it is true: file paths, line numbers, the review finding.
      retry_when: Optional. Story 3.7 is done in sprint-status.yaml

    Rules:
    - The bullet starts with `- source_spec:` at column 0. Every other field is indented by exactly two spaces.
    - `source_spec`, `summary` and `evidence` are required. An entry missing one of them is a note and is skipped.
    - `retry_when` is optional. When present, it is one of the forms the sweep can check: `Story <n.n> is done in
      sprint-status.yaml` (a story that sprint-status.yaml lists), `master has moved past <sha>`, or
      `never — needs a human`. Never tie an entry to a future planning event (epic 4 retro L2).
      Never name a ticket of `docs/initiative-*/` in the first form: its number can match an older story there.
    - A field may wrap onto lines indented by two or more spaces. A blank line, a heading or a new bullet ends the entry.
    - Do not write an id. The id is `dw-` plus a hash of source_spec and summary, so editing either field
      makes a new entry and a new issue.
-->

## Deferred from: trade-405 investigation (2026-12-06)

- source_spec: `docs/reviews/investigations/trade-405-2026-12-06/trade-405-2026-12-06.md`
  summary: Decide whether a non-429 4xx search on one entry should defer only that entry with notBefore and
    let the chunk go on, instead of aborting the whole chunk under AD-9.
  evidence: AD-9 reads a non-429 4xx as a malformed request that will fail every entry. Seven 405s from
    2026-11-06 to 2026-11-30 were entry-specific and transient, because the same search bodies were priced on
    2026-12-04. Each 405 aborted its chunk, so the other entries of that chunk missed the run. The abort is in
    packages/sync/src/chunk/run-chunk/failure-path.ts (publishOnFailure, failRun). The change needs an AD-9
    decision first.
  retry_when: never — needs a human

## Deferred from: Augment advisor story 1.1 review (2026-12-06)

- source_spec: `docs/initiative-augment-advisor/tickets/epic-settings-line/tickets/story-the-saved-pick-up-filter-opens-with-its-settings-line-plan.md`
  summary: [NOTE FOR ARCHITECT] Retarget the advisor spine's Contract index path of the Settings Line codec to
    packages/contracts/src/settings-line/settings-line.ts, and restate its brownfield fact on the serialiser's
    allowed lines, which now admit the Settings Line as line 1.
  evidence: The spine's Contract index (arch-spine-augment-advisor.md, Contract index) and story 1.1's
    E01-REQ-01 name packages/contracts/src/settings-line.ts. test/directory-structure.test.ts caps
    packages/contracts/src at 44 TypeScript files, and the cap may only go down, so the codec sits in a
    subfolder. The spine's "Brownfield facts ratified from the code" paragraph still says the serialiser test
    admits only Show, Import, blank lines and indented conditions; disallowedLines in
    packages/web/src/pick-up-filter/filter-text.test.ts now also admits the Settings Line, first (AD-31 rev 59).
  retry_when: never — needs a human

- source_spec: `docs/initiative-augment-advisor/tickets/epic-settings-line/tickets/story-the-saved-pick-up-filter-opens-with-its-settings-line-plan.md`
  summary: [NOTE FOR UX] Restate EXPERIENCE.md state 47: with a Craft Recipe active and no qualifying base, the
    generated file holds the Settings Line and the Import line, not the Import line alone.
  evidence: EXPERIENCE.md state 47 says "The file holds only the Import line." Since story 1.1, filterText
    (packages/web/src/pick-up-filter/filter-text.ts) writes the Settings Line first whenever a recipe is active
    (price checker AD-31 rev 59, Augment advisor AD-37, INV-13), and filter-text.test.ts "AC 4" pins the
    two-line file. The Copy Deck's player-facing "Nothing qualifies" line can likely stay: the game ignores the
    comment line (GM-43).
  retry_when: never — needs a human

## Deferred from: Augment advisor story 2.3 review (2026-12-06)

- source_spec: `docs/initiative-augment-advisor/tickets/epic-sell-or-vendor/tickets/story-one-counts-predicate-and-one-stat-filter-evaluator-live-in-core-plan.md`
  summary: Decide whether the Advisor's sell rule applies category condition filters (today only map.tablet),
    and if so move conditionFiltersOf, and the part of filtersOf it needs, from sync into core beside
    statFiltersOf and areStatFiltersSatisfied.
  evidence: Story 2.3 moved statFiltersOf to packages/core/src/stat-filters/stat-filters.ts and added the
    rolled-value evaluator; conditionFiltersOf and filtersOf stay in packages/sync/src/pricing. A map.tablet
    search body carries pseudo.pseudo_number_of_uses_remaining min 10, which the core evaluator does not check.
    The advisor spine lists category condition filters under Explicitly deferred decisions (owner E02).
  retry_when: never — needs a human

## Deferred from: advisor story 2.1 review (2026-12-06)

- source_spec: `docs/initiative-augment-advisor/tickets/epic-sell-or-vendor/tickets/story-a-tap-copies-the-hovered-item-once-and-shows-an-empty-badge-in-time-plan.md`
  summary: Check that the Advisor's Ctrl flag cannot stick after a lost key-up, which would send a stray Alt+C on a
    plain A in the game (INV-2).
  evidence: packages/advisor/src/shell/tap-edge.ts tracks Ctrl from hook events only, and a key-up on the secure
    desktop (Win+L, UAC) never reaches the hook. Resolved in code: tap-handler.ts checks Ctrl in the OS key state
    (GetAsyncKeyState, modifier-state-win32.ts) right before the send, so a stuck flag sends no Alt+C and the log
    line says copySkipped ctrl-released (AD-34 Send-time check). Still to confirm in the owner's live gate: hold
    Ctrl, press Win+L, unlock, press A alone in the game; expect a "no item" Badge, no copy, and copySkipped
    ctrl-released in the log. Remove this entry once the owner confirms it.
  retry_when: never — needs a human

- source_spec: `docs/initiative-augment-advisor/tickets/epic-sell-or-vendor/tickets/story-a-tap-copies-the-hovered-item-once-and-shows-an-empty-badge-in-time-plan.md`
  summary: Record the game's process image name in docs/domain/game-mechanics.md once the owner's skeleton gate
    confirms it, and cite it from AD-34.
  evidence: AD-34 and packages/advisor/src/shell/game-window.ts match the pattern ^pathofexile[\w-]*\.exe$,
    which no run against the live game has confirmed yet.
  retry_when: never — needs a human

- source_spec: `docs/initiative-augment-advisor/tickets/epic-sell-or-vendor/tickets/story-a-tap-copies-the-hovered-item-once-and-shows-an-empty-badge-in-time-plan.md`
  summary: Check whether the Advisor's 1 ms clipboard poll fires on coarse Windows timer steps and inflates the
    logged copy latency.
  evidence: packages/advisor/src/shell/clock-performance.ts polls with setTimeout(1), and clipboard-wait.ts stamps
    the change at the poll that sees it. Unverified. The owner's tap log settles it: copy latencies clustered on
    ~15.6 ms steps mean a coarse timer. A passing gate stands, because the figures are upper bounds.
  retry_when: never — needs a human

## Deferred from: Augment advisor story 3.1 review (2026-12-06)

- source_spec: `docs/initiative-augment-advisor/tickets/epic-augment-or-vendor/tickets/story-the-useful-transmute-test-lives-in-core-plan.md`
  summary: Decide whether isUsefulTransmute treats a jewel's augment as a basic augment with no Minimum Modifier
    Level (GM-9, GM-7; the advisor PRD's E03 note "A jewel takes a basic augment"), instead of applying the
    recipe's modifierLevelMin as rank does for jewel probabilities.
  evidence: packages/core/src/useful-transmute/useful-transmute.ts passes recipe.modifierLevelMin to eligible for
    every class, as packages/core/src/rank-crafted-row.ts:131 does; isJewelCategory (craft-cost.ts:42) only
    zeroes the jewel Craft Cost. The story asks for the recipe "the way core already applies it to jewels".
    Every jewel tier in data/weights.json is level 75, above both floors (44, 70), so both readings give the
    same answers today. A jewel tier below 70 would make them differ, and nothing checks for one.
  retry_when: never — needs a human

## Deferred from: Augment advisor story 2.4 review (2026-12-07)

- source_spec: `docs/initiative-augment-advisor/tickets/epic-sell-or-vendor/tickets/story-local-data-loads-at-start-and-the-settings-line-is-read-from-the-saved-filter-plan.md`
  summary: Decide whether the Advisor's Local Data fetch refuses a set older than the current one, or a set whose
    artifacts come from two publishes.
  evidence: packages/advisor/src/shell/local-data/local-data-holder.ts validates each artifact on its own and does
    not compare the fetched dataset.generatedAt with the current version or cross-check producer stamps.
    Unverified (medium if true). Settled by observing whether GitHub Pages ever serves artifacts from two
    publishes in one fetch; story 4.1's hourly refresh makes it more likely to matter.
  retry_when: never — needs a human

## Deferred from: advisor story 2.2 review (2026-12-07)

- source_spec: `docs/initiative-augment-advisor/tickets/epic-sell-or-vendor/tickets/story-the-item-text-parser-reads-class-modifiers-and-stat-ids-plan.md`
  summary: Resolve explicit modifiers whose catalogue stat text spans two lines, which the Advisor's resolver
    fails as stat-unknown, so an item with such a modifier gets no verdict (INV-15).
  evidence: stats.json group explicit has 77 two-line texts (2026-12-06). packages/advisor/src/domain/item-resolve.ts
    matches one Item Text line at a time and returns stat-unknown for an unmatched line; item-resolve.test.ts pins
    the first line of a two-line text as stat-unknown. Needs a capture that shows how the copy prints such a stat.
  retry_when: never — needs a human

- source_spec: `docs/initiative-augment-advisor/tickets/epic-sell-or-vendor/tickets/story-the-item-text-parser-reads-class-modifiers-and-stat-ids-plan.md`
  summary: Check the Advisor parser's Unidentified line against the first real unidentified Item Text capture,
    commit that capture to packages/advisor/fixtures/, and close A-7 (GM-54).
  evidence: packages/advisor/src/domain/item-text.ts reads a one-line section `Unidentified` after Item Level, from
    the owner's word only (GM-54: the exact line and its place are not yet captured). The tests use inline texts.
  retry_when: never — needs a human

- source_spec: `docs/initiative-augment-advisor/tickets/epic-sell-or-vendor/tickets/story-the-item-text-parser-reads-class-modifiers-and-stat-ids-plan.md`
  summary: Read rune and enchant lines from the first capture that shows them, so they are skipped as non-modifiers
    instead of failing the parse.
  evidence: No capture shows a rune or enchant line (story 2.2 Notes). packages/advisor/src/domain/item-text.ts
    fails any unknown brace header (unknown-modifier-header) or unknown section before the modifiers
    (unknown-section), a typed failure under INV-15 until the real form is known.
  retry_when: never — needs a human

## Deferred from: advisor story 2.5 review (2026-12-07)

- source_spec: `docs/initiative-augment-advisor/tickets/epic-sell-or-vendor/tickets/story-sell-or-vendor-at-the-vendor-end-to-end-plan.md`
  summary: [NOTE FOR ARCHITECT] Reconcile AD-38 with AD-40 step 2 for a magic item with no explicit-modifier
    header and no Unidentified line: AD-38 calls it Item Text not parsed, the Advisor gives unidentified.
  evidence: arch-spine-augment-advisor.md AD-38 says such a text is Item Text not parsed; AD-40 step 2 defines
    unidentified as an item with no explicit-modifier header. packages/advisor/src/domain/parse-cause.ts maps the
    parser's no-modifier-header to unidentified, following AD-40 and story 2.5's Matrix.
  retry_when: never — needs a human

- source_spec: `docs/initiative-augment-advisor/tickets/epic-sell-or-vendor/tickets/story-sell-or-vendor-at-the-vendor-end-to-end-plan.md`
  summary: Owner live gate for the Advisor: sort one inventory of two-modifier magic items by Badge alone with the
    pnpm advisor:package executable, then read OKR-2's p95 and OKR-3's counts with pnpm advisor:latency.
  evidence: Story 2.5 plan Acceptance Criteria (E02-REQ-18, OKR-2, OKR-3) mark this an owner step after merge; the
    ticket's Verification row names the owner in game. scripts/latency.ts prints the tap-to-badge p95, the outcome
    counts and the OKR-3 share. Remove this entry once the owner reports the figures.
  retry_when: never — needs a human

- source_spec: `docs/initiative-augment-advisor/tickets/epic-sell-or-vendor/tickets/story-sell-or-vendor-at-the-vendor-end-to-end-plan.md`
  summary: [NOTE FOR PM] OQ-37: add the advisor PRD citation to the price checker PRD's §2.2, §6 and FR-26 and
    refresh PRODUCT.md, now that E02's sell slice has landed.
  evidence: prd-augment-advisor.md OQ table (OQ-37, owner price checker PRD owner, when E02 lands); the spine's
    Cross-initiative changes row for the §2.2, §6 and FR-26 citations. Story 2.5's ticket parks OQ-37.
  retry_when: never — needs a human

## Deferred from: Augment advisor story 3.2 review (2026-12-07)

- source_spec: `docs/initiative-augment-advisor/tickets/epic-augment-or-vendor/tickets/story-augment-or-vendor-at-the-vendor-end-to-end-plan.md`
  summary: Owner live gate for the Advisor's augment or vendor: tap ten or more one-modifier magic items with the
    pnpm advisor:package executable, check each Badge against a hand check of FR-26's test under the Settings Line,
    then read OKR-2's p95 with pnpm advisor:latency.
  evidence: Story 3.2 plan Acceptance Criteria (E03-REQ-07, OKR-2) mark this an owner step after merge; the
    ticket's Verification row names the owner in game, and its Notes say a disagreement is logged with the item's
    text and settled against story 3.1's tests. Remove this entry once the owner reports the sample and the p95.
  retry_when: never — needs a human

## Deferred from: Augment advisor story 4.1 review (2026-12-07)

- source_spec: `docs/initiative-augment-advisor/tickets/epic-stays-current/tickets/story-local-data-refreshes-every-hour-and-a-day-old-set-marks-its-badges-stale-plan.md`
  summary: [NOTE FOR ARCHITECT] Admit the Local Data check log local-data.jsonl beside AD-42's taps.jsonl in the
    advisor spine's Logging row, and the optional stale field on AD-42's tap line.
  evidence: arch-spine-augment-advisor.md Logging row reads "AD-42's JSON-lines log only". Story 4.1 writes one JSON
    line per Local Data check to local-data.jsonl (packages/advisor/src/shell/local-data/refresh-record.ts), a file
    apart from taps.jsonl because scripts/latency.ts parses each taps.jsonl line as a tap, and adds an optional
    stale field to the tap line (packages/advisor/src/shell/tap-record.ts).
  retry_when: never — needs a human

- source_spec: `docs/initiative-augment-advisor/tickets/epic-stays-current/tickets/story-local-data-refreshes-every-hour-and-a-day-old-set-marks-its-badges-stale-plan.md`
  summary: Owner day run of the Advisor (E04-REQ-07): run the pnpm advisor:package executable for 24 h with no restart
    and read the hourly check lines in %APPDATA%/poe-advisor/local-data.jsonl.
  evidence: Story 4.1's ticket Verification row names the owner for the day run; the plan's Acceptance Criteria state
    the pass rule. Remove this entry once the owner reports the result.
  retry_when: never — needs a human

## Deferred from: 1.0 league switch review (2026-12-13)

- source_spec: `docs/stories/plan-1-0-league-switch.md`
  summary: Add crafted shield entries once the weights producer ships a Crest_Shields table (GM-58).
  evidence: The 1.0 weights file has no Shields_* or Crest_Shields class; the three raw shield entries stay as
    they are (docs/stories/1-0-league-tracked-fixes.md, decision 8).
  retry_when: never — needs a human

- source_spec: `docs/stories/plan-1-0-league-switch.md`
  summary: Re-check the Daggers, One_Hand_Swords, Two_Hand_Swords and Traps entries when the producer replaces
    their placeholder weights (all 1, provenance uniform-prior).
  evidence: Their EV ranks rest on uniform odds until then (docs/stories/1-0-league-tracked-fixes.md, decision 9).
  retry_when: never — needs a human

## Deferred from: sync session-auth diagnostics (2026-12-14)

- source_spec: `docs/stories/plan-sync-auth-diagnostics.md`
  summary: [NOTE FOR ARCHITECT] Restate AD-30: the read-only pnpm sync:auth-status also imports the session holder and reads POESESSID, and the git-ignored .sync-auth-status.json is a local trace beside the two AD-30 names.
  evidence: `test/session-cookie-shells.test.ts` `MAY_IMPORT` now names `sync/src/auth-status/auth-status.ts`; `packages/sync/src/auth-status/status-file.ts` writes `.sync-auth-status.json`. AD-30 in `ARCHITECTURE-SPINE.md` still says only the `sync` and `sync:batch` shells read the cookie and names only the `session-probe` count and `authHoldOffUntil` as traces.
  retry_when: never — needs a human

## Deferred from: Pages deploy retry review (2026-12-16)

- source_spec: `docs/stories/plan-ci-pages-deploy-retry.md`
  summary: Scope `pages: write` and `id-token: write` to the `deploy` job of `deploy.yml`, so the `build` job runs with `contents: read` only.
  evidence: `.github/workflows/deploy.yml` sets both permissions at workflow level, so `build` inherits them while it runs `pnpm install`, `pnpm check` and `pnpm build` (third-party package code) and never calls `deploy-pages`. Pre-existing in the single-job layout; the build/deploy split makes per-job scoping possible. OCR review finding, plan Review Triage Log.

## Deferred from: sync any-currency search (2026-12-17)

- source_spec: `docs/stories/plan-sync-any-currency-search.md`
  summary: Measure from the re-recorded fetch captures whether the default price option ("Exalted Orb Equivalent", GM-64) sorts across currencies by value, and record the fact in `docs/domain/game-mechanics.md`.
  evidence: GM-35 states the per-currency sort as the owner observed it; no capture of a search without a price option exists yet. `sync` orders the fetched listings by divine value either way (AD-16).
  retry_when: never — needs a human

- source_spec: `docs/stories/plan-sync-any-currency-search.md`
  summary: [NOTE FOR UX] `EXPERIENCE.md`'s `no-exchange-rate` text "no Divine rate for its currency" now applies only when divine has no current rate for the active league (rates of another league), since a listing in an unrated currency counts as 0 Divine; and `web` shows no `unrated-listing-currency` record.
  evidence: `packages/web/src/list/row/trust-words.ts` keeps the old text; `packages/web` reads only `pinned-starvation` from the report records (`problem-summary.ts`).
  retry_when: never — needs a human

- source_spec: `docs/stories/plan-sync-any-currency-search.md`
  summary: Decide whether a priced pair in two rated non-divine currencies should record both exchange observations.
  evidence: AD-16's one-observation rule records only the first one's rate (`priceOf` in `packages/sync/src/pricing/price-entry.ts`); the plan frontmatter `deferred[0]`. The rates are refreshed together, so their `asOf` agree today.
  retry_when: never — needs a human

- source_spec: `docs/stories/plan-sync-any-currency-search.md`
  summary: Decide whether a currency that `resolveRates` skips (a non-positive file rate and no last good rate) should keep `no-exchange-rate` instead of counting as 0.
  evidence: A skipped currency has no current rate, so its listings now count as 0 divine (AD-20). A broken chaos rate on its first appearance would price most entries near 0.
  retry_when: never — needs a human

- source_spec: `docs/stories/plan-sync-any-currency-search.md`
  summary: Decide whether a trust reason is needed for a price built from listings counted as 0.
  evidence: `sampleSize` counts listings counted as 0 (AD-16, AD-20), so `core`'s trust rule (`THIN_BELOW_LISTINGS`) can mark a near-0 price as well sampled.
  retry_when: never — needs a human

## Deferred from: rare jewels story 1.2 (2026-12-31)

- source_spec: `docs/initiative-rare-jewels/tickets/epic-pacer-and-sync-profiles/tickets/story-select-the-sync-profile-and-keep-trade-pauses-across-a-switch-result.md`
  summary: Add POE_SYNC_PROFILE to .env.example, with its two values and its default.
  evidence: The project settings deny agent access to `.env.*`. The values are crafting-bases (the default when unset
    or blank) and rare-jewels, and any other value exits 1 (`packages/sync/src/rare-jewels/profile-selection.ts`).
  retry_when: never — needs a human

## Deferred from: rare jewels epic E02 retrospective (2026-12-31)

- source_spec: `docs/initiative-rare-jewels/tickets/epic-contracts-and-offline-curation/tickets/story-build-the-offline-curation-tool-and-the-list-check-result.md`
  summary: Add TYPESAFE_API_KEY to .env.example, with a note that only a live `pnpm jewels:curate` reads it.
  evidence: The project settings deny agent access to `.env.*`. The triage log of story 2.2 and the body of PR #302 name
    the gap, but no ledger entry recorded it. The run exits 1 and names the key when it is absent
    (`tools/jewels-curate/jewels-curate.ts`).
  retry_when: never — needs a human

## Deferred from: rare jewels story 1.4 (2026-12-31)

- source_spec: `docs/initiative-rare-jewels/tickets/epic-pacer-and-sync-profiles/tickets/story-publish-only-the-active-profile-from-the-sync-host-result.md`
  summary: Make the `Tests` workflow run the gate for each file that a test or the build reads and its path filter misses.
  evidence: A pull request that changes only such a file skips `pnpm check` and still reports success. The filter in
    `.github/workflows/test.yml` matches no `*.css`, `*.html`, `*.json` or `*.txt` file in `packages/`, no file in `fixtures/`
    or `test/fixtures/`, and not `.npmrc`. The CSS lint test, the build and the fixture tests read them.

- source_spec: `docs/initiative-rare-jewels/tickets/epic-pacer-and-sync-profiles/tickets/story-publish-only-the-active-profile-from-the-sync-host-result.md`
  summary: Make the *Pause syncing* loop of the sync host runbook wait for a tick that is `deactivating`.
  evidence: The loop in `ops/pi/README.md` waits only while the tick unit is `activating`. Systemd can report
    `deactivating` while `ExecStopPost` runs, and that command starts `poe-sync` again, so it can run after the pause.
    Nobody has shown this state on a systemd host. The check needs one.
  retry_when: never — needs a human

## Deferred from: rare jewels story 4.1 (2026-12-31)

- source_spec: `docs/initiative-rare-jewels/tickets/epic-pure-valuation-core/tickets/story-rank-priced-triples-and-summarise-modifier-synergy-result.md`
  summary: Decide if the Crafting Bases ranking must read an old `no-listings` of another league as `league-mismatch`.
  evidence: `resolvedPrice` in `packages/core/src/price-trust.ts` checks the league of a `priced` observation only, so after a
    league change an old empty search still reads as empty in the new league. Rare Jewels has its own check (story 4.1).
    AD-9 repairs such an entry only when its next search is answered, so two entries with the same history can show
    different reasons.
  retry_when: never — needs a human

## Deferred from: rare jewels story 3.2 (2026-12-31)

- source_spec: `docs/initiative-rare-jewels/tickets/epic-exact3-trade-sync/tickets/story-run-the-rare-jewels-profile-through-the-sync-commands-result.md`
  summary: Share the marking and recovery rules of the catalogue check between the two sync profiles.
  evidence: `checkEntryStats` in `packages/sync/src/rare-jewels/run-start.ts` repeats rules of `checkCatalogue` in
    `packages/sync/src/chunk/catalogue-check.ts`. A change of AD-7 or AD-9 in one file leaves the other profile on the
    old rule.

## Deferred from: rare jewels story 5.1 (2026-12-31)

- source_spec: `docs/initiative-rare-jewels/tickets/epic-lazy-rare-jewels-web/tickets/story-publish-the-rare-jewels-files-and-open-the-mode-from-the-page-address-result.md`
  summary: Keep the mode switch on screen when Crafting Bases fails while it draws.
  evidence: `packages/web/src/mode/PageRouter.tsx` puts `ModeBoundary` around Rare Jewels only, so a drawing error in `App`
    removes the whole page. EXPERIENCE.md, *The mode switch*, says that the bar shows in every state of both modes. AD-51
    asks for a boundary around the lazy mode only. UX must write the string first. No published data is known to cause it.
  retry_when: never — needs a human

- source_spec: `docs/initiative-rare-jewels/tickets/epic-lazy-rare-jewels-web/tickets/story-publish-the-rare-jewels-files-and-open-the-mode-from-the-page-address-result.md`
  summary: Decide if a return to Crafting Bases may load and rank everything again.
  evidence: `packages/web/src/mode/PageRouter.tsx` unmounts `App` in Rare Jewels, as AD-51 asks. The review of PR #313 saw seven
    requests on each return, mostly `304`. Open rows and the unit control reset, and a network fault at that moment replaces
    the ranking with the failure screen. Accept this in AD-51, or keep the last good set outside `App`.
  retry_when: never — needs a human

- source_spec: `docs/initiative-rare-jewels/tickets/epic-lazy-rare-jewels-web/tickets/story-publish-the-rare-jewels-files-and-open-the-mode-from-the-page-address-result.md`
  summary: Make the Pages prune refuse each file of the build output that is not on its list.
  evidence: `prunePages` in `tools/prune-pages.mjs` walks `data/` and not the build output, so a file that is only in the output
    stays and is not reported. CI cannot reach this today: its checkout is fresh, and Vite empties the output first. Allow
    only `ALLOWLIST`, `index.html` and `assets/`. The code is older than PR #313.

- source_spec: `docs/initiative-rare-jewels/tickets/epic-lazy-rare-jewels-web/tickets/story-publish-the-rare-jewels-files-and-open-the-mode-from-the-page-address-result.md`
  summary: Remove the paths of the sync host from the failure message of a sync report.
  evidence: `failureRecord` in `packages/sync/src/chunk/run-chunk/failure-records.ts` copies `error.message`. A file error such as
    `EACCES` holds an absolute path, and the site publishes the sync reports of both profiles. Found by reading, not
    reproduced. The code is older than PR #313.

- source_spec: `docs/initiative-rare-jewels/tickets/epic-lazy-rare-jewels-web/tickets/story-publish-the-rare-jewels-files-and-open-the-mode-from-the-page-address-result.md`
  summary: Share one load hook between the two page modes.
  evidence: `useRareJewelFiles` in `packages/web/src/rare-jewels/RareJewels.tsx` repeats the attempt, abort and retry logic of
    `useLoadedView` in `packages/web/src/App.tsx`. Story 5.1 was not allowed to change `App.tsx`.

## Deferred from: rare jewels epic E01 retrospective (2026-12-31)

- source_spec: `docs/initiative-rare-jewels/tickets/epic-pacer-and-sync-profiles/epic-pacer-and-sync-profiles-retrospective.md`
  summary: Decide whether the recovery procedures of the sync host runbook become scripts with tests, and build the approved ones.
  evidence: The two review rounds of PR #307 gave 17 findings, and 14 of them were in the text or the commands of
    `ops/pi/README.md`. The section *Procedures as scripts* of the retrospective names the four candidates, their order and
    what stays text. No test compares the `grep` patterns of *Files of the other profile* with the lines that
    `packages/sync/src/sync.ts` prints, so a changed log line can make real output look like a wrong write.
  retry_when: never — needs a human

## Deferred from: half-done rebase of the publish tick (2026-12-31)

- source_spec: `docs/stories/plan-keep-prices-after-a-half-done-rebase.md`
  summary: Let the publish tick clear the untracked files that a cut checkout of the remote leaves.
  evidence: Older than this plan, and it loses no data. A power cut in the checkout of a `git pull` can leave new files
    of the remote as untracked files, because git writes the index last. The drift guard of `ops/pi/tick.sh` then exits
    3 at each tick until a person helps.

- source_spec: `docs/stories/plan-keep-prices-after-a-half-done-rebase.md`
  summary: Let the publish tick remove a stale lock of the branch master.
  evidence: Older than this plan, and it loses no data. A power cut in a commit can leave `.git/refs/heads/master.lock`.
    `clear_leftovers` in `ops/pi/tick.sh` removes only `index.lock` and `HEAD.lock`, so each later commit fails until
    a person helps.

- source_spec: `docs/stories/plan-keep-prices-after-a-half-done-rebase.md`
  summary: Refuse a tick by hand while a sync runs in the same checkout.
  evidence: `ops/pi/README.md` allows a tick by hand only while `poe-sync` is stopped, and nothing checks it. The unit
    stops `poe-sync` first. When a sync writes a file between the check and the replacement in `leave_rebase` of
    `ops/pi/tick.sh`, the new prices are lost. The `git rebase --abort` before it had the same window.

- source_spec: `docs/stories/plan-keep-prices-after-a-half-done-rebase.md`
  summary: Let the publish tick find a git object that is already empty before it commits or pulls.
  evidence: The cause is closed: `ops/pi/tick.sh` sets `core.fsync=all` for each of its git calls, so a power cut no longer
    leaves an empty object of a tick (git 2.36 or newer; the Pi has 2.47.3). What stays is an object that is empty from
    before that change, from a git command by hand, or from a damaged card. `git add` reuses it, the commit then points to
    it, and `git pull --rebase` fails and can remove the sync file from the checkout. A tick with an emptied dataset object
    showed this under Git Bash. A check of the objects before the pull would find it.

- source_spec: `docs/stories/plan-keep-prices-after-a-half-done-rebase.md`
  summary: Keep files that a person staged by hand during a half-done rebase of the publish tick.
  evidence: The independent review of PR #312 reproduced it. After `git add data` in a half-done rebase, git has the new
    content, so `leave_rebase` in `ops/pi/tick.sh` takes a sync file for an old one, publishes the version of `master` and
    exits 0. The new prices stay only as unnamed git objects. A staged edit of another file is also lost, because the
    saved diff compares with the index. No script or runbook step does this `git add`. A fix can log the object id of each
    replaced sync file that is in neither `HEAD` nor `master`, and take the diff against `HEAD`.

## Deferred from: rare jewels story 4.2 (2026-12-31)

- source_spec: `docs/initiative-rare-jewels/tickets/epic-pure-valuation-core/tickets/story-infer-four-modifier-jackpots-from-triple-prices-result.md`
  summary: [NOTE FOR ARCHITECT] Decide if `inferFourModJackpots` must refuse a set whose one-way tag blocks form a cycle (GM-16).
  evidence: `packages/core/src/rare-jewels/jackpots.ts` judges each pair with `rareJewelPairLegality`, as the story says. When A
    blocks B, B blocks C and C blocks A, each pair has a legal draw order and the three together have none. The triple check
    of AD-47 has the same limit. No jewel modifier in the present `data/weights.json` has a `blockedByTags` value, so revisit this when one has.
  retry_when: never — needs a human

- source_spec: `docs/initiative-rare-jewels/tickets/epic-pure-valuation-core/tickets/story-hide-near-zero-and-mixed-jackpots-and-give-mirror-a-rate-result.md`
  summary: Warn in `pnpm currencies:refresh` when a rate makes a very large jump from the rate in the file.
  evidence: `planRates` in `tools/currencies-refresh/plan.ts` accepts each price above 0 from poe2scout, for every currency. A wrong
    price stays in the listing prices until a later refresh and a new search. Mirror has the most risk, because its market is
    thin: the capture has a quantity of 39, against 1,116,285 for Divine. The review of PR #321 got 0.00133 and 5,330,000 Divine
    accepted after 5370, with no warning. The coordinator accepted the gap for story 4.3.
  retry_when: never — needs a human

## Deferred from: the pause that survives a failed write (2026-12-31)

- source_spec: `docs/stories/plan-pause-survives-failed-write.md`
  summary: Close two small cases of the lock at the stop of a session.
  evidence: The save in `packages/sync/src/chunk/run-chunk/pause-on-stop.ts` breaks a stale lock and only logs it, but AD-7 wants
    a `stale-lock-broken` record. A second stop signal during that save can leave `data/sync.lock`, and the next sync off the
    Pi then waits up to 6 h.

- source_spec: `docs/stories/plan-pause-survives-failed-write.md`
  summary: Give the temporary file of `replaceTextFile` a name for each process, and clean up old ones.
  evidence: `packages/sync/src/shell.ts` uses `<path>.tmp`. When a run loses its lock during its writes, two processes can write the
    same file for a moment. A leftover one that sync may not write makes each later write of that file fail.

## Deferred from: the empty search of another league (2026-12-31)

- source_spec: `docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md`
  summary: [NOTE FOR UX] Choose words for `league-mismatch` and `never-synced` that are also true for an entry that was searched without a price.
  evidence: AD-9 gives this reason to an entry whose last league had an empty search. `packages/web/src/list/row/trust-words.ts`
    then prints "price from last league", and no such price exists. The words "not checked in this league yet" are true in both
    cases. AD-9 also gives `never-synced` to an entry whose search found items but gave no price. The page then prints
    "not checked yet", which is not exact, and "no price read yet" is true in both cases. The state table of
    `EXPERIENCE.md` also says that such an entry has no age, "because no request was ever issued".
    `EXPERIENCE.md` (*Price trust*) owns the text. A `league-mismatch` also stays while the searches of the active league
    find only unreadable listings, so "not checked in this league yet" is then not exact either. The link rule of
    `EXPERIENCE.md` says that a never-synced entry has no search id, and such an entry now has one.
    Two more cases of the string, joined here by the E05 retrospective. After two league changes, an entry can hold a price of
    an older league than the one on the frozen label (story 5.4; on 2026-12-31 no entry that is not pruned has one). And a
    Rare Jewels triple with no listings in the last league reads the same words (review of PR #324, `Leaderboard.tsx`).
    "not checked in this league yet" is true for both.
  retry_when: never — needs a human

- source_spec: `docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md`
  summary: [OWNER DECISION] Decide if the in-game advisor may count an old price.
  evidence: `sellIndexOf` in `packages/advisor/src/domain/sell-index.ts` calls `priceCounting`, which checks the league and the
    threshold and not the age, and the advisor shows no age. A price stays when a fetch fails or gives no readable listing
    (AD-9), so it can count for weeks. The page marks such a price as rough from 72 h.
  retry_when: never — needs a human

- source_spec: `docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md`
  summary: [NOTE FOR PM] Match FR-9 and `docs/epics.md` to the no-listings exception of AD-9.
  evidence: FR-9 in `prd.md` defines the reason as "its observation is from another league", and such an entry has no observation.
    FR-9 also says "the entry was never synced", and AD-9 gives that reason to an entry whose search found items without a price.
    More places say that a never-synced entry was never attempted: the FR-12 consequence on aged or current rows and the FR-17
    consequence on the order in `prd.md`, and the two `never-synced` criteria in `docs/epics.md` (*never attempted*, line two).
    `docs/epics.md` (the 4xx criterion that cites AD-9) says that a 4xx keeps the price state, without the exception.
  retry_when: never — needs a human

## Deferred from: the login check at a session start (2026-12-31)

- source_spec: `docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md`
  summary: Decide if sync must price logged out when the cookie itself causes a `400` or a `5xx` again and again.
  evidence: Finding 5 of the review of PR #322. Such an answer settles nothing, so each next first search carries the same cookie.
    A `400` stops the run for 6 h, and a `5xx` backs off up to 6 h, without end. No such answer to a bad cookie is known.
    One option is to settle as logged out after some unsettled answers in a row, without the `429`s.
  retry_when: never — needs a human

- source_spec: `docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md`
  summary: [NOTE FOR PM] Decide if FR-20 still holds, and if the page must count the first search of a process.
  evidence: Finding 8 of the review of PR #322. FR-20 says that a dead cookie leaves the outcome of a run unchanged, but a
    failed login now stops all pricing for up to 6 h, and a `sync:batch` then ends with 0 entries completed. `packages/web/src/frame/panel-columns.ts` hides
    `session-probe`, which is now a real pricing search.
  retry_when: never — needs a human

- source_spec: `docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md`
  summary: Decide if a login answered as `not-elevated` near the logged-out limit must also survive a restart.
  evidence: The first search with a dead cookie can get a 2xx with one rule at 299 of 300 used. The process then waits on that
    count, but `settleSession` in `packages/sync/src/trade/client/session-cookie.ts` writes no `notBefore`. A restart in the 24 h
    hold-off loses the count, and its first logged-out search can get a `429`. Each `sync:batch` run is such a new process.
  retry_when: never — needs a human

- source_spec: `docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md`
  summary: Do not pause 6 h again each time a dead cookie is refused directly after its hold-off.
  evidence: Finding 2 of the review of PR #325. A dead cookie that nobody renews is tried again after each 24 h hold-off, and
    `loseLogin` in `packages/sync/src/trade/client/session-cookie.ts` then stops all pricing for 6 h, about each 26 h. The count is
    not unknown there, because sync was logged out before. The form of `authHoldOffUntil` tells a hold-off from a challenge record.
  retry_when: never — needs a human

## Deferred from: rare jewels story 5.2 (2026-12-31)

- source_spec: `docs/initiative-rare-jewels/tickets/epic-lazy-rare-jewels-web/tickets/story-show-the-3-mod-leaderboard-and-the-mod-synergy-summary-result.md`
  summary: [NOTE FOR UX] Write the open words and controls of the Leaderboard view in `EXPERIENCE.md`.
  evidence: *Rare Jewels mode* does not state six points that `packages/web/src/rare-jewels/` had to choose. (1) The column labels of the
    Leaderboard, and the accessibility label `View`. (2) The picker: a header button opens one panel
    under the header, with checkboxes. Only its search field, its count and `clear choices` are written. (3) A new Jewel Type drops the choices that the type does not have. (4) A picker button is 200px wide and cuts the chosen
    names, against *What may be cut*. The full names show on hover. The Archetypes cell of a Leaderboard row does the same. (5) State 55 shows in the Leaderboard when only triples
    without a price match, and the no-price group stands below it. (6) A change of view closes open rows, the no-price group and grown lists.
  retry_when: never — needs a human

- source_spec: `docs/initiative-rare-jewels/tickets/epic-lazy-rare-jewels-web/tickets/story-show-the-3-mod-leaderboard-and-the-mod-synergy-summary-result.md`
  summary: Settle two small points of the Rare Jewels lists from the review of PR #324.
  evidence: (1) `NoPriceGroup` in `Leaderboard.tsx` closes when a filter empties it for a moment. (2) A slider step with all
    1,479 rows shown takes 81 to 306 ms. `useDeferredValue` for the lists could help.

## Deferred from: the extra review of PR #329 (2026-12-31)

- source_spec: `docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md`
  summary: Keep the time of a forgiven challenge while no progress write succeeds.
  evidence: Finding F6 of the extra review of PR #329. `holdOffInstant` in `packages/sync/src/chunk/run-chunk/pause-store.ts` takes the time of the
    write. When the disk refuses writes for more than 24 h in one process, the record is saved with the later time, and a next
    challenge counts as the second one (simulated: writes refused from hour 1 to 25.5, a challenge at hour 34). Save the time of the
    challenge itself.
  retry_when: never — needs a human

- source_spec: `docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md`
  summary: Decide if a login that is live must also read the challenge record of a second process.
  evidence: Finding F8 of the extra review of PR #329, read and not run. `settleHeldOffIfDue` in `packages/sync/src/trade/session-auth.ts` returns
    before it reads the record when the state is settled, so two sessions at the same time can each forgive one challenge in 24 h.
    The sync host runs one service.
  retry_when: never — needs a human

- source_spec: `docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md`
  summary: Decide if a `sync:batch` that runs once a day or less must price when each cookie fetch is challenged.
  evidence: Finding F9 of the extra review of PR #329. Each run is more than 24 h after the last challenge, so each one is forgiven and prices
    nothing: 0 prices in 7 runs at a distance of 24.5 h. With a run each 12 h it prices. The sync host runs a session.
  retry_when: never — needs a human

- source_spec: `docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md`
  summary: Decide if a pause of 36 s must grow when the same refused answer comes again and again.
  evidence: Extra review of PR #329. A `429` that names less than 36 s, and a `5xx` whose rate-limit headers ask for less, are repeated each
    36 s without an end (`packages/sync/src/chunk/run-chunk/not-before.ts`, `waitAfterYield` in
    `packages/sync/src/sync/session-state.ts`). A `5xx` without such headers doubles its wait. No such answer of the trade API is known.
  retry_when: never — needs a human

## Deferred from: rare jewels story 5.4 (2026-12-31)

- source_spec: `docs/initiative-rare-jewels/tickets/epic-lazy-rare-jewels-web/tickets/story-label-the-frozen-crafting-bases-prices-after-a-league-change-result.md`
  summary: [NOTE FOR PM] Say in `docs/epics.md` that a league change no longer empties the page.
  evidence: Finding 6c of the review of PR #327. UX-DR42 and Story 2.7 still describe the honest-empty page after a league reset.
    FR-31 now shows the previous league's prices under a label, and state 23 needs a dataset with no price that counts.
  retry_when: never — needs a human

## Deferred from: rare jewels story 5.3 (2026-12-31)

- source_spec: `docs/initiative-rare-jewels/tickets/epic-lazy-rare-jewels-web/tickets/story-show-inferred-jackpots-and-check-both-modes-on-the-built-page-result.md`
  summary: [NOTE FOR UX] Confirm the choices of the Jackpots view that the owner did not make.
  evidence: (1) The strings of states 63 and 64, the end of the statement of state 62, the count of scarce sets, the low-lift words
    `typical price less than half with this modifier`, and the hover words of `lift` and `coherence` are defaults of the coordinator.
    (2) The scarce string stands under the figures of a row. (3) Scarce rows follow all full rows, as the PRD says. (4) The view has
    no column labels. (5) The four triples and the four lifts of an open row have no headings. (6) State 55 also shows when only the
    scarce control hides the sets. (7) The mark tooltip reads `1 of 4 prices are old or thin`. (8) `DESIGN.md` says nothing on the
    figures, the scarce line and the lift lines of this view. (9) `DESIGN.md` asks for expansion lines of one line and one height.
    The triple lines wrap to two or three lines (41px and 58px), because a name has no other place to show in full. (10) `score`
    looks like a price once the statement above the list has scrolled away.
  retry_when: never — needs a human

- source_spec: `docs/initiative-rare-jewels/tickets/epic-lazy-rare-jewels-web/tickets/story-show-inferred-jackpots-and-check-both-modes-on-the-built-page-result.md`
  summary: [OWNER DECISION] Count the low-lift warnings and the rough marks of Jackpots again on published prices, then ask the owner if the bound of 0.5 stays.
  evidence: Only invented prices exist now. One set of them gives 855 full rows at 0.25 Divine. 579 (68%) have a lift below 0.5 and
    443 (52%) carry the rough mark, with 15% of the prices old or thin. The set of the review of PR #331 gives 686 full rows, 556
    (81%) with a warning, but only 8 of the first 20. A warning on most rows says little. The owner set the bound of 0.5, and the
    mark on a closed row is an open default (PA-10).
  retry_when: never — needs a human

- source_spec: `docs/initiative-rare-jewels/tickets/epic-lazy-rare-jewels-web/tickets/story-show-inferred-jackpots-and-check-both-modes-on-the-built-page-result.md`
  summary: Share the open row, the row limit and the group label of Rare Jewels with those of Crafting Bases.
  evidence: Finding 6 of the review of PR #331. `opening-row.tsx` repeats the open bar, the panel box and the toggle helper of
    `packages/web/src/list/`. The link of a triple line stands 16px further right than that of an expansion line, whose grid has a
    padding at the right. No figure is wrong. From the review of PR #324: `BoundedList` repeats the row limit of `RankedList`, and
    `withoutPriceCopy` repeats `groupCopy` in `list/format.ts`.

## Deferred from: plan-keep-old-league-prices (2026-12-31)

- source_spec: `docs/stories/plan-keep-old-league-prices.md`
  summary: [NOTE FOR PM] [NOTE FOR UX] Bring the PRD and EXPERIENCE.md in line with the kept prices of a previous league (AD-9).
  evidence: After a league change, an empty search or a missing Divine rate leaves the old price of Crafting Bases until the first
    price of the new league. An entry with an empty search then reads as `no-listings`. These sentences do not say so.
    PM: FR-21 (zero listings mean `no-listings`, never a price), FR-23 (no Divine rate gives `not-yet-synced`), FR-24 (an empty
    result set is `no-listings`), FR-31 (after the first price an old one is `not-yet-synced`), and the two criteria for a missing
    Divine rate and for zero listings in `docs/epics.md`. UX: state 2 (a `no-listings` entry carries no observation), UJ-6 step 2
    (the links are those of the previous league), and state 51 ("One link can go": now each searched entry keeps its price and
    loses its link; and the last sentence, that each entry with only an old price reads as not yet synced).
    Not decided by the owner, a coordinator default (D1 of the review of PR #334): when the new rates arrive before the first new
    price, the crafted rows of the frozen page lose their EV until that price. PR #327 already did this. The other option is to
    publish the old rates beside the new ones, which changes AD-20.
  retry_when: never — needs a human

- source_spec: `docs/stories/plan-keep-old-league-prices.md`
  summary: [NOTE FOR ARCHITECT] Let sync wait while there is no Divine rate for the active league, and log the reason.
  evidence: Without that rate no search can give a price, so sync spends its search budget for nothing until the next tick, or for
    days when the source does not list the league yet. A price of the old league that is kept for this reason leaves no state, no
    report record and no log line (finding L5 of the review of PR #334). Five conditions: (1) wait for a change of
    `data/currencies.json`, as for other input files; (2) keep the league check before the wait, so that a wrong league name is
    still reported; (3) test only the Divine rate, because a missing rate of another currency must not stop sync; (4) give the wait
    its own log line and its own runbook row, and then remove the step to pause by hand from *After a league change*; (5) accept
    that the empty searches of that time are not recorded.
  retry_when: never — needs a human

## Deferred from: the extra review of PR #336 (2026-12-31)

- source_spec: `docs/initiative-rare-jewels/tickets/epic-exact3-trade-sync/tickets/story-price-a-triple-from-jewels-with-at-least-its-three-modifiers-result.md`
  summary: Give `pnpm jewels:curate` its own triple id, so that a new search does not make its stored paid answers unusable.
  evidence: Finding 3 of the review of PR #336. `tools/jewels-curate/candidates.ts:40` uses `rareJewelCanonicalKey` as the id of a
    candidate. The first element of that key names the search (AD-47), and it changed to `rare-jewel-min3`. No answer in a
    checkpoint from before that change matches, so the tool asks and pays for each triple again. An `exceptions.json` entry with an
    old key also stops matching. No loss is known: the committed `exceptions.json` is empty, and the reviewer found no checkpoint
    on the PC. The verdict of the model does not depend on the search, so an id from the jewel type and the stat ids is enough.
    Read old checkpoints with either key start, or say in the change that they are lost.

## Deferred from: rare jewels story 6.1 (2027-01-01)

- source_spec: `docs/initiative-rare-jewels/tickets/epic-stash-search/tickets/story-build-the-stash-search-texts-from-the-triple-prices-result.md`
  summary: Check the tag words, the rare jewel name and the price notes of the rebuilt jewel text against real copied rare jewels.
  evidence: Four real rare Emeralds exist since 2027-01-01, in `test/fixtures/jewels/`. `real-jewel.test.ts` reads them, and they
    confirm the layout, the wording and eight tags: Damage, Elemental, Lightning, Attack, Ailment, Physical, Critical and Speed.
    One has four modifiers and three have only three. One had a note of the form `~b/o 5 chaos`, which the list of fixed lines
    covers. Still missing: a rare Ruby and a rare Sapphire, the other words of the guessed list `TAG_WORDS` in
    `packages/core/src/rare-jewels/jewel-text.ts`, a `~price` note, a modifier that prints `+` or `reduced`, and a corrupted or
    fractured jewel. A missing tag word or note form lets a piece mark wrong jewels. A random rare name can hold a piece by chance,
    and the check cannot see it. The check needs more copies from the game.
  retry_when: never — needs a human

## Deferred from: the retrospective of rare jewels epic E06 (2027-01-01)

- source_spec: `docs/initiative-rare-jewels/tickets/epic-stash-search/epic-stash-search-retrospective.md`
  summary: [NOTE FOR ARCHITECT] Decide if the build makes the jewel pools, in place of the committed file `jewel-pools.json`.
  evidence: AD-53 commits the file, and a person runs `pnpm jewels:pools` after a change of the weights, the stat catalogue, the
    archetypes or the affix names. An old file fails `pnpm check`, so it can stop each deploy when it reaches `master`. A Vite plugin
    that calls `jewelPool` would remove the command, its tool and that failure. It changes AD-53 and `packages/web/vite.config.ts`,
    and it must also serve `pnpm dev` and Vitest. A missing affix name or catalogue text would still stop the build.
  retry_when: never — needs a human

- source_spec: `docs/initiative-rare-jewels/tickets/epic-stash-search/epic-stash-search-retrospective.md`
  summary: [NOTE FOR PM] Decide if Rare Jewels must cover jewels with three prefixes or three suffixes (GM-86).
  evidence: Potent Liquid Contempt allows a split of 1+3 or 3+1 beside its own modifier. `packages/contracts/src/rare-jewels/tracked-file.ts`
    allows only `2P+1S` and `1P+2S`, Jackpots has two of each, and `packages/core/src/rare-jewels/stash-search/legal-kinds.ts` counts
    only two of each for the accuracy of a stash search. So no triple of three prefixes or three suffixes has a price. A claimed
    triple is still found on such a jewel. Nobody has measured how common these jewels are.
  retry_when: never — needs a human

## Deferred from: the retrospective of rare jewels epic E07 (2027-01-02)

- source_spec: `docs/initiative-rare-jewels/tickets/epic-craft-tab/epic-craft-tab-retrospective.md`
  summary: Owner check of the Craft tab: UJ-18 on the published page and in the game, and the trade links that nobody has opened.
  evidence: The *Done when* of epic E07 asks for UJ-18. Three links were opened in a signed-in browser: an Emerald pair, and a single
    modifier of an Emerald and of a Ruby (GM-88, GM-90). Nobody has opened the link of a Sapphire or of a Ruby pair, and nobody has opened
    one without a login. The owner's first reaction of 2027-01-02, "does seem useful", does not replace UJ-18. Sapphire has no price yet,
    so its rows exist only after the price pass (story 3.3). No agent may open the trade site.
  retry_when: never — needs a human

- source_spec: `docs/initiative-rare-jewels/tickets/epic-craft-tab/epic-craft-tab-retrospective.md`
  summary: Move the unattended builds from `bmad-build-auto` to `bmad-agent-dev`, after the Rare Jewels initiative.
  evidence: BMad marks `bmad-build-auto` as deprecated (7.3.0). `_bmad/custom/bmad-agent-dev.toml` has two settings, and the browser check rule, the
    four project lenses and the end steps are only in `bmad-build-auto.toml`. `.claude/skills/deferred-work-sweep/SKILL.md` calls the old skill and
    reads the names and fields of its result file. The retrospective, *Lesson 4*, lists each part of the change and the order.
  retry_when: never — needs a human

## Deferred from: the sync age shows the newest price (2027-01-02)

- source_spec: `docs/stories/plan-sync-age-from-newest-price.md`
  summary: [NOTE FOR UX] Say in Problems and on the sync button that the last sync stopped at a `league-mismatch`.
  evidence: Finding 1 of the review of PR #327. A wrong league name in `data/config.json` stops each sync run. The sync age now
    grows, and the statement of state 51 names the wrong league, but `packages/web/src/frame/problem-summary.ts` does not read the
    record, and Problems has no string for it (FR-32). The record alone is not enough: sync carries old records forward, so the
    report of a finished run can still hold one (`data/sync-report.json` did on 2027-01-02). The line must also need a report
    without `runFinishedAt`, and a record whose `configuredLeague` is the league of `data/config.json`, or it is a false alarm.
    A carried record of the same league beside another failure still passes both tests.
  retry_when: never — needs a human

## Deferred from: the architecture audit, document step (2027-01-02)

- source_spec: `docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md`
  summary: Take up the in-game Advisor again. The owner parked it on 2027-01-02, so no agent works on it until the owner asks.
  evidence: First, the live gate that AD-34 puts before any verdict code is still open: twelve taps in the game, an estimated 30 minutes.
    Second, an installed copy can refuse the price file. Its schemas are strict (`packages/contracts/src/dataset.ts`, `strictObject`),
    so a build from before PR #334 refuses a dataset that holds `lastSearchEmpty`, although `schemaVersion` stays `1.0.0`. The copy then
    keeps its old set (`validateArtifacts` in `packages/advisor/src/shell/local-data/artifacts.ts`). Its log names the file and not the
    field (`local-data-holder.ts`), and each build has version `0.0.0`. So log the first refused path, put the commit hash in the build,
    and decide if a reader outside the repository ignores unknown fields. Third, the timed case of
    `packages/advisor/src/domain/augment/augment-budget.data.test.ts` skips while the `Sapphire` pools are `partial`, and `t0` is the
    time of the handler and not of the key (`tap-handler.ts`). Fourth, *Id ranges* of its spine gives AD-44 as the next id of the price
    checker spine, and it is AD-55. The other Advisor entries of this file wait for the same decision.
  retry_when: never — needs a human

- source_spec: `docs/architecture/architecture-poe-crafting-base-price-checker-2026-09-12/ARCHITECTURE-SPINE.md`
  summary: Make the redaction of the session cookie structural, so that a new error path cannot print or publish it (AD-30).
  evidence: No leaking path is known. `isWalkable` in `packages/sync/src/trade/session-auth.ts` leaves an object of a class that is not an
    `Error` without redaction. `packages/sync/src/sync.ts` and `sync-batch.ts` print `String(error)` at the top level. `failRun` in
    `packages/sync/src/chunk/run-chunk/failure-path.ts` writes the report, which is published, before it throws the error again. Before
    that write, a request error is redacted only in `packages/sync/src/trade/client/serial-sender.ts`. The second redaction, in `sync.ts`
    and `sync-batch.ts`, runs after it. A change of error handling must keep the first redaction before the write.

- source_spec: `docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md`
  summary: Crafting Bases does not rank Sapphire since 2026-12-30, because both of its pools in the weights file are partial.
  evidence: The weights update `efe312a6` set `poolCoverage` to `partial` for the prefixes and the suffixes of `Sapphire` in
    `data/weights.json`. `unrankableReasonOf` in `packages/core/src/rank.ts` then gives `pool partial`, and the page names that reason.
    The `crafting-bases` profile of sync still prices the 12 active `Sapphire` entries of `data/tracked.json`. The correction belongs to the weights producer
    (*Explicitly deferred decisions* of the Rare Jewels spine). Remove this entry when a new weights file marks both pools `complete`.
  retry_when: never — needs a human

- source_spec: `docs/initiative-augment-advisor/tickets/epic-augment-or-vendor/tickets/story-augment-or-vendor-at-the-vendor-end-to-end-plan.md`
  summary: [NOTE FOR ARCHITECT] Decide whether the Advisor's Local Data swap may block the main process for about 0.5 s, now that
    buildAdvisorIndices runs core's crossFileChecks over every crafted class to find Unrankable classes.
  evidence: packages/advisor/src/domain/sell-index.ts unrankableOf calls crossFileChecks(set.tracked.entries,
    weights) at each swap, as AD-36 and AD-39 place the indices. Over the committed data/ it took 470-640 ms in a
    Vitest run (2026-12-07). AD-34 runs the tap path in the main process, so a tap during a swap can pass INV-7.
    Options: run the swap's index build off the main thread, or check cross-file per class on its first tap.
    The Advisor is parked since 2027-01-02, so this waits until the owner takes it up again.
  retry_when: never — needs a human

## Deferred from: the log of refused and missing answers (2027-01-02)

- source_spec: `docs/stories/plan-log-refused-and-missing-answers.md`
  summary: Give the line of a long wait and the search limits in the status file the stricter cookie check of the evidence lines.
  evidence: The leak review of this plan. `paceLane` in `packages/sync/src/trade/client/governor-context.ts`, `auth.redact(describePace(...))` in
    `packages/sync/src/sync.ts`, and `auth.redact(searchLimitsOf(...))` in `sync.ts` and `sync-batch.ts` replace only complete forms of the cookie. A piece of it, or the value in another letter case, would pass. It needs a server that puts the cookie in a rate-limit
    header, which nobody has seen. `SessionAuth.redactEvidence` has the stricter check.

- source_spec: `docs/stories/plan-log-refused-and-missing-answers.md`
  summary: Find the cookie in log evidence also when a server splits it into short pieces or encodes each of its characters.
  evidence: Gap 2 of the independent review of PR #347, with an invented value. `SessionAuth.redactEvidence` in
    `packages/sync/src/trade/session-auth.ts` misses a value in pieces of 7 characters or less with letters or digits between them
    (`<br>`, `<wbr>`, `</span><span>`, `%0A`, `&#10;`, `\u000a`), in a body or a header, when no whole name `POESESSID` is before it. It also
    misses each character as `&#57;`, `%39` or `\u0039`, hex, a reversed value, double base64, and base64 of the upper-case value. On a `401`
    or `403` the text also reaches `.sync-auth-status.json`, which git ignores. No server is known to do this. The reviewer's prototype
    runs the check a second time on a copy without tags and with HTML, `\u`, `\x` and `%` escapes decoded. It caught each separator at 1, 4
    and 7 characters and the `&#57;` and `%39` forms, with no false alarm in 10,000 checks. It does not catch hex, a reversed value,
    double base64 or upper-case base64.

- source_spec: `docs/stories/plan-log-refused-and-missing-answers.md`
  summary: Redact the console lines that print a file error of sync.
  evidence: The review of the second commit of PR #347. `failure-path.ts`, `pause-store.ts`, `pause-on-stop.ts` and `pause-deferral.ts` in
    `packages/sync/src/chunk/run-chunk/` log a caught error with no redaction, and so do the last handlers of `sync.ts` and `sync-batch.ts`.
    With an invented write error that quotes the cookie, the console showed the value. These are errors of files and not of requests,
    so a real one has no reason to hold the cookie. They do not reach a file.

- source_spec: `docs/stories/plan-log-refused-and-missing-answers.md`
  summary: Correct the Logging row of the spine, which says that the auth state line is the one console-only fact.
  evidence: The row is in *Consistency Conventions* of `ARCHITECTURE-SPINE.md`. The line of a `429`, the line of a long wait and the evidence
    line of a refused or missing answer are also only on the console. The architect owns the spine.
  retry_when: never — needs a human
