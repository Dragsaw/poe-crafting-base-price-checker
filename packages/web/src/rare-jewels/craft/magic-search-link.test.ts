import { expect, it } from 'vitest';

import { magicSearchHref } from './magic-search-link';

/** The address that the coordinator opened on the trade site (GM-88). */
const SAMPLE =
  'https://www.pathofexile.com/trade2/search/poe2/Conquerors%20of%20Wraeclast?q=%7B%22query%22%3A%7B%22status%22%3A%7B%22option%22%3A%22securable%22%7D%2C%22type%22%3A%22Emerald%22%2C%22stats%22%3A%5B%7B%22type%22%3A%22and%22%2C%22filters%22%3A%5B%7B%22id%22%3A%22explicit.stat_1303248024%22%2C%22value%22%3A%7B%7D%2C%22disabled%22%3Afalse%7D%2C%7B%22id%22%3A%22explicit.stat_2250533757%22%2C%22value%22%3A%7B%7D%2C%22disabled%22%3Afalse%7D%5D%7D%5D%2C%22filters%22%3A%7B%22type_filters%22%3A%7B%22filters%22%3A%7B%22category%22%3A%7B%22option%22%3A%22jewel%22%7D%2C%22rarity%22%3A%7B%22option%22%3A%22magic%22%7D%7D%7D%2C%22misc_filters%22%3A%7B%22filters%22%3A%7B%22corrupted%22%3A%7B%22option%22%3A%22false%22%7D%7D%7D%7D%7D%2C%22sort%22%3A%7B%22price%22%3A%22asc%22%7D%7D';

it('makes the address that the trade site opened (E07-REQ-10)', () => {
  const statIds = ['explicit.stat_1303248024', 'explicit.stat_2250533757'];
  expect(magicSearchHref({ jewelType: 'Emerald', statIds }, 'Conquerors of Wraeclast')).toBe(SAMPLE);
});

it('searches for jewels with one modifier alone, in the league of the page (INV-21, GM-90)', () => {
  const address = new URL(magicSearchHref({ jewelType: 'Ruby', statIds: ['explicit.stat_1'] }, 'Next/League'));
  expect(address.pathname).toBe('/trade2/search/poe2/Next%2FLeague');
  const { query } = JSON.parse(address.searchParams.get('q') ?? '') as { query: { type: string; stats: unknown } };
  const filters = [
    { id: 'explicit.stat_1', value: {}, disabled: false },
    { id: 'pseudo.pseudo_number_of_empty_affix_mods', value: { min: 1 }, disabled: false },
  ];
  expect([query.type, query.stats]).toEqual(['Ruby', [{ type: 'and', filters }]]);
});
