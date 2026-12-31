import { chmodSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { readText } from '../pi-tick-sandbox.ts';
import { clearedOf, contentOf, DATASET, expectProgress, expectPublished, HalfDoneRebase, PROGRESS, PUT_FILE, REPORT, ROOT_OUTPUTS, write } from './half-done-rebase.ts';

const PAUSES = { notBefore: '2026-12-31T10:00:00.000Z', authHoldOffUntil: '2027-01-01T10:00:00.000Z' };
const progressText = (completed: readonly string[]): string => JSON.stringify({ completed, ...PAUSES, schemaVersion: '1.2.0' }, undefined, 2);
const STOPS: readonly (readonly [string, string | undefined])[] = [
  ['no stop', undefined],
  ['a stop before the first rename', 'exit 9\n'],
  ['a stop after the first rename', `${PUT_FILE}exit 9\n`],
];

describe.skipIf(process.platform === 'win32')('the progress file beside a dataset of another version', { timeout: 60_000 }, () => {
  let pi: HalfDoneRebase;

  beforeEach(() => {
    pi = new HalfDoneRebase();
  });

  afterEach(() => {
    pi.sandbox.dispose();
  });

  const put = (file: string, text: string): void => {
    writeFileSync(path.join(pi.pi, file), `${text}\n`);
  };

  function tickAfter(stop?: string): number | null {
    if (stop !== undefined) {
      pi.stoppedTick(PUT_FILE, stop);
    }
    return pi.tick().status;
  }

  it.each(STOPS)('empties the list of newer progress and keeps its pauses when the dataset is cut off: %s', (_name, stop) => {
    pi.stopBeforeTheFirstCommit();
    put(DATASET, '{"v":"cut-o');
    put(PROGRESS, progressText(['b', 'c']));
    expect(tickAfter(stop)).toBe(0);
    expectPublished(pi, [DATASET], 'committed');
    expectProgress(pi, progressText([]));
  });

  it.each(STOPS)('empties the list of the progress of master beside a fresh dataset: %s', (_name, stop) => {
    pi.pcPublishes(['data/tracked.json']);
    put(PROGRESS, progressText(['a', 'b']));
    pi.git('commit', '-q', '-am', 'chore(data): sync dataset');
    pi.rebase('-i');
    write(pi.pi, [DATASET], 'fresh');
    rmSync(path.join(pi.pi, PROGRESS));
    expect(tickAfter(stop)).toBe(0);
    expectPublished(pi, [DATASET], 'fresh');
    expectProgress(pi, progressText([]));
  });

  it('never has the new list beside the dataset of master, also between the two renames', () => {
    pi.stopBeforeTheFirstCommit();
    put(DATASET, '{"v":"cut-o');
    put(PROGRESS, progressText(['b', 'c']));
    pi.stoppedTick(PUT_FILE, `${PUT_FILE}exit 9\n`);
    expect(readText(pi.pi, DATASET)).toContain('cut-o');
    expect(readText(pi.pi, PROGRESS)).toBe(`${progressText([])}\n`);
  });

  it('takes both files of master when the dataset is cut off beside progress that git has', () => {
    pi.stopBeforeTheFirstCommit();
    put(DATASET, '{"v":"cut-o');
    expect(tickAfter()).toBe(0);
    expectPublished(pi, ROOT_OUTPUTS, 'committed');
  });

  it('replaces a progress file that git has and that is no JSON, beside a fresh dataset', () => {
    pi.stopBeforeTheFirstCommit();
    write(pi.pi, [DATASET, REPORT], 'fresh');
    put(PROGRESS, '<<<<<<< HEAD');
    pi.git('hash-object', '-w', PROGRESS);
    expect(tickAfter()).toBe(0);
    expectPublished(pi, [DATASET, REPORT], 'fresh');
    expectProgress(pi, clearedOf('committed'));
  });

  it('publishes a fresh dataset when the progress of master is unreadable, and warns', () => {
    pi.pcPublishes(['data/tracked.json']);
    put(PROGRESS, '{"v":"cut-o');
    pi.git('commit', '-q', '-am', 'chore(data): sync dataset');
    pi.rebase('-i');
    write(pi.pi, [DATASET], 'fresh');
    rmSync(path.join(pi.pi, PROGRESS));
    const result = pi.tick();
    expect(result.status, result.output).toBe(0);
    expect(result.output).toContain(`${PROGRESS} of master is unreadable`);
    expectPublished(pi, [DATASET], 'fresh');
  });

  it('ends the rebase when git cannot save the diff of an edited file', () => {
    pi.stopBeforeTheFirstCommit();
    write(pi.pi, ROOT_OUTPUTS, 'fresh');
    const id = pi.git('rev-parse', ':data/tracked.json');
    const object = path.join(pi.pi, '.git/objects', id.slice(0, 2), id.slice(2));

    chmodSync(object, 0o644);
    writeFileSync(object, '');
    put('data/tracked.json', '{"v":"cut-o');
    const result = pi.tick();
    expect(result.output).toContain('git could not save their diff');
    expect(pi.isRebasing()).toBe(false);
    expect(ROOT_OUTPUTS.map((file) => pi.git('show', `master:${file}`))).toEqual(ROOT_OUTPUTS.map((file) => contentOf(file, 'fresh')));
  });

  it('gives core.fsync to each command that the tick starts', () => {
    const seen = path.join(pi.sandbox.work, 'fsync.txt').replaceAll('\\', '/');
    const result = pi.tick({ FAKE_PNPM_RUN: `git config --get core.fsync >'${seen}'` });
    expect(result.status, result.output).toBe(0);
    expect(readText(pi.sandbox.work, 'fsync.txt').trim()).toBe('all');
  });
});
