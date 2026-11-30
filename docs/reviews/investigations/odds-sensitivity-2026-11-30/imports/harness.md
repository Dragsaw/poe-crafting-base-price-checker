# Harness

A throwaway Vitest file, run untracked from `packages/core/src/rank/odds-sensitivity.data.test.ts` with `npx vitest run --project data <file>` at origin/master 4cbfa02, then deleted. It does not change core. It calls `rank` on the committed `data/` as the web app does, takes each crafted row's summands, and recomputes every summand under both draw models from the exported `eligible`, `containedIn` and `secondDraw`. The `expect` calls are the gates: the joint-draw column equals core's `probability`, `grossPayout`, `craftCost` and `ev` for every row (to 10-12 decimals). The output path is local to the run.

```ts
import {
  canonicalKey,
  ConfigFileSchema,
  DatasetFileSchema,
  parseEnvelope,
  RecipesFileSchema,
  SUPPORTED_SCHEMA_VERSION,
  TRACKED_SCHEMA_VERSION,
  TrackedFileSchema,
  WEIGHTS_SCHEMA_VERSION,
  WeightsFileSchema,
} from '@poe/contracts';
import type { CraftedRankedRow, CraftedTrackedEntry, ModifierWeight, WeightsClassPools } from '@poe/contracts';
import { expect, it } from 'vitest';

import { craftCost, expectedCraftCost } from '../craft-cost.ts';
import type { CraftingItemLevel } from '../crafting-item-level.ts';
import { crossFileChecks } from '../cross-file.ts';
import { combinationSplit, containedIn, eligible, poolOf, secondDraw } from '../probability.ts';
import { rank } from '../rank.ts';

async function committed(name: string): Promise<unknown> {
  const here = (import.meta as { readonly dirname: string }).dirname;
  return ((await import(/* @vite-ignore */ `${here}/../../../../data/${name}`)) as { default: unknown }).default;
}
function parsed<S extends Parameters<typeof parseEnvelope>[0]>(name: string, schema: S, raw: unknown, expected: string) {
  const result = parseEnvelope(schema, raw, expected);
  if (!result.ok) throw new Error(`${name}: ${result.reason}`);
  return result.value;
}
const [trackedRaw, weightsRaw, recipesRaw, datasetRaw, configRaw] = await Promise.all(
  ['tracked.json', 'weights.json', 'recipes.json', 'dataset.json', 'config.json'].map((name) => committed(name)),
);
const tracked = parsed('tracked', TrackedFileSchema, trackedRaw, TRACKED_SCHEMA_VERSION);
const weights = parsed('weights', WeightsFileSchema, weightsRaw, WEIGHTS_SCHEMA_VERSION);
const recipes = parsed('recipes', RecipesFileSchema, recipesRaw, SUPPORTED_SCHEMA_VERSION);
const dataset = parsed('dataset', DatasetFileSchema, datasetRaw, SUPPORTED_SCHEMA_VERSION);
const config = parsed('config', ConfigFileSchema, configRaw, SUPPORTED_SCHEMA_VERSION);
const crossFileFailures = crossFileChecks(tracked.entries, weights).failures;
const NOW = '2026-11-30T12:00:00Z';
const byKey = new Map(tracked.entries.map((entry) => [canonicalKey(entry), entry]));

const sum = (entries: readonly ModifierWeight[]) => entries.reduce((total, entry) => total + entry.weight, 0);

/** Both draw orders kept apart; `sumP` starts with a prefix transmute. */
function orders(pools: WeightsClassPools, entry: CraftedTrackedEntry, itemLevel: number, floor: number) {
  const eP = eligible(pools.prefix, itemLevel, floor);
  const eS = eligible(pools.suffix, itemLevel, floor);
  const cP = containedIn(entry.prefix, eP, pools.prefix);
  const cS = containedIn(entry.suffix, eS, pools.suffix);
  const term = (first: readonly ModifierWeight[], otherE: readonly ModifierWeight[], otherC: readonly ModifierWeight[]) => {
    let total = 0;
    const useful: ModifierWeight[] = [];
    for (const tier of first) {
      const restE = sum(secondDraw(tier, otherE));
      const restC = sum(secondDraw(tier, otherC));
      if (restC > 0) useful.push(tier);
      total += restE === 0 ? 0 : (tier.weight * restC) / restE;
    }
    return { total, useful };
  };
  const p = term(cP, eS, cS);
  const s = term(cS, eP, cP);
  const tP = sum(eP);
  const tS = sum(eS);
  return {
    tP,
    tS,
    current: (p.total + s.total) / (tP + tS),
    half: 0.5 * (p.total / tP) + 0.5 * (s.total / tS),
    usefulP: p.useful,
    usefulS: s.useful,
  };
}

const out: unknown[] = [];
const lines: unknown[] = [];

it('odds sensitivity', async () => {
  for (const level of [82, 79] as CraftingItemLevel[]) {
    const ranking = rank({
      tracked: tracked.entries,
      dataset: dataset.entries,
      activeLeague: config.league,
      threshold: 0.25,
      now: NOW,
      weights,
      recipes: recipes.recipes,
      currencyRates: dataset.currencyRates,
      craftingItemLevel: level,
      crossFileFailures,
    });
    const rows = [...ranking.ordering, ...ranking.unpricedCrafted].filter((row): row is CraftedRankedRow => row.kind === 'crafted');
    for (const row of rows) {
      const recipe = recipes.recipes.find((candidate) => candidate.id === row.recipeId)!;
      const lookup = poolOf(weights, row.categoryId, row.className);
      if (!lookup.ok) throw new Error('class absent');
      const pools = lookup.pools;
      const usefulP = new Set<ModifierWeight>();
      const usefulS = new Set<ModifierWeight>();
      let grossCur = 0;
      let grossHalf = 0;
      let tP = 0;
      let tS = 0;
      for (const summand of row.summands) {
        const entry = byKey.get(summand.entryKey) as CraftedTrackedEntry;
        const o = orders(pools, entry, level, recipe.modifierLevelMin);
        expect(o.current).toBeCloseTo(summand.probability, 12);
        grossCur += o.current * summand.priceDivine;
        grossHalf += o.half * summand.priceDivine;
        for (const tier of o.usefulP) usefulP.add(tier);
        for (const tier of o.usefulS) usefulS.add(tier);
        tP = o.tP;
        tS = o.tS;
      }
      if (tP === 0) {
        tP = sum(eligible(pools.prefix, level, recipe.modifierLevelMin));
        tS = sum(eligible(pools.suffix, level, recipe.modifierLevelMin));
      }
      const wP = sum([...usefulP]);
      const wS = sum([...usefulS]);
      const shareCur = (wP + wS) / (tP + tS);
      const shareHalf = 0.5 * (wP / tP) + 0.5 * (wS / tS);
      const cost = row.categoryId === 'jewel' ? undefined : craftCost(recipe, dataset.currencyRates, config.league);
      const costOk = cost === undefined ? { ok: true as const, divine: 0, transmute: 0, asOf: [] } : cost;
      const costCur = costOk.ok ? expectedCraftCost(costOk, shareCur) : null;
      const costHalf = costOk.ok ? expectedCraftCost(costOk, shareHalf) : null;
      expect(grossCur).toBeCloseTo(row.grossPayout, 10);
      if (typeof row.craftCost === 'number') expect(costCur).toBeCloseTo(row.craftCost, 10);
      if (row.ev !== null) expect(grossCur - costCur!).toBeCloseTo(row.ev, 10);
      out.push({
        level,
        recipe: row.recipeId,
        cls: `${row.categoryId}/${row.className}`,
        n: row.summands.length,
        tP,
        tS,
        wP,
        wS,
        grossCur,
        grossHalf,
        shareCur,
        shareHalf,
        costCur,
        costHalf,
        evCur: costCur === null ? null : grossCur - costCur,
        evHalf: costHalf === null ? null : grossHalf - costHalf,
        coreEv: row.ev,
      });
    }
  }
  // Every crafted Wands and Bows entry at perfect 82, both models.
  for (const cls of ['Wands', 'Bows']) {
    for (const entry of tracked.entries) {
      if (entry.kind !== 'crafted' || entry.className !== cls || entry.status === 'pruned' || entry.itemLevelMin > 82) continue;
      const lookup = poolOf(weights, entry.categoryId, entry.className);
      if (!lookup.ok) continue;
      const split = combinationSplit(lookup.pools, entry, { itemLevel: 82, modifierLevelMin: 70 });
      if (!split.ok || split.p === 0) continue;
      const o = orders(lookup.pools, entry, 82, 70);
      expect(o.current).toBeCloseTo(split.p, 12);
      lines.push({ cls, key: canonicalKey(entry), cur: 1 / o.current, half: 1 / o.half });
    }
  }
  const fs = (await import("node:fs")) as { writeFileSync: (p: string, d: string) => void };
  fs.writeFileSync("<scratch>/sens.json", JSON.stringify({ generatedAt: dataset.generatedAt, rates: dataset.currencyRates, rows: out, lines }, null, 1));
});
```

