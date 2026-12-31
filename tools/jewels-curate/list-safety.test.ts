import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import nodePath from 'node:path';
import { pathToFileURL } from 'node:url';

import { afterEach, describe, expect, it } from 'vitest';

import { run as runCommand } from '../deferred-issues/deferred-issues.ts';
import { tripleOf } from './candidates.ts';
import { answer, bodyFor, fakePorts, PASS, type Respond, runCurate, type Sandbox, sandboxPool, SMALL_ARCHETYPE, triplesOf } from './fixture.ts';
import { createAsker, QUESTIONS } from './questions.ts';
import { askBatches } from './scoring.ts';

/** What a run must not lose: the approved list, a hand edit of it, and answers that are paid for. */

const [p1 = '', p2 = ''] = SMALL_ARCHETYPE.prefixStatIds;
const [s1 = '', s2 = ''] = SMALL_ARCHETYPE.suffixStatIds;
const TRIPLE = tripleOf('Ruby', [p1, p2, s1]).key;

const { open, clear } = sandboxPool();
afterEach(clear);

const listText = (sandbox: Sandbox): string => readFileSync(sandbox.paths.list, 'utf8');
const committed = (text: string) => ({ readCommitted: () => ({ ok: true, value: text }) as const });

/** A sandbox with a finished list, and its text as the committed one. */
async function finished() {
  const sandbox = open();
  const { out } = await runCurate(sandbox);
  expect(out).toContain('added: 4\n');
  return { sandbox, text: listText(sandbox) };
}

const prune = (sandbox: Sandbox): void => {
  sandbox.write(sandbox.paths.exceptions, { active: [], pruned: [{ key: TRIPLE, prunedReason: 'by hand' }] });
};

describe('the difference', () => {
  it('shows added, removed and changed keys against the committed list, before the write', async () => {
    const { sandbox, text } = await finished();
    const other = 'explicit.stat_4095671657';
    sandbox.write(sandbox.paths.pools, { schemaVersion: '1.0.0', archetypes: [{ ...SMALL_ARCHETYPE, suffixStatIds: [s1, other] }] });
    prune(sandbox);
    let atDifference = '';
    let out = '';
    const write = (chunk: string) => {
      out += chunk;
      if (chunk.startsWith('difference to the committed list')) {
        atDifference = listText(sandbox);
      }
    };
    await runCurate(sandbox, PASS, { ...committed(text), out: { write } });

    expect(atDifference).toBe(text);
    expect(listText(sandbox)).not.toBe(text);
    const added = [[p1, p2, other], [p1, s1, other], [p2, s1, other]] as const;
    const removed = [[p1, p2, s2], [p1, s1, s2], [p2, s1, s2]] as const;
    expect(out).toContain('added: 3\n');
    expect(out).toContain('removed: 3\n');
    expect(out).toContain('changed: 1\n');
    expect(out).toContain('archetypes added, removed or changed: 1\n* ruby-small\n');
    expect(added.every((stats) => out.includes(`+ ${tripleOf('Ruby', stats).key}`))).toBe(true);
    expect(removed.every((stats) => out.includes(`- ${tripleOf('Ruby', stats).key}`))).toBe(true);
    expect(out).toContain(`~ ${TRIPLE} 2P+1S active [ruby-small] -> 2P+1S pruned (by hand) [ruby-small]`);
    expect(out).not.toContain('uncommitted');
  });

  it('stays the same in a second run before a commit, and also shows what it does to the uncommitted file', async () => {
    const { sandbox, text } = await finished();
    prune(sandbox);
    await runCurate(sandbox, PASS, committed(text));
    const { out } = await runCurate(sandbox, PASS, committed(text));
    const [toCommitted = '', toFile = ''] = out.split('has uncommitted changes', 2);
    expect(toCommitted).toContain('changed: 1\n');
    expect(toFile).toContain('changed: 0\n');
  });

  it('is empty for an equal list, whatever its line endings are', async () => {
    const { sandbox, text } = await finished();
    writeFileSync(sandbox.paths.list, text.replaceAll('\n', '\r\n'));
    const { out } = await runCurate(sandbox, PASS, committed(text));
    expect(out).toContain('added: 0\nremoved: 0\nchanged: 0\narchetypes added, removed or changed: 0\nwrote ');
  });

  it('is an error, before any request, when git cannot give the committed list', async () => {
    const result = await runCurate(open(), PASS, { readCommitted: () => ({ ok: false, error: 'git failed' }) });
    expect(result).toMatchObject({ code: 1, requests: [], hasList: false, error: 'jewels:curate: git failed\n' });
  });
});

