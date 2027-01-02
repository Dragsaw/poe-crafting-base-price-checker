---
name: 'PoE2 Crafting Base Price Checker'
type: architecture-spine
purpose: build-substrate
altitude: feature
paradigm: 'functional core / imperative shell with ports-and-adapters at the edges'
scope: 'Whole system: trade-API sync, price estimation, valuation and ranking, published dataset, web view, and the weights-file contract.'
status: final
revision: 77
created: '2026-09-12'
updated: '2027-01-02'
binds: []
sources:
  - docs/stories/archive/spec-tracked-hybrid-mods/SPEC.md
  - docs/briefs/brief-poe-crafting-base-price-checker-2026-09-12/brief.md
  - docs/briefs/brief-poe-crafting-base-price-checker-2026-09-12/addendum.md
  - docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/prd.md
  - docs/prds/prd-poe-crafting-base-price-checker-2026-09-12/curl-creater-trade-search.txt
  - docs/stories/archive/spec-poesessid-sync/SPEC.md
  - docs/research/technical-poesessid-vs-oauth-for-trade-api-rate-li-2026-10-02/research.md
  - docs/research/technical-poe2-no-tag-mod-blocking-2026-10-23/research.md
  - docs/forge/loot-filter-integration/forged-idea.md
  - docs/sprint-change-proposal-2026-11-14.md
  - docs/domain/game-mechanics.md
  - .memlog.md
  - docs/initiative-augment-advisor/arch-spine-2026-12-06/arch-spine-augment-advisor.md
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
companions:
  - WEIGHTS-FILE-SCHEMA.md
  - AGENT-WORKFLOW.md
---

# Architecture Spine — PoE2 Crafting Base Price Checker

## Design Paradigm

**Functional core / imperative shell, with ports-and-adapters at the edges.**

All valuation is pure functions over plain data in `core` — price estimation,
probability, threshold-truncated expected value, craft cost, provenance propagation.
Everything that touches the outside world sits behind a named port as an adapter, and
only `sync` or `web` invokes an adapter. The outside world is the trade API, the
filesystem, git, and the clock.

| Paradigm role | Package | May import |
| --- | --- | --- |
| Contract | `contracts` | nothing |
| Functional core | `core` | `contracts` |
| Imperative shell (write side) | `sync` | `contracts`, `core` |
| Imperative shell (read side) | `web` | `contracts`, `core` |
| Imperative shell (read side, desktop) | `advisor` | `contracts`, `core` |

```mermaid
graph LR
  contracts[contracts<br/>schemas + types + ports]
  core[core<br/>pure valuation]
  sync[sync<br/>batch pipeline + adapters]
  web[web<br/>static view]

  core --> contracts
  sync --> contracts
  sync --> core
  web --> contracts
  web --> core
  advisor[advisor<br/>desktop Augment advisor]
  advisor --> contracts
  advisor --> core
```

No other edge is permitted. `core` never imports `sync`, `web` or `advisor`. `sync`, `web`
and `advisor` never import each other. `advisor` is the Augment advisor's desktop shell;
its own spine (AD-32 to AD-43) governs its inside.

## Invariants & Rules

### AD-0 — A cited companion section binds exactly as the AD that cites it

- **Binds:** all
- **Prevents:** the simplification pass silently downgrading a rule. Without this rule a builder
  reads *"…is in `<owner>`"* as a pointer to advice, implements the obvious
  thing instead, and two conforming implementations return different numbers from the same
  files while every artifact stays schema-valid.
- **Rule:** Where an AD delegates a computation, an encoding or a threshold to a named
  section of `WEIGHTS-FILE-SCHEMA.md`, which is the weights contract itself, the section
  carries the full force of the delegating AD, and a deviation is a violation of that AD and
  not a style choice. **Where an AD names a module as the owner of a computation, an
  encoding or a threshold, that module and its tests are the binding statement of it**, and
  the same holds.

  **Precedence.** Where a companion **contradicts** this spine, the spine wins and the
  companion is the defect. Where this spine is **silent** and a companion is not, the
  companion governs — silence is not permission.

  This rule does **not** extend to `AGENT-WORKFLOW.md`, which is process guidance carrying
  no invariant of its own, nor to anything under `reviews/` or `.memlog.md`, which are
  records of what was decided and when.

### AD-1 — Valuation is pure, the outside world is a port, and dependencies run one way

- **Binds:** all
- **Prevents:** I/O leaking into the ranking logic, and the package graph rotting into
  mutual imports. Either one ends offline testing and worktree-parallel development.
- **Rule:** No module in `core` performs I/O, reads the clock, generates randomness, or
  reads environment or config. `contracts` declares every external effect — HTTP, the
  filesystem, git, time — as a port interface, and `sync` or `web` implements it as an
  adapter. The caller passes time and any nondeterminism in as values.

  The edges in the paradigm diagram are the complete set. `dependency-cruiser` fails CI
  on a violation, and review does not carry that job. Shared code moves **down** into
  `contracts` or `core`; no component imports shared code sideways. The
  `rare-jewels/` submodules obey the same graph (AD-44), and no package imports the
  curation tool (AD-52).

### AD-3 — One channel, one writer, one schema

- **Binds:** all
- **Prevents:** the producer and the consumer drifting on a data shape; a second,
  unversioned side channel appearing without anyone deciding to create one; two owners
  for one artifact; an entity existing in two packages' heads with no file.
- **Rule:** `sync` communicates **sync state** to `web` through exactly two artifacts,
  `dataset.json` and `sync-report.json`, and through nothing else. `sync-progress.json`
  is internal to `sync`. A third state-bearing artifact is an amendment to this AD.

  Hand-owned inputs (`tracked.json`, `currencies.json`, `recipes.json`, `config.json`,
  `weights.json`) and cached external facts (`catalogue/*.json`, AD-25) also cross the
  boundary and are **not** a sync→web channel, because neither class carries sync state.

  **"By hand" names a writer outside the app, not a typist.** The table binds components:
  no component of the product writes a hand-owned file. A development agent that edits one
  on the player's behalf writes as the player's hand, and the agent-side rule for that is
  `AGENT-WORKFLOW.md`'s.

  Every shared file has exactly one writer:

  | File | Written by | Read by |
  | --- | --- | --- |
  | `data/tracked.json`, `data/config.json` | the player, by hand | `sync`, `web`, `advisor` |
  | `data/currencies.json` | the player, by hand | `sync` **only** (AD-24 does not fetch it) |
  | `data/recipes.json` | the player, by hand | `web`, `advisor` |
  | `data/weights.json` | an external producer | **`sync` in full** — id validation (AD-9), the cross-file gate (AD-17) and the coverage figure (AD-27) — and `core` via `web` and `advisor` |
  | `data/catalogue/*.json` | `sync`, on an explicit refresh command (AD-25) | `sync`; `core` via `web` and `advisor` for `stats.json` only (AD-24) |
  | `data/dataset.json` | `sync` only | `web`, `advisor` |
  | `data/sync-report.json` | `sync` only | `web` |
  | `data/sync-progress.json` | `sync` only | `sync` only — internal |

  The files under `data/rare-jewels/` follow the same rule. AD-44 lists them, and AD-46 and
  AD-52 name their writers.

  **`sync` makes no git write of any kind** — it does not add, commit, push, pull, or tag. It
  writes the files it owns to the working tree, by explicit path, and exits. Those files are
  **git-tracked and updated in place**, so a chunk's output is an ordinary working-tree change.

  **Publishing is an operator job outside the product.** The operator of the sync host commits and
  pushes the sync-owned files and `data/currencies.json`, by hand or from a scheduled job on that
  host, and that push is what deploys (*Deployment & environments*). No component of the product
  commits, and no commit rides the chunk path. The rule exists because AD-7 makes `sync` a bounded
  chunk invoked repeatedly: a commit per chunk produces thousands of commits a day, which buries
  the curation history the audit trail depends on (AD-19). An operator job therefore commits only
  the sync-owned files and `data/currencies.json`, on its own cadence and never per chunk, and
  never force-pushes.

  **The git port is therefore read-only** (AD-1) and carries exactly one operation: the author date
  of the last commit touching a path (AD-12). A component that needs a git write is an amendment to
  this AD.

  The one-writer table above governs **who writes a file**, not who commits it.

  Every concept that crosses a package boundary has exactly one Zod schema in
  `contracts` and no parallel definition anywhere: `BaseType`, `TrackedEntry`,
  `ItemClass`, `ModifierReference`, `PriceObservation`, `ModifierWeight`, `CraftRecipe`,
  `CurrencyRate`, `SyncRunReport`, `RankedRow`, `TradeCatalogue`. Static types are `z.infer`red from
  those schemas. `CraftRecipe` covers currency composition and the recipe's distribution
  effect — **its currency quantities and its `modifierLevelMin`** (AD-17) — and is
  populated from `data/recipes.json`, **an object carrying `schemaVersion`
  and a `recipes` list of `CraftRecipe` entries, each with a unique `id`** — an object and
  not a bare array, because a bare array has nowhere to carry the `schemaVersion` every file
  must. **Adding a recipe is a data edit and needs no code change**, because AD-17 ranks the
  **cross product** of every crafted item class with every recipe in the list — a recipe applies
  to any base, and the file declares no per-base pairing. **`modifierLevelMin` is required
  and is `0` for a recipe that imposes no floor**, so the absence of a floor is written
  rather than inferred from a missing field; an optional field would let one builder read
  absent as *no floor* and another as *unknown*. The `id` is
  what AD-17's outer tie-break compares. **`core` computes a recipe's *cost*
  from synced rates, and `sync` never computes a craft cost** — AD-4 permits an artifact to
  carry an observed *rate*, and a craft cost is a derived valuation term, not an
  observation. Every artifact carries `schemaVersion`. `sync` validates before writing;
  `web` validates on load and **refuses to render an invalid artifact** rather than
  degrading. Changes to `contracts` land alone and first (`AGENT-WORKFLOW.md`).

### AD-4 — Ranking is computed at read time, never precomputed

- **Binds:** `core`, `web`, `sync`
- **Prevents:** the user-facing payout threshold reordering nothing until the next sync,
  which would make the product's central control a lie.
- **Rule:** Published artifacts carry observations — prices, weights, costs — and never
  rankings or scores. The ranked list is AD-17's pure function, evaluated in the browser
  on every change to any input. `sync` must not write a rank, a score, or an ordering.
  `web` may not compute any ranking term itself, and only renders what `core` returns.

  **The pass spans the cross product AD-17 orders**, not only the active recipe's pairs —
  which is what makes a recipe switch a filter over an ordering already computed rather
  than a second pass. NFR-6's read-time budget is therefore measured **against the cross
  product**, and it is a threshold change or a Crafting Item Level change (AD-17), not a
  recipe switch, that has to come in under it. Computing the inactive recipe's pairs inside that pure pass is **not** the
  precomputation this AD forbids: what is forbidden is a rank, a score or an ordering
  persisted into an artifact.

### AD-5 — Canonical modifier identity is the trade stat id plus a bounded value band

- **Binds:** all
- **Prevents:** the tracked list, the weights file and the trade query each carrying a
  different notion of "a modifier", which would mismatch silently instead of failing.
- **Rule:** A modifier reference is one of exactly three kinds, discriminated by the schema:

  | Kind | Shape | For |
  | --- | --- | --- |
  | `banded` | `(statId, valueMin, valueMax)` — an **inclusive, closed band** over the value the trade filter compares | every single-line modifier that rolls a number |
  | `valueless` | `(statId)`, no edges at all | a single-line modifier that rolls no number — *"Loads an additional bolt"* |
  | `hybrid` | `lines: [line, …]` — two or more lines, each line `banded` or `valueless` as above | one **hybrid modifier**: every stat line of one game modifier, priced as that modifier (`prd.md` FR-34) |

  A valueless reference or line keeps its kind and carries **no edges in the schema**, and
  no component may give it sentinel edges. AD-17's checks read a valueless weights *tier* as
  the value `[1, 1]` (`interval` in `packages/core/src/probability.ts`); that reading gives the reference no
  band. It still carries pool membership and still counts toward completeness.

  **The `hybrid` arm is its own discriminant, never inferred.** No component reads a
  reference as hybrid because an optional extra field is present, and no component reads a
  `banded` reference as a one-line hybrid. The shape rules and the line order are
  `ModifierReferenceSchema` in `packages/contracts/src/modifier-reference.ts` and
  `canonicalKey` in `packages/contracts/src/canonical-key.ts`, binding under AD-0. Which tiers a hybrid reference
  contains, and the completeness rule that ties its line set to theirs, are AD-17's.

  **`valueMax` is required, everywhere, with no open-top form.** An omitted ceiling is a
  floor, and a floor spans tiers: AD-17 would sum two tiers' weight while AD-16 prices
  the cheaper one. A closed band is always expressible, because every tier has a maximum
  roll (GM-20). Presence alone is not sufficient — AD-17's edge-alignment check is what
  closes the sentinel loophole.

  **A tracked entry is one of exactly two kinds, and the kind is what the entry names —
  never an inference from what it omits:**

  | Kind | Key | For |
  | --- | --- | --- |
  | `crafted` | `(categoryId, className, itemLevelMin, prefix, suffix)`, **both affixes required** | the modifier combinations the product ranks |
  | `raw` | `(baseTypeId, itemLevelMin)`, no affix members at all; it also names its item class pair `(categoryId, className)`, outside the key and never sent, but read: `categoryId` selects AD-16's condition filter (FR-4 state 16) | an uncrafted white base, priced as it comes (FR-3) |

  **A crafted entry names both affixes, and no component handles an absent one.** The
  same-`statId` sum of AD-16 assumes each slot contributes exactly one reference, and a
  required affix makes that true by construction rather than by a check. An entry that
  lacks either slot is a schema error. A tracked file of an earlier major
  version is refused at load (message: `trackedEarlierMajorMessage` in
  `packages/contracts/src/schema-version.ts`).

  **The `raw` arm carries no affix members**, which is a stronger guarantee than two nulls.

  **One item class is one pool, and its name is the pair.** `prd.md` §3's **Item Class** is
  this spine's `(categoryId, className)` pair — **not `className` alone** — and it is the
  same key `WEIGHTS-FILE-SCHEMA.md` uses for `bases`. A reader of both documents must not
  have to infer which of the two the PRD means, so this AD states it where the key is
  settled: the PRD names the unit the player reads, this spine keys it, and the key has two
  rungs because the unit is reached two different ways. The `className` differs from the
  player's name by its underscores, which `web` trims at render time (`EXPERIENCE.md` owns the
  treatment). The identity stays verbatim (Consistency Conventions); only the label is trimmed.

  Neither rung suffices alone and the spine states why, because a builder will otherwise
  drop one:

  - **`categoryId` alone cannot identify a pool.** `className → categoryId` is many-to-one,
    and **6 of 30 categories carry more
    than one class** — `armour.chest` carries seven, `jewel` eight.
  - **`className` alone cannot produce a search**, because it is never a value the trade API
    accepts, and reaching `categoryId` through the weights file would make pricing depend on
    a file AD-12 guarantees pricing never needs. That guarantee is load-bearing precisely
    when the weights file is absent, which AD-24 makes the product's day-one state.

  **The Chase Combination short-form table is a hand-kept `web` product constant keyed by
  `statId`, in `packages/web/src/list/short-forms.ts`, and it is neither curated nor
  fetched.**

  **`className` is never sent, but it is read.** AD-16 derives
  a **class discriminator** from it — a defence signature, or a base type for `jewel` — and
  emits *that*, never the name itself. The derivation is **local to the one `className`**,
  which is what preserves the guarantee above: a crafted search is still built from the
  tracked entry, the catalogue and AD-16's condition table alone, and consults `weights.json`
  for nothing. `sync` owns it because `sync` owns search construction (`buildSearchBody` in
  `packages/sync/src/pricing/search-body.ts`, binding under AD-0).

  `baseTypeId` is the trade API's base type `type` string exactly as `data/items` spells it;
  `categoryId` is spelled exactly as the trade category filter list spells it (AD-25). **No
  component derives `baseTypeId` and `categoryId` from each other** — that prohibition is
  the load-bearing half of AD-16's three traps — and no
  component may introduce a second modifier identity. **The one derivation
  runs `className → discriminator` and in no other direction**, it is governed by a grammar
  `WEIGHTS-FILE-SCHEMA.md` makes normative rather than by a guess at a foreign string's
  shape, and its `jewel` arm's output is checked against the catalogue before it is sent.

  **A reference names stat lines, not a game modifier.** One modifier may publish
  several `statId`s, and they roll together (GM-14, AD-11). A `statId` identifies what the
  trade filter can ask for, not the modifier the game draws. A `hybrid`
  reference names **every** line of one modifier and still names it by its lines: it
  carries no `sourceModifierId` and no `modGroup`, and the modifier it means is whatever
  AD-17's containment set resolves.

  **`itemLevelMin` and `acceptedTier` are declared, never inferred.** Each modifier
  reference may carry an **`acceptedTier`** label beside its band — optional on every arm
  of the union, and unused on the `valueless` arm. **On a `hybrid` reference the label
  belongs to the reference as a whole**, never to one of its lines. `contracts` types it
  as an **optional free string**. The label is **display-only**, and four prohibitions ride with it:
  `core` and `sync` never read it; no component validates it against a band; **no
  component validates its spelling**; and it is **never part of a tracked entry's
  canonical key**. A missing label is a curation gap that `web` renders as a marked
  fallback, and never a load error.

  **What the declared `itemLevelMin` must equal is a conformance condition on
  `data/tracked.json`, not an instruction to a person.** `needs` in `packages/core/src/probability.ts`
  states the derivation, and it binds under AD-0 as a property the artifact either has or lacks — a
  file whose floors do not satisfy it is a defective file, whoever produced it and whatever
  they intended. **One direction of that property is unchecked and this AD says so:** a floor
  that is too *low* is caught at load by AD-17's edge-alignment and empty-containment checks,
  but a floor set *higher* than `needs` derives is conforming
  to every mechanical check in the system while withholding the entry at a Crafting Item Level
  where it could count.
  That is a trust surface, recorded here rather than implied.

  No component performs the derivation — the file states the result and the code reads it.
  The derivation takes the
  **tier an affix band names**, never the `acceptedTier` label: a derivation reading the
  label would be the label-to-weights join the four prohibitions above exist to close.
  What the code does with the declared number is AD-17's — it decides whether the entry
  counts at the player's Crafting Item Level (AD-17).

