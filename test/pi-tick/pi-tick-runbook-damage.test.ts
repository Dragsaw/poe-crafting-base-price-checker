import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { readText, type RunResult } from '../pi-tick-sandbox.ts';
import { clearedOf, contentOf, DATASET, expectProgress, expectPublished, HalfDoneRebase, JEWEL_OUTPUTS, PROGRESS, refusedTick, write } from './half-done-rebase.ts';
import { runbookBlock } from './runbook-block.ts';

const UNREADABLE = 'Unreadable progress file in a half-done rebase';
const DAMAGED = 'Damaged file of the other profile';
const RESTORE = 'Restore a sync file';
const TICK_LINE = 'COREPACK_ENABLE_DOWNLOAD_PROMPT=0 bash';
const CUT_OFF = '{"v":"cut-o';
const [JEWEL_DATASET = ''] = JEWEL_OUTPUTS;

function cutOff(cwd: string, file: string): void {
  writeFileSync(path.join(cwd, file), CUT_OFF);
}

describe.skipIf(process.platform === 'win32')('the recovery blocks for damaged sync files in ops/pi/README.md', { timeout: 60_000 }, () => {
  let pi: HalfDoneRebase;

  beforeEach(() => {
    pi = new HalfDoneRebase();
  });

  afterEach(() => {
    pi.sandbox.dispose();
  });

  /** Pastes a block in `cwd` with its placeholders filled in. The tick is the script under test. */
  function paste(title: string, content: string, values: Readonly<Record<string, string>> = {}, cwd = pi.pi): RunResult {
    const filled = Object.entries({ '<repo-dir>/ops/pi/tick.sh': path.resolve('ops/pi/tick.sh'), '<repo-dir>': cwd, ...values }).map(
      ([name, value]) => [name, value.replaceAll('\\', '/')] as const,
    );
    let block = runbookBlock(title, content);
    for (const [name, value] of filled) {
      block = block.replaceAll(name, () => value);
    }
    expect(block).not.toMatch(/<[a-z][a-z-]*>/);
    return pi.sandbox.run('bash', ['-c', block], { cwd });
  }

  const onPc = (content: string, values: Readonly<Record<string, string>> = {}): RunResult =>
    paste(DAMAGED, content, { '<sync-dir>': 'data/rare-jewels', '<path>': JEWEL_DATASET, ...values }, pi.pc);
  const pcGit = (...arguments_: string[]): string => pi.sandbox.git(pi.pc, ...arguments_);

  it('moves an unreadable progress file aside, and the tick then publishes', () => {
    pi.stopBeforeTheFirstCommit();
    write(pi.pi, [DATASET], 'fresh');
    cutOff(pi.pi, PROGRESS);
    refusedTick(pi);

    const moved = paste(UNREADABLE, 'mv <path>', { '<path>': PROGRESS });
    expect(moved.stdout.trim()).toMatch(/^MOVED to /);
    expect(existsSync(path.join(pi.pi, PROGRESS))).toBe(false);
    const aside = readdirSync(pi.sandbox.work).filter((name) => name.startsWith('poe-sync-aside-'));
    expect(aside.map((name) => readText(path.join(pi.sandbox.work, name), 'sync-progress.json'))).toEqual([CUT_OFF]);

    expect(paste(UNREADABLE, TICK_LINE).stdout).toMatch(/status 0\n$/);
    expectPublished(pi, [DATASET], 'fresh');
    expectProgress(pi, clearedOf('committed'));
  });

  it('finds a half-done rebase, and shows the status of the tick that ends it', () => {
    pi.stopBeforeTheFirstCommit();
    cutOff(pi.pi, DATASET);
    expect(paste(RESTORE, 'ls -d .git/rebase-merge').stdout.trim()).toBe('.git/rebase-merge');
    expect(paste(RESTORE, TICK_LINE).stdout).toMatch(/status 0\n$/);
    expect(paste(RESTORE, 'ls -d .git/rebase-merge').stdout).toBe('');
    expectPublished(pi, [DATASET], 'committed');
  });

  function publishDamage(): void {
    write(pi.pc, JEWEL_OUTPUTS, 'pc');
    cutOff(pi.pc, JEWEL_DATASET);
    pcGit('add', '--', ...JEWEL_OUTPUTS);
    pcGit('commit', '-q', '-m', 'chore(data): sync dataset');
    pcGit('push', '-q', 'origin', 'master');
  }

  describe('on the PC', () => {
    it('restores the last good commit, also after a stop and an undo', () => {
      pi.pcPublishes(JEWEL_OUTPUTS);
      publishDamage();
      const [bad = '', good = ''] = onPc('git log -20').stdout.trim().split('\n').map((line) => line.split(' ', 1)[0]);
      expect(onPc('git show <commit>', { '<commit>': bad }).stdout).not.toContain('GOOD');
      expect(onPc('git show <commit>', { '<commit>': good }).stdout.trim()).toBe('GOOD');

      expect(onPc('git cat-file -e', { '<good-commit>': good }).status).toBe(0);
      expect(pcGit('status', '--porcelain')).toBe(`M  ${JEWEL_DATASET}`);
      expect(onPc('git restore --source=HEAD').status).toBe(0);
      expect(pcGit('status', '--porcelain')).toBe('');
      expect(onPc('git pull --rebase').status).toBe(0);

      onPc('git cat-file -e', { '<good-commit>': good });
      expect(onPc('git push').status).toBe(0);
      expect(pi.sandbox.git(pi.remote, 'show', `master:${JEWEL_DATASET}`)).toBe(contentOf(JEWEL_DATASET, 'pc'));
    });

    it('removes the three files when no commit is good', () => {
      publishDamage();
      expect(onPc('git rm -f').status).toBe(0);
      expect(onPc('git push').status).toBe(0);
      expect(pi.sandbox.git(pi.remote, 'ls-tree', '-r', '--name-only', 'master')).not.toContain('rare-jewels');
    });
  });
});
