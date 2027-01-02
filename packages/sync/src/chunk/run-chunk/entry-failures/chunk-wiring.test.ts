import { DatasetFileSchema, SUPPORTED_SCHEMA_VERSION, SYNC_PROGRESS_SCHEMA_VERSION } from '@poe/contracts';
import type { DatasetEntry, TrackedEntry } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { MalformedRequestError } from '../../../pricing/price-entry.ts';
import { LOCK_PATH, serialiseLock } from '../../lock.ts';
import { DATASET_PATH, PROGRESS_PATH } from '../../run-chunk.ts';
import type { ChunkSession, StepResult } from '../../run-chunk.ts';
import { createEntryFailures } from '../entry-failures.ts';
import type { EntryFailures } from '../entry-failures.ts';
import { A, B, C, catalogueWithout, harness, key, noListingsEntry, NOW, progressOf, progressText, raw, reportOf, run, scriptedStep } from '../test-support.ts';

const EARLIER = '2026-09-26T09:00:00.000Z';
const EARLIEST = '2026-09-26T08:00:00.000Z';
const SIX_HOURS_ON = '2026-09-26T18:00:00.000Z';

const priced = (entry: TrackedEntry, observedAt: string, lastAttemptedAt = observedAt): DatasetEntry => ({
  entryKey: key(entry),
  price: {
    state: 'priced',
    observation: {
      league: 'Standard',
      observedAt,
      priceDivine: 1,
      sampleSize: 1,
      exchangeObservation: { currencyId: 'divine', rate: 1, source: 'measured', league: 'Standard', asOf: observedAt },
    },
  },
  lastAttemptedAt,
});

const filesWith = (entries: readonly DatasetEntry[], completed: readonly TrackedEntry[]) => ({
  [DATASET_PATH]: {
    contents: JSON.stringify({ schemaVersion: SUPPORTED_SCHEMA_VERSION, league: 'Standard', generatedAt: NOW, entries, currencyRates: [] }),
  },
  [PROGRESS_PATH]: { contents: progressText(completed.map((entry) => key(entry))) },
});

/** A session in which `A` and `B` were refused in a row. */
const afterTwo = (): EntryFailures => ({
  counts: { series: new Set([key(A), key(B)]), failedOnce: new Set(), unusableAnswers: 2, isRotationNext: false },
});
const sessionOf = (entryFailures: EntryFailures): ChunkSession => ({ maxEntries: 1, entryFailures });
const refusing = (entry: TrackedEntry) => (): Promise<StepResult> =>
  Promise.reject(new MalformedRequestError(key(entry), 'search', 400, noListingsEntry(entry)));

const D = raw('D');
const E = raw('E');
/** `C` has the newest price of the last attempt, and `D` a newer price that a later attempt did not give. */
const PRICES = [priced(C, EARLIER), priced(D, '2026-09-26T10:00:00.000Z', '2026-09-26T11:00:00.000Z'), priced(E, EARLIEST)];
const TRACKED = [A, B, C, D, E];

describe('the control (AD-9)', () => {
  it('is the newest price that the last attempt gave; it need not be due, and the pass goes on', async () => {
    const memory = afterTwo();
    const { fs, ports, logs } = harness(TRACKED, filesWith(PRICES, [A, B, C]));
    const { visited, step } = scriptedStep();

    const outcome = await run({ ...ports, session: sessionOf(memory) }, step);

    expect(visited).toEqual([key(C)]);
    expect(outcome).toMatchObject({ kind: 'bounded', bound: 'entries', newPass: false });
    expect(await progressOf(fs)).toMatchObject({ completed: [A, B, C].map((entry) => key(entry)) });
    // D and E are still to come: the control was no part of what the pass has left.
    const report = await reportOf(fs);
    expect(report?.figures.notReachedCount).toBe(2);
    expect(memory.counts.series).toEqual(new Set());
    expect(logs).toContain(`sync: 2 entries failed in a row; checking the trade site with ${key(C)}`);
  });

  it('that is due too is visited once, and the last one ends the pass', async () => {
    const { fs, ports } = harness([A, B, C], filesWith([priced(C, EARLIER)], [A, B]));
    const { visited, step } = scriptedStep();

    const outcome = await run({ ...ports, session: { entryFailures: afterTwo() } }, step);

    expect(visited).toEqual([key(C)]);
    expect(outcome.kind).toBe('completed');
    const report = await reportOf(fs);
    expect(report?.figures.notReachedCount).toBe(0);
  });

  it('is never a pinned entry', async () => {
    const unresolvable: DatasetEntry = { entryKey: key(A), price: { state: 'unresolvable' }, lastAttemptedAt: NOW };
    const { ports } = harness([A, raw('P', 'pinned')], filesWith([unresolvable, priced(raw('P', 'pinned'), NOW)], []));
    const { visited, step } = scriptedStep();

    await run({ ...ports, session: { ...sessionOf(afterTwo()), pinnedMaxAgeMs: 1 } }, step);

    // The catalogue has the id again, so A is an ordinary entry: P, pinned, is no control.
    expect(visited).toEqual([key(A)]);
  });

  it('is never an entry of the series, whose price can look new', async () => {
    const memory: EntryFailures = { counts: { ...afterTwo().counts, series: new Set([key(A), key(C)]) } };
    const { ports } = harness(TRACKED, filesWith(PRICES, [A, B, C]));
    const { visited, step } = scriptedStep();

    await run({ ...ports, session: sessionOf(memory) }, step);

    expect(visited).toEqual([key(E)]);
  });

  it('is never an entry that the catalogue does not know', async () => {
    const { ports } = harness(TRACKED, filesWith(PRICES, [A, B, C]), {
      catalogue: () => Promise.resolve({ ok: true, value: catalogueWithout('C') }),
    });
    const { visited, step } = scriptedStep();

    await run({ ...ports, session: sessionOf(afterTwo()) }, step);

    expect(visited).toEqual([key(E)]);
  });

  it('a step that sent no request is no answer', async () => {
    const memory = afterTwo();
    const { ports } = harness([A, B, D], filesWith([], [A, B]));

    await run({ ...ports, session: sessionOf(memory) }, () =>
      Promise.resolve({ kind: 'completed', entry: { entryKey: key(D), price: { state: 'unresolvable' } } }),
    );

    expect(memory.counts.series.size).toBe(2);
  });
});