### AD-7 — Sync is a bounded, resumable, single-instance chunk runner with a defined rotation

- **Binds:** `sync`, `contracts`, `web`
- **Prevents:** a host's wall-clock ceiling becoming a correctness problem; two
  overlapping runs corrupting shared progress; and two builders implementing "which
  entries does this chunk refresh?" differently — one round-robin, one oldest-first —
  which would silently change how stale any given row is while every artifact stayed
  schema-valid.
- **Rule:** **The chunk is the unit of sync work, and two invokers run it unchanged.**
  `pnpm sync:batch` performs **one chunk, then exits**, for an external scheduler.
  `pnpm sync` is a long-running **session** that runs one chunk per entry: each of its
  chunks is bounded to one entry and takes, uses and releases the lock itself, so the lock
  is never held across a wait and AD-7's lock rules are unchanged. The runner serves two
  sync profiles under one lock, and AD-46 owns the profile rules. Whichever of
  three bounds runs out first bounds the chunk: the remaining search allowance, the
  remaining fetch allowance, or the unprocessed remainder of the workload — and, under the
  session, a fourth: one entry. Progress lives
  in a schema-pinned `sync-progress.json`, written alongside the dataset and tracked in git
  like it (AD-3). A run
  acquires an exclusive on-disk lock; if another **live** run holds it, a batch run logs that
  fact and **exits 0**, because a busy lock is a normal outcome for a repeatedly-invoked job,
  and the session waits, polling the lock file locally, until it is free or stale by AD-7's threshold.
  **A run inside a trade penalty is the same outcome:** `sync-progress.json` also carries
  AD-8's `notBefore` instant, and a run that takes the lock before that instant releases it,
  sends nothing and exits 0. It writes nothing except a `stale-lock-broken` record if it broke
  a lock to get there, and a pause that its session holds only in memory (AD-8)
  (`packages/sync/src/chunk/run-chunk/pause-deferral.ts`).
  The batch command makes no assumption about what invokes it, how often, or where it runs.

  **The session waits on local state only, and never on a guessed cadence.** One pacing state
  lives for the process (AD-8), and before each chunk the session pre-waits the spread delay
  of the lanes the next entry spends on — the league gate's when the gate is due — outside
  the lock. There is no startup wait: the first request goes out cold. After each chunk it
  waits by the outcome: until AD-8's `notBefore` after a 429, a penalty, a safety stop (AD-9)
  or a gate `4xx`; the even interval after a refused or unreadable answer that caused no stop; until an input
  file under `data/` changes after a refusal or a league mismatch, with no time bound;
  for the lock after a busy or dispossessed chunk; and until an input change, at most row 3's
  24h interval, when nothing is due. AD-30's failed login also waits until its `notBefore`. The
  wait line of the chunk that saw it names it, and a later process says only that a pause is set. **A request that got no answer backs off**: a yield that
  wrote no `notBefore` waits a backoff, and a throw that is none
  of the above and wrote no `notBefore` waits for an input change or the backoff, whichever
  ends first. The backoff starts at the tightest known bucket's even interval, doubles per
  consecutive such wait, is capped at AD-7's staleness threshold, and only an attempt that ends without such a wait resets
  it (formula: `backoffMs` in `packages/sync/src/sync/session-state.ts`). The rate-limit headers of a failed answer do not
  reset it, and no such wait is shorter than the first backoff of an unread lane: those headers can ask for no wait. A throw never stops the session; the first
  SIGINT or SIGTERM ends a wait at once, or lets the running entry finish, and exits 0.
  The league gate runs on the session's first chunk, on every new pass, and whenever the
  configured league changes. A check that was sent stays due until one passes, also when it is
  refused or a later write of that chunk fails. The report's requests-per-source figure covers the session's
  current pass, and its not-reached figure is then the entries left in that pass.

  **The lock is recoverable, and a crash may not wedge the product.** The lock file carries
  the holder's **pid** and its **ISO-8601 start time**, and nothing else. A run that finds a
  lock whose start time is older than a declared staleness threshold **breaks it, proceeds,
  and writes a distinct `stale-lock-broken` record to `sync-report.json`**, which `web`
  surfaces like any other report record. Without this, one crashed run leaves a lock nobody
  clears, every later invocation exits 0 having done nothing, no report is ever written, and
  the dataset stops updating behind a green status on every surface — the failure is
  indistinguishable from a healthy idle system, which is what makes it the worst one
  available.

  Three rules keep the break safe. **Taking a lock is a single atomic operation**, so two runs
  arriving at the staleness boundary together cannot both succeed. **A run writes nothing
  unless it still holds the lock it took** — it re-reads the lock immediately before
  committing and aborts without writing if the contents are no longer its own, because a slow
  run dispossessed at the threshold would otherwise commit over the run that replaced it.
  And **a run releases the lock on every exit path where it still holds it** — including the
  aborts AD-12's run-start gates cause, since a league mismatch is a routine configuration
  error and leaving it to expire would wedge syncing for the whole staleness window behind a
  green surface, the very failure this paragraph exists to prevent. **The ownership condition
  is not a refinement:** a dispossessed run that released unconditionally would delete the
  lock its successor is holding, putting two runs back in the window this rule closes. The threshold
  and the staleness comparison are `STALE_LOCK_AFTER_MS` and `isStaleInstant` in
  `packages/sync/src/chunk/lock.ts`, binding under AD-0.

  **Within a chunk, `sync` selects entries in exactly this order**, stopping when any
  bound is reached:

  1. every `pinned` entry (AD-12), **oldest `lastAttemptedAt` first**, subject to the
     cap below. **Under the session, only a stale one**: its `lastAttemptedAt` is absent or
     older than the session's pinned maximum age (`--pinned-max-age <hours>`, default 4), so
     a pinned entry refreshes on that cadence rather than before every entry. The batch
     command keeps every pinned entry in row 1;
  2. then `active` entries by **oldest `lastAttemptedAt` first**, treating an entry that
     **carries no `lastAttemptedAt` at all** as infinitely old. The key is the field's
     absence, and never the `not-yet-synced` price state;
  3. then `unresolvable` entries (AD-9) on a **bounded retry schedule** — at most one
     attempt per entry per 24h, measured from that entry's `lastAttemptedAt`;
  4. never `pruned` entries.

  **An id that resolves again stops being `unresolvable` at that moment**, and rejoins row 2
  as an ordinary `active` entry without waiting for a retry slot. The run-start catalogue
  check (AD-9) is what observes the recovery, and it is offline and free. Without this exit,
  a patch that restores a stat id would leave the whole recovered set refreshing at one
  entry per day forever, with no artifact invalid and nothing reporting it. Row 3 does
  not bound an entry whose id **does** resolve but whose pricing attempt keeps failing. AD-9's
  rule for a failed attempt does.

  Rows 1, 2 and 4 select on curation status and row 3 on price state, so an entry that is
  `active` *and* `unresolvable` is selected by row 3 alone. Lifting such an entry out of
  row 2 is what makes row 3's bound mean anything, because oldest-first would otherwise
  re-select it every chunk regardless of the bound. Ties break on the canonical
  entry key. The order is a pure function of the tracked list, the dataset and a passed-in
  clock, computed through `core`, so a dry run and a real run produce the same order. **A
  resumed chunk recomputes the order rather than replaying a frozen plan** —
  `sync-progress.json` records which entries a chunk *completed*, never which it intended
  to visit. **`sync-report.json` carries the number of entries this chunk did not
  reach** — a per-chunk **figure**, a single count and never a list, because at a five-minute
  cadence the list is nearly the whole tracked file every chunk. **It counts the entries
  rows 1–3 above made eligible for this chunk that the chunk did not attempt** — never
  `pruned` entries, and never an `unresolvable` entry still inside its retry interval, since
  neither was due. It is a normal rotation
  outcome and never a skip (AD-9), kept distinct from the pinned-starvation **record**
  below, so a partially refreshed dataset is distinguishable from a stalled one. As a
  figure it is overwritten by the next chunk (Consistency Conventions, *Logging*). The
  product owns the requirement (PRD FR-25); the schema acknowledges the field here so
  `contracts` gives it a home.

  **The `pinned` cap is denominated against a chunk, not a full refresh**, and both ends
  enforce it: a load-time inequality that only **`sync`** evaluates, and a runtime
  truncation that records a distinct **pinned-starvation** record in `sync-report.json`
  without changing the exit code. `web` surfaces that record's presence. `web` is
  expressly **not** obliged to evaluate the load-time check and cannot, because
  `data/currencies.json` is not in AD-24's fetch set. The inequality is `checkPinnedCap` in
  `packages/sync/src/pinned-cap.ts`, binding under AD-0.

  **`minChunkSearches` is a validation yardstick, and never a chunk bound.** It is a
  declared field of `data/config.json` read at exactly one place — the load-time
  inequality. An implementation that lets it cap, pace or shorten a chunk has violated
  AD-8.

### AD-8 — All outbound trade traffic passes through one governed client

- **Binds:** `sync`
- **Prevents:** two call sites pacing independently, which would blow a shared rate-limit
  budget and risk the API access the whole product depends on.
- **Rule:** Exactly one adapter issues requests to the trade API — searches, fetches
  **and catalogue refreshes (AD-25) alike**. The adapter reads `X-Rate-Limit-Rules` to
  learn the active rule names **at runtime, and never enumerates rule names in code**,
  then parses the policy and `-State` header for each named rule. `X-Rate-Limit-Policy`
  distinguishes the search bucket from the fetch bucket, and the adapter paces against
  the tightest unsatisfied bucket. **No rate is hardcoded.** On a 429 the adapter honours
  `Retry-After` and yields the chunk rather than retrying tightly. **`Retry-After` binds
  across processes, not only within one.** A batch chunk runs once and exits, so a process sees at
  most one refused request on the chunk path, and an in-memory backoff protects nothing: the
  next invocation would spend a request inside the same penalty, and GGG counts every `4xx`
  toward an Invalid Requests Threshold past which a client is restricted from further
  access. A `429`, a failed login or first challenge, a refused league check, a refused entry of `sync:batch` and the
  session's safety stop (AD-9) therefore each persist a **`notBefore`** instant in `sync-progress.json`, and AD-7 turns a run started before it into a no-op. A
  429 sets it to now plus the retry delay (below); AD-30's failed login or first challenge sets it to now plus its pause;
  the last three set it to now plus AD-7's staleness threshold, because the next tick would probably be refused again.
  One refused entry in the session sets none (AD-9). All are capped at that threshold, so a malformed
  header cannot wedge syncing. **A 429 always has a retry delay.** It is `Retry-After`, else the delay that the
  rate-limit headers of the same answer declare. A 429 that names neither, or only zeros, pauses for one hour, or
  for a longer penalty that an earlier reading declares. An earlier reading never shortens it, because it does not
  explain this refusal. A `Retry-After` that is a date names no wait. No pause is shorter than the first backoff of an
  unread lane (AD-7), also when the answer names a shorter one. The pause of a 429 that names no wait doubles on each further one in a row, up to the same cap. The process counts
  them for each lane, and only a 2xx on the lane ends the count; a new process starts at one hour (formula: `penaltyOf` in
  `packages/sync/src/trade/client/yield-penalty.ts`). The
  in-process threshold is a `sync`-side constant (`INVALID_REQUEST_THRESHOLD` in
  `packages/sync/src/trade/invalid-requests.ts`), never a `data/config.json` field
  (AD-19). The session honours the same `notBefore` by waiting until it (AD-7). **The pause is saved
  before the dataset, and the completions of the chunk after it**, so no single failed write loses the
  pause or records an unpublished completion. Until the dataset is written, `sync-progress.json`
  keeps its earlier completions, so a new pass starts on disk only with its dataset. Each write of the
  dataset, progress and report goes to a temporary file that is flushed and then replaces the old
  one, so a failed or cut write leaves the old one whole. A pause, a cookie hold-off or the mark of a first challenge (AD-30) that no write took stays in the memory of the
  session, which tries again in each deferred run and when it stops. A process that ends before
  such a write succeeds loses it, and so does a run whose lock was taken over.

  **Spread pacing, under the session.** The session paces every request with the **even
  spread**: before a request on a policy it waits the larger of the batch pacer's delay (a
  restriction, or a full bucket's remaining window) and each bucket's spread delay. AD-45
  owns the spread rule. One pacing state — the ledger and the lane memo — lives
  for the whole process, and every State reading, other traffic on the IP included, replaces
  its values. Each chunk gets a fresh governor seeded with that state; **invalid-request
  counts stay per chunk**, because a shared count would refuse a policy for the rest of the
  session after one `4xx`. The batch command keeps the batch pacer and a cold ledger. **AD-30's
  refused or ended login is the one event that discards the pacing state:** it resets in place to
  the reading of that answer when the answer has the logged-out rules, and to cold otherwise. It keeps
  the count of 429s that named no wait, because the address stays the same.

  The adapter sends the `User-Agent` string configured in `POE_SYNC_USER_AGENT` verbatim. By
  default that string names the tool and a contact address, as GGG asks of third-party tools.
  A cookie run uses a browser string instead (AD-30). The adapter also attaches AD-30's
  optional session cookie, and no other component does. Header parsing is `parseRateLimitHeaders` in
  `packages/sync/src/trade/rate-limit-headers.ts`, binding under AD-0.

  **Recorded risk: `trade2` is undocumented.** GGG's developer documentation covers the
  OAuth API Reference and makes no mention of the trade or `trade2` endpoints, so every
  endpoint this product depends on is unsupported surface that happens to work, and may
  change or close without notice. The architecture cannot prevent that; it makes the
  break loud and cheap — one governed client, committed fixtures whose re-record diff
  exposes a reshape (AD-13), a committed catalogue whose refresh diff exposes a rename
  (AD-25), and no user-facing path that calls the API live (AD-15).

### AD-9 — Price is four-state, absence is never zero or null, and an unresolvable id is loud

- **Binds:** `contracts`, `core`, `sync`, `web`
- **Prevents:** "no listings" being conflated with "worthless", which would drop exactly
  the plausible jackpots; a tracked combination silently disappearing from the rankings
  after a game patch; and a patched-out modifier continuing to rank on its last-good
  price forever.
- **Rule:** Every tracked entry's price is exactly one of four states: `priced` (with a
  value and an `observedAt`), `no-listings`, `not-yet-synced`, or `unresolvable`. `core`
  **excludes** every non-`priced` state from the expected-value sum rather than
  contributing zero, and reports each state separately so the view can show non-`priced`
  entries outside the ranking. No component may represent absence as `0`, as `null`, or
  as a missing key.

  **Unresolvable.** If a tracked entry references a `statId`, `baseTypeId` or `categoryId`
  the trade API
  no longer exposes, `sync` writes that entry's state as `unresolvable` **and** records it
  in `sync-report.json`. `sync` never skips, defaults, or leaves the entry at its previous
  value. `core` excludes `unresolvable` entries from valuation, and `web` must surface
  their existence rather than only omitting them. **An empty result set is `no-listings`,
  never `unresolvable`.** After a league change it can keep the old price instead, as stated below.

  **Detection is catalogue validation, owned by the component that holds the catalogue.**
  Every check is `sync`'s, and they differ in consequence:

  | Check | When | Surfaced as |
  | --- | --- | --- |
  | every `statId` / `baseTypeId` / `categoryId` in `data/tracked.json` exists in the catalogue | before issuing any request | the entry's `unresolvable` state + `sync-report.json` |
  | every condition stat id that applies to a tracked entry (AD-16) exists in the catalogue | before issuing any request | the entry's `unresolvable` state + `sync-report.json` |
  | every `statId` / `categoryId` in `data/weights.json` exists in the catalogue | reading the file (`sync` is a reader, not its writer) | `sync-report.json` only; the file is never rewritten and never refused |

  **A tracked entry's `className` has no row here**, and its absence is the point: no
  catalogue endpoint carries a class axis, so the only artifact that can answer it is
  `weights.json` and the only check that does is AD-12's cross-file gate (AD-5, AD-25).

  A weights line whose `statId` is **`null`** is **skipped** by catalogue validation, not
  failed by it, and `sync` must not report it as an uncatalogued id — the two have
  different causes and different owners. `core` still validates the weights file's shape
  and pool rules at load, but cannot cross-check base types, because AD-24 withholds
  `catalogue/items.json` from `web`.

  **Timestamps.** The schema declares `lastAttemptedAt` on every entry in all four states,
  and the field is **present wherever `sync` issued a request**. Offline work — the
  catalogue check above all — never stamps it. `observedAt` exists only where there is an
  observation. An entry that was **never attempted** carries neither, and **no component may give it a
  placeholder**: `web` renders it as *never attempted*, and AD-7's rotation treats the
  absence as infinitely old. `web` reports age from `observedAt` where one exists and
  from `lastAttemptedAt` otherwise, labelled as what the reported age is.

  **`lastSearchId` and `lastSearchLeague` sit beside `lastAttemptedAt`, on the entry and
  never on a `PriceObservation`** — an observation exists only where there is an
  observation, and `no-listings` and `unresolvable` are two of the states in which the
  player most wants to open the market themselves. **An attempt that issues a request but
  receives no answer — a 429, a 5xx, a timeout — stamps `lastAttemptedAt` alone and
  leaves the other two exactly as they were.** **The unit is the request, not the attempt:**
  a search that is answered sets `lastSearchId` and `lastSearchLeague` whatever the fetch
  that follows it returns, because the answered identifier is a valid link to the market the
  player wants to open. `lastSearchId` may therefore be older than
  `lastAttemptedAt`, which is harmless because AD-24 tests the identifier's league and not
  its age. **Only a search with 0 results gives `no-listings`.** A search that finds items disproves an
  empty one, so **a fetch that fails keeps the entry's price state, with one exception:** a stored
  `no-listings` becomes `not-yet-synced`. The reason is `league-mismatch` when its
  `lastSearchLeague` is absent or is not the league of the answered search, and `never-synced`
  when it is that league. **A fetch that gives no readable listing leaves the same state**, so an
  old price stays with its old `observedAt`, and `sync` logs the entry, because nothing else would
  show that the trade site changed its answer. Found items also disprove `unresolvable`, which
  becomes `never-synced` in both cases. A `no-exchange-rate` state becomes `never-synced` only when
  no listing was readable.

  **After a league change, a search does not remove a price that Crafting Bases still shows.** The
  rule holds in the crafting-bases profile, while no entry that is not `pruned` has a price from the
  active league (AD-19). `sync` decides it at the start of each chunk. In that time only two things
  replace a price of another league: a price from the active league, and `unresolvable`. A search with 0 results keeps the price and sets
  `lastSearchEmpty` on the entry. A fetch with no usable rate keeps it too (AD-20). Each
  answered search first removes `lastSearchEmpty`, so the field speaks of the search that
  `lastSearchId` names. The field stands only beside a kept price: its absence does not say that the
  search found items.
  **`core` reads a price of another league as `no-listings` when `lastSearchEmpty` is set and
  `lastSearchLeague` is the league it ranks.** The empty search therefore counts as soon as
  Crafting Bases shows the active league, and, after a second league change, only until the next
  answered search of the entry. **The rule keeps prices, not the rates of the old league.** When the
  rates of the new league arrive before its first price, the Craft Cost of the old league has no rate,
  so the crafted rows lose their EV until that first price. Outside that time, and in the rare-jewels profile, a
  search replaces the price of another league, because no view shows it.

  **A 4xx other than 429 is not a market fact and is not a price state.** `sync` stamps `lastAttemptedAt`,
  leaves the entry's **price state** as it was (an answered search still sets its search
  fields, and the no-listings exception still holds) and writes a record to `sync-report.json`. **One exception belongs to
  AD-30:** a `401` or `403` on a request that carried the session cookie is a lost login.

  **A failed attempt of one entry never holds up the other entries.** An attempt fails when it is refused (such a `4xx`, on
  the search or the fetch), when its answer is unreadable, when no answer comes (a 5xx, a timeout, a lost connection), or
  when the pricing step throws another error. A `429`, a lost login and a failed league check concern
  the host, so they never count as one. Under the session:

  - An entry with a **refused or unreadable answer** is done for this pass at once. Sync goes on at the normal pace.
  - An entry with **no answer or another error** is done for this pass at its second failure in the same process.
  - A `pinned` entry is in no pass, so it is never done. Its new `lastAttemptedAt` holds it back for the pinned maximum
    age (AD-7). After a failure of a pinned entry the rotation gets the next attempt, also when more pinned entries are
    due, and the pinned entries that failed go last in row 1.

  **Two failures in a row are tested before they are believed.** They can come from two bad entries, or from a site that
  refuses this address. So when two different entries failed with no answered attempt after the first, the next attempt is a
  **control**: the entry with the newest price whose last attempt gave that price.

  - **The control is answered:** the failures belong to the entries. They stay done, and the count starts again.
  - **The control fails:** the site fails for each entry. Each entry of the series is open again, so the series uses up
    nothing of the pass. After a refused or unreadable answer the **safety stop** follows: AD-8's `notBefore` is now plus
    AD-7's staleness threshold. After no answer, AD-7's backoff grows, and each next attempt is a control until one is
    answered.
  - **No entry has such a price:** the next entry in the order is tried. If it fails too, the same stop or backoff follows,
    and the done entries stay done, because without a control nothing shows whose failure it is.

  **Ten refused or unreadable answers in one process also cause the safety stop.** Good answers between them do not reset
  this count, and the entries stay done. Each stop resets both counts.

  Both counts live in the memory of the process, so a restart sets them to zero. After a restart between two failures, at
  most two entries wait for the next pass. The pause itself is saved (AD-8). With a restart each 4 h, a 24 h window meets
  at most seven processes, so the site refuses at most 70 requests for entries in it. When the site refuses each search, it is at most
  25: five stops, each after three refusals and at most two that a restart forgot. Without the count of ten, two bad entries and one good one in turn
  would give more than a thousand. A `429` is in neither number: its own pause is its limit (AD-8).

  **`pnpm sync:batch` has no memory between runs, so it keeps the pause:** a refused entry is done for the pass, the run persists AD-8's
  `notBefore` and **aborts non-zero** (Consistency Conventions, *Error shape*). Any other failure leaves its entry
  open there. The constants and the count are in `packages/sync/src/chunk/run-chunk/entry-failures.ts`, binding under AD-0.

  **In `core`, `lastSearchId` and `lastSearchLeague` enter
  no ranking term.** Rare Jewels code reads them (AD-49, AD-51), and the `lastSearchEmpty` rule above
  reads `lastSearchLeague`. The league test of a stored `no-listings` is one `core` function, which `sync` calls too.

