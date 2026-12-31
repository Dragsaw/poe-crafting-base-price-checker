import type { RareJewelType } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { buildRareJewelSearchBody } from './search-body.ts';

/** The AD-48 text, written out: a comparison of objects would not see the key order. */
function ad48Text(type: string, [first, second, third]: readonly [string, string, string]): string {
  return (
    `{"query":{"status":{"option":"securable"},"type":"${type}","stats":[{"type":"and","filters":[` +
    `{"id":"${first}","value":{},"disabled":false},` +
    `{"id":"${second}","value":{},"disabled":false},` +
    `{"id":"${third}","value":{},"disabled":false},` +
    '{"id":"pseudo.pseudo_number_of_affix_mods","value":{"min":3,"max":3},"disabled":false}]}],' +
    '"filters":{"type_filters":{"filters":{"category":{"option":"jewel"},"rarity":{"option":"rare"}}},' +
    '"misc_filters":{"filters":{"corrupted":{"option":"false"}}}}},"sort":{"price":"asc"}}'
  );
}

const TRIPLES: readonly (readonly [RareJewelType, [string, string, string]])[] = [
  ['Ruby', ['explicit.stat_1', 'explicit.stat_2', 'explicit.stat_3']],
  ['Emerald', ['explicit.stat_4', 'explicit.stat_5', 'explicit.stat_6']],
  ['Sapphire', ['explicit.stat_2482852589', 'explicit.stat_2974417149', 'explicit.stat_3556824919']],
];

describe('buildRareJewelSearchBody', () => {
  it.each(TRIPLES)('E03-REQ-01, INV-1, INV-5: a %s triple gives the AD-48 text', (jewelType, statIds) => {
    expect(JSON.stringify(buildRareJewelSearchBody({ jewelType, statIds }))).toBe(ad48Text(jewelType, statIds));
  });

  it('E03-REQ-01: keeps the stat order of the entry, unbounded, then the exact count', () => {
    // Unsorted on purpose, so a builder that sorts fails.
    const body = buildRareJewelSearchBody({
      jewelType: 'Ruby',
      statIds: ['explicit.stat_9', 'explicit.stat_1', 'explicit.stat_5'],
    });

    expect(body.query.stats).toStrictEqual([
      {
        type: 'and',
        filters: [
          { id: 'explicit.stat_9', value: {}, disabled: false },
          { id: 'explicit.stat_1', value: {}, disabled: false },
          { id: 'explicit.stat_5', value: {}, disabled: false },
          { id: 'pseudo.pseudo_number_of_affix_mods', value: { min: 3, max: 3 }, disabled: false },
        ],
      },
    ]);
  });

  it('E03-REQ-02, INV-6: holds no price or currency filter', () => {
    const body = buildRareJewelSearchBody({
      jewelType: 'Ruby',
      statIds: ['explicit.stat_1', 'explicit.stat_2', 'explicit.stat_3'],
    });

    expect(Object.keys(body.query.filters)).toEqual(['type_filters', 'misc_filters']);
    expect(JSON.stringify(body)).not.toContain('trade_filters');
  });
});