describe('the safety stop (AD-9)', () => {
  it('a refused control: the pause, and the three entries are open', async () => {
    const memory = afterTwo();
    const { fs, ports, logs } = harness(TRACKED, filesWith(PRICES, [A, B, C]));

    await expect(run({ ...ports, session: sessionOf(memory) }, refusing(C))).rejects.toBeInstanceOf(MalformedRequestError);

    expect(await progressOf(fs)).toMatchObject({ completed: [], notBefore: SIX_HOURS_ON });
    expect(memory.counts).toEqual({ series: new Set(), failedOnce: new Set(), unusableAnswers: 0, isRotationNext: false });
    expect(logs).toContain(`sync: safety stop: too many requests got a refused or an unreadable answer; no request before ${SIX_HOURS_ON}`);
  });

  it('a control with no answer: the entries that are saved as done are open again, with no pause', async () => {
    const memory = afterTwo();
    const { fs, ports } = harness(TRACKED, filesWith(PRICES, [A, B, C]));

    await run({ ...ports, session: sessionOf(memory) }, () => Promise.resolve({ kind: 'yielded' }));

    const progress = await progressOf(fs);
    expect(progress).toMatchObject({ completed: [] });
    expect(progress).not.toHaveProperty('notBefore');
    expect(memory.counts.series).toEqual(new Set([A, B, C].map((entry) => key(entry))));
  });

  it('the line of a control names the size of the series', async () => {
    const memory: EntryFailures = { counts: { ...afterTwo().counts, series: new Set([key(A), key(B), key(D)]) } };
    const { ports, logs } = harness(TRACKED, filesWith(PRICES, [A, B]));

    await run({ ...ports, session: sessionOf(memory) }, scriptedStep().step);

    expect(logs).toContain(`sync: 3 entries failed in a row; checking the trade site with ${key(C)}`);
  });

  it('a dataset that cannot be written keeps the three entries open beside the pause', async () => {
    const { fs, ports } = harness(TRACKED, filesWith(PRICES, [A, B, C, E]));
    const faulty = {
      ...fs,
      writeTextFile: (path: string, contents: string) =>
        path.startsWith(DATASET_PATH) ? Promise.reject(new Error('disk full')) : fs.writeTextFile(path, contents),
    };

    await expect(run({ ...ports, fs: faulty, session: sessionOf(afterTwo()) }, refusing(C))).rejects.toBeInstanceOf(MalformedRequestError);

    expect(await progressOf(fs)).toMatchObject({ completed: [key(E)], notBefore: SIX_HOURS_ON });
  });

  it.each(['a refusal', 'no answer'])('a lost lock: %s is not counted, and nothing is written', async (kind) => {
    const memory = afterTwo();
    const before = memory.counts;
    const { fs, ports } = harness(TRACKED, filesWith(PRICES, [A, B, C]));
    const progress = await progressOf(fs);

    const done = run({ ...ports, session: sessionOf(memory) }, () => {
      fs.setFile(LOCK_PATH, { contents: serialiseLock({ pid: 9, startedAt: NOW }) });
      return kind === 'a refusal' ? refusing(C)() : Promise.resolve({ kind: 'yielded' });
    });
    await Promise.allSettled([done]);

    expect(memory.counts).toBe(before);
    expect(await progressOf(fs)).toEqual(progress);
  });

  it('a failed write is no failure of an entry', async () => {
    const memory = createEntryFailures();
    const { fs, ports } = harness([A, B]);
    const faulty = { ...fs, writeTextFile: () => Promise.reject(new Error('disk full')) };

    await expect(run({ ...ports, fs: faulty, session: sessionOf(memory) }, scriptedStep().step)).rejects.toThrow('disk full');

    expect(memory.counts).toEqual(createEntryFailures().counts);
  });

  it('one refused entry: done, stamped, and no pause', async () => {
    const { fs, ports } = harness([A, B]);

    await expect(run({ ...ports, session: sessionOf(createEntryFailures()) }, refusing(A))).rejects.toBeInstanceOf(MalformedRequestError);

    expect(await progressOf(fs)).toEqual({ schemaVersion: SYNC_PROGRESS_SCHEMA_VERSION, completed: [key(A)] });
    const dataset = DatasetFileSchema.parse(JSON.parse((await fs.readTextFile(DATASET_PATH)) ?? ''));
    expect(dataset.entries.find(({ entryKey }) => entryKey === key(A))?.lastAttemptedAt).toBe(NOW);
  });
});