## Analysis scripts

Run with `uv run <script> <scratch>/sens.json` (or `data/weights.json` for `skew.py`). `tables.py` writes `ev-by-row-2026-11-30.md`; `an3.py` gives the Wands and Bows line figures of §3; `skew.py` the regular-transmute prefix shares of §4; `binom.py` the error chances of the in-game test (the floor-reading shares 17.8%, 30.3% and 8.0% for Spears come from the same scope-and-floor rule over `data/weights.json`).

### tables.py

```python
import json,sys
d=json.load(open(sys.argv[1]))
rows=d['rows']
o=[]
o.append("# Per-row EV under the joint draw and the 50/50 slot-first draw\n")
o.append(f"Inputs: `data/` at origin/master 4cbfa02, `data/dataset.json` generatedAt {d['generatedAt']}, its currency rates (perfect transmutation 0.0182, perfect augmentation 0.228, greater 0.0025 / 0.0015, asOf 2026-11-30T07:00Z). Threshold 0.25 div. Produced by the harness in `harness.md`.\n")
o.append("Columns: `T_P`/`T_S` are the eligible slot totals; `prefix %` is `T_P/(T_P+T_S)`, the prefix share of transmutes under the joint draw (50% under the slot-first draw). `U_P`/`U_S` are the weights of the useful first draws (the union over the row's summands) per slot. Useful share: joint `(U_P+U_S)/(T_P+T_S)`, slot-first `½·U_P/T_P + ½·U_S/T_S`. Cost is the stop-early cost per attempt. EV and costs in divine per attempt. Rows sorted by |ΔEV|.\n")
for lvl in (82,79):
  for rec in ('perfect','greater'):
    rs=sorted([r for r in rows if r['level']==lvl and r['recipe']==rec], key=lambda r:(-abs(r['evHalf']-r['evCur']), r['cls']))
    o.append(f"\n## {rec}, Crafting Item Level {lvl}\n")
    o.append("| Class | summands | T_P | T_S | prefix % | U_P | U_S | Δgross | useful joint | useful 50/50 | cost joint | cost 50/50 | EV joint | EV 50/50 | ΔEV | sign |")
    o.append("|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|")
    for r in rs:
      s='flips to −' if r['evCur']>=0>r['evHalf'] else ('flips to +' if r['evCur']<0<=r['evHalf'] else '')
      o.append(f"| {r['cls'].split('/')[1]} | {r['n']} | {r['tP']:,} | {r['tS']:,} | {100*r['tP']/(r['tP']+r['tS']):.0f}% | {r['wP']:,} | {r['wS']:,} | {r['grossHalf']-r['grossCur']:+.4f} | {r['shareCur']:.3f} | {r['shareHalf']:.3f} | {r['costCur']:.4f} | {r['costHalf']:.4f} | {r['evCur']:+.4f} | {r['evHalf']:+.4f} | {r['evHalf']-r['evCur']:+.4f} | {s} |")
print("\n".join(o))
```