describe('an edit of the list during the run', () => {
  it('stops the write, keeps the edit and the answers', async () => {
    const { sandbox, text } = await finished();
    sandbox.write(sandbox.paths.pools, { schemaVersion: '1.0.0', archetypes: [{ ...SMALL_ARCHETYPE, summary: 'Another build' }] });
    const edited = `${text}\n`;
    const editing: Respond = (request, count) => {
      if (count === 1) {
        writeFileSync(sandbox.paths.list, edited);
      }
      return PASS(request, count);
    };
    const result = await runCurate(sandbox, editing, committed(text));
    expect(result.code).toBe(1);
    expect(result.error).toContain('changed during the run');
    expect(listText(sandbox)).toBe(edited);
    expect(await runCurate(sandbox, PASS, committed(text))).toMatchObject({ code: 0, requests: [] });
  });

  it('stops the write of a list that appears during the run', async () => {
    const sandbox = open();
    const result = await runCurate(sandbox, (request, count) => {
      mkdirSync(nodePath.dirname(sandbox.paths.list), { recursive: true });
      writeFileSync(sandbox.paths.list, 'mine');
      return PASS(request, count);
    });
    expect(result.code).toBe(1);
    expect(listText(sandbox)).toBe('mine');
  });
});

describe('paid answers', () => {
  it('keeps the complete answers of a batch with a bad one, and asks only the bad one again', async () => {
    const sandbox = open();
    const spoiled: Respond = (request) => {
      const body = bodyFor(request);
      return answer({ ...body, answers: { ...body.answers, ...(triplesOf(request).includes(TRIPLE) && { [`${TRIPLE}__no_clash`]: undefined }) } });
    };
    const stopped = await runCurate(sandbox, spoiled);
    expect(stopped).toMatchObject({ code: 1, hasList: false });
    expect(stopped.requests).toHaveLength(4);
    expect(stopped.error).toContain(`the answer to ${TRIPLE}__no_clash is m`);

    const resumed = await runCurate(sandbox);
    expect(resumed.code).toBe(0);
    expect(resumed.requests.map((request) => triplesOf(request))).toEqual([[TRIPLE]]);
  });

  it('asks nothing more when the answers cannot be saved', async () => {
    const askOf = createAsker({ archetypes: [SMALL_ARCHETYPE], textOf: (statId) => statId, texts: QUESTIONS });
    const batch = [askOf(tripleOf('Ruby', [p1, p2, s1]))] as const;
    let asked = 0;
    const service = {
      ask: async () => {
        asked += 1;
        await Promise.resolve();
        return { ok: true, value: { scores: new Map(), problem: undefined } } as const;
      },
      spent: () => ({ requests: asked, inputTokens: 0 }),
    };
    const save = async () => {
      await Promise.resolve();
      return { ok: false, error: 'disk full' } as const;
    };
    expect(await askBatches([batch, batch], { service, checkpoint: { find: () => {}, save } })).toEqual({ ok: false, error: 'disk full' });
    expect(asked).toBe(1);
  });
});

describe('the lock', () => {
  it('stops a second live run before it reads or asks anything, and leaves the lock', async () => {
    const sandbox = open();
    const listeners = process.listenerCount('SIGINT');
    let second: Awaited<ReturnType<typeof runCurate>> | undefined;
    const { ports } = fakePorts();
    const http: typeof ports.http = async (request) => {
      second ??= await runCurate(sandbox);
      expect(existsSync(sandbox.paths.lock)).toBe(true);
      return ports.http(request);
    };
    const first = await runCurate(sandbox, PASS, { ports: { ...ports, http } });
    expect(first).toMatchObject({ code: 0, hasList: true });
    expect(second).toMatchObject({ code: 1, requests: [], out: '' });
    expect(second?.error).toContain(`${sandbox.paths.lock} exists: process ${String(process.pid)} has an active run`);
    expect(process.listenerCount('SIGINT')).toBe(listeners);
    expect(existsSync(sandbox.paths.lock)).toBe(false);
  });

  it('goes away after a failed run, and does not stop a dry run', async () => {
    const sandbox = open();
    expect(await runCurate(sandbox, () => answer({}, 401))).toMatchObject({ code: 1 });
    expect(existsSync(sandbox.paths.lock)).toBe(false);
    writeFileSync(sandbox.paths.lock, '1');
    expect(await runCurate(sandbox, PASS, { dryRun: true })).toMatchObject({ code: 0 });
    expect(existsSync(sandbox.paths.lock)).toBe(true);
  });

  it('goes away on Ctrl+C, which ends the run', () => {
    const { lock } = open().paths;
    const module = pathToFileURL(nodePath.join(import.meta.dirname, 'run-lock.ts')).href;
    const script = `const { takeLock } = await import(${JSON.stringify(module)}); const lock = takeLock(${JSON.stringify(lock)}); process.stdout.write(String(lock.ok)); process.emit('SIGINT'); await new Promise((resolve) => setTimeout(resolve, 5000)); process.stdout.write('still here');`;
    const { status, stdout } = runCommand(process.execPath, ['--input-type=module', '-e', script]);
    expect(stdout).toBe('true');
    expect(status).not.toBe(0);
    expect(existsSync(lock)).toBe(false);
  });
});
