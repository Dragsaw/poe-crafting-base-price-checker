import { describe, expect, it } from 'vitest';

import { WEIGHTS_PATH } from '../../catalogue/weights-ids.ts';
import { PinnedCapExceededError } from '../../pinned-cap.ts';
import { INPUT_PATHS } from '../../sync/session-inputs.ts';
import { isRefusal } from '../../sync/session-state.ts';
import {
  A,
  B,
  C,
  catalogueWithout,
  harness,
  key,
  raw,
  reportOf,
  run,
  scriptedStep,
} from '../run-chunk/test-support.ts';
import { gemProfile } from './test-support.ts';

describe('the default descriptor (E01-REQ-08, INV-15)', () => {
  it('a cold start visits the entries in canonical-key order, not in file order', async () => {
    const { ports } = harness([C, A, B]);
    const { step, visited } = scriptedStep();

    await run(ports, step);

    expect(visited).toEqual([key(A), key(B), key(C)]);
  });

  it('a session watches these eight input files', () => {
    expect(INPUT_PATHS).toEqual([
      'data/tracked.json',
      'data/config.json',
      'data/currencies.json',
      'data/weights.json',
      'data/catalogue/items.json',
      'data/catalogue/stats.json',
      'data/catalogue/filters.json',
      'data/rare-jewels/sync-progress.json',
    ]);
  });

  it('a pinned excess is a refusal, under every descriptor', () => {
    const error = new PinnedCapExceededError({
      kind: 'pinned-cap-exceeded',
      pinnedCount: 2,
      pinnedLimit: 1,
      minChunkSearches: 2,
      message: 'too many pinned entries',
    });

    expect(isRefusal(error)).toBe(true);
    expect(isRefusal(error, gemProfile())).toBe(true);
  });

  it('the report lists the catalogue records before the weights records', async () => {
    const { fs, ports } = harness([A, raw('Ghost')], {}, {
      catalogue: () => Promise.resolve({ ok: true, value: catalogueWithout('Ghost') }),
    });
    await fs.deleteFile(WEIGHTS_PATH);

    await run(ports, scriptedStep().step);

    const report = await reportOf(fs);
    expect(report?.records.map((record) => record.kind)).toEqual(['unresolvable', 'weights-absent']);
  });
});
