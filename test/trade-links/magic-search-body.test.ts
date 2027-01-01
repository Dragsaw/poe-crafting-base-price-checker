import { expect, it } from 'vitest';

// `web` and `sync` never import each other (AD-1), so the copies of the body meet here. The specifiers are not
// literal: this project has no DOM types for the web file.
const load = (path: string): Promise<unknown> => import(/* @vite-ignore */ `${import.meta.dirname}/../../packages/${path}`);

interface Body {
  readonly query: { readonly filters: { readonly type_filters: { readonly filters: Record<string, unknown> } } };
}
type Jewel = Readonly<{ jewelType: string; statIds: readonly string[] }>;

const { magicSearchHref } = (await load('web/src/rare-jewels/craft/magic-search-link.ts')) as { readonly magicSearchHref: (jewel: Jewel, league: string) => string };
const { buildRareJewelSearchBody } = (await load('sync/src/rare-jewels/search-body.ts')) as { readonly buildRareJewelSearchBody: (jewel: Jewel) => Body };

it('searches for a magic jewel as the sync searches for a rare one, apart from the rarity (AD-48, AD-54)', () => {
  const jewel: Jewel = { jewelType: 'Ruby', statIds: ['explicit.stat_1', 'explicit.stat_2'] };
  const linked = new URL(magicSearchHref(jewel, 'League')).searchParams.get('q');
  const expected = structuredClone(buildRareJewelSearchBody(jewel));
  expected.query.filters.type_filters.filters['rarity'] = { option: 'magic' };
  expect(linked).toBe(JSON.stringify(expected));
});
