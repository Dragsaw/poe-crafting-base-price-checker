import { writeFileSync } from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { readText, type RunResult } from '../pi-tick-sandbox.ts';
import { expectProgress, HalfDoneRebase, PROGRESS } from './half-done-rebase.ts';
import { filledBlock } from './runbook-block.ts';

const TITLE = 'Use a new cookie at once';
const JEWEL_PROGRESS = 'data/rare-jewels/sync-progress.json';
const BOTH = 'authHoldOffUntil notBefore';
const RENAME = 'fs.renameSync(file + ".tmp", file);';
const kept = { schemaVersion: '1.2.0', completed: ['a', 'b'] };
const pause = { notBefore: '2026-12-31T18:00:00.000Z' };
const holdOff = { authHoldOffUntil: '2027-01-01T12:00:00.000Z' };
const textOf = (progress: object): string => `${JSON.stringify(progress, undefined, 2)}\n`;

describe.skipIf(process.platform === 'win32')('the login recovery in ops/pi/README.md', { timeout: 60_000 }, () => {
  let pi: HalfDoneRebase;

  const block = (content: string, values: Readonly<Record<string, string>> = {}): string => filledBlock(TITLE, content, pi.pi, values);
  const paste = (text: string): RunResult => pi.sandbox.run('bash', ['-c', text], { cwd: pi.pi });
  const remove = (fields = BOTH): string => block('delete progress', { '<fields>': fields });
  const tick = (): RunResult => paste(block('tick.sh'));
  const inCheckout = (): string[] => [PROGRESS, JEWEL_PROGRESS].map((file) => readText(pi.pi, file));

  /** Both files are published with their times, and the crafting bases are active. */
  beforeEach(() => {
    pi = new HalfDoneRebase();
    pi.commit(pi.pi, [JEWEL_PROGRESS], 'seed');
    for (const file of [PROGRESS, JEWEL_PROGRESS]) {
      writeFileSync(path.join(pi.pi, file), textOf({ ...kept, ...pause, ...holdOff }));
    }
    pi.git('commit', '-q', '-am', 'chore(data): sync dataset');
    pi.git('push', '-q', '--no-verify', 'origin', 'master');
  });

  afterEach(() => {
    pi.sandbox.dispose();
  });

  it('removes both times in both files, and the tick then publishes them', () => {
    expect(tick().stdout).toMatch(/status 0\n$/);
    const removed = paste(remove());
    expect(removed.status, removed.output).toBe(0);
    expect(removed.stdout.split('\n').slice(0, 3)).toEqual(['REMOVED', ` M ${JEWEL_PROGRESS}`, ` M ${PROGRESS}`]);
    expect(inCheckout()).toEqual([textOf(kept), textOf(kept)]);

    expect(tick().stdout).toMatch(/status 3\n$/);
    expect(paste(block('git commit', { '<path>': JEWEL_PROGRESS })).status).toBe(0);
    expect(tick().stdout).toMatch(/status 0\n$/);
    for (const file of [PROGRESS, JEWEL_PROGRESS]) {
      expectProgress(pi, textOf(kept).trimEnd(), file);
    }
  });

  it('keeps a pause that the trade site asked for', () => {
    expect(paste(remove('authHoldOffUntil')).status).toBe(0);
    expect(inCheckout()).toEqual([textOf({ ...kept, ...pause }), textOf({ ...kept, ...pause })]);
  });

  it.each([
    ['before the first rename', 'process.exit(9);', { ...kept, ...pause, ...holdOff }],
    ['after the first rename', `${RENAME} process.exit(9);`, kept],
  ])('leaves whole files when it stops %s, and ends when it runs again', (_name, stop, first) => {
    const whole = remove();
    expect(whole.split(RENAME)).toHaveLength(2);
    const stopped = paste(whole.replace(RENAME, () => stop));
    expect(stopped.status).toBe(9);
    expect(stopped.stdout).not.toContain('REMOVED');
    expect(inCheckout()).toEqual([textOf(first), textOf({ ...kept, ...pause, ...holdOff })]);

    expect(paste(whole).stdout).toMatch(/^REMOVED/);
    expect(paste(whole).stdout).toMatch(/^REMOVED/);
    expect(inCheckout()).toEqual([textOf(kept), textOf(kept)]);
  });
});
