---
type: codebase
repository: .
commit: 3497d8f7
topic: crafted EV below zero
created: 2026-11-30T12:30
---

- (assumption) Headless codebase run. Ask from the coordinator: why is the EV of crafted rows so low (negative) when some Combinations price at 200-500 div; verdict required (overrides the skill's no-recommendation rule).
- (assumption) Single agent: the research firewall was not in force; the analyst knew the ask.
- (assumption) Output path: the task names a reviews/investigations folder, so the run folder is docs/reviews/investigations/crafted-ev-2026-11-30, not docs/research-<slug>.
- (assumption) Inputs: committed data/ at 3497d8f, parsed with the contracts schemas as packages/web does; threshold 0.25 div (packages/web/src/shared/product.ts:12); levels 82 and 79; now=2026-11-30T12:00:00Z.
- (event) First harness run fed raw JSON to rank without schema parse; hybrid lines stayed unsorted, keys missed dataset.json, 67 hybrids read never-synced. Discarded; all figures below come from the schema-parsed rerun (never-synced = 0).
- (event) agent-browser fetch of poe2wiki was denied by the permission classifier (Anubis bot wall); greater-orb floor stays unverified.
- (claim) ref=[1] status=unverified kind=code — ev = grossPayout − cost.divine, grossPayout the sum of p × priceDivine over priced summands at or above the threshold (packages/core/src/rank-crafted-row.ts:104,106,135,146 (scanSummands, craftedRow) @ 3497d8f)
- (claim) ref=[2] status=unverified kind=code — Craft Cost is Σ quantity × rate from dataset.currencyRates; perfect = 0.0182 + 0.228 = 0.2462 div (packages/core/src/craft-cost.ts:29 (craftCost) @ 3497d8f; data/dataset.json:74964-74965)
- (claim) ref=[3] status=unverified kind=code — greater recipe floor is modifierLevelMin 44, perfect 70 (data/recipes.json:10,18 @ 3497d8f)
- (claim) ref=[4] status=unverified kind=code — trust and age never drop a priced summand; resolvedPrice changes only a league mismatch (packages/core/src/price-trust.ts:26 (resolvedPrice) @ 3497d8f)
- (claim by verifier) ref=[1] status=verified kind=code — independent Python recomputation reproduces gross and EV of Talismans perfect L82 (−0.1103), Sceptres perfect L79 (−0.0372), Wands perfect L79 (−0.1222), relative p difference 0 over 15, 12 and 38 summands
- (claim by verifier) ref=[2] status=verified kind=code — recomputed Craft Cost 0.2462 equals row.craftCost for every perfect row
- (claim by verifier) ref=[3] status=verified kind=code — recipes.json lines 10 and 18 read 44 and 70; source for 44 not found (e7a10ec adds it with dummy rates); secondary web sources give 55
- (claim by verifier) ref=[4] status=verified kind=code — scanSummands skips only unpriced, unreached and below-threshold entries; craftedTrust returns a verdict only
- (source) poe2wiki Greater Orb of Augmentation, via web search summary 2026-11-30: minimum modifier level 55 (page itself blocked by Anubis)
- (source) mobalytics.gg 0.3 crafting changes, via web search summary 2026-11-30: greater transmute/augment 55, perfect 70
- (decision) Verdict: real under the model; two model gaps (F1 whole-recipe cost, F2 near-miss value) and one unverified input (F3 greater floor 44 vs 55); three deferred-work entries filed, never — needs a human.
- (event) Closed: anchors exit 0 (29 anchored), doc_standards asd-ste100 applied inline, status complete.
- (event) Correction to the closing event: the asd-ste100 skill was not loaded. The prose was written by hand to short-sentence rules; no skill pass ran.
- (event) Advisor follow-up applied: per-row missing prices, share of kept tiers below the floor, first-visit view (perfect, L82), corrected F3 ratio, F4 listing counts, F5 net move, source URLs.
- (decision) [USER] 2026-11-30 owner decisions: F2 (#228) keeps the near-miss outcome at 0 for now, recorded against R-2 in PRD rev 43 with no behaviour change; F3 (#229) confirms greater `modifierLevelMin: 44` as correct, with the owner as its source, recorded in the architecture memlog. F3 is no longer an unverified input.
