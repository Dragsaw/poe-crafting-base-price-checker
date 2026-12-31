import {
  compareByCodeUnit,
  rareJewelCanonicalKey,
  type DatasetEntry,
  type DatasetFile,
  type PriceState,
  type RareJewelTrackedEntry,
  type RareJewelTrackedFile,
  type RareJewelType,
} from '@poe/contracts';
import { act } from 'react';

import { PageRouter } from '../mode/PageRouter';
import { find, openPage } from '../mode/test-support';
import { sharedServer, TEST_LEAGUE, type ArtifactAnswer } from '../test-support/artifact-server';
import { mountedContainer, settleTo } from '../test-support/dom';
import { serveBothModes } from '../test-support/rare-jewels-server';

const server = await sharedServer();

export const OLD_LEAGUE = 'Last League';
const DAY_MS = 86_400_000;

/** One tracked triple and its dataset entry, if it has one. */
export interface Triple {
  readonly entry: RareJewelTrackedEntry;
  readonly published?: DatasetEntry;
}

/** `p1` is a prefix and `s1` a suffix: the letter gives the slot. */
export const statId = (name: string): string => `explicit.stat_${name}`;

const tradeTextOf = (name: string): string => `#% to increased ${name}`;

/** What the mode prints for `statId(name)`. A name that starts with `x` after its slot has no text. */
export const textOf = (name: string): string => `Increased ${name}`;

export function triple(names: readonly [string, string, string], over: Partial<RareJewelTrackedEntry> = {}): RareJewelTrackedEntry {
  const [a = '', b = '', c = ''] = names.map((name) => statId(name)).toSorted(compareByCodeUnit);
  const split = names.filter((name) => name.startsWith('p')).length === 2 ? '2P+1S' : '1P+2S';
  const jewelType = over.jewelType ?? 'Ruby';
  return { kind: 'rare-jewel-3mod', jewelType, split, statIds: [a, b, c], archetypeTags: [`${jewelType}-main`], status: 'active', ...over };
}

export interface PriceOptions {
  readonly days?: number;
  readonly listings?: number;
  readonly league?: string;
}

export function pricedAt(priceDivine: number, { days = 0, listings = 10, league = TEST_LEAGUE }: PriceOptions = {}): PriceState {
  const observedAt = new Date(Date.now() - days * DAY_MS - 60_000).toISOString();
  return {
    state: 'priced',
    observation: {
      league,
      observedAt,
      priceDivine,
      sampleSize: listings,
      exchangeObservation: { currencyId: 'divine', rate: 1, source: 'measured', league, asOf: observedAt },
    },
  };
}

export function published(entry: RareJewelTrackedEntry, price: PriceState, search?: Partial<DatasetEntry>): Triple {
  return { entry, published: { entryKey: rareJewelCanonicalKey(entry), price, ...(search ?? { lastSearchLeague: TEST_LEAGUE }) } };
}

/** `count` priced triples that share only the modifier `shared`, at `priceOf` each index. */
export function around(shared: string, count: number, priceOf: (index: number) => number, jewelType: RareJewelType = 'Ruby'): Triple[] {
  return Array.from({ length: count }, (_, index) =>
    published(triple([shared, `p${shared}l${String(index)}`, `s${shared}r${String(index)}`], { jewelType }), pricedAt(priceOf(index))),
  );
}

/** Pools that hold every triple of a tag, so that the file passes its load checks (AD-47). */
function trackedFile(triples: readonly Triple[]): RareJewelTrackedFile {
  const entries = triples.map(({ entry }) => entry);
  const tags = [...new Set(entries.flatMap(({ archetypeTags }) => archetypeTags))];
  const archetypes = tags.map((id) => {
    const tagged = entries.filter(({ archetypeTags }) => archetypeTags.includes(id));
    const statIds = [...new Set(tagged.flatMap((entry) => entry.statIds))];
    return {
      id,
      name: `Name of ${id}`,
      jewelType: tagged[0]?.jewelType ?? 'Ruby',
      summary: '',
      prefixStatIds: statIds.filter((id_) => id_.startsWith(statId('p'))),
      suffixStatIds: statIds.filter((id_) => id_.startsWith(statId('s'))),
    };
  });
  return { schemaVersion: '1.0.0', archetypes, entries };
}

function catalogue({ entries }: RareJewelTrackedFile): ArtifactAnswer {
  const names = [...new Set(entries.flatMap(({ statIds }) => statIds))].map((id) => id.slice(statId('').length)).filter((name) => name[1] !== 'x');
  return {
    kind: 'json',
    body: { schemaVersion: '1.0.0', result: [{ id: 'explicit', label: 'Explicit', entries: names.map((name) => ({ id: statId(name), text: tradeTextOf(name) })) }] },
  };
}

/** Serves the files of `triples` and opens the mode on them. The config always names `TEST_LEAGUE`. */
export async function openMode(triples: readonly Triple[], datasetLeague = TEST_LEAGUE): Promise<void> {
  const tracked = trackedFile(triples);
  const dataset: DatasetFile = {
    schemaVersion: '1.0.0',
    league: datasetLeague,
    generatedAt: new Date().toISOString(),
    entries: triples.flatMap((item) => item.published ?? []),
    currencyRates: [],
  };
  serveBothModes(server, {
    root: { catalogueStats: catalogue(tracked) },
    rare: { 'rare-jewels/tracked.json': { kind: 'json', body: tracked }, 'rare-jewels/dataset.json': { kind: 'json', body: dataset } },
  });
  openPage('/?mode=rare-jewels', <PageRouter />);
  await settleTo('ready');
}

export function all(selector: string): HTMLElement[] {
  return [...(mountedContainer()?.querySelectorAll<HTMLElement>(selector) ?? [])];
}

export function texts(selector: string): string[] {
  return all(selector).map((element) => element.textContent);
}

export function cellOf(row: HTMLElement | undefined, cell: string): string | undefined {
  return row?.querySelector(`[data-cell="${CSS.escape(cell)}"]`)?.textContent;
}

export const statement = (): string | undefined => find('[data-list-statement]')?.textContent;

export function clickOn(element: HTMLElement | undefined): void {
  if (element === undefined) {
    throw new Error('nothing to click');
  }
  act(() => {
    element.click();
  });
}

/** Clicks the inactive segment `id` of the control `name`. */
export function choose(name: 'jewel-type' | 'view' | 'order', id: string): void {
  clickOn(find(`button[data-${name}-option="${CSS.escape(id)}"]`));
}

export function pick(picker: 'archetype' | 'modifiers', ...ids: readonly string[]): void {
  if (find(`[data-picker-panel="${picker}"]`) === undefined) {
    clickOn(find(`[data-picker-button="${picker}"]`));
  }
  for (const id of ids) {
    clickOn(find(`[data-option="${CSS.escape(id)}"]`));
  }
}