### an3.py

```python
import json
d=json.load(open('sens.json'))
L=d['lines']
for cls in ('Wands','Bows'):
  ls=[l for l in L if l['cls']==cls]
  rat=[l['half']/l['cur'] for l in ls]
  print(cls,len(ls),'unchanged',sum(abs(r-1)<1e-9 for r in rat),'min',min(rat),'max',max(rat))
  for target in ((2609,5219,2433,5526) if cls=='Wands' else (72,288)):
    for l in ls:
      if round(l['cur'])==target: print(' ',target,'->',round(l['half'],1),l['key'][:200])
  for l in sorted(ls,key=lambda l:-abs(l['half']/l['cur']-1))[:5]: print('  mover',round(l['cur']),round(l['half']),l['key'][:160])
```

### skew.py

```python
import json,sys
w=json.load(open(sys.argv[1]))
res=[]
for cat,classes in w['bases'].items():
  for cls,pools in classes.items():
    for L in (1,10,20,30,45,60,82):
      t={s:sum(e['weight'] for e in pools[s]['entries'] if e['itemLevelMin']<=L) for s in ('prefix','suffix')}
      tot=t['prefix']+t['suffix']
      if tot and t['prefix'] and t['suffix']: res.append((t['prefix']/tot,cls,L,t['prefix'],t['suffix']))
res.sort()
for r in res[:12]: print(f"{r[0]:.3f} {r[1]} L{r[2]} P{r[3]} S{r[4]}")
print('...')
for r in res[-8:]: print(f"{r[0]:.3f} {r[1]} L{r[2]} P{r[3]} S{r[4]}")
for r in res:
  if r[1] in ('Wands','Bows','Rings','Amulets','Belts'): print(f"{r[0]:.3f} {r[1]} L{r[2]} P{r[3]} S{r[4]}")
```

### binom.py

```python
from math import comb
def tail(n,p,k): return sum(comb(n,i)*p**i*(1-p)**(n-i) for i in range(k,n+1))
for p,label in ((2155/12105,'Spears, joint, top-tier floor'),(0.303,'Spears, joint, drop below-floor'),(0.080,'Spears, joint, all tiers')):
  print(label, 'n80 cut32 P(>=32)', tail(80,p,32))
print('50/50 n80 P(<32)', 1-tail(80,.5,32))
```
