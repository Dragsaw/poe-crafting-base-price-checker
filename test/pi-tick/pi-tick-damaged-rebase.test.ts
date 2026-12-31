import { chmodSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { OPS_PI, readText, writeExecutable, writeLine } from '../pi-tick-sandbox.ts';
import { clearedOf, contentOf, DATASET, expectInCheckout, expectNoMarker, expectProgress, expectPublished, HalfDoneRebase, JEWEL_OUTPUTS, PROGRESS, PUT_FILE, QUIT, refusedTick, REPORT, RESTORE_OTHERS, ROOT_OUTPUTS, write } from './half-done-rebase.ts';

const CUT_OFF = '{"v":"cut-o';
const HEAD_NAME = '.git/rebase-merge/head-name';
const RUNBOOK_PART = 'Unreadable progress file in a half-done rebase';

describe.skipIf(process.platform === 'win32')('ops/pi/tick.sh and what a power cut damaged in a rebase', { timeout: 60_000 }, () => {
  let pi: HalfDoneRebase;

  beforeEach(() => {
    pi = new HalfDoneRebase();
  });

  afterEach(() => {
    pi.sandbox.dispose();
  });

  const cutOff = (file: string, content = CUT_OFF): void => {
    writeFileSync(path.join(pi.pi, file), content);
  };

  it.each([DATASET, REPORT])('E10: copies a half-written %s aside and restores the version of master', (file) => {
    pi.stopBeforeTheFirstCommit();
    const others = ROOT_OUTPUTS.filter((other) => other !== file);
    write(pi.pi, others, 'fresh');
    cutOff(file);
    pi.stoppedTick(PUT_FILE, 'exit 9\n');
    const [first = ''] = pi.copies();
    const result = pi.tick();
    expect(result.status, result.output).toBe(0);
    expectPublished(pi, [REPORT], file === REPORT ? 'committed' : 'fresh');
    expectPublished(pi, [DATASET], file === DATASET ? 'committed' : 'fresh');
    // Beside another dataset, the progress names prices that are not there.
    expectProgress(pi, file === DATASET ? clearedOf('fresh') : contentOf(PROGRESS, 'fresh'));
    const copies = pi.copies();
    expect(copies).toHaveLength(2);
    expect(copies.map((copy) => readText(pi.pi, copy))).toEqual([CUT_OFF, CUT_OFF]);
    const second = copies.find((copy) => copy !== first) ?? '';
    expect(result.stderr).toContain(`WARNING: ${file} is unreadable; copied it to ${second}`);
  });

  it.each([
    ['cut off', PROGRESS, CUT_OFF],
    ['empty', PROGRESS, ''],
    ['cut off and of the inactive profile', JEWEL_OUTPUTS[1] ?? '', CUT_OFF],
  ])('E11: refuses a progress file that is %s while a fresh sync file exists', (_name, file, content) => {
    pi.stopBeforeTheFirstCommit();
    // An empty blob that git already has must not make an empty progress file look known.
    pi.git('hash-object', '-w', '--stdin');
    write(pi.pi, [DATASET, ...JEWEL_OUTPUTS], 'fresh');
    cutOff(file, content);
    expect(refusedTick(pi).output).toContain(`${file} is unreadable`);
    expect(refusedTick(pi).output).toContain(`'${RUNBOOK_PART}' in ops/pi/README.md`);
  });

  it('E11: publishes the prices after the bad progress file is moved out of the checkout', () => {
    pi.stopBeforeTheFirstCommit();
    write(pi.pi, [DATASET], 'fresh');
    cutOff(PROGRESS);
    refusedTick(pi);
    rmSync(path.join(pi.pi, PROGRESS));
    const result = pi.tick();
    expect(result.status, result.output).toBe(0);
    expectPublished(pi, [DATASET], 'fresh');
    expectProgress(pi, clearedOf('committed'));
  });

  it('E12: copies an unreadable progress file aside when no sync file is fresh', () => {
    pi.stopBeforeTheFirstCommit();
    cutOff(PROGRESS);
    const result = pi.tick();
    expect(result.status, result.output).toBe(0);
    expectPublished(pi, ROOT_OUTPUTS, 'committed');
    expect(pi.copies().map((copy) => readText(pi.pi, copy))).toEqual([CUT_OFF]);
  });

  it.each(ROOT_OUTPUTS)('restores an empty %s from master and warns', (file) => {
    pi.stopBeforeTheFirstCommit();
    cutOff(file, '');
    const result = pi.tick();
    expect(result.status, result.output).toBe(0);
    expectPublished(pi, [file], 'committed');
    expect(result.stderr).toContain(`WARNING: ${file} is empty`);
    expect(pi.copies()).toEqual([]);
  });

  const objectOf = (revision: string): string => {
    const id = pi.git('rev-parse', revision);
    return path.join(pi.pi, '.git/objects', id.slice(0, 2), id.slice(2));
  };

  it('stops with the sync files unchanged when git lost the version of master', () => {
    pi.stopBeforeTheFirstCommit();
    const before = readText(pi.pi, DATASET);
    rmSync(objectOf(`master:${DATASET}`), { force: true });
    expect(pi.tick().status).not.toBe(0);
    expect(readText(pi.pi, DATASET)).toBe(before);
    expect(pi.isRebasing()).toBe(true);
  });

  it('keeps a fresh file whose object in git is damaged', () => {
    pi.stopBeforeTheFirstCommit();
    write(pi.pi, ROOT_OUTPUTS, 'fresh');
    const id = pi.git('hash-object', '-w', DATASET);
    const object = path.join(pi.pi, '.git/objects', id.slice(0, 2), id.slice(2));
    chmodSync(object, 0o644);
    writeFileSync(object, '');
    pi.stoppedTick(QUIT, 'exit 9\n');
    expect(readText(pi.pi, DATASET).trim()).toBe(contentOf(DATASET, 'fresh'));
  });

  it('refuses when git cannot read master', () => {
    pi.stopBeforeTheFirstCommit();
    write(pi.pi, [DATASET], 'fresh');
    writeFileSync(path.join(pi.pi, '.git/refs/heads/master'), '');
    const result = pi.tick();
    expect(result.status, result.output).toBe(2);
    expectInCheckout(pi, [DATASET], 'fresh');
    expect(pi.isRebasing()).toBe(true);
  });

  it('refuses a git am', () => {
    pi.stopBeforeTheFirstCommit();
    mkdirSync(path.join(pi.pi, '.git/rebase-apply'));
    writeLine(pi.pi, '.git/rebase-apply/applying', '');
    write(pi.pi, [DATASET], 'fresh');
    expect(refusedTick(pi).output).toContain('a git am is in progress');
  });

  it('saves the diff of an edited file before it restores it', () => {
    pi.stopBeforeTheFirstCommit();
    writeLine(pi.pi, 'data/tracked.json', '{"v":"edited by hand"}');
    const result = pi.tick();
    expect(result.status, result.output).toBe(0);
    const saved = /their diff is in (\S+)/.exec(result.stderr)?.[1] ?? '';
    expect(readText(pi.pi, saved)).toContain('edited by hand');
  });

  it.each([
    ['at once', undefined],
    ['after a stop before its replacement', PUT_FILE],
    ['after a stop behind the index reset', RESTORE_OTHERS],
  ])('replaces an unmerged progress file that is cut off, with a fresh sync file, %s', (_name, stop) => {
    pi.pcPublishes([PROGRESS]);
    pi.commit(pi.pi, [PROGRESS], 'committed');
    pi.rebase();
    cutOff(PROGRESS, '<<<<<<< HE');
    write(pi.pi, [DATASET], 'fresh');
    if (stop !== undefined) {
      pi.stoppedTick(stop, 'exit 9\n');
    }
    const result = pi.tick();
    expect(result.status, result.output).toBe(4);
    expectInCheckout(pi, [DATASET], 'fresh');
    expect(readText(pi.pi, PROGRESS).trim()).toBe(clearedOf('committed'));
    expectNoMarker(pi);
    expect(pi.copies()).toHaveLength(stop === PUT_FILE ? 2 : 1);
  });

  it.each(['no head-name', 'an empty head-name', 'a head-name of NUL bytes', 'nothing'])('E13: publishes fresh prices when the state directory has %s', (state) => {
    pi.stopBeforeTheFirstCommit();
    write(pi.pi, ROOT_OUTPUTS, 'fresh');
    if (state === 'nothing') {
      rmSync(path.join(pi.pi, '.git/rebase-merge'), { recursive: true });
      mkdirSync(path.join(pi.pi, '.git/rebase-merge'));
    } else if (state === 'no head-name') {
      rmSync(path.join(pi.pi, HEAD_NAME));
    } else {
      cutOff(HEAD_NAME, state === 'an empty head-name' ? '' : '\0'.repeat(18));
    }
    const result = pi.tick();
    expect(result.status, result.output).toBe(0);
    expectPublished(pi, ROOT_OUTPUTS, 'fresh');
  });

  it('ends both rebases when both state directories exist', () => {
    pi.stopBeforeTheFirstCommit();
    mkdirSync(path.join(pi.pi, '.git/rebase-apply'));
    write(pi.pi, ROOT_OUTPUTS, 'fresh');
    const result = pi.tick();
    expect(result.status, result.output).toBe(0);
    expectPublished(pi, ROOT_OUTPUTS, 'fresh');
    expect(existsSync(path.join(pi.pi, '.git/rebase-apply'))).toBe(false);
  });

  it.each(['refs/heads/side', 'detached HEAD'])('E14: refuses a rebase of %s', (name) => {
    pi.stopBeforeTheFirstCommit();
    write(pi.pi, [DATASET], 'fresh');
    writeLine(pi.pi, HEAD_NAME, name);
    expect(refusedTick(pi).output).toContain('a rebase of another branch than master is in progress');
  });

  it('E14: refuses a state directory with no head-name on another branch', () => {
    pi.git('checkout', '-q', '-b', 'side');
    mkdirSync(path.join(pi.pi, '.git/rebase-merge'));
    write(pi.pi, [DATASET], 'fresh');
    expect(refusedTick(pi).output).toContain('a rebase is in progress on refs/heads/side');
  });

  it('E15: leaves a stray untracked file to the drift guard', () => {
    pi.stopBeforeTheFirstCommit();
    writeLine(pi.pi, 'stray.txt', 'stray');
    const result = pi.tick();
    expect(result.status, result.output).toBe(3);
    expect(result.output).toContain('outside the tick-owned list: stray.txt');
    expect(readText(pi.pi, 'stray.txt')).toBe('stray\n');
  });

  it('E16: removes a stale HEAD.lock, but not while a git process runs', () => {
    pi.stopBeforeTheFirstCommit();
    write(pi.pi, ROOT_OUTPUTS, 'fresh');
    writeLine(pi.pi, '.git/HEAD.lock', '');
    expect(refusedTick(pi, { FAKE_PGREP_EXIT: '0' }).output).toContain('HEAD.lock is not stale');
    expect(existsSync(path.join(pi.pi, '.git/HEAD.lock'))).toBe(true);
    const result = pi.tick();
    expect(result.status, result.output).toBe(0);
    expectPublished(pi, ROOT_OUTPUTS, 'fresh');
  });

  it.each([
    ['fails', 'exit 1', 'node could not read'],
    ['prints nothing', 'exit 0', 'node gave no answer'],
  ])('refuses when node %s', (_name, body, message) => {
    pi.stopBeforeTheFirstCommit();
    write(pi.pi, [DATASET], 'fresh');
    writeExecutable(path.join(pi.sandbox.work, 'bin/node'), body);
    expect(refusedTick(pi).output).toContain(message);
  });
});

describe('the refusal of an unreadable progress file', () => {
  it('names a part that the runbook has', () => {
    expect(readText(OPS_PI, 'tick.sh')).toContain(`'${RUNBOOK_PART}' in ops/pi/README.md`);
    expect(readText(OPS_PI, 'README.md')).toContain(`\n**${RUNBOOK_PART}.**`);
  });
});
