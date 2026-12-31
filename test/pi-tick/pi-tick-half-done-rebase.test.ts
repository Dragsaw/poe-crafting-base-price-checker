import { existsSync, statSync } from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { readText, writeLine } from '../pi-tick-sandbox.ts';
import { clearedOf, contentOf, DATASET, expectInCheckout, expectNoMarker, expectPublished, HalfDoneRebase, JEWEL_OUTPUTS, PROGRESS, PUT_FILE, QUIT, RATES, REPORT, RESTORE_OTHERS, ROOT_OUTPUTS, write } from './half-done-rebase.ts';

const RESET_OUTPUTS = '  git reset --quiet "refs/heads/$BRANCH" -- "${outputs[@]}"\n';
const POINT_HEAD = '  git symbolic-ref HEAD "refs/heads/$BRANCH"\n';
const RESET_INDEX = '  git reset --quiet\n';
const STOPS: readonly (readonly [string, string, string])[] = [
  ['before the first sync file is in place', PUT_FILE, 'exit 9\n'],
  ['after the first sync file is in place', PUT_FILE, `${PUT_FILE}exit 9\n`],
  ['before the index reset of the sync files', RESET_OUTPUTS, 'exit 9\n'],
  ['before the restore of the other files', RESTORE_OTHERS, 'exit 9\n'],
  ['before HEAD moves', POINT_HEAD, 'exit 9\n'],
  ['after HEAD moved', POINT_HEAD, `${POINT_HEAD}exit 9\n`],
  ['after the index reset', RESET_INDEX, `${RESET_INDEX}exit 9\n`],
  ['before the state directory goes', QUIT, 'exit 9\n'],
  ['after the state directory is gone', QUIT, `${QUIT}exit 9\n`],
];