### AD-10 — Provenance and freshness ride on every derived value and propagate upward

- **Binds:** `contracts`, `core`, `web`
- **Prevents:** a uniform-prior placeholder being quietly trusted months later with
  nothing on screen to reveal it, and a partially refreshed dataset reading as a current
  one.
- **Rule:** Every probability carries its source, and every price carries its observation
  timestamp and league. Provenance is a **three-value total order**, weakest first:

  | Rank | Provenance | Means | Arises from |
  | --- | --- | --- | --- |
  | 0 | `absent` | not an estimate at all — an upper bound | a `partial` pool (AD-17), and nowhere else |
  | 1 | `uniform-prior` | the weight was invented | `weightSource: "absent"` |
  | 2 | `measured` | measured by someone (never ground truth) | `weightSource: "published"` or `"not-in-game"` |

  **The `weightSource` mapping is stated here and in one place**, because
  `"absent"` → `uniform-prior` is correct and `"absent"` → provenance `absent` is the
  reading the shared word invites and is wrong. `absent` is a `core`-side value that must
  never appear in a file, and `web` must never print `weightSource`'s own words on screen.

  **A `"not-in-game"` tier is an input and maps to `measured`.** Its `weight` of `0` is the
  producer's deliberate override from a hand-kept list (`WEIGHTS-FILE-SCHEMA.md` `6.1.0`),
  not a filler, so the weight is known and not invented. Wherever the eligible set holds
  the tier, it is an input like any other entry, so it enters the Provenance fold below and
  never weakens it. The fold must not
  skip it as a non-input, and must not map it to `uniform-prior`. This binds the fold only:
  a formula that skips a weight-0 draw (`affixProbability` in `packages/core/src/probability.ts`) is unaffected.

  `core` propagates the **weakest provenance and the oldest timestamp** of every input
  into each derived figure, **with no exception**. What counts as
  an input is scoped below: for a probability by its eligible set, and for a crafted row's
  timestamp by its summands.

  **A probability's inputs are exactly the entries its formula sums, numerator and
  denominator alike:** the recipe's eligible set of both slots, `E_P ∪ E_S`
  (`eligible` and `affixProbability` in `packages/core/src/probability.ts`), for each tracked entry that is a summand of the
  `(itemClass, recipe, L)` triple (AD-17). The scope is stated here because "every input" has several readings that give
  different labels. A tier below the recipe's floor is not an input, because the figure
  does not rest on it. A `weightSource: "absent"` tier inside the eligible set weakens the
  denominator **in fact** and not merely in label, so the containment-set-only reading
  would understate what the figure rests on. **The consequence is deliberate and is not a
  defect:** one invented tier anywhere in the eligible set makes every probability of that
  triple read `uniform-prior`, so the provenance badge discriminates **between ranked rows**
  rather than within one. The label belongs to the triple, so **two recipes on one Item Class
  may carry different labels**, and a recipe or Crafting Item Level switch may change the
  mark on a class's row.
  The `absent` rank is not scoped this way: a `partial` pool gives `absent` under every
  recipe, because coverage is read on the unrestricted pool (AD-17). `web` must render a
  figure resting on anything below `measured` visibly differently from one resting on
  `measured`. **Two render treatments, not three.**

  **A crafted row's timestamp inputs are its summands only** — the priced entries its EV
  rests on (AD-17) — so its timestamp is the oldest `observedAt` among them. **The currency
  rates its Craft Cost uses are not timestamp inputs.** A row with no summand falls back to
  the oldest `lastAttemptedAt` among its item class's non-pruned tracked entries that have
  one, and to *never attempted* only when none of them has one. **`core` publishes this
  timestamp, the fallback included**, and `web` derives none; the treatment is
  `EXPERIENCE.md`'s crafted Age. This is the scope of "every input" for the timestamp; the
  Provenance scope above is unchanged.

  **An unrankable `(itemClass, recipe)` pair carries no Provenance**, because it has no
  figure to label. The one exception is a `partial` pool, whose probabilities carry
  `absent` (AD-17). Whatever mark the appendix shows beside a reason is a view treatment
  of that reason, owned by UX, and not a Provenance that `core` derives.

  **Freshness is a per-row verdict, never a dataset-level timestamp** (FR-12), because AD-7
  guarantees rows refresh at different times. **`core` computes the verdict and `web` renders
  it.** A freshness cut-off exists. `core` applies it to the age the entry actually reports:
  `observedAt` where an observation exists and `lastAttemptedAt` otherwise (AD-9). `core`
  reads that age against a clock that the caller passes in (AD-1). `web` applies no cut-off
  of its own. The verdict is AD-17's *Price trust*.

  **The cut-off's value is `EXPERIENCE.md`'s** (*Price trust*). `core` holds it as a named
  constant beside the verdict. It is deliberately not a `data/config.json` field (AD-19) and
  not an eighth fetched artifact (AD-24). No artifact carries it across a boundary, so a
  change to it is a `core` change and a redeploy.

### AD-11 — Weights are a consumed file of raw tiers, and containment resolves the overlap

- **Binds:** `core`, `contracts`, `sync`, weights producers
- **Prevents:** every weight producer having to understand crafting recipes; two consumers
  normalising raw weights differently; the app growing a scraper of its own; a contract no
  producer can satisfy; a pool denominator that double-counts a multi-stat modifier; and
  the permanent loss of the fact that two stats always roll together (GM-14), which nobody can
  reconstruct once the source row is split.
- **Rule:** The app consumes a file conforming to `WEIGHTS-FILE-SCHEMA.md` **`7.0.0`**,
  and never produces one. Any producer
  that satisfies the contract is acceptable, and the app does not depend on which one
  wrote the file.

  **`core` refuses a file of any other major version as unknown** (Consistency
  Conventions). Every entry carries a required **`modGroup`** — the entry's mod group
  (GM-15), which AD-17 needs to condition the second affix draw. The
  normative `className` grammar is part of the contract, because AD-16 derives a class
  discriminator from that key (`buildSearchBody`).

  **One entry is one tier of one modifier, and an entry and a source row are the same
  thing.** An entry carries `sourceModifierId`, `modGroup`, `addsTags`, `blockedByTags`, `itemLevelMin`,
  `weight`, `weightSource`, and **`lines[]`** — that tier's stat lines nested inside it, each line carrying its own
  `statId` (or **`null`**, where the producer resolved none) and its `ranges` **verbatim**,
  exactly as the source published them. The tier's weight is carried **once**, on the
  entry. **The producer performs no split, no aggregation, no normalisation and no value
  derivation.** A `null` `statId` is data and never a file error. The producer declares a
  pool's completeness under its own rule (`WEIGHTS-FILE-SCHEMA.md` `7.0.0`), and `core`
  never infers `partial` from a `null` line.

  **All of one entry's lines roll together as a single draw** (GM-14). That fact is the only thing `core` cannot reconstruct
  once it is lost, and it is why the lines are nested rather than flattened. `core` reads
  co-occurrence directly off one entry's `lines` (AD-17). In valuation `core` never reads
  `sourceModifierId` at all; it reads it at load, for the duplicate-entry check. **`core`
  reads `modGroup`, `addsTags` and `blockedByTags` for AD-17's exclusion only, and never parses `sourceModifierId` to
  recover it.**

  **Tiers overlap in value space, and the file reports the overlap rather than resolving
  it.** For a modifier whose text carries more than one `#`, the value axis does not
  partition the tier axis (GM-19).

  **A line's filter-comparable interval is derived, and `core` derives it the one way, in
  one place — `interval` in `packages/core/src/probability.ts`, binding under AD-0.** The unit is the
  quantity the trade stat filter compares: for a two-`#` line, the **average** of its two
  values (GM-31). The derivation must be **exactly
  representable**, because AD-17 compares a curator's declared edge against a derived edge
  for exact equality, and a line carries at most two `#` (GM-18, `WEIGHTS-FILE-SCHEMA.md`), so the
  division is exact.

  **A tier's own interval gives the overlap to the tier below.** Where a tier's interval
  begins inside the interval of another tier of the same line set in the class's slot pool
  whose `weight` is above 0, its **own interval** begins at the first value the line can
  take above the highest such maximum. So tier N's minimum never meets tier N-1's maximum.
  **"Below" means lower in value, whatever the two tiers' levels:** a higher-level tier whose
  interval begins lower keeps the overlap, and the lower-level tier gives it up.
  A weight-0 tier cannot roll, so it narrows no tier; the `weight` read is the entry's own,
  never AD-17's tag exclusion. The slot pool is read unscoped, so a tier has one own
  interval at every Crafting Item Level and under every recipe. Where tiers do not overlap, the own interval is the interval, and a tier whose own
  interval would be empty keeps its interval. The derivation is `ownInterval` in
  `packages/core/src/probability.ts`, binding under AD-0, and it is exact for the reason above.

  **Containment is whole-tier, over the tier's own interval.** A tier whose own interval lies wholly inside a
  tracked band contributes its **whole weight, once**; a tier only **partly** covered
  contributes **nothing** to that band's numerator, and that is not an error. It still
  enters the denominator like any other entry in scope. **A hybrid reference contains a tier
  only when the tier's line set equals the reference's and every line is covered.** The
  `contains` predicate and the rules that ride with it are `isCovering` and `isContaining` in
  `packages/core/src/probability.ts`, binding under AD-0. **A roll of tier N inside tier
  N-1's interval counts in tier N's probability, and the search of tier N-1's band finds it.**
  That is part of the accepted residual below (FR-29).

  Every overlapping tier contributing its full weight would over-count, inflating that
  base's `ΣP` above 1 and handing it the top of the ranking.

  **What whole-tier containment costs, stated rather than implied.** Every probability that a
  partly covered tier affects is an **understatement**, and the error is **uneven** across base types, so it
  **reorders** rather than shifts. The own interval adds the opposite error on a smaller
  scale: tier N counts whole while its rolls among the shared values sit in tier N-1's
  search, never in its own. Two things blunt it. AD-16 sorts ascending and takes the
  cheapest ten, while a tier excluded for reaching past the band's ceiling sits at the top of
  the band by construction — so the population dropped from the numerator is largely the
  population the price estimate never sees, and the two errors do not compound. AD-17's edge
  alignment rejects a band whose ceiling reaches into a tier the band does not contain.

  **Neither is a bound, and this AD does not claim one. Two shapes escape, and both
  mitigations are ceiling-side.** Edge alignment compares a band only against its **own
  containment set**, so an excluded tier that is *flush* with a band edge is invisible to
  it: where two tiers share a `statId` and a maximum — T7 `[43, 56.5]` at weight 900 and
  T8 `[50, 56.5]` at weight 100 — the band `[50, 56.5]` aligns perfectly, contains T8,
  silently drops nine tenths of the mass, and is priced on T7's cheap items — a **flush
  intrusion**. A scoped same-`statId` tier whose interval covers the band's `valueMin`
  without being contained and without sharing an edge is a **floor intrusion**, and it is
  the worse case: it sits at the cheap end of the priced sample, which is the end AD-16's
  ascending sort takes ten of, so the band carries the tracked tier's weight while the
  estimate carries the intruder's price, and below AD-17's threshold the summand truncates
  and takes the tracked tier's mass with it. A `56.0 – 80.0` band over
  T7 `[43.0, 56.5]` / T8 `[56.0, 80.0]` is exactly that shape, and edge alignment
  (`packages/core/src/cross-file/edge-alignment.ts`) accepts it. Nothing in the
  contract prevents either shape. **The residual is accepted as is (FR-29):** no check,
  measurement or remedy is built for it.

  **`gamePatch` is operator-asserted, and no component derives it.** Neither the
  producer's sources nor the trade API states a patch version, so a producer takes it as a
  required run-time input and refuses to run without it rather than emitting a default.
  `core` does not parse it and must not branch on it. `web` surfaces it beside
  `producer.id` and `producer.generatedAt`.

  **The file is a prerequisite, not a convenience.** The trade API exposes no pool
  membership, no tier, no item-level availability and no spawn weight (AD-25), so nothing
  in this system can derive what the file carries. Until a conforming file exists, AD-17
  makes every **crafted item class** unrankable, and that outcome is the honest one; **raw
  entries need no pool and still rank** on AD-17's separate branch, so the Raw Base price list
  survives the file's absence. A uniform-prior file
  (every `weight: 1`, `weightSource: "absent"`) remains a valid *weighting* shortcut, and
  is never a *sourcing* shortcut.

  **What `core` can check, and what it cannot.** `core` checks the shape rules,
  the duplicate-`sourceModifierId` rule and the pool rules that `WEIGHTS-FILE-SCHEMA.md`
  lists. It has **no arithmetic audit of the producer's work at all**: a dropped tier and a
  dropped stat line now rest entirely on the producer's `poolCoverage` assertion, and the
  quiet case — a second tier publishing one `statId`, so no error fires while a numerator
  deflates — has nothing behind it.

### AD-12 — The workload is declared and curated, and the search budget is the ceiling

- **Binds:** `sync`, `contracts`, `web`, curation workflow
- **Prevents:** an unbounded, unreviewable request budget; curation becoming a
  mutable-store feature that forces a server into a static architecture; an unenumerated
  second workload silently consuming the same bucket; and the named risk — *"a
  stale top five that the user trusts is worse than no tool"* — becoming the steady state
  because nothing ever prompts a review.
