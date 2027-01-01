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

/** `p1` is a prefix and `s1` a suffix: the letter gives the slot. A suffix `S1` sorts before each prefix. */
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

type OfFour<T> = readonly [T, T, T, T];

export interface SetOptions {
  /** Sets with different ids share no modifier. */
  readonly id?: string;
  /** What the entry of one triple changes, in the order of the prices. */
  readonly over?: readonly (Partial<RareJewelTrackedEntry> | undefined)[];
  readonly search?: readonly (Partial<DatasetEntry> | undefined)[];
}

/** The names of a set in the order of `core`: p1, p2, s1, s2. */
export const setNames = (id = ''): OfFour<string> => [`p1${id}`, `p2${id}`, `s1${id}`, `s2${id}`];

/** The four triples of a set. The price at an index is that of the triple WITHOUT the modifier at that index; none means no search yet. */
export function setOf(prices: OfFour<PriceState | undefined>, { id, over = [], search = [] }: SetOptions = {}): Triple[] {
  const [p1, p2, s1, s2] = setNames(id);
  const members = [[p2, s1, s2], [p1, s1, s2], [p1, p2, s2], [p1, p2, s1]] as const;
  return members.map((names, index) => {
    const entry = triple(names, over[index]);
    const price = prices[index];
    return price === undefined ? { entry } : published(entry, price, search[index]);
  });
}

/** A set with four current prices, or with `options` at some of them. */
export function pricedSet(prices: OfFour<number>, options: SetOptions & { readonly priceOptions?: readonly (PriceOptions | undefined)[] } = {}): Triple[] {
  const [a, b, c, d] = prices;
  const at = (price: number, index: number): PriceState => pricedAt(price, options.priceOptions?.[index]);
  return setOf([at(a, 0), at(b, 1), at(c, 2), at(d, 3)], options);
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
      suffixStatIds: statIds.filter((id_) => id_.toLowerCase().startsWith(statId('s'))),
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

/**
 * Serves the files of `triples` and opens the mode on them. The config names `TEST_LEAGUE` and the price file
 * `OLD_LEAGUE`, as after a league change, so a test fails when the page reads the league of the price file.
 */
export async function openMode(triples: readonly Triple[]): Promise<void> {
  const tracked = trackedFile(triples);
  const dataset: DatasetFile = {
    schemaVersion: '1.0.0',
    league: OLD_LEAGUE,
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

export async function openJackpots(triples: readonly Triple[]): Promise<void> {
  await openMode(triples);
  choose('view', 'jackpots');
}

export const jackpotRows = (): HTMLElement[] => all('[data-jackpot-row]');

export const scarceControl = (): HTMLInputElement | undefined => find('[data-option="scarce"]') as HTMLInputElement | undefined;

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
export function choose(name: 'jewel-type' | 'view' | 'craft-list', id: string): void {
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
