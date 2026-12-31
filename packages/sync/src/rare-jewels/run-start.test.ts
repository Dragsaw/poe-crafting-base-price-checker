import { createFakeFilesystemPort } from '@poe/contracts';
import type { DatasetEntry, FakeFilesystemPort, RareJewelTrackedEntry } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import type { CatalogueIds } from '../catalogue/catalogue-ids.ts';
import { WEIGHTS_PATH } from '../catalogue/weights-ids.ts';
import { CrossFileGateError } from '../chunk/cross-file-gate.ts';
import { catalogueWithout } from '../chunk/run-chunk/test-support.ts';
import { checkRareJewels, MissingCountStatError } from './run-start.ts';
import { EXACT_COUNT_STAT_ID } from './search-body.ts';
import { A, ARCHETYPES, B, C, keyOf, P1, P2, PRUNED, rubyWeightsText, S1, S2, triple } from './triples.test-support.ts';

interface Setup {
  readonly entries?: readonly RareJewelTrackedEntry[];
  readonly dataset?: readonly DatasetEntry[];
  readonly ids?: CatalogueIds;
  /** `'absent'` seeds no Weights File. */
  readonly weights?: string;
  /** The port of an earlier check, as in a session. Its Weights File stays. */
  readonly fs?: FakeFilesystemPort;
}

async function check({
  entries = [A, B, C, PRUNED],
  dataset = [],
  ids = catalogueWithout(),
  weights = rubyWeightsText(),
  fs = createFakeFilesystemPort(weights === 'absent' ? {} : { [WEIGHTS_PATH]: { contents: weights } }),
}: Setup = {}) {
  const logs: string[] = [];
  const result = await checkRareJewels({
    fs,
    entries: entries.map((entry) => ({ ...entry, archetypes: ARCHETYPES })),
    dataset,
    ids,
    log: (line) => {
      logs.push(line);
    },
  });
  return { ...result, logs };
}

const ILLEGAL = rubyWeightsText({ grouped: [P1, P2] });

const unresolvable = (entry: RareJewelTrackedEntry): DatasetEntry => ({
  entryKey: keyOf(entry),
  price: { state: 'unresolvable' },
  lastAttemptedAt: '2026-09-25T00:00:00.000Z',
  lastSearchId: 'old',
  lastSearchLeague: 'Standard',
});

describe('the catalogue check (E03-REQ-05)', () => {
  it('a list with no fault: nothing marked, recorded or logged, and the gate passes', async () => {
    const { marked, records, excludedKeys, logs, gate } = await check();

    expect(marked).toEqual([]);
    expect(records).toEqual([]);
    expect(excludedKeys.size).toBe(0);
    expect(logs).toEqual([]);
    expect(gate).not.toThrow();
  });

  it('marks an entry with one record for each missing stat, and keeps its attempt metadata', async () => {
    const before = { ...unresolvable(C), price: { state: 'no-listings' } } as const;

    const { marked, records, excludedKeys, gate } = await check({ dataset: [before], ids: catalogueWithout(S2, P1), entries: [C] });

    expect(marked).toEqual([unresolvable(C)]);
    expect(records).toEqual([
      { kind: 'unresolvable', entryKey: keyOf(C), identifier: P1, identifierKind: 'statId' },
      { kind: 'unresolvable', entryKey: keyOf(C), identifier: S2, identifierKind: 'statId' },
    ]);
    expect([...excludedKeys]).toEqual([keyOf(C)]);
    expect(gate).not.toThrow();
  });

  it('does not check a pruned entry (INV-19)', async () => {
    const pruned = triple(A.statIds, { status: 'pruned', prunedReason: 'x' });

    const { marked, records, gate } = await check({ entries: [pruned], ids: catalogueWithout(P1), weights: ILLEGAL });

    expect(marked).toEqual([]);
    expect(records).toEqual([]);
    expect(gate).not.toThrow();
  });

  it('gives the order a recovered entry as never synced, and a missing one as it was', async () => {
    const dataset = [unresolvable(A), unresolvable(C)];

    const { orderDataset } = await check({ dataset, ids: catalogueWithout(S2) });

    expect(orderDataset).toEqual([
      { ...unresolvable(A), price: { state: 'not-yet-synced', reason: 'never-synced' } },
      unresolvable(C),
    ]);
  });
});

describe('the exact-count stat (E03-REQ-08)', () => {
  it('is refused in the gate, with the entry records kept', async () => {
    const { records, gate } = await check({ ids: catalogueWithout(EXACT_COUNT_STAT_ID, S2) });

    expect(records).toHaveLength(1);
    expect(gate).toThrow(MissingCountStatError);
    expect(gate).toThrow(EXACT_COUNT_STAT_ID);
    expect(gate).toThrow('The page does not deploy until this is repaired: revert the commit');
  });

  it.each([
    ['an illegal triple', ILLEGAL],
    ['a Weights File that cannot be read', '{not json'],
  ])('is refused before %s', async (_label, weights) => {
    const { gate } = await check({ ids: catalogueWithout(EXACT_COUNT_STAT_ID), weights });

    expect(gate).toThrow(MissingCountStatError);
  });
});

describe('the legality check (E03-REQ-08, INV-2)', () => {
  it('refuses a shared mod group, also on an entry that the catalogue check marked', async () => {
    const { gate } = await check({ entries: [A, B], ids: catalogueWithout(P2), weights: ILLEGAL });

    expect(gate).toThrow(CrossFileGateError);
    expect(gate).toThrow(
      expect.objectContaining({
        failures: [
          {
            check: 'rare-jewel-mod-group',
            entryKey: keyOf(A),
            categoryId: 'jewel',
            className: 'Ruby',
            detail: `${P1} and ${P2} share a mod group`,
          },
        ],
      }),
    );
  });

  it('passes an empty list', async () => {
    const { gate } = await check({ entries: [], weights: ILLEGAL });

    expect(gate).not.toThrow();
  });
});

describe('the unvalidated entries (E03-REQ-05)', () => {
  const PARTIAL = rubyWeightsText({ suffixStats: [S1], suffixCoverage: 'partial' });

  it.each([
    ['partial-pool', PARTIAL, 1],
    ['weights-absent', 'absent', 3],
  ])('%s: one line with the count, no record, no refusal', async (reason, weights, count) => {
    const { logs, records, coverageFigures, gate } = await check({ weights });

    expect(logs).toEqual([`sync: unvalidated active triples: ${String(count)} (${reason})`]);
    expect(records).toEqual([]);
    expect(coverageFigures).toEqual({});
    expect(gate).not.toThrow();
  });

  it('a process logs the count once, and again when it changes', async () => {
    const fs = createFakeFilesystemPort({ [WEIGHTS_PATH]: { contents: PARTIAL } });
    const logsOf = async (contents: string): Promise<string[]> => {
      fs.setFile(WEIGHTS_PATH, { contents });
      const { logs } = await check({ fs });
      return logs;
    };
    const line = ['sync: unvalidated active triples: 1 (partial-pool)'];

    expect(await logsOf(PARTIAL)).toEqual(line);
    expect(await logsOf(PARTIAL)).toEqual([]);
    expect(await logsOf(rubyWeightsText())).toEqual([]);
    expect(await logsOf(PARTIAL)).toEqual(line);
    const nextProcess = await check({ weights: PARTIAL });
    expect(nextProcess.logs).toEqual(line);
  });
});
