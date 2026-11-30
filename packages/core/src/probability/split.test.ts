import { describe, expect, it } from 'vitest';

import { combinationSplit } from '../probability.ts';
import { band, line, OTHER, pools, scope82, STAT, tier } from './test-support.ts';

const THIRD = 'explicit.stat_3';

describe('combinationSplit: the first draws worth augmenting (AD-17)', () => {
  it('counts a contained first draw only when the exclusion leaves its partner a tier to land', () => {
    const blocked = tier([line(STAT, [10, 12])], 100, { modGroup: 'g' });
    const open = tier([line(STAT, [20, 30])], 50, { modGroup: 'k' });
    const prefixFiller = tier([line(THIRD, [1, 2])], 200);
    const partner = tier([line(OTHER, [1, 2])], 100, { modGroup: 'g' });
    const suffixFiller = tier([line(THIRD, [3, 4])], 300);
    const split = combinationSplit(
      pools([blocked, open, prefixFiller], [partner, suffixFiller]),
      { prefix: band(10, 30), suffix: band(1, 2, OTHER) },
      scope82(0),
    );
    // Prefix first: `blocked` leaves no partner; `open` lands it 100 in 400. Suffix first: 50 in 250.
    expect(split).toEqual({ ok: true, p: (50 * (100 / 400) + 100 * (50 / 250)) / 750, useful: [open, partner], drawTotal: 750 });
  });

  it('never counts an uncontained first draw, even one that leaves the augment nothing', () => {
    const target = tier([line(STAT, [10, 12])], 100);
    const exhausting = tier([line(THIRD, [1, 2])], 100, { addsTags: ['b'] });
    const partner = tier([line(OTHER, [1, 2])], 100, { blockedByTags: ['b'] });
    const split = combinationSplit(pools([target, exhausting], [partner]), { prefix: band(10, 12), suffix: band(1, 2, OTHER) }, scope82(0));
    expect(split).toMatchObject({ ok: true, useful: [target, partner], drawTotal: 300 });
  });

  it('keeps augment-exhausted when a contained first draw leaves the augment nothing', () => {
    const target = tier([line(STAT, [10, 12])], 100, { addsTags: ['b'] });
    const partner = tier([line(OTHER, [1, 2])], 100, { blockedByTags: ['b'] });
    expect(combinationSplit(pools([target], [partner]), { prefix: band(10, 12), suffix: band(1, 2, OTHER) }, scope82(0))).toEqual({
      ok: false,
      reason: { kind: 'augment-exhausted', firstDrawSlot: 'prefix', modGroup: target.modGroup },
    });
  });
});