describe.skipIf(process.platform === 'win32')('ops/pi/tick.sh after a half-done rebase', { timeout: 60_000 }, () => {
  let pi: HalfDoneRebase;

  beforeEach(() => {
    pi = new HalfDoneRebase();
  });

  afterEach(() => {
    pi.sandbox.dispose();
  });

  it('E1: publishes fresh prices after a stop between two commits', () => {
    pi.pcPublishes(['data/tracked.json']);
    pi.commit(pi.pi, ROOT_OUTPUTS, 'committed');
    pi.rebase('-x', 'false');
    write(pi.pi, ROOT_OUTPUTS, 'fresh');
    const result = pi.tick();
    expect(result.status, result.output).toBe(0);
    expectPublished(pi, ROOT_OUTPUTS, 'fresh');
  });

  it('E2: keeps fresh prices when the rates conflict again', () => {
    pi.pcPublishes([RATES]);
    pi.commit(pi.pi, [RATES], 'committed');
    pi.rebase();
    write(pi.pi, ROOT_OUTPUTS, 'fresh');
    const result = pi.tick();
    expect(result.status, result.output).toBe(4);
    expectInCheckout(pi, ROOT_OUTPUTS, 'fresh');
    expectNoMarker(pi);
  });

  it.each([
    ['fresh', [REPORT], 'fresh'],
    ['not fresh', [], 'committed'],
  ])('E3: replaces a dataset with conflict markers when the other files are %s', (_name, fresh, expected) => {
    pi.pcPublishes([DATASET]);
    pi.commit(pi.pi, [DATASET, REPORT], 'committed');
    pi.rebase();
    expect(readText(pi.pi, DATASET)).toContain('<<<<<<<');
    write(pi.pi, fresh, 'fresh');
    const result = pi.tick();
    expect(result.status, result.output).toBe(4);
    expectInCheckout(pi, [DATASET], 'committed');
    expectInCheckout(pi, [REPORT], expected);
    expectNoMarker(pi);
  });

  it('E4: leaves fresh untracked files of the inactive profile to the drift guard', () => {
    pi.stopBeforeTheFirstCommit();
    write(pi.pi, JEWEL_OUTPUTS, 'fresh');
    const result = pi.tick();
    expect(result.status, result.output).toBe(3);
    expect(result.output).toContain(`outside the tick-owned list: ${JEWEL_OUTPUTS[0]}`);
    expectInCheckout(pi, JEWEL_OUTPUTS, 'fresh');
  });

  it('E5: publishes fresh untracked files that a later local commit also has', () => {
    writeLine(pi.pi, '.env', 'POE_SYNC_PROFILE=rare-jewels');
    pi.stopBeforeTheFirstCommit(JEWEL_OUTPUTS);
    write(pi.pi, JEWEL_OUTPUTS, 'fresh');
    expect(pi.git('ls-files', '--others')).toContain(JEWEL_OUTPUTS[0]);
    const result = pi.tick();
    expect(result.status, result.output).toBe(0);
    expectPublished(pi, JEWEL_OUTPUTS, 'fresh');
  });

  it('E6: logs the tip of master when the rebase stopped at the first of two commits', () => {
    pi.pcPublishes(['data/tracked.json']);
    pi.commit(pi.pi, ROOT_OUTPUTS, 'first');
    pi.commit(pi.pi, ROOT_OUTPUTS, 'second');
    const tip = pi.git('rev-parse', 'master');
    pi.rebase('-x', 'false');
    expectInCheckout(pi, ROOT_OUTPUTS, 'first');
    write(pi.pi, [DATASET], 'fresh');
    const result = pi.tick();
    expect(result.status, result.output).toBe(0);
    expect(result.output).toContain(`master is at ${tip}`);
    expectPublished(pi, [DATASET], 'fresh');
    // Not the version of the second commit: its progress names prices that the fresh dataset lacks.
    expectPublished(pi, [PROGRESS, REPORT], 'first');
  });

  it('E7: takes the version of master when the checkout holds an older one', () => {
    pi.stopBeforeTheFirstCommit();
    expect(readText(pi.pi, DATASET)).not.toContain(contentOf(DATASET, 'committed'));
    const result = pi.tick();
    expect(result.status, result.output).toBe(0);
    expectPublished(pi, ROOT_OUTPUTS, 'committed');
    expect(pi.copies()).toEqual([]);
    expect(statSync(path.join(pi.pi, DATASET)).mode).toBe(statSync(path.join(pi.pi, 'pnpm-lock.yaml')).mode);
  });

  it('takes the version of master after a cut checkout, which writes files before the index', () => {
    pi.pcPublishes([DATASET]);
    pi.commit(pi.pi, [PROGRESS], 'committed');
    pi.rebase('-i');
    expectInCheckout(pi, [DATASET], 'pc');
    pi.git('reset', '-q', 'master', '--', DATASET);
    const result = pi.stoppedTick(QUIT, 'exit 9\n');
    expect(readText(pi.pi, DATASET).trim(), result.output).toBe('{"v":"dataset.json-0"}');
  });

  it('removes a new file of the remote, and gets it back with the pull', () => {
    writeLine(pi.pc, 'new.txt', 'new');
    pi.sandbox.git(pi.pc, 'add', 'new.txt');
    pi.stopBeforeTheFirstCommit();
    expect(existsSync(path.join(pi.pi, 'new.txt'))).toBe(true);
    write(pi.pi, ROOT_OUTPUTS, 'fresh');
    const result = pi.tick();
    expect(result.status, result.output).toBe(0);
    expectPublished(pi, ROOT_OUTPUTS, 'fresh');
    expect(readText(pi.pi, 'new.txt')).toBe('new\n');
  });

  it('takes the dataset of master with a fresh progress file', () => {
    pi.stopBeforeTheFirstCommit();
    write(pi.pi, [PROGRESS], 'fresh');
    const result = pi.tick();
    expect(result.status, result.output).toBe(0);
    expectPublished(pi, [PROGRESS], 'fresh');
    expectPublished(pi, [DATASET, REPORT], 'committed');
  });

  it('keeps fresh prices in a file that is still unmerged', () => {
    pi.sandbox.git(pi.pc, 'rm', '-q', DATASET);
    pi.sandbox.git(pi.pc, 'commit', '-q', '-m', 'chore: remove the dataset');
    pi.sandbox.git(pi.pc, 'push', '-q', 'origin', 'master');
    pi.commit(pi.pi, [DATASET], 'committed');
    pi.rebase();
    expect(pi.git('ls-files', '--unmerged')).toContain(DATASET);
    write(pi.pi, ROOT_OUTPUTS, 'fresh');
    const result = pi.tick();
    expect(result.status, result.output).toBe(4);
    expectInCheckout(pi, ROOT_OUTPUTS, 'fresh');
  });

  it('ends a rebase of the apply backend', () => {
    pi.pcPublishes([RATES]);
    pi.commit(pi.pi, [RATES], 'committed');
    pi.git('fetch', '-q', 'origin');
    pi.sandbox.run('git', ['rebase', '--apply', 'origin/master'], { cwd: pi.pi });
    expect(existsSync(path.join(pi.pi, '.git/rebase-apply'))).toBe(true);
    write(pi.pi, ROOT_OUTPUTS, 'fresh');
    const result = pi.tick();
    expect(result.status, result.output).toBe(4);
    expect(existsSync(path.join(pi.pi, '.git/rebase-apply'))).toBe(false);
    expectInCheckout(pi, ROOT_OUTPUTS, 'fresh');
  });

  it('removes a sync file that only the remote has, and gets it back with the pull', () => {
    pi.pcPublishes(JEWEL_OUTPUTS);
    pi.stopBeforeTheFirstCommit();
    write(pi.pi, [DATASET], 'fresh');
    const result = pi.tick();
    expect(result.status, result.output).toBe(0);
    expectPublished(pi, [DATASET], 'fresh');
    expectInCheckout(pi, JEWEL_OUTPUTS, 'pc');
  });

  describe.each(STOPS)('a tick that stops %s', (_place, line, replacement) => {
    beforeEach(() => {
      pi.stopBeforeTheFirstCommit();
      write(pi.pi, [DATASET, PROGRESS], 'fresh');
      // A cut-off file, so that the tick also has one to replace.
      writeLine(pi.pi, REPORT, '{"v":"cut-o');
      pi.stoppedTick(line, replacement);
    }, 60_000);

    it('E8: publishes what sync wrote after the stop', () => {
      write(pi.pi, ROOT_OUTPUTS, 'newest');
      const result = pi.tick();
      expect(result.status, result.output).toBe(0);
      expectPublished(pi, ROOT_OUTPUTS, 'newest');
    });

    it('E9: publishes the prices when sync wrote nothing more', () => {
      const result = pi.tick();
      expect(result.status, result.output).toBe(0);
      expectPublished(pi, [DATASET, PROGRESS], 'fresh');
      expectPublished(pi, [REPORT], 'committed');
    });
  });

  it.each(STOPS)('keeps the newest prices and no marker when a tick stops %s in a conflict', (_place, line, replacement) => {
    pi.pcPublishes([DATASET]);
    pi.commit(pi.pi, [DATASET, PROGRESS], 'committed');
    pi.rebase();
    write(pi.pi, [PROGRESS], 'fresh');
    pi.stoppedTick(line, replacement);
    write(pi.pi, [REPORT], 'newest');
    const result = pi.tick();
    expect(result.status, result.output).toBe(4);
    expectInCheckout(pi, [DATASET], 'committed');
    expect(readText(pi.pi, PROGRESS).trim()).toBe(clearedOf('fresh'));
    expectInCheckout(pi, [REPORT], 'newest');
    expectNoMarker(pi);
  });
});