- **Rule:** Exactly **four** sources generate a trade request, beside AD-13's explicit
  re-recording command, and nothing else does:

  | Source | Cadence | Cost |
  | --- | --- | --- |
  | `data/tracked.json` — combinations to price | every chunk | one search + one fetch per entry |
  | League validation against the live leagues endpoint (AD-19) | once per run | one request |
  | Session probe (AD-30) | the pricing search that settles the auth state: once per process, when a valid cookie is not held off. One more after each search that settles nothing. | none of its own: it is the entry's search, counted here and not under the tracked list |
  | Catalogue refresh (AD-25) | explicit command, patch cadence, never on the chunk path | four requests |

  **`data/currencies.json` is not a source.** AD-20 makes it a committed
  file, which `sync` reads and never fetches. Under the rare-jewels profile, another tracked list
  takes the place of `data/tracked.json` (AD-46), so the count of sources does not grow.
  A fifth concurrent source is an amendment to this AD, not an implementation detail.
  `sync-report.json` must report requests consumed **per source a chunk spends** — the
  tracked list, league validation and the session probe (`session-probe`) — so budget drift
  is observable per cause. **The
  catalogue refresh is not a figure there:** the report describes one chunk, the refresh
  never runs on the chunk path, and a count written by the refresh process would give the
  report a second writer (AD-3) and be overwritten by the next chunk. The refresh command
  prints its own request count when it finishes.

  **Three run-start gates stand in front of the sources a chunk spends**, and their consequences
  differ by design. `sync` validates every tracked id against the catalogue (AD-9) — a
  per-entry condition, so the entry is marked `unresolvable` and the run continues.
  `sync` runs `core`'s cross-file validation of `data/tracked.json` against the weights
  file — **every cross-file check** (AD-17) — as one gate. `sync` validates the configured league
  (AD-19). A league mismatch or a cross-file failure invalidates the run's premise, so the
  run **aborts**, and **a cross-file failure is recorded in `sync-report.json`** with the
  failing check's payload (AD-17), so the abort is visible on the surface `web` already
  reads and not only in an exit code nobody watches. **An aborting run still writes
  `sync-report.json`** — that file alone, by AD-3's path, with `dataset.json`
  untouched, and `sync-progress.json` too unless it takes a pause from memory (AD-8) — because a run that aborts without recording why leaves
  nothing to diagnose. The report reaches the site on the player's next push, like every other
  sync output (AD-3). The league gate does the same. This rule covers the gate aborts only;
  the abort of `sync:batch` after a refused entry (AD-9) happens mid-chunk and is not a gate abort.

  **The gates run in cost order, free before costly**, under the lock and in exactly this
  sequence: AD-8's `notBefore` check; the file loads and their load-time validation, including AD-7's
  pinned-cap inequality; the catalogue check; the cross-file gate, or the `weights-absent`
  record in its place; the rotation order (AD-7); then the league gate, the only one
  that costs a request; then the rotation. No request precedes an offline check that could
  have aborted the run. Because the order exists before the league request, **a league
  request that gets no answer — a 429, a 5xx, a timeout — is a chunk yield with no entry
  attempted**, not an abort: it publishes the catalogue marks like any yielded chunk, and
  its not-reached figure counts every entry the order made eligible (AD-7). A league
  **mismatch** still aborts and writes the report alone: the catalogue check's marks and
  records are discarded with the dataset write, since the next run that passes the gate
  recomputes them, and the report carries the `league-mismatch` record plus the records it
  carries forward.

  **An absent `weights.json` is not a cross-file failure — there is no cross-file to check.**
  `sync` skips that gate, records the absence in `sync-report.json`, and **runs normally**:
  pricing a tracked entry needs the trade API and the catalogue, never the weights file. The
  distinction is load-bearing, because AD-24 makes an absent weights file the product's
  day-one state; a gate that aborted on it would leave the dataset unpopulatable during
  exactly the phase the product ships in, with `web` rendering an empty ranking it could never
  fill. A weights file that is **present and fails** still aborts. Only the league gate costs a request; the other two exist precisely to
  stop budget being spent on a configuration that cannot be ranked.

  **Curation is an edit and a commit.** No component writes either workload file at
  runtime. `TrackedEntry` carries an explicit `status` of `active`, `pinned` or `pruned`
  as **schema members, not conventions**. `pinned` means *refreshed ahead of the
  rotation and exempt from it*, on the cadence of AD-7's row 1 and subject to AD-7's cap. `pruned` is a **tombstone** carrying its reason:
  `sync` excludes it from the workload **and** AD-17's sum excludes it from `tracked(class)`,
  because pruning that left the last-good price contributing would be a no-op on the
  ranking. `sync-report.json` records the date of the last tracked-list edit, **derived by
  `sync`, never from a hand-maintained field**, because a field the curator must remember to
  update is exactly the kind of memorised number this tool exists to abolish. **Two clocks
  answer, in one fixed order:** first the author date of the last commit touching
  `data/tracked.json`, read through the git port's one operation (AD-3); where git yields no
  date, the file's last-modified time, read through the filesystem port (AD-1). **The date is
  tagged with the clock that produced it** — `git-author-date` or `file-modified` — and no
  component drops the tag, because a committed edit and an edit that may never have been
  committed mean different things to the player reading the date (FR-12). `contracts` writes
  the order once, so `sync` and `sync:dry` cannot resolve it differently. Where the file has
  commit history, an uncommitted working-tree edit does not move the date. Where neither clock
  answers, there is no date at all, which `web` renders as *unknown* and never as a
  placeholder (AD-9's rule for absence). `web`
  surfaces the tracked list's age, so a list running unattended is visible as such.

  **The ceiling is denominated in searches, not in entries.** A full refresh is held to
  `prd.md` SM-C1's figure. The same search limit also serves retries, the catalogue refresh,
  the per-run leagues check and the session probe — the only other three of AD-12's four
  request sources — and the limit is the one the trade API publishes in its rate-limit
  headers (AD-8), never a number this spine fixes; `sync-report.json` reports what each
  source spends. The ceiling stays denominated against the
  unauthenticated budget: AD-30's cookie is opt-in and may drop mid-run, so a full refresh
  must complete without it, at the pace `prd.md` SM-C1 and UJ-6 accept for that case. One tracked entry always costs one search. Currency rates
  (AD-20) and a recipe's ranking effect (AD-4, AD-17) cost nothing at sync time: rates are
  committed data that `sync` never fetches, and a second recipe changes only what `core` computes at
  read time against prices already synced. **`pinned` entries spend from that
  headroom differently** — a search on each refresh of AD-7's row 1, so their daily cost scales with
  that cadence rather than with list size, which is the real reason AD-7's cap
  exists.

  **Every price in the system is an asking price.** The system never observes a sale, and
  the view must not present an estimate as a realised value.

  **Three facts raise a sync problem (FR-24, FR-25), and each has one source `web` reads.**
  `web` derives none of them from an age or from a check failure.

  | Problem | Count source |
  | --- | --- |
  | Broken entries | the non-pruned dataset entries whose state is `unresolvable` (AD-9), not the report's `unresolvable` records. Those records survive until the player's edit, so they outlive a recovered id |
  | Starved pinned entries | the `pinned-starvation` record that matches the loaded curation (AD-7). `pinnedCount − pinnedRefreshed` is the number left out |
  | Stale game patch | **none, so the problem cannot fire in v1** |

  **No source names the current game patch.** The weights file's `gamePatch` is the patch
  that the producer asserts it measured. A comparison needs a second value, and no artifact
  carries one. `web` may not ask the game (AD-15), and `sync` has no patch fetch (AD-12's
  sources). The Sync Report shows `gamePatch` as attribution. A source amends AD-3's artifact
  list (a `sync-report.json` member, or a weights-contract field). This AD defers that
  amendment.

### AD-13 — The test path has zero network

- **Binds:** all
- **Prevents:** any automated test depending on a live, rate-limited third party, which
  would end unattended agent development — the brief's hardest requirement.
- **Rule:** No test, at any level, may make a real network call. MSW's
  `onUnhandledRequest` is a **callback** that records the URL and throws. A global
  `afterEach` fails the test and names each escaped URL. The `"error"` string is not
  enough: a test body that swallows the rejection still passes. The guard is
  `test/setup.ts`, which binds under AD-0. External responses are real captured trade-API
  payloads, committed as
  fixtures. Re-recording is a separate, explicitly-invoked command and is never part of a
  test run.

### AD-15 — The browser writes nothing; there is no backend

- **Binds:** `web`
- **Prevents:** an agent quietly introducing a server, an account, or per-user
  persistence — each of which contradicts the single-user, static, zero-upkeep premise.
- **Rule:** `web` is a static bundle. `web` performs no authenticated request, stores no
  server-side state, and has no write path to anything but the viewer's own browser
  storage. Any requirement that appears to need a backend is escalated, not implemented.

  **An outbound link the player clicks is permitted and is not an exception.** A
  `target="_blank" rel="noopener"` link to the trade site issues no request from the page
  and leaves the page unchanged, so it is neither a write path nor the runtime call AD-24
  forbids. The distinction is **who acts**. **The consequence runs the other way too:**
  because `web` may not make the call, it asks the trade site for no search identifier, so
  an identifier that a link targets is one that the site gave to `sync` and `sync` persisted (AD-9). A link
  that holds the whole search in its address needs no identifier (GM-88), and AD-54 owns the
  one use.

  **A download the player starts is permitted on the same test.** `web` may hand the
  browser a file it built in memory (a `Blob` behind an `<a download>`), and the browser's
  save is the player's act, so it is not a write path. **A write the page performs itself
  is one:** the File System Access API, or any other write to a file the page names, needs
  an amendment to this AD. AD-31 is the one use.

### AD-16 — The price estimate is the cheapest live instant-buyout listings

- **Binds:** `sync`, `core`, `contracts`
- **Prevents:** the single most load-bearing definition in the product being left to
  whichever agent writes the syncer. The brief calls this *"the product; everything else
  is presentation."*
- **Rule:** For each tracked entry, `sync` issues **one search and one fetch of the
  cheapest 10 result ids**, building the search from the entry, the catalogue and the
  condition table:

  | Query field | Value |
  | --- | --- |
  | **the unit filter** | **`raw` entry:** `query.type` (top level, **not** a filter) = the entry's `baseTypeId`, verbatim. **`crafted` entry:** `type_filters.category` = the entry's `categoryId`, verbatim, **plus the class discriminator below**. The two branches are chosen by the entry's kind (AD-5) and never mixed |
  | **the class discriminator** | **`crafted` entry only.** Derived from the entry's `className` (`buildSearchBody`) and emitted as one of: an `equipment_filters` **defence signature**; `query.type` carrying the class's base type, for `jewel`; or **nothing at all**, where the entry's `categoryId` carries one class and the category filter is already exact, and for `armour.shield` (below) |
  | `type_filters.rarity` | `magic` for a `crafted` entry, `normal` for a `raw` entry |
  | `type_filters.ilvl` | **`raw` entry only:** `min` = the entry's `itemLevelMin`. A `crafted` entry emits no item-level filter |
  | stat filters | **one per distinct `statId`** across both affixes, in one `and` group: a `banded` line carries **both `min` and `max`**; a `valueless` line carries the stat id and **no edges at all**. A `hybrid` reference contributes one filter per line, and a **summed `statId`** is **one** filter, below |
  | **the condition filter** | **every entry**, either kind: `conditionFiltersOf` keyed by the entry's `categoryId`, a hand-kept `sync` constant (`packages/sync/src/pricing/condition-filters.ts`, binding under AD-0), appended to the stat filters' `and` group. A category with no row adds nothing. It prices a base in the condition `prd.md` FR-3 names. An entry whose own line names a condition stat id is refused before any request |
  | `query.status` | `{"option": "securable"}`, **always emitted** — the option `/api/trade2/data/filters` labels **"Instant Buyout"** |
  | `trade_filters` | **never emitted** — see below |
  | `sort` | price **ascending** |

  **`query.status` is the instant-buyout limb, and `trade_filters.sale_type` is not
  emitted at all.** Emitting it as well would be an unmeasured second predicate over the
  population AD-17 weighs.

  **No price option is emitted, so the search returns a listing in any currency.** The
  body carries no `trade_filters` key: the trade site applies its default price option
  (GM-64), which narrows no currency (GM-65); a named option such as `exalted_divine` is a
  filter (GM-34) and would hide every listing in the other currencies. `sync` converts each fetched
  listing to divine with the committed rates, and a listing in a currency with no current
  rate counts as 0 divine (AD-20). **The one narrowing in this AD that is a choice is the
  condition filter**: it drops every listing not in the condition FR-3 prices, so a rarely
  listed base type, such as a rare tablet type, shows `no-listings` more often.

  Three traps make this costly to get right in code, and all three are recorded with their
  evidence in `buildSearchBody` (`packages/sync/src/pricing/search-body.ts`) and its tests, binding
  under AD-0: `type_filters.category`
  and a `raw` entry's `query.type` are **not interchangeable**, neither is derivable from
  the other, and a `raw` entry never carries a category while a `crafted` entry never
  carries `query.type` **except as its `jewel` discriminator**, which is the one place the
  two shapes legitimately meet; passing the band's
  `max` as well as its `min` is what keeps the priced population the one AD-17 weighed;
  and a multi-`#` stat filters on one derived value, the average (GM-31, AD-11).

  **A summed `statId` — one named by both affixes — is sent as one filter over the sum of
  the two bands.** The trade site sums one `statId` across the item's mods (GM-33), so two
  per-slot filters on one id would each compare the summed value and match the wrong
  population. The edges and the operand rules are `summedInterval` in
  `packages/contracts/src/overlap.ts` and `buildSearchBody`, binding under AD-0.

  **Accepted effect: a summed filter prices a wider population than AD-17 weighs.** The
  summed interval admits value splits, and even single-slot items, that per-slot
  containment excludes. This is accepted with no mitigation (`buildSearchBody`).

  **`sync` emits a band edge exactly as the derivation produces it, and may not round.**
  Rounding a half-integer to reach an integer filter would silently price a different
  population than the one AD-17 weighed, which is the same defect as trap 3 reached from the
  adapter side. If the filter turns out to reject non-integer edges, that is a failure to
  surface, not one to paper over here.

  The `PriceObservation` is the **mean of the two cheapest readable listings of the
  fetch, by divine value** (AD-20), and the one listing's value when only one is readable.
  A listing in a currency with no current rate has divine value 0 (AD-20). `sync` orders
  the readable listings by unrounded divine value, and a tie keeps result order. The
  observation is recorded with the number of readable listings fetched, rated or not, not
  two: the others are counted, never priced, so `sampleSize` measures depth for the trust
  rule. The mean is taken over unrounded divine values and rounded once. Its exchange
  observation is the rate of the first of the two listings that is rated and not in
  divine, or divine's own rate when there is none.

  **`sync` records the search identifier on the entry rather than on the observation**
  (AD-9), whenever the trade site answers the search, **whatever that answer contains**.
  The identifier is the response's top-level **`id`** field; `tradeId` is not it.

  **A crafted search prices the class, not any one base in it, and that is the product's
  choice rather than a limitation** — `prd.md` FR-1 owns it, and the spread it produces is
  stated there. What this AD owns is the mechanical consequence: the priced population is
  every base type **in the class**, so the payout term describes the class while the
  probability term (AD-17) describes that same class's pool. The two are scoped to **one**
  class; over item level they differ by `prd.md` FR-1. `core` does not correct for the
  within-class spread and must not weight the sample.

  **No base outside the class contributes to a crafted row's price** — `prd.md` FR-1 states
  that as an absolute, and the class discriminator is what makes it true. It is exact in
  every fan-out category except `armour.shield` (below), at no extra search.

  **The discriminator is exact for five of the six fan-out categories.** Measured against
  `data/weights.json` of 2026-12-30, 6 of 30 categories fan out over 35 of 59 classes, and they
  split in three:

  - **Four armour families — 25 classes — are separated completely by defence.** The classes
    of a family are exactly the distinct non-empty subsets of {armour, evasion, energy
    shield}: `armour.chest` carries all seven, `armour.boots` / `armour.gloves` /
    `armour.helmet` carry six each (the seven less the triple). **No sibling shares a triple**, so a signature of `min 1` on
    each defence the class has and `max 0` on each it lacks admits exactly one class.
  - **`jewel`'s eight classes carry no defences at all** and are separated by `query.type`
    instead, because a jewel class's name is a base type name (GM-22, `buildSearchBody`).
  - **`armour.shield`'s two classes, `Targes` and `Tower_Shields`, are not separated.** Their names
    carry no defence suffix, and `buildSearchBody` emits no discriminator for them, so two entries
    with the same modifiers give the same search. A crafted entry of either class would be priced across both, and the class
    discriminability check (AD-17) passes it today. No crafted shield is tracked.

  **The `max 0` half cannot be contradicted by the Combination's own stat filters.** The
  defence types decide the rollable pool (GM-21), and that is exactly what the weights
  file's inner rung encodes: no
  energy-shield modifier sits in a `Body_Armours_dex` pool, so a dex chest cannot roll one
  and cannot be excluded by `es: {"max": 0}`. A curator cannot author the contradictory
  entry; were one authored anyway, the empty containment set (AD-17) rejects it at load with
  the offending reference named, rather than ranking it on a guess. Across all 25
  defence-suffixed classes, no pool carries a flat modifier granting a defence its class
  lacks, so the filter and the pool agree by construction.

  **The `jewel` arm emits `query.type` beside `type_filters.category`, and both are
  emitted.** The two
  cannot disagree, since a jewel base type is in category `jewel` by construction.
  **This is the one shape in which a crafted search carries `query.type`**: the
  category/type trap forbids the wrong **value** in either field, and a `raw`
  entry carrying a category. It does not forbid this.

  **`prd.md` FR-1's class-purity guarantee is load-bearing on `query.type` as the jewel
  discriminator.** Separating jewel classes by stat filters instead discriminates only
  *usually*, so adopting it for any class must route back to `prd.md` FR-1 first.

  Four further effects are accepted and recorded rather than corrected. First, the trade
  sort is per listing currency (GM-35), so the ten fetched listings may not be the
  globally cheapest ten. `sync` orders the fetched listings by divine value for that
  reason, so the pair priced is the two cheapest of the ten, but a cheaper listing past the
  tenth result is not seen, and no second fetch looks for it. Second, **a listing in a
  currency with no current rate counts as 0 divine** (AD-20), so an entry with two or more
  such listings in its fetch, or whose only readable listing is one, prices at the 0.0001
  floor, and an entry with one beside rated listings prices at half its cheapest rated
  listing, until the player adds that currency's rate. Third, fewer than 10 results is
  valid and records the true count; a fetch with zero readable listings gives no
  observation, and AD-9 gives the state. Fourth, **the priced population is deliberately wider than the weighted
  one** — a band containing one tier still admits the neighbouring tier's tail, which
  neither the search nor the curator can exclude (AD-11). *[ASSUMPTION]* What keeps that
  mismatch cheap is this AD's own ascending sort, which sees the excluded tail last, plus
  AD-17's edge alignment.

### AD-17 — Valuation: the ranking function, its probability term, its threshold and its unit

- **Binds:** `core`, `web`, `contracts`, `sync`
- **Prevents:** three mutually satisfying readings of "threshold-truncated expected value"
  producing three different orderings from identical data; a view whose dial is
  denominated differently from the value it filters; and two builders deriving different
  probabilities from the same weights file, which silently reorders the entire ranked list
  rather than failing.
- **Rule:** **The ranked list carries two kinds of row and they are ranked by two different
  branches over two different units** — a crafted row is an item class, a raw row is a
  base type (AD-5). One ordering holds both, and every row states which unit it names.

  For an `(itemClass, recipe)` pair at the Crafting Item Level `L` — `itemClass` being the
  `(categoryId, className)` pair of AD-5, and the pair's entries being `crafted`:

  ```
  EV = ( Σ  P(combo) × price(combo) )  −  craftCost(class, recipe, L)
        combo ∈ tracked(class), combo.itemLevelMin ≤ L, reachable(combo, recipe, L),
        state = priced, price(combo) ≥ threshold
  ```

  The threshold compares against a combination's **gross** price, not the price net of
  craft cost. `core` subtracts craft cost **once** from the summed expected payout, not
  once per combination, because it is the cost of one attempt, failures included.

  **`craftCost` is the expected cost of one attempt under `prd.md` FR-26's stop-early
  rule**, not the price of the recipe's orbs:

  ```
  craftCost(class, recipe, L) = transmute + share × augment

          Σ { e.weight : e ∈ U }
  share = ──────────────────────    U = ⋃ useful(combo) over the pair's summands
           W_prefix + W_suffix
  ```

  `transmute` is the cost of the recipe's **first** currency line and `augment` is the cost
  of the rest (AD-20). **Craft Cost charges a recipe's first currency line as the
  transmute**, because a craft starts with the transmute (GM-1), so `recipes.json` lists
  that orb first. `W_prefix + W_suffix` is the
  eligible weight the transmute draws from, below. `useful(combo)` is the **first-draw
  split** of `P(combo)`: the contained tiers of either slot whose term in the formula below
  is above zero — the tier is in the combination's contained set for its slot, and the other
  slot's contained set keeps positive weight after the tier's exclusion. A tier useful to
  several summands is in `U` once. A summand is exactly FR-1's counted Combination, so the
  share moves with prices and the threshold. FR-26 owns the rule's cases. The split is
  `combinationSplit` in `packages/core/src/probability.ts`, and the share and cost are
  `usefulShareOf` in `packages/core/src/rank-crafted-row.ts` and `expectedCraftCost` in
  `packages/core/src/craft-cost.ts`, binding under AD-0. The row's `craftCost` field carries
  this figure, and `core`'s `craftCost` function returns the recipe's full orb price. `web`
  owns how and where either is shown (AD-4, `EXPERIENCE.md`).
  **Threshold, all prices and craft cost are denominated in divine** (AD-20), and no other
  unit may cross a package boundary. `web` supplies the threshold as a value, renders the
  result, and computes no term.

  **`core` returns the summands, not only the total.** Each `RankedRow` carries its
  surviving summands — the combinations that passed the threshold — each with its own
  `P(combo)` and its `P(combo) × price(combo)` contribution, **in FR-2's order**. Its last
  tie-break, "by Combination", compares the canonical entry key under the byte-wise ordering
  the Conventions table fixes. Below-threshold combinations keep FR-2's order inside their
  group. `web` renders a prefix of that list and **chooses only how many to show**,
  which is a view constant. What `web` derives from a summand's `P(combo)` and its
  contribution over `grossPayout` for FR-8 is a display transform of returned values, not a
  ranking term (AD-4); `EXPERIENCE.md` owns the display. **The ranked list itself breaks ties the same
  way** — on the row's unit key, then the recipe id — so two builders produce the same order
  from the same files rather than the same *set* in two orders. **Because the two branches
  produce two key shapes, the tie-break compares the serialised canonical key of AD-5's
  arm**, never a bare string that a `categoryId` and a `baseTypeId` could both supply; a raw
  row has no recipe id and sorts before a crafted row at an equal `EV`, so the ordering is
  total across the mixed list rather than only within each branch. At an equal `EV` the
  kind therefore orders first, raw before crafted, and the serialised canonical key breaks
  ties only within a kind, so the key's own leading kind tag never decides between kinds.
  **A class whose summands all fall below the threshold ranks at `EV = −craftCost`** (FR-26), with an empty summand list — it is ranked, not unrankable, because the threshold excluding
  every outcome is an answer about that class and not an absence of data. **A class with no
  priced entry that counts at `L` is outside the ordering** (FR-1, `prd.md` FR-38): `core` returns it in its own group, sorted
  by the tie-break above. `EXPERIENCE.md` state 18 places it.

  **The ordering spans the cross product; the view renders one recipe's rows.** `core`
  ranks every `(itemClass, recipe)` pair inside the single ordering above — which is what
  gives the recipe-id tie-break work to do — and `web` renders only the rows whose recipe
  is the active one, so a crafted class appears on the page exactly once, under the recipe
  the player chose (FR-1). The cross product is therefore an **ordering-internal fact and
  never player-observable**: the recipe-id tie-break is asserted against the ordering
  `core` returns and never through the view, which cannot see the comparison it would be
  testing. Two consequences bind. **Any bound on the rendered list's length is applied
  after the recipe filter, never before** — a bound taken against the cross product and
  then filtered yields a short list, silently, with nothing in the system to report it.
  And **a raw row carries no recipe**, so it is rendered under both recipes unchanged: a
  recipe switch re-interleaves the mixed list without reordering the raw rows relative to
  each other. `[ADOPTED]` from `EXPERIENCE.md` and FR-1.

  **Raw bases rank on a separate branch.** A `raw` tracked entry is
  never a summand — at `P = 1` it would enter at certainty and swamp every crafted
  outcome. Its `EV` is its observed price with zero craft cost, ranked in the same list
  and labelled as an uncrafted base. **The threshold applies to a raw base exactly as to a
  combination's gross price:** a raw base whose observed price is below the threshold
  leaves the ordering for that threshold entirely — it has no craft cost to rank at, so
  the `EV = −craftCost` rule above does not give it a row at zero. **`core` returns it in a
  distinct below-threshold group, outside the ordering and outside the unrankable group**,
  so `web` has something to count without a term to compute (AD-4); whether `web` shows
  that group is a view decision, ranking it is not. `[ADOPTED]` from PRD
  FR-3 and `EXPERIENCE.md`'s `raw-base-row` component row.

  **Price trust is a verdict `core` computes on every row** (FR-9, FR-10, FR-12, AD-10).
  `core` returns it on the `RankedRow`, and beside every combination it returns, so `web`
  derives no trust fact. Its inputs are the entry's Price State (AD-9), its age under AD-10's
  clock, and its `sampleSize`. Every `PriceObservation` carries `sampleSize` as a required
  value of at least 1, so the verdict needs no new field. An **unreliable** price is a
  `priced` entry that is old or thin. The cut-off, the thin minimum and the share bound are
  `EXPERIENCE.md`'s *Price trust* values. `core` holds them as named constants. This AD cites
  them and never copies them.

  - **A raw row's verdict is its one entry's.**
  - **A crafted row's verdict** applies `EXPERIENCE.md`'s ordered rules, and the first match
    wins.
    Only the share rule needs a formula here:

    ```
                  Σ { P(combo) × price(combo) : combo ∈ priced(class, recipe), unreliable }
    unreliable% = ─────────────────────────────────────────────────────────────────────────
                  Σ { P(combo) × price(combo) : combo ∈ priced(class, recipe) }
    ```

    The row is rough when `unreliable%` reaches the share bound. `priced(class, recipe)` is
    **every** `priced` non-pruned crafted entry of the item class that counts at `L` under
    the recipe, **including those below the threshold**. So the verdict does not move when the player moves the threshold. The
    sums are gross, before craft cost. Pending and broken entries are in neither sum.
  - **The zero-gross fallback has no case.** A `priced` entry's price is strictly positive
    (`DivineAmountSchema`), and a ranked pair's probabilities are positive. So the
    denominator is zero only when no entry is `priced`. In that case the *no priced
    combination* rule has already matched. `core` implements no fallback.

  **Summands must be mutually exclusive.** The sum is over a partition, not a list. Two
  tracked entries on one item class whose outcome sets overlap would double-count,
  inflating that class's `ΣP` past 1 and handing it the top of the ranking. **Overlap is
  always rejected and never reconciled**; which unit rejects it, and with what consequence,
  follows the pair (below). A
  **predicate** defines overlap, not an enumeration of shapes — an enumerated list has
  twice been found to miss a case. The predicate, its branch ordering and its
  consequences are `areOverlapping` and `overlapBranches` in `packages/contracts/src/overlap.ts`, binding
  under AD-0. **One predicate
  covers all three reference kinds and summed `statId`s**; no kind gets its own overlap
  rule.

  **Where the pool cannot answer `coOccur`, the answer is `false` and the tracked list still
  loads.** A class absent from `weights.json`, and a class whose pool is `partial`, have no
  reading of that branch, and the two available behaviours are not equally safe. Refusing
  would take the whole site down over a class this AD has **already excluded from the
  ordering**, so the partition `coOccur` protects is never summed for that class and a missed
  double-count cannot reorder anything. `core` therefore answers `false`, renders, and
  reports the class's unrankability as it already would.

  **The scope of every crafted `EV` is the player's Crafting Item Level `L`, one value per
  ranking (`prd.md` FR-38).** `EV` is an expectation over one crafting act on one item
  population, so every summand of one `(itemClass, recipe, L)` is normalised against the
  same pool. `rank` drops every tracked entry with `itemLevelMin > L`, crafted or raw, before
  any grouping, and the Pick-up Filter evaluator drops it too (`prd.md` FR-38, AD-31). For a
  raw entry at or below `L`, `itemLevelMin` scopes only its price search (AD-16).

  **Probability is a ratio over a pool scoped by item level, and the same scope applies to
  both halves.** With `L` the Crafting Item Level and `cat` the entry's `(categoryId,
  className)` pair — **the item class, not its category half**:

  ```
  scoped(cat, slot, L) = { entry ∈ pool(cat, slot) : entry.itemLevelMin <= L }

                          Σ { e.weight : e ∈ scoped(cat, slot, L) ∧ isContaining(ref, e) }
  P(ref | cat, slot, L) = ────────────────────────────────────────────────────────────
                                  Σ { e.weight : e ∈ scoped(cat, slot, L) }
  ```

  **`pool(cat, slot)` is a direct lookup, not a resolution.** It is `bases[categoryId]
  [className][slot]` of the weights file, and the entry named both rungs (AD-5). No
  component searches for the pool, derives it, or falls back to a sibling class when the
  named one is absent — an absent pool is unrankability with a reason, below.

  **The denominator is a plain sum over entries** — one entry is one tier is one source
  row, counted once (AD-11), so the double-counting reading is unreachable. `ModifierReference` itself carries no item level: the scope comes from
  `L` and the weights entry's `itemLevelMin`, and from no third source.
  `P(combination)` is the probability that one crafting act lands both references, drawn
  as GM-1 to GM-3 state: **the first affix from the prefix and suffix pools combined, by
  weight** (GM-2), **and the second conditioned on the first by mod-group and blocking-tag
  exclusion** (GM-15, GM-16; `WEIGHTS-FILE-SCHEMA.md` *The exclusivity rule*). Over the
  eligible pools, the first affix is a prefix with probability `W_prefix / (W_prefix +
  W_suffix)`. The
  augment draws from the other slot's pool with every entry that shares the first affix's
  `modGroup`, or whose `blockedByTags` meets its `addsTags`, removed, and renormalises the rest. **A hybrid reference is one modifier in
  this formula**: its probability is the weight of the tiers it contains, never a product
  across its lines. The formula,
  and its order with the recipe floor below (scope to `L`, then the floor per modifier, renormalise, exclude, renormalise), are `affixProbability` and `combinationProbability` in
  `packages/core/src/probability.ts`, binding under AD-0.

  **Where no `modGroup` spans both slots of a class and no entry's `addsTags` meets an
  entry of the other slot's `blockedByTags`, the result is exactly `P(prefix) × P(suffix)`**;
  the exclusion exists so such a class is valued correctly rather than overstated. **An augment left with no eligible entry makes that `(itemClass,
  recipe)` pair unrankable with a reason, never a zero.**

  *[ASSUMPTION]* The model treats the crafting act as occurring at **exactly** `L`. The crafted search sends no item-level filter and prices every item level by
  choice, not by an API limit (`prd.md` FR-1).

  **The cross-file checks are defined once in `core`, and every shell holding both files
  runs them** — `web` at load, and **`sync` as a run-start gate before any priced entry
  consumes budget** (AD-12), a failure aborting the run non-zero and leaving
  the completions in `sync-progress.json` untouched. The development tool `pnpm tracked:check` calls the same
  `core` functions (`AGENT-WORKFLOW.md`). **The two shells differ in consequence by design.**
  `sync` aborts because a failed check means budget would be spent on a configuration
  that cannot be ranked. `web` **reports and still renders**: a cross-file failure is not
  an invalid artifact under AD-3 — each file is valid on its own — so `web` surfaces the
  failing check's payload, excludes the affected **item class** from the ordering
  as unrankable with that reason, and ranks every unaffected row normally, the same ruling
  the `coOccur` paragraph above gives for a pool that cannot answer — `[ADOPTED]` from PRD
  FR-33 and `EXPERIENCE.md`'s *Cross-file policy check failure* state. **The affected
  class is
  well-defined for every check**: each evaluates something belonging to a `crafted`
  tracked entry — a reference, or for class discriminability the entry's own
  `className` — and **every payload names that entry by its canonical key**, whose
  first elements are the `(categoryId, className)` pair. **Every cross-file check is crafted-only**
  — a `raw` entry carries no reference to check, and needs no discriminator because
  `query.type` already names exactly one base type — which under AD-5's split is now a
  property of the key rather than a condition each check restates.
  **The overlap predicate straddles the two kinds of check**,
  and its consequence follows the **pair** of entries, not one branch. A pair whose four
  references are all single-line never reaches `coOccur`, needs only `tracked.json`, is
  `contracts`' per-file validation, and refuses the artifact under AD-3. **A pair in which
  any of the four references is hybrid is evaluated whole by `core`**, because its verdict
  can depend on the weights file; it is the cross-file check in the table below and takes
  the per-class consequence. **`contracts` never refuses a pair that `core` would load.**
  `sync` imports `core`, so this adds no edge and no second implementation; a check
  re-implemented in a shell would be the divergence this rule prevents. The checks:

  | Check | Fails when | Mechanics |
  | --- | --- | --- |
  | **Edge alignment** | a `banded` reference's or a banded `hybrid` line's edges are not exactly the extremes of its containment set under the scope — the highest contained maximum, and the lowest contained tier's own minimum or its interval minimum (AD-11) — which is what closes the sentinel loophole that mere `valueMax` presence leaves open, and additionally catches a band that reaches into a tier it does not contain | `packages/core/src/cross-file/edge-alignment.ts` |
  | **Empty containment set** | a reference contains no entry under the scope — a validation error, never a `P = 0` | `packages/core/src/cross-file/empty-containment.ts` |
  | **`coOccur`** | two entries overlap under AD-17's predicate and any of their four references is hybrid, so a single item satisfies both and the partition is not a partition | `coOccur` in `packages/core/src/cross-file.ts`, `packages/contracts/src/overlap.ts` |
  | **Line-set completeness** | a reference names fewer lines than a tier its search reaches — a hybrid naming a subset of a tier's lines, or a single-line band reaching into a hybrid tier — or a hybrid's contained tiers span more than one `modGroup` | `lineSetCompleteness` in `packages/core/src/cross-file.ts` |
  | **Class discriminability** | the entry's `categoryId` carries **more than one** `className` in `weights.json`, and the entry's own `className` yields no class discriminator under `WEIGHTS-FILE-SCHEMA.md`'s `className` grammar — so AD-16 would price the entry across sibling classes while FR-1 guarantees it does not. **This is the only check that reads the weights file for something other than a pool**. It passes `armour.shield` today (AD-16) | `packages/core/src/cross-file/class-discriminability.ts` |
  | **Kind agreement** | **per line**: a **valueless** reference line has a **banded** scoped line on its `statId` — a line's kind is read from **whether its `ranges` is empty**, since the weights contract has no `kind` field. **A banded reference line never disagrees**, because a tier that rolls no number reads as the value 1, the band `[1, 1]`: one `statId` may carry a valueless tier beside a banded one (*"Loads an additional bolt"* is 1 beside the `[2, 2]` tier). The quantifier stays **universal, not existential** for that case: one banded line is a defect however many valueless lines agree. `contracts` separately owns the **within-file** half, which a per-file schema sees on its own | `packages/core/src/cross-file/kind-agreement.ts` |
  | **Co-rollable combination** | no prefix tier and suffix tier of the entry's containment sets under the scope can be on one item in either draw order: in each order the two share a `modGroup`, or the first's `addsTags` meets the second's `blockedByTags`. This is a validation error, never a `P = 0` | `packages/core/src/cross-file/co-rollable.ts` |

  **One null-line rule, reading only the weights file, decides every `statId: null` line**,
  and `tracked:lookup`, `core` and the `sync` gate all call the one `core` implementation,
  so they reach one verdict. The rule is `untrackableReason` in `packages/core/src/probability.ts`, binding under AD-0.

  **Where the weights file cannot answer, `core` marks the entry unvalidated rather than
  passing it**: with `weights.json` absent no check runs, and on a class that is absent from
  it or has a `partial` slot only class discriminability runs. **An unvalidated mark is never
  a failure** — the `sync` gate does not abort on it and `pnpm tracked:check` does not fail
  on it — and it changes no ranking, because AD-17 and AD-24 already make that class
  unrankable (`UnvalidatedMark` in `packages/core/src/cross-file.ts`).

  **The named modules carry the full force of this AD (AD-0).** Each check's mechanics —
  the quantifiers, the scope, the error payload — live in `packages/core/src/cross-file/` and
  `packages/core/src/cross-file.ts` and nowhere else, so a shell
  that re-derives one has diverged from this AD rather than from a style note.

  **Class discriminability is the one check whose `sync` abort saves the budget from being
  spent wrongly rather than pointlessly**, with line-set completeness sharing that property
  in part. The other four describe a configuration that
  cannot be ranked, so the requests would buy nothing; this one describes a configuration
  that would be ranked on a price gathered across sibling classes, which is worse than no
  price because nothing downstream can tell it apart from a good one. **It is a cross-file
  check and not a per-file one** because whether a discriminator is *needed* is a fact about
  the weights file's fan-out, while whether one can be *produced* is a fact about the
  tracked entry — no single file holds both. Where `weights.json` is absent the check does
  not run and nothing is lost: AD-24's day-one state makes every crafted entry unrankable
  already, and AD-16 still builds every crafted search without consulting that file (AD-5).

  **"Under the scope" in the checks table is a set of levels chosen per check, so that one
  verdict holds at every offered Crafting Item Level (`prd.md` FR-38).** The pool
  only gains tiers as the level rises. **The empty containment set and the
  co-rollable combination are evaluated at the entry's own `itemLevelMin`**: a wider pool
  cannot undo a pass of theirs. **Edge alignment is evaluated at the entry's own
  `itemLevelMin` and at every offered Crafting Item Level above it**: a wider pool can undo
  its pass, because a tier that
  enters above the floor can be contained by its own interval (AD-11) while its interval
  begins below the band. **`coOccur` (every hybrid pair, whatever the two floors),
  line-set completeness and kind agreement are evaluated at the highest offered Crafting
  Item Level**, or at a higher floor of the entry or pair: each searches the pool for a
  violating tier, and a tier present at a lower level is present there too. No level of any check is the player's `L`: the `sync` gate runs with
  no `L`. **Edge alignment is therefore not a general bound
  on containment's loss** — it tests a band only against its own containment set, and the
  shapes that escape it are AD-11's accepted residual (FR-29).

  **Adjacent tiers can be tracked apart, and a band spanning adjacent tiers is legitimate.**
  Tier N's own interval and tier N-1's interval are disjoint (AD-11), so two entries that
  differ only in those two tiers pass the overlap predicate, and each counts at its own
  floor (`prd.md` FR-22). The trade search cannot exclude tier N's lowest rolls from tier
  N-1's band, which is AD-11's residual. A curator may write a single tier's own interval,
  its interval, or **a run of whole adjacent tiers**; what a curator may not
  write is a band that contains one tier and clips another, which edge alignment rejects.
  **Prefer a single tier by default.** AD-16 prices a reference from the cheapest ten
  listings it matches, so a span is priced at the cheap end of the *whole* span while
  carrying both tiers' mass — and below AD-17's threshold that summand does not merely
  understate, it **truncates to zero and takes the good tier's mass with it**. Span a
  boundary only where the two tiers' prices are known to be close. The empty containment set keeps **both** its
  causes — a reference naming a tier that cannot roll at the floor, and a weights file that
  dropped the stat line while still declaring the pool `complete` — and `core` cannot
  distinguish them, so the error names the reference, its floor and the absence, and leaves
  the question of which document is at fault to the reader. **Nothing mechanical stands behind the second cause** (AD-11).

  **An item class whose pool is not `complete` is not ranked**, and both
  halves apply: its `(itemClass, recipe)` pairs leave the ordering entirely
  and return in a separate unrankable group with the reason,
  *and* every probability derived from a `partial` pool carries provenance `absent`
  (AD-10), because such a probability is an upper bound rather than an estimate. A class
  absent from the weights file is likewise unrankable; `core` has no other
  pool source and must not invent one. **Raw rows are unaffected** — the raw branch above
  never consults a pool, and under AD-5 a raw entry names a base type that no class's
  unrankability can reach.

  **`core` distinguishes the causes, because `prd.md` FR-4 spells each one and a reason
  the code cannot produce is a string nobody can trust.** The named `(categoryId, className)`
  is either present in `bases` or it is not, which separates *absent from the weights file*
  from *the producer declared a pool it could not guarantee* on a direct lookup with nothing
  inferred. **A further cause is FR-4's empty slot**: a pool
  present and declaring `complete` whose **total weight is `0`** (no entries, or only
  weight-0 tiers such as `not-in-game`) is excluded by this AD while
  matching neither of those two. `core` reports the cause it observed and `web` maps it to
  FR-4's reason; `core` never relabels it as `partial`.

  **A recipe restricts the pool from below, one modifier at a time, and that is its
  whole distribution term.** A `CraftRecipe` declares a **`modifierLevelMin`**: the
  *Minimum Modifier Level* that its orbs impose (GM-5 to GM-7).
  After the scope to `L`, `core` takes each **modifier** of each slot of the scoped pool on
  its own. A modifier is one `modGroup` together with one set of stat ids. **Where the
  modifier has a tier at or above the floor, its tiers below the floor are removed. Where
  its highest tier in the scoped pool is below the floor, that tier alone survives at its
  own weight**, because the floor never removes a modifier (`prd.md` FR-26, GM-8). `core` then
  renormalises the surviving weights, before AD-11's containment and this AD's probability
  term run. The `modGroup` keeps its role in the exclusivity rule and plays no part in the
  floor. The transform is a truncation and a renormalisation; it is never a reweighting,
  and `core` invents no numbers. The predicate is `eligible` in
  `packages/core/src/probability.ts`, binding under AD-0.

  **The highest tier is the modifier's highest tier that can roll at `L`.** A modifier
  whose top tier is above `L` keeps its best tier at or below `L`, even when that tier is
  below the floor.

  **Reach is a verdict per `(entry, recipe, L)`.** `core` exposes the reach verdict for each
  `(entry, recipe, L)`. An entry that a recipe cannot reach at `L` is not a summand of that
  `(itemClass, recipe, L)`, and it is neither a defect nor a reason for unrankability
  (`prd.md` FR-26). `pnpm tracked:check` fails only for an entry that no recipe in
  `data/recipes.json` reaches at any offered `L` at or above the entry's floor (`prd.md`
  FR-38), because such an entry can never count (`AGENT-WORKFLOW.md`).

  **Ordering is therefore recipe-dependent**, and the cross product AD-3 ranks is a real
  cross product rather than one distribution repeated at different cost offsets. The floors
  themselves are recipe **data** and live in `data/recipes.json`, never in this document, so
  adding a recipe stays the data edit AD-3 promises.

### AD-19 — League is part of every observation's identity; the dataset is a snapshot and git is the history

- **Binds:** all
- **Prevents:** the brief's *"central threat to the one-year horizon"* — a league reset
  wiping prices (GM-38) while "latest observation per entry" silently serves last league's numbers
  as current. Also prevents page weight growing without bound, a retention policy nobody
  maintains, and a history feature v1 never asked for.
- **Rule:** The active league id is configuration, held in `data/config.json`, which also
  carries AD-7's `minChunkSearches` and the `schemaVersion` every file carries (Consistency
  Conventions) — **and nothing else**. It is a player-owned file, not a settings bag. Every `PriceObservation` records the league it was made in. `core` refuses
  to value any observation whose league differs from the active league and treats it as
  `not-yet-synced`, or as `no-listings` where AD-9 says so, rather than stale-but-usable, so a league change is a config edit plus a
  natural re-sync. What Crafting Bases shows until data arrives is stated below. `sync` validates the
  configured league against the live leagues endpoint at the start of each run and fails
  loudly on a mismatch.

  `dataset.json` carries **only the latest observation per tracked entry** — no history —
  each stamped with its league, alongside the current `CurrencyRate` set (AD-20). **`sync` does not filter `dataset.json` on write** — league filtering
  happens once, in `core`, so a league change neither rewrites the dataset nor blanks the
  site while a re-sync runs. A search in the active league keeps the prices that Crafting Bases still
  shows (AD-9). One write is an exception: AD-9 replaces an empty search of another
  league when a new search finds items. That result can still be right for the league that Crafting Bases
  shows, and its loss is accepted. Historical prices are recovered from the git log of the operator's
  data commits — so history is as fine as the publish cadence, not the chunk cadence (AD-3) —
  and **no component may depend on in-file history or on git history**. No v1 feature reads
  either (*Deferred*). A chunked partial refresh
  publishes normally, and AD-10's per-row freshness is what makes that honest.

  **`web` chooses the one league that Crafting Bases shows** (`prd.md` FR-31). It decides
  once for each loaded set of artifacts, before it calls `core`. It reads the `priced`
  observations of tracked entries that are not `pruned`:

  - **At least one is from `config.json`'s league.** Crafting Bases shows that league, with
    no label.
  - **None is, and at least one exists.** Crafting Bases shows the league of the observation
    with the newest `observedAt`, under the label of FR-31. That `observedAt` is the date on
    the label.
  - **None exists.** Crafting Bases shows `config.json`'s league, with no label.

  `web` passes that one league to `core` as the active league. It serves the ranking, the
  Craft Cost, the trade links and the Pick-up Filter. `web` does not read `core`'s
  `pricedInLeague` for this, because that flag answers for the league that `web` passed in.
  `web` stores no record of the choice, and no league name is a constant in code. `core` does
  not change. The Advisor and Rare Jewels do not use this choice: the Advisor keeps the
  active-league rule and gives a No-Verdict (AD-40), and Rare Jewels follows its INV-12.

### AD-20 — One currency unit crosses every boundary

- **Binds:** `sync`, `core`, `contracts`
- **Prevents:** a moving denominator silently corrupting the payout term, the craft-cost
  term and the user's threshold at once — the most under-detectable class of error in the
  system.
- **Rule:** `sync` normalises all prices to **divine** at the adapter boundary, and raw
  listing currency never enters `core`. Every normalised price records the exchange
  observation used — rate, source, timestamp — and that observation participates in AD-10's
  propagation like any other input.

  **`rate` is divine per one unit of the named currency, and the orientation is fixed here.**
  A listing of `n` units normalises to `n × rate`; a recipe spending `q` of a currency costs
  `q × rate`. The inverse reading is the same number's reciprocal and every artifact stays
  schema-valid under it, so nothing downstream can detect the swap — `sync` and `core` would
  simply disagree, and every crafted `EV` would come out deeply negative. `contracts` repeats
  the orientation in the `CurrencyRate` schema description, because `contracts` is built
  first, by whoever holds neither side of the calculation.

  **Rates are committed data, not a fetched observation.** `data/currencies.json`
  carries the rate itself, and `sync` makes **no request of any kind** to obtain one. The
  `trade2` site publishes no currency exchange, and the rates this product needs move
  slowly (GM-36), so a committed file beats a fabricated substitute. **Divine's own rate is never
  sourced and is always written**: `sync` emits a `CurrencyRate` for divine of exactly `1`,
  so the set `core` reads is complete. Omitting it
  instead would make every divine-denominated recipe uncostable by this AD's own
  missing-rate rule — permanently, and for the denomination everything else is expressed in.

  **Listing-side normalisation uses every rate in the file.** AD-16 emits no price option,
  so a fetched listing can ask any currency. Each one is converted with its currency's
  current rate, and divine's written `1` covers divine. A currency the file does not rate
  is not converted: the listing counts as 0 divine, as the missing-rate rule below states.
  The player corrects the price by adding a rate to the file; the sync report names each
  currency counted as 0. **One rate serves one profile only:** the crafting-bases profile
  leaves out the `mirror` rate, so a Mirror listing counts as 0 divine there (rare-jewels
  AD-48).

  **AD-16 is expressly not the instrument here either, and the reason is not cost.** AD-16's
  search is item-shaped — `query.type`, rarity, item level, stat filters — and has no form a
  currency fits; and AD-16's estimate is taken over prices **already normalised to divine**,
  which is circular for the step that computes that normalisation. A builder who reached for
  AD-16 would have to invent both a query shape and a way out of the circularity, and two
  builders would invent them differently.

  **Each rate in the file declares its own `league` and its own `asOf`, and `sync` copies
  both through unchanged into the `CurrencyRate` it writes.** `sync` must **not** stamp a
  rate with the active league the way it stamps a price, because a fetched rate was observed
  at the moment of stamping and a committed one was not: stamping would relabel last
  league's number as current on the first run after a reset, silently, for every
  craft cost in the system. That is AD-19's *"central threat to the one-year horizon"*
  re-entering through the currency path.

  **A `CurrencyRate` therefore still records the league it was observed in, exactly as a
  `PriceObservation` does, and `core` still refuses one whose league is not the active
  league** (AD-19) — a recipe costed from it is **uncostable**, never costed from the stale
  rate.

  **Staleness needs no new mechanism.** A committed rate is `measured` under AD-10 —
  measured by the player against the in-game exchange, which is what that level has always
  meant — and no provenance value is invented for this case. **A rate's `asOf` does not age
  a crafted row's timestamp**: the Craft Cost rates are not timestamp inputs of that row
  (AD-10). **An exchange ratio is not an asking price**
  — AD-12's *"every price in the
  system is an asking price"* is about payouts, which this is not. **If a listing's
  currency has no current rate, `sync` counts that listing as 0 divine** in the
  cheapest-two choice and in `sampleSize`, and it is never stored unnormalised. The sync
  report carries an `unrated-listing-currency` record for each such currency, with the
  number of listings counted as 0 so far in the chunk. **This holds only while divine has
  a current rate for the active league.** With none, every rate is another league's (AD-19), and pricing every
  listing at 0 would wipe the board after a league reset, so an entry with at least one
  readable listing is written as `not-yet-synced` / `no-exchange-rate`, unless AD-9 keeps its price of
  another league: there is no
  "priced but not yet convertible" state, because a half-normalised dataset is one where
  the ranking is silently wrong rather than visibly empty. The rule is FR-23's.

  **`dataset.json` carries the current `CurrencyRate` set alongside the per-entry
  observations, and that is how rates reach `core`.** `core` computes craft cost from those
  rates (AD-3), and a crafting currency may never appear in any listing, so a rate reachable
  only through a priced observation would leave `craftCost` uncomputable for exactly the
  orbs the recipe spends. The rates ride in the artifact `web` already fetches rather than in
  an eighth one, so AD-24's set stays closed. A recipe naming a currency with no current rate
  makes that recipe's `craftCost` unavailable, and `core` reports the recipe as uncostable
  rather than substituting zero — a zero craft cost inflates every `EV` on that recipe.

  **A rate that `sync` would publish as zero or less is never published.** A positive rate
  that rounds to 0 at 4dp is published as 0.0001, the smallest 4dp value; this overstates a
  currency cheaper than that (greater-orb-of-transmutation about 5x), and the owner accepts
  that. A price is floored the same way: one listing in such a currency, or a pair of
  listings counted as 0, is published at 0.0001, never refused. When a loaded rate is not
  a positive finite number, `sync` keeps the previous `dataset.json` rate of that currency and league, copied through with its own `asOf`, and
  prices with it. A listing price converted with it carries that old `asOf` into AD-10's
  propagation; a Craft Cost using it is not aged, as above. With no such rate the currency
  has none, and the missing-rate rule above applies. The sync report records each floored,
  kept or skipped rate.

### AD-24 — Dataset delivery, the read-time budget, and the outbound link

- **Binds:** `web`, `core`
- **Prevents:** two builders choosing differently between bundling and fetching the
  dataset, which changes cache behaviour, staleness and deploy semantics. Also prevents a
  read-time ranking that AD-4 mandates but nobody sized.
- **Rule:** `web` **fetches** exactly **seven** artifacts at runtime, as separate
  requests, each with `cache: 'no-cache'` and **no query token**: `dataset.json`,
  `sync-report.json`, `weights.json`, `recipes.json`, `tracked.json`, `config.json` and
  `catalogue/stats.json`. `no-cache` makes the browser revalidate every load and reuse its
  copy only on a `304`, so it is exactly as fresh as a full download; the Pages CDN still
  serves with `max-age=600`, so a published artifact can be up to 10 minutes stale, and a
  set fetched across a data commit can rarely mix old and new files. Both costs are
  accepted. It
  never fetches `sync-progress.json` (internal to `sync`), `catalogue/items.json`,
  `catalogue/filters.json` or `catalogue/static.json` (only `sync` needs them), or
  `data/currencies.json` (a sync-side workload declaration, whose absence is what makes
  AD-7's cap a `sync`-side check). **An eighth root artifact requires an amendment to this AD.** The Augment advisor
  (`advisor`) fetches six of the seven from the same Pages copy and never `sync-report.json`;
  its fetch rule is its own spine's AD-36, and it adds no artifact to this set. AD-50
  publishes three `rare-jewels/` artifacts beside this set, and AD-51 owns their fetch rule.

  **`catalogue/stats.json` is what lets `web` render a `statId` as its display text
  without a runtime call to pathofexile.com.** The denomination is **not** catalogue text:
  AD-20 leaves exactly one denomination on screen, and its word `Divine` is the PRD's own
  literal (PRD §3), printed from one `web` constant and never read from `static.json`,
  whose label for it is `Divine Orb`. v1 denominates currency as text and defines no icon.
  A multi-denomination view would re-add `static.json` by amending this AD.

  **An absent artifact is not an invalid one, and the seven split in two.** AD-3 makes `web`
  refuse to render an artifact that fails validation; this AD decides what an artifact that
  is simply **not there** does, because the two have different causes and the product ships
  through one of them.

  | Class | Artifacts | Absent behaviour |
  | --- | --- | --- |
  | **Required for a render** | `dataset.json`, `tracked.json`, `config.json`, `catalogue/stats.json` | refuse to render, exactly as for an invalid artifact — without them there is no list, no league and no stat text |
  | **Absent-tolerable** | `weights.json`, `recipes.json`, `sync-report.json` | render, and name the absence on screen |

  An absent `weights.json` makes **every crafted item class unrankable with that reason**
  (AD-17)
  rather than blanking the site, **and raw bases still rank** — they need no pool — so the
  Raw Base price list is the day-one content. That state is the product's entire day-one
  phase, before a conforming file exists, so it is the launch experience and not an edge
  case. An absent
  `recipes.json` leaves **no `(itemClass, recipe)` pairs at all**, so the crafted branch is
  empty and only raw bases rank — which is a different state from AD-20's *uncostable*, where
  a recipe exists but a rate for its currency does not. An absent `sync-report.json` costs the
  report surfaces alone. **A degraded render always names what is missing**, and never
  presents a diminished list as a whole one.

  The build never bundles the seven artifacts into the JS, so a data commit updates data
  without rebuilding the app. Each carries `schemaVersion` and is validated on load (AD-3).
  `web` renders from a single consistent set and does not mix artifacts across a refresh.
  **Ranking the full tracked list must complete under 100 ms** on a mid-range machine and
  must re-run synchronously on a threshold change; if it cannot, the fix is memoising the
  pure function, never precomputing in `sync` (AD-4). Colour alone must not carry AD-10's
  distinctions.

  **`web` renders an outbound link to a stored search if and only if all three hold:** the
  entry's `lastSearchId` is present, its `lastSearchLeague` equals the active league
  (AD-19), and the entry is not `pruned` (AD-12). **No branch of this rule reads price
  state** — a builder reaching for price state as a shortcut would suppress the link on
  exactly the `not-yet-synced` row that AD-19's league refusal produces, whose player most
  wants it. The URL shape is `/trade2/search/:realm/:league/:lastSearchId` on the trade
  host, realm `poe2`, **with the league segment percent-encoded**, because live league ids
  carry spaces and an unencoded segment silently 404s.

  *[ASSUMPTION]* A stored identifier cannot go stale enough to matter, because the league
  conjunct bounds its age below the search identifier's expiry (GM-40) — a temporary
  league's whole lifetime is shorter (GM-38). The one configuration that breaks the argument
  is a **permanent league**, accepted rather than handled: the cost is one wasted click onto
  the trade site's own *"search is no longer valid"* page, and the row's age is on screen
  before the click.

### AD-25 — The trade catalogue is a committed artifact, refreshed on command

- **Binds:** `sync`, `contracts`, `web`, `core`
- **Prevents:** a GGG catalogue change landing as a silent behaviour change instead of as a
  reviewable diff. Also prevents an agent reaching for an external modifier catalogue
  because the app has no authority of its own for what a stat id means.
- **Rule:** `sync` fetches the four trade data endpoints through the governed client
  (AD-8), validates the responses, and commits them as sync-owned artifacts under
  `data/catalogue/`:

  | Artifact | Endpoint | Carries | Consumed for |
  | --- | --- | --- | --- |
  | `items.json` | `/api/trade2/data/items` | base types by category | `baseTypeId` validation (AD-9), curation; **and validation of the base type AD-16's `jewel` discriminator derives from a `className`** (`buildSearchBody`) — the one derived value in the system that is checked against the catalogue before it is sent, rather than after |
  | `stats.json` | `/api/trade2/data/stats` | stat ids + display text | `statId` validation (AD-9), modifier text in `web` |
  | `static.json` | `/api/trade2/data/static` | currency ids + labels + icons | `data/currencies.json` id validation in `sync`; **not fetched by `web`** (AD-24) |
  | `filters.json` | `/api/trade2/data/filters` | filter ids + options, including the category filter's option list | search construction (AD-16); **`categoryId` validation (AD-5, AD-9)**, curation |

  The refresh is an **explicit command at GGG patch cadence**, never part of a chunk and
  never on a view path. Its four requests are a declared source under AD-12. The resulting
  diff is how a renamed stat id or a new base type becomes visible.

  **The catalogue validates the trade API's own identifiers and nothing else.** A `crafted`
  tracked entry names `(categoryId, className)`, and the catalogue reaches **only the
  `categoryId`**: `className` is a poe2db pool name with no counterpart in any of the four
  endpoints, so it is validated against `weights.json` by AD-12's cross-file gate and is
  **uncheckable while that file is absent**. `sync` reports it as uncheckable rather than as
  clean, which is the same ruling `WEIGHTS-FILE-SCHEMA.md` gives from the file's side.

  **One value *derived from* a `className` is catalogue-checkable, and that is not a
  contradiction of the above.** AD-16's `jewel` discriminator turns a `className` into a base
  type (`buildSearchBody`), and `items.json` carries base types, so `sync`
  validates that **output** before building the search. The `className` itself remains
  uncheckable here; what the catalogue answers is whether the derivation produced a real base
  type, which is a different question and the one that matters — an unvalidated derivation
  would send a search for an item that does not exist and record `no-listings` for it, which
  is indistinguishable from a base nobody is selling.

  **The check runs per entry, during the chunk, immediately before that entry's search is
  built — it is not a fourth run-start gate, and AD-12's count of three stands.** On failure
  `sync` treats the derived value exactly as AD-9 treats any other unresolved `baseTypeId`:
  the entry is marked `unresolvable`, the failure is recorded in `sync-report.json` naming
  the entry's canonical key, no search is issued for it, and the chunk continues pricing
  every other entry. It is **not** a cross-file-gate-style abort — a bad derivation for one
  `jewel` entry says nothing about any other entry's eligibility.

  **The catalogue is an identity and validation authority, and never a pool authority.**
  `/data/stats` returns **category groups** of
  the form `{id, label, entries[]}` with each stat nested as `{id, text, type}` — not a flat
  list, so a consumer flattens before looking an id up, and the group's `label` is a trade-UI
  heading carrying no pool meaning. The catalogue carries no per-base association, no tier,
  no item-level availability and no spawn weight. All four live in the weights file (AD-11),
  and no component may derive them from the catalogue or from search results.

### AD-27 — Pool coverage is measured before the view is built, and re-measured on every regeneration

- **Binds:** build sequence, `web`, `core`, `sync`
- **Prevents:** the view being designed around a full ranked list that the weights file
  cannot populate — discovered after the layout is committed rather than while it is still
  free to change.
- **Rule:** AD-17 excludes any item class whose pool is not `complete` from the ordering,
  so the
  size of the ranked list is a direct function of the weights file's coverage, and that
  fraction is **unmeasured until someone measures it**. Coverage is the share of *rankable*
  tracked **item classes** that are *covered*; both predicates are defined exactly by `poolCoverage` in
  `packages/core/src/coverage.ts`, binding under AD-0, because a measurement that informs a
  layout decision must be
  reproducible by two people who have never spoken. The denominator is **the tracked list**,
  not the catalogue. An unresolved stat line does **not** affect coverage.

  The denominator ranges over item classes, and only a `crafted` entry names one, so every
  member needs a pool by construction. **A `pruned` class is excluded** — a class whose
  every crafted entry is a tombstone is not rankable and must not sit in either half of the
  fraction.

  **The measurement needs a weights file that exists.** Where `data/weights.json` is
  **absent**, coverage is not `0%` — it is undefined, and both fields are omitted from the
  report together. That state is the
  product's declared day-one phase (AD-12, AD-24), in which every crafted item class is
  unrankable for a reason `web` states, and reading it as a coverage failure would have
  this AD call the product broken precisely when shipping is the plan. **`web` must never
  render an omitted coverage figure as zero.**

  **The figure is always reported with its denominator** — `sync-report.json` carries the
  count of rankable classes beside the fraction, and `web` shows both — because the
  fraction alone is meaningless on a small list, and the reader must be able to see when that
  applies.

  **Coverage binds nothing on its own**: it is a published figure, not a threshold. The
  layout consequence is UX's (`EXPERIENCE.md`), informed by the figure; any threshold is
  `prd.md`'s to decide and this AD's to cite. The measurement is taken before any view work,
  re-measured on every regeneration, published in `sync-report.json` with its denominator,
  computed by `sync` and only rendered by `web`.

  **Coverage is re-measured on every weights-file regeneration**, not once before the view,
  because the fraction moves across a game patch (GM-39). The measurement is part of accepting a
  regenerated file, and `sync-report.json` carries the figure `sync` computed. The rule is
  **source-agnostic** and holds across a change of producer.

### AD-30 — An optional session cookie rides inside the governed client, and only ever downgrades

- **Binds:** `sync`, `contracts`, `web`
- **Prevents:**
  - the account credential leaking through a second call site, an error, a report record or
    a fixture.
  - two builders deciding liveness, or classifying a `5xx` or a Cloudflare `403`
    differently.
  - a start with a cookie that is not held off sending a logged-out search before the login.
  - a logged-out search in the pause after a failed login, also after a restart.
  - one Cloudflare challenge in 24 h holding off a valid cookie, or repeated ones stopping all pricing
    without an end.
  - a per-chunk governor turning on again a cookie that the process dropped.
  - a dead cookie spending a counted `4xx` on every scheduled run.
- **Rule:** **By default, sync sends no credential.** The opt-in is a `POESESSID` value in the
  operator's environment. Only the `pnpm sync` and `pnpm sync:batch` shells read it, at the
  shell edge; every other composition cannot accept it, so no committed fixture or catalogue
  carries session headers (AD-13, AD-25).

  **One process-scoped auth holder owns the value and the state.** The shell builds it once
  and passes it into each chunk's governor (as AD-8 does the pacing state). Only the governor
  attaches the cookie, only the holder changes the state, and the governor strips the value
  from every error it passes on. The cookie rides on pricing searches and fetches only, never
  on the league request (AD-12).

  **The first pricing search carries the cookie, and its answer settles the state.** This
  search is the session probe. Sync sends no logged-out search to compare it with. The
  liveness test is the number of rate-limit rules in the answer: a live cookie gets more than
  one (GM-71). The test never reads a rule or policy name (AD-8). A 2xx is also the answer for
  the entry, live or not. A 2xx that names no rule, a `429`, a `5xx`, no answer and a `4xx`
  other than `401` and `403` settle nothing and keep their usual meaning, and the next pricing
  search carries the cookie again. Until the state settles, a fetch goes without the cookie.

  **A settled state only downgrades, except by a first challenge (below).** The same test applies
  to every later cookie response under the policy of the settling answer that names a rule. A cookie response under another policy is held to
  the `401`/`403` rule only.

  **Every `401` or `403` on a cookie request means a dead cookie**, a Cloudflare `403`
  included, except a first challenge (below). It drops the cookie for the rest of the process,
  removes the authenticated readings from the pacing state (AD-8) and ends the chunk as a yield.
  The batch command exits 0. A later 2xx that fails the test does the same, and that response is
  discarded (AD-9's request with no answer).

  **A failed login pauses sync.** That yield sets AD-8's `notBefore`, so the pause also covers a
  restart and the batch command. The pause is AD-7's staleness threshold, as for a malformed
  request. That is not shorter than the longest search window of GM-71, so no earlier search of
  sync then counts. When the failed answer is a search answer with the logged-out rules, it names
  the count, and the pause is AD-45's spread delay for it.

  **One Cloudflare challenge in a hold-off interval is no verdict on the cookie.** A challenge is a `403`
  with a `cf-mitigated` header on any cookie request; the trade API did not see the cookie. The
  chunk yields with the longer pause above and sends no logged-out search. The state is then
  unsettled, also after a live login, so the next search carries the cookie and settles it again.
  The second in one interval is a refusal, also with a live login between them. So a cookie that
  logs in and is challenged again and again ends as logged out, and pricing goes on. This holds
  across processes and profiles: a first challenge sets `authHoldOffUntil` to the instant of the
  write, without milliseconds, which a hold-off always has. That form is its kind. It holds nothing
  off, whatever the clock shows, and a live login does not end it. The file has no field for the kind, because it
  is strict: an older version refuses a new field, and a rollback of the sync host would stop syncing.
  **A hold-off that is over counts for nothing.** It ends at least one interval after the failure that
  set it, so the next challenge is again the first one, also when a login was not live since.
  **When the known times differ, an active hold-off wins over a record**, and in each other case the
  later time wins. So a record that is later than a clock that is behind hides no hold-off.

  **An answer that leaves the state unsettled is logged** with its evidence, without a verdict. A
  `429` has its own line.

  **A failed cookie is held off across processes.** `sync-progress.json` records when a retry
  is due, never the value; until then sync sends no probe (AD-7). AD-8 owns how that time is saved.
  An operator ends a hold-off with sync stopped, in the progress file of each profile (AD-46), and
  removes two fields: `authHoldOffUntil`, also when it is past, because it can record a challenge,
  and the `notBefore` that the failed login set. With `notBefore` alone removed, sync sends
  logged-out searches on an unknown count. `ops/pi/README.md` owns the steps. The file of the inactive profile is frozen on the sync host, so
  the operator commits that edit before the next publish tick.

  **A paced wait above two minutes is printed before it starts**, with its cause and its bucket.

  **The console carries the auth state; the report does not.** `SyncRunReport` has no auth
  field. The only traces are the report's `session-probe` request count (AD-12) and
  `sync-progress.json`'s `authHoldOffUntil`, both published and accepted. `web` shows no auth
  figure and never renders the `session-probe` count.

  **The `User-Agent` for a cookie run is the operator's** (`POE_SYNC_USER_AGENT`), a departure
  from NFR-9's contact rule; OQ-26 verifies the premises.

  The sequence, predicate, hold-off interval, reason identifiers and value checks are in
  `packages/sync/src/trade/session-auth.ts`, `packages/sync/src/trade/auth-settle.ts` (also the form of
  a challenge record) and `packages/sync/src/trade/client/session-cookie.ts`, binding under AD-0.

### AD-31 — The Pick-up Filter is a Show-only file generated in the browser that imports the Base Filter last

- **Binds:** `core`, `web`, `contracts`
- **Prevents:**
  - two builders layering the file differently, so one build hides items, or lets the Base
    Filter's later blocks restyle or hide a base the file names (FR-35).
  - the purpose rules of FR-36 being evaluated in a second place beside the ranking.
  - a `Class` match, which cannot express the attribute split of the app's item classes, or
    a substring `BaseType` match that also catches a longer base name.
- **Rule:** **The layering.** The generated file is the filter the player selects in the game.
  **Its last line is an `Import` of the Base Filter export** (GM-27), after every block, so the
  Base Filter sees only the items that no generated block caught. The player gives the
  export's filename when generating; `EXPERIENCE.md` owns how. The tool never reads or
  writes the Base Filter.

  **The generated file holds only the Settings Line and `Show` blocks, with no `Continue` and no `Hide`.** The
  filter stops at the first matching block (GM-26), so a block in this file is final for the
  item it catches, and an item that no block catches falls through to the Base Filter (FR-35).

  **The file opens with one Settings Line.** The first line of the generated file is the
  Settings Line that `contracts`' `SettingsLine` codec formats from the Payout Threshold,
  Craft Recipe and Crafting Item Level on screen at generation (Augment advisor AD-37). The
  game ignores it (GM-43). It is the file's only comment line, and the only line that is not a
  `Show` block line, a blank line or the closing `Import`. The serialiser test's allowed-line
  rule admits exactly that one line, first.

  **Every block matches by `BaseType ==` on the entry's `baseTypeId`** (GM-29), the exact-match form,
  plus the rarity, item-level and unidentified-tier conditions that FR-36 states. A jewel
  kind matches by its own `baseTypeId`. No block matches by `Class`.

  **`core` decides, `web` writes the text.** The purpose of each base is a pure `core`
  function over the read-time ranking under the current dials, the Crafting Item Level
  among them (AD-1, AD-4, AD-17), so FR-36 is
  evaluated in one place. `web` serialises its output to filter text and starts the
  download that AD-15 permits. Generation uses only the artifacts already loaded (AD-24's
  set is unchanged) and makes no request. `web`'s filter serialiser and its tests own
  each treatment (FR-37).

## Retired AD map

Ids are never reused. AD-32 to AD-43 belong to the Augment advisor's spine
(`docs/initiative-augment-advisor/arch-spine-2026-12-06/`), and AD-44 to AD-54 belong to
the Rare Jewels spine (`docs/initiative-rare-jewels/arch-spine-rare-jewels/`); this spine
allocates its next AD from AD-55.
A citation of a retired id resolves here: AD-2 → AD-1; AD-6 → AD-9;
AD-14 → AD-19; AD-18 → AD-17; AD-21, AD-22 → AD-3; AD-23 → AD-12; AD-26 → AD-7; AD-28, AD-29 → AD-11.

## Consistency Conventions

| Concern | Convention |
| --- | --- |
| Naming — entities | `BaseType`, `ItemClass`, `TrackedEntry`, `ModifierReference`, `PriceObservation`, `ModifierWeight`, `CraftRecipe`, `CurrencyRate`, `RankedRow`, `SyncRunReport`, `TradeCatalogue`. Singular, PascalCase, defined once in `contracts` (AD-3). **`ItemClass` is the `(categoryId, className)` pair and is `prd.md` §3's *Item Class* — the pair, never the `className` half alone** (AD-5). `ItemCategory` is not reused for anything else. `RankedRow` ranks two units: an `ItemClass` on the crafted branch, a `BaseType` on the raw one (AD-5, AD-17). |
| Naming — files & modules | kebab-case files; one exported concept per file in `core`; adapters named `<port>-<impl>` (e.g. `trade-client-http`, `trade-client-fixture`). |
| Naming — ports | Interface `<Thing>Port` in `contracts`; every port ships a fake alongside the real adapter. |
| Ids | `statId`, `baseTypeId` and `categoryId` are the trade API's own identifiers and no component re-encodes them; `baseTypeId` is the `type` string exactly as `data/items` spells it, and `categoryId` is spelled exactly as the trade category filter list in `filters.json` spells it. **`className` is the one identifier in the system that is not the trade API's** — it is a poe2db pool name, carried verbatim, validated only by the cross-file gate against `weights.json`, and **never sent to the trade site** (AD-5, AD-25). **`sync` reads its grammar** — the defence suffix, or a jewel base name — to derive AD-16's class discriminator. The grammar is normative in `WEIGHTS-FILE-SCHEMA.md`; a `className` that satisfies no arm is a load error, never a fall back to a category-wide search; nothing derives a `className`, and nothing derives a `categoryId` or `baseTypeId` from one except the catalogue-validated `jewel` arm. Internal surrogate ids are forbidden, and every id is validated against the committed catalogue (AD-25). `sourceModifierId` (weights entries only; producer-owned, opaque, scoped to one `(baseTypeId, slot)`) and `lastSearchId` (dataset entries only; the trade site's search id, stored verbatim, never parsed) are Neither is ever a modifier or entity identity. |
| Bands | A modifier reference is `banded` — `(statId, valueMin, valueMax)` with **inclusive, always-present** edges — `valueless` — `(statId)` with no edges — or `hybrid` — two or more such lines (AD-5). **Weights-file tiers overlap freely in value space** (AD-11). Edges sit on the lattice the trade filter compares against, which may be finer than the integers. |
| Entity keys | A `TrackedEntry`'s canonical key follows its kind (AD-5): a `crafted` entry keys on `(categoryId, className, itemLevelMin, prefixBand, suffixBand)` and a `raw` entry on `(baseTypeId, itemLevelMin)`, each serialised in that field order, with each affix encoded in one of three distinguishable forms — banded, valueless, hybrid — so no two kinds can collide (encoding: `canonicalKey` in `packages/contracts/src/canonical-key.ts`, binding under AD-0). **The serialisation carries the kind**, so the two spaces cannot collide and a mixed ordering is total. **Keys compare by UTF-8 code unit, never by locale collation** — every tie-break in the system resolves on this ordering (AD-7's rotation, AD-17's summands), and at cold start, when every entry is equally stale, it is the *only* ordering, so a locale-sensitive comparison would have two builders sync different entries in the first chunk. **`acceptedTier`, `lastSearchId` and `lastSearchLeague` are never part of the key** — a key admitting any of them would make a relabelling or a re-search orphan an entry's price history. |
| Item level | `itemLevelMin` is a declared floor per tracked entry (AD-5); the crafted scope is the Crafting Item Level (AD-17). It is present on every weights **entry** (AD-11). No component infers or adjusts it; the curator derives it per AD-5. |
| Dates & time | ISO-8601 UTC strings in all persisted data. Time enters `core` only as a passed-in value (AD-1). |
| Units | Divine for all currency (AD-20). Band edges and item levels are raw game numbers. No field name implies a unit on its own — schemas name the unit. |
| Numeric precision | **Band edges are `number`, never `integer`** — the lattice the trade filter compares on may be finer than the integers, and which lattice it is, is a producer-side fact the schema must not pre-empt. AD-17's alignment and containment rules compare edges for **exact equality**, so a producer emits values exact on the lattice and never a rounded approximation. Every persisted divine value — `PriceObservation` and `CurrencyRate` alike — is rounded to **4 decimal places** at the point of normalisation, in `sync`, once; `core` never re-rounds. The figure binds both sides deliberately: a coarser grid would round a cheap crafting currency toward zero and silently collapse AD-17's `craftCost` term. |
| Encoding | All files UTF-8 without BOM, LF line endings, JSON with stable key order and a trailing newline — so a data commit's diff shows changed data, not reserialisation noise. |
| Error shape | `core` returns typed results and never throws for expected conditions such as no listings, a missing weight, or an unresolvable stat. `sync` throws only for unrecoverable run failures. Everything else lands in `sync-report.json`. |
| Validation | Zod schemas in `contracts` are the single source of truth and types are `z.infer`red. Validate at every trust boundary: API response, before artifact write, and on artifact load. |
| Schema versioning | Every published artifact and input file carries `schemaVersion`. A consumer refuses an unknown major version rather than guessing. |
| Logging | `sync` emits structured records into `sync-report.json`, not free-text console output. The report is data the view reads. **The one console-only fact is AD-30's auth state line**, and it never enters the report. **The report holds two kinds of entry, and `SyncRunReport` types them apart.** **Figures** describe the latest chunk and are overwritten by the next one: requests consumed per source (AD-12), the not-reached count (AD-7), the coverage fraction with its denominator (AD-27), the tracked-list edit date (AD-12). **Records** describe an event the player must see: `stale-lock-broken` (AD-7), pinned-starvation (AD-7), an `unresolvable` entry (AD-9), a cross-file gate failure (AD-12), a floored, kept or skipped currency rate (AD-20), a listing currency with no current rate (AD-20). **A record survives the chunk that wrote it.** `sync-report.json` carries the current chunk's records plus every **unacknowledged** record from earlier chunks — a record is cleared by the player's edit, never by the next run. **A repeat is the same record, not a new one:** a record's identity is its kind plus its subject fields, and a repeat replaces its observation fields in place and keeps its position — replacing is not clearing (per-kind fields: `isSameRecord` in `packages/contracts/src/sync-run-report.ts`, binding under AD-0). A report rewritten wholesale each chunk would erase a `stale-lock-broken` or pinned-starvation record within minutes of its being written, which is the window in which nobody is looking. |
| Config | No runtime environment lookups in `core`. `sync` reads `data/config.json` plus a small env overlay: the required `User-Agent` and, for the `sync` and `sync:batch` shells only, the optional session cookie (AD-30). Both are read at the shell edge and passed in as values. |
| Tests | Vitest everywhere. `core` is tested as pure functions with literal inputs, `sync` against recorded fixtures through ports, `web` with MSW-served artifacts. |

## Structural Seed

Everything in this section is true at cold-start and owned by the code once it exists.

### Stack

| Name | Version |
| --- | --- |
| Node.js | 24.21.0 (Krypton LTS) |
| TypeScript | 6.0.3 |
| pnpm (workspaces) | 12.5.1 |
| React | 19.3.0 |
| React type definitions (`@types/react`, `@types/react-dom`) | 19.3.0 |
| Vite | 8.3.0 |
| Mantine (`@mantine/core`, `@mantine/hooks`) | 9.6.1 |
| Zod | 4.6.5 |
| Inter, bundled variable face (`@fontsource-variable/inter`) | 5.3.0 |
| Vitest | 5.0.1 |
| MSW | 2.15.0 |
| jsdom (Vitest DOM environment for `web`) | 30.1.0 |
| ESLint + typescript-eslint | 10.11.0 + 8.70.0 |
| ESLint CSS language (`@eslint/css`) | 2.0.0 |
| dependency-cruiser | 18.4.0 |
| Hosting | GitHub Pages via Actions build workflow |
| Sync invoker | `pnpm sync`, a long-running session; or `pnpm sync:batch` under an OS scheduler (host-agnostic per AD-7) |

**Upgrade trigger — TypeScript 7.** TS 7.0.2 is current, but two dependencies block the
upgrade and both must clear (re-verified 2026-09-20): `typescript-eslint` 8.70.0 peers
`typescript` at `>=4.8.4 <6.1.0`, and `dependency-cruiser` 18.4.0 still declares
`supportedTranspilers.typescript: ">=2.0.0 <7.0.0"` — the 18.4.0 release adds only
baseline-staleness reporting and does not touch the transpiler cap. **Both blockers have one upstream
cause** — TS 7 ships no programmatic API yet — so neither will clear on its own schedule.
**Watch the two peer ranges themselves, not an upstream issue:** typescript-eslint#12518 was
the stated watch and is now **closed as not planned** (re-checked 2026-09-19), so a trigger
hung on it can never fire. The condition is that `typescript-eslint` widens its `typescript`
peer past `<6.1.0` **and** `dependency-cruiser` widens `supportedTranspilers.typescript` past
`<7.0.0`. `dependency-cruiser` is the more consequential of the two, because it is what
mechanically enforces AD-1's dependency direction; moving first would remove the boundary
enforcement the whole parallel-worktree workflow rests on. The `@typescript/typescript6`
shim is **not** an accepted route around this — it would leave the enforcement gap open
while making the tree read as upgraded.

### System view

```mermaid
graph TB
  subgraph external[External]
    trade[PoE2 Trade API<br/>unauthenticated by default, header-paced<br/>optional session cookie — AD-30]
    producer[Weights scraper project<br/>SEPARATE PROJECT — prerequisite]
  end

  subgraph inputs[Hand-owned inputs]
    tracked[tracked.json]
    currencies[currencies.json]
    recipes[recipes.json]
    config[config.json — active league]
    weights[weights.json]
  end

  subgraph outputs[Sync-owned outputs]
    catalogue[catalogue/*.json<br/>patch cadence]
    dataset[dataset.json]
    report[sync-report.json]
    progress[sync-progress.json]
  end

  sync[sync CLI<br/>one bounded chunk, locked, resumable]
  pages[GitHub Actions<br/>build + Pages deploy]
  web[static web view]
  player((Player))

  trade -->|one governed client| sync
  tracked --> sync
  currencies --> sync
  config --> sync
  catalogue --> sync
  weights --> sync
  sync -->|explicit refresh| catalogue
  sync --> dataset
  sync --> report
  sync --> progress
  producer -.->|schema-conformant 7.0.0<br/>tiers + lines + modGroup + blocking tags + itemLevelMin| weights
  dataset -->|operator commits + pushes| pages
  pages --> web
  weights --> web
  recipes --> web
  report --> web
  catalogue --> web
  web --> player
  player -->|curation: edit + commit| tracked
```

### Core entities

```mermaid
erDiagram
  BaseType ||--o{ TrackedEntry : "has tracked, raw kind"
  ItemClass ||--o{ TrackedEntry : "has tracked, crafted kind"
  TrackedEntry }o--o| ModifierReference : "prefix reference, crafted kind"
  TrackedEntry }o--o| ModifierReference : "suffix reference, crafted kind"
  TrackedEntry ||--o| PriceObservation : "latest, per league"
  ItemClass ||--o{ ModifierWeight : "eligible pool"
  ModifierWeight }o--|| ModifierReference : "weighs, at itemLevelMin"
  CraftRecipe ||--o{ CurrencyRate : "costed from"
  PriceObservation }o--|| CurrencyRate : "normalised by"
  RankedRow }o--o| ItemClass : "ranks, crafted branch"
  RankedRow }o--o| BaseType : "ranks, raw branch"
  RankedRow }o--o| CraftRecipe : "under, crafted branch only"
  SyncRunReport ||--o{ TrackedEntry : "reports on"
  TradeCatalogue ||--o{ BaseType : "validates"
  TradeCatalogue ||--o{ ItemClass : "validates categoryId only"
  TradeCatalogue ||--o{ ModifierReference : "validates each line's statId"
```

`web` derives `RankedRow` in the browser and no component persists it (AD-4). **A
`TrackedEntry` is `crafted` or `raw` by what it names, never by what it omits** — a
`crafted` entry names an `ItemClass` and carries both affixes, a `raw` entry names
a `BaseType` and carries no affix members at all (AD-5). **An `ItemClass` is the
pair `(categoryId, className)` and only its `categoryId` half is catalogue-validatable**;
the `className` half is checked against `weights.json` by the cross-file gate and nowhere
else (AD-25, AD-12). A `ModifierReference` is a bounded band, a valueless stat reference, or a
hybrid of two or more such lines, optionally carrying a display-only `acceptedTier` on the
whole reference that only `web` reads (AD-5). A `PriceObservation` exists only where there is an observation, so
the attempt-scoped `lastSearchId`, `lastSearchLeague` and `lastSearchEmpty` sit on the dataset entry
beside `lastAttemptedAt` (AD-9). **A `ModifierWeight` is one tier of one modifier holding its own
`lines`, not a cell in a cohort** (AD-11). `TradeCatalogue` is an identity authority only
and contributes nothing to the eligible pool (AD-25).

### Deployment & environments

There is one environment. The syncer runs on the operator's sync host, either as the long-running
`pnpm sync` session, which runs one chunk per entry and paces itself (AD-7, AD-8), or as
`pnpm sync:batch` invoked repeatedly by an OS scheduler. Each chunk takes the lock, does its
bounded work, writes the files it owns, and releases the lock (AD-3). Publishing is an operator
job (AD-3). A push to the default branch triggers a **GitHub Actions workflow** that builds the
Vite bundle and deploys to Pages — branch-published Pages runs Jekyll and cannot build this app,
so the workflow is required, not optional. There is no staging environment, and the product has
nothing to patch on a server. The trade API works unauthenticated, as confirmed, so the product
needs no secret. The one optional secret is the operator's `POESESSID` (AD-30). It lives only in
the sync host's local `.env`, never in git and never in CI, because only the sync host runs sync.
Local development is `pnpm dev` against committed fixtures, with no network.

The site's freshness is therefore bounded by the publish cadence rather than the sync
cadence, and the dataset on disk is routinely newer than the dataset on the site. This costs no
honesty: AD-10 stamps freshness per row at observation time, so a page published from a
three-day-old push states three-day-old ages rather than implying current ones.

Two recurring maintenance dependencies run on GGG patch cadence and neither is on the chunk
path: the weights file (AD-11), owned by the separate scraper project, and the trade
catalogue (AD-25), refreshed by an explicit command here. A stale weights file degrades
provenance; a stale catalogue degrades id validation and display text. Neither breaks the
app, and both surface as a reviewable diff rather than as behaviour.

### Source tree

```text
poe-crafting-base-price-checker/
  packages/
    contracts/      # Zod schemas, derived types, port interfaces — depends on nothing
    core/           # pure: price estimation, weights, EV, provenance, craft cost
    sync/           # trade client, rate governor, chunk runner, lock, writers
    web/            # static Mantine view, read-time ranking via core
    advisor/        # Augment advisor desktop shell (its own spine, AD-32 to AD-43)
  data/
    tracked.json    # curated combinations — the request budget (AD-12)
    currencies.json # rates in divine, each with league + asOf (AD-20)
    recipes.json    # CraftRecipe definitions (AD-3)
    config.json     # active league (AD-19) + minChunkSearches (AD-7) + schemaVersion
    weights.json    # consumed weights file, contract 7.0.0 — external producer (AD-11)
    catalogue/      # sync-owned trade catalogue, patch cadence (AD-25)
      items.json
      stats.json
      static.json
      filters.json
    dataset.json    # published snapshot — sync-owned (AD-19, AD-3)
    sync-report.json
    sync-progress.json
  fixtures/         # recorded real trade-API responses (AD-13)
  .github/workflows/deploy.yml
  docs/
```

## Scope → Architecture Map

| Scope item | Lives in | Governed by |
| --- | --- | --- |
| Ranked list with chase modifiers — item classes crafted, base types raw | `web` + `core` | AD-4, AD-17, AD-10, AD-5 |
| Expandable full combination list | `web` | AD-3, AD-9 |
| Player-set payout threshold | `web` + `core` | AD-17, AD-4, AD-15 |
| Player-chosen Crafting Item Level (FR-38) | `web` + `core` | AD-17, AD-4 |
| Price estimation from listings | `sync` + `core` | AD-16, AD-20 |
| Background sync, rate-limit aware | `sync` | AD-7, AD-8, AD-12 |
| Optional session cookie for sync | `sync` | AD-30, AD-8, AD-12 |
| Curation: prune, pin | `data/tracked.json` | AD-12, AD-3 |
| Weights schema (the contract) | `contracts` | AD-11, AD-17 |
| Weights file (the data) | external scraper project — **not this repo** | AD-11, AD-27 |
| Trade catalogue: base types, categories, stat ids, currencies | `sync` + `contracts` | AD-25, AD-9 |
| Magic item classes, one prefix + one suffix | `contracts` | AD-5 |
| Uncrafted white bases | `contracts` + `core` | AD-5, AD-17 |
| Craft cost from currency prices | `sync` + `core` | AD-20, AD-3 |
| Surviving league resets | `core` + config | AD-19 |
| Pick-up Filter (FR-35 to FR-37) | `core` + `web` | AD-31, AD-15, AD-4 |

## Deferred

- **A mechanical guard on a dropped tier or a dropped stat line.** `5.0.0` leaves both
  resting entirely on the producer's `poolCoverage` assertion, and the quiet case fires no
  error at all (AD-11). **Revisit if** a file is ever found to have dropped one in practice.
- **A publish command.** `sync` makes no git write, and an operator job must commit only the
  sync-owned files and `data/currencies.json` (AD-3). The sync host's scheduled job enforces
  that, but a hand publish has no guard, so nothing prevents a `git commit -a` from sweeping an
  unfinished `tracked.json` edit into a data commit. A human-invoked `publish` command that
  commits those paths and pushes would give the hand publish the same guard without putting git
  back on the chunk path. **Revisit if** a mixed commit actually costs the player something.
- **Currency rates that `sync` fetches.** AD-20 makes the rate committed data, because
  `trade2` exposes no exchange surface. The sync host's scheduled job already refreshes the
  committed file, outside the product (AD-3, `ops/pi/README.md`). The two paths into `sync` are a per-currency search
  filtered to divine-denominated listings — which costs a search per row against AD-7's cap
  and needs a query shape AD-16 does not define — or a third-party rate source, which
  introduces a dependency the product currently has none of. **Revisit if** that
  refresh cadence proves slower than the rates move, which AD-10's propagated `asOf` is
  what makes observable.
- **Per-band conditional item level.** AD-17 models the craft as occurring at exactly the
  Crafting Item Level, and the crafted price spans every item level (`prd.md` FR-1). **Revisit
  only if** `prd.md` FR-1 scopes the crafted price to item level again.
- **Unidentified pool weight.** A per-`(base, slot)` scalar carrying the weight of modifiers
  the source publishes unnamed, entering the denominator but never a numerator. Rejected
  because it is a new way for a producer to hide weight. **Revisit if** unnamed rows recur at
  scale after a patch.
- **OAuth, and any credential flow beyond a pasted cookie.** AD-30 adopts the session cookie
  as an opt-in. OAuth has no trade scope and is closed to new registrations. An interactive
  login, a read of the cookie from a browser profile, and an embedded browser are each out of
  scope for a CLI. **Revisit if** GGG publishes a trade scope.
- **A current-patch source for the stale-patch problem** (AD-12). No artifact names the
  current game patch, so the problem cannot fire. **Revisit when** the weights producer or
  `sync` can record one. That source amends AD-3's artifact list.
- **A one-click write of the Pick-up Filter** through the File System Access API. It is a
  write path, so it amends AD-15. **Revisit if** the save dialog of AD-31's download becomes
  a real cost to the player.
- **Upload of the Pick-up Filter to the player's account** (OAuth `account:item_filter`).
  It breaks AD-15, and GGG accepts no new OAuth clients. **Revisit if** GGG opens client
  registration again.

## Open Questions

- **OQ-12 — the wire shape of a `valueless` stat filter. Settled.** The unit is settled by GM-31, and
  the non-integer edge by GM-32. The trade site accepts both
  candidate shapes and gives the same listings for each (GM-68). `statFiltersOf`
  (`packages/core/src/stat-filters/stat-filters.ts`) sends `"value": {}`. The id stays here
  because AD-9 and the code cite it.
- **OQ-26 — do AD-30's two premises hold beyond one sample?** The first premise is that a live
  `POESESSID` adds a rule name to `X-Rate-Limit-Rules`, measured twice (GM-71). The
  second is that a dead cookie gets `401` or `403` on trade2, which is assumed. A capture of
  the no-cookie response carried `set-cookie: POESESSID`, so a dead cookie may get a 200 with
  fewer rules instead. AD-30 catches both, because every cookie search is held to the
  rule-count test. If a logged-out answer ever names a second rule, a dead cookie reads as
  live, and the pace still follows the limits in the answers. What a re-check settles is whether the warnings name the right reason, and
  whether the cookie gives any gain. **Re-check by 2026-11-02**: record the rule names of the
  first live cookie run, sign out and record one cookie request, and capture the cookie and
  no-cookie requests with the contact `User-Agent` in
  `digests/capture-trade2-headers.md`. That last capture verifies a third input, the
  operator's observation that the trade API accepts only a browser `User-Agent` on a cookie
  request. If a cookie request with the contact `User-Agent` is answered, AD-30's departure
  from NFR-9 has no cause. **Owner: the operator.** *Not blocking for building.*
