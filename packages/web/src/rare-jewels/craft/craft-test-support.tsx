import { RareJewelTypeSchema, type RareJewelType } from '@poe/contracts';
import { craftChances, type CraftChance, type CraftChances, type JewelPool } from '@poe/core';
import { vi } from 'vitest';

import { find } from '../../mode/test-support';
import { pastDebounce, typeInto } from '../../test-support/threshold-input';
import type { BuildRequest } from '../stash-search/build-request';
import { worker } from '../stash-search/stash-test-support';
import { all, cellOf, choose, openMode, statId, texts, type Triple } from '../test-support';

const slotOf = (id: string): 'prefix' | 'suffix' => (id.startsWith(statId('p')) ? 'prefix' : 'suffix');

/** A pool of the modifiers that the triples of the request name. */
function poolOf({ jewelType, triples }: Pick<BuildRequest, 'jewelType' | 'triples'>, excludedPairs: JewelPool['excludedPairs']): JewelPool {
  const statIds = [...new Set(triples.flatMap((triple) => triple.statIds))].toSorted((a, b) => a.localeCompare(b));
  return { jewelType, modifiers: statIds.map((id) => ({ statId: id, slot: slotOf(id), affixName: '', wordings: [] })), excludedPairs };
}

/** The real chances on a small pool, where the pairs of `excludedPairs` cannot stand together. */
export const chancesWithout =
  (...excludedPairs: JewelPool['excludedPairs']) =>
  (request: BuildRequest): CraftChances =>
    craftChances(poolOf(request, excludedPairs), request.triples, request.threshold);

export const realChances = chancesWithout();

export const answerChances = (resultOf: (request: BuildRequest) => CraftChances = realChances): void => {
  worker('chances').answerAll(resultOf);
};

/** Opens the tab and lets the worker answer for the three types. The test stubs the worker first. */
export async function openCraft(triples: readonly Triple[], resultOf?: (request: BuildRequest) => CraftChances): Promise<void> {
  await openMode(triples);
  choose('view', 'craft');
  answerChances(resultOf);
}

/** The rows of the ranked list, or of the section of a type. */
export const rowsOf = (name: 'ranked' | RareJewelType = 'ranked'): HTMLElement[] => all(`[data-craft-list="${name}"] [data-craft-row]`);

export const buyOf = (row: HTMLElement): string => [...row.querySelectorAll('[data-buy-modifier]')].map((line) => line.textContent).join(' + ');

export const hitsOf = (rows: readonly HTMLElement[]): (string | undefined)[] => rows.map((row) => cellOf(row, 'hit'));

/** The kinds of the statements on screen, in order. */
export const statementKinds = (): string[] => all('[data-craft] [data-list-statement]').map((line) => line.dataset['listStatement'] ?? '');

export const craftText = (kind: string): string | undefined => find(`[data-list-statement="${kind}"]`)?.textContent;

/** The heading of the chance at the Payout Threshold, of the first list. */
export const thresholdHeading = (): string | undefined => texts('[data-craft-list] [data-column-header] > div')[3];

export async function setThreshold(value: string): Promise<void> {
  typeInto(find('[data-payout-threshold] input') as HTMLInputElement, value);
  await pastDebounce();
}

/** A chance without rough prices, which no missing price can raise. */
export const sure = (share: number): CraftChance => ({ share, withoutRough: share, atMost: share });

/** Invented chances for each type, with `pairs` in Ruby alone. */
export const invented =
  (pairs: CraftChances['pairs']) =>
  ({ jewelType, threshold }: BuildRequest): CraftChances => ({ jewelType, threshold, singles: [], pairs: jewelType === RareJewelTypeSchema.options[0] ? pairs : [] });

export const experience = Object.values(
  import.meta.glob<string>('../../../../../docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/EXPERIENCE.md', {
    eager: true,
    query: '?raw',
    import: 'default',
  }),
)[0];

/** A `Worker` that cannot start. */
export function refuseWorker(): void {
  vi.stubGlobal(
    'Worker',
    class {
      constructor() {
        throw new Error('no worker');
      }
    },
  );
}
