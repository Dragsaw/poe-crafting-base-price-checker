import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { OPS_PI, readText, type RunResult, Sandbox, seedTickRepos, writeLine } from '../pi-tick-sandbox.ts';

const TICK = path.join(OPS_PI, 'tick.sh');
const RATES = 'data/currencies.json';
const TRACKED_JEWELS = 'data/rare-jewels/tracked.json';
const ROOT_OUTPUTS = ['data/dataset.json', 'data/sync-progress.json', 'data/sync-report.json'];
const JEWEL_OUTPUTS = ['data/rare-jewels/dataset.json', 'data/rare-jewels/sync-progress.json', 'data/rare-jewels/sync-report.json'];
const ROOT_CHANGES = ROOT_OUTPUTS.map((file) => `M\t${file}`);
/** The sandbox seeds only the last one, so a tick adds the others. */
const JEWEL_CHANGES = [`A\t${JEWEL_OUTPUTS[0]}`, `A\t${JEWEL_OUTPUTS[1]}`, `M\t${JEWEL_OUTPUTS[2]}`];
const CRAFTING_BASES = 'POE_SYNC_PROFILE=crafting-bases\n';
const RARE_JEWELS = 'POE_SYNC_PROFILE=rare-jewels\n';
const REFRESH = 'currencies:refresh';
const FRESH_RATES: NodeJS.ProcessEnv = { FAKE_PNPM_RUN: `[[ $1 != ${REFRESH} ]] || echo '{"v":"fresh-rates"}' >${RATES}` };
/** Stands in for the other lines of `.env`; no output may hold it. */
const SECRET = 'sandbox-secret-value';
const SECRET_LINE = `POESESSID=${SECRET}`;

describe.skipIf(process.platform === 'win32')('ops/pi/tick.sh with a sync profile', { timeout: 60_000 }, () => {
  let sandbox: Sandbox;
  let remote = '';
  let pc = '';
  let pi = '';

  const git = (cwd: string, ...arguments_: string[]): string => sandbox.git(cwd, ...arguments_);
  const remoteHead = (): string => git(remote, 'rev-parse', 'master');
  const pushed = (): Set<string> => new Set(git(remote, 'show', '--name-status', '--format=', 'master').split('\n'));
  const writeDotenv = (content: string): void => {
    writeFileSync(path.join(pi, '.env'), content);
  };

  function tick(environment: NodeJS.ProcessEnv = {}, script = TICK): RunResult {
    const result = sandbox.run('bash', [script, pi], { env: environment });
    expect(result.output).not.toContain(SECRET);
    return result;
  }

  function writeFresh(files: readonly string[]): void {
    for (const file of files) {
      mkdirSync(path.dirname(path.join(pi, file)), { recursive: true });
      writeLine(pi, file, '{"v":"fresh"}');
    }
  }

  function expectOneCommit(before: string, changes: readonly string[]): void {
    expect(git(remote, 'rev-list', '--count', `${before}..master`)).toBe('1');
    expect(pushed()).toEqual(new Set(changes));
    expect(git(pi, 'rev-parse', 'HEAD')).toBe(remoteHead());
    expect(git(pi, 'status', '--porcelain')).toBe('');
  }

  function expectRefusal(result: RunResult, status: number, before: string): void {
    expect(result.status, result.output).toBe(status);
    expect(sandbox.fakeLog()).toEqual([]);
    expect(git(pi, 'rev-parse', 'HEAD')).toBe(before);
    expect(remoteHead()).toBe(before);
  }

  beforeEach(() => {
    sandbox = new Sandbox();
    ({ remote, pc, pi } = seedTickRepos(sandbox, [...ROOT_OUTPUTS, RATES, TRACKED_JEWELS, JEWEL_OUTPUTS[2] ?? '']));
  });

  afterEach(() => {
    sandbox.dispose();
  });

  it('publishes the three rare-jewels outputs and the rates, and keeps each root data file', () => {
    writeDotenv(`${SECRET_LINE}\n${RARE_JEWELS}`);
    writeFresh(JEWEL_OUTPUTS);
    const frozen = [...ROOT_OUTPUTS, 'data/tracked.json'];
    const bytes = frozen.map((file) => readFileSync(path.join(pi, file)));
    const before = remoteHead();
    const result = tick(FRESH_RATES);
    expect(result.status, result.output).toBe(0);
    expectOneCommit(before, [`M\t${RATES}`, ...JEWEL_CHANGES]);
    expect(frozen.map((file) => readFileSync(path.join(pi, file)))).toEqual(bytes);
  });

  it.each([
    ['no .env', undefined],
    ['other lines only', `${SECRET_LINE}\n`],
    ['a blank value', `POE_SYNC_PROFILE=\n${SECRET_LINE}\n`],
    ['spaces in quotes', `POE_SYNC_PROFILE="  "\n${SECRET_LINE}\n`],
    ['crafting-bases', `${SECRET_LINE}\nPOE_SYNC_PROFILE=crafting-bases\n`],
    ['a profile line inside a quoted value of more than one line', `NOTE="a\n${RARE_JEWELS}b"\n`],
  ])('publishes the four crafting-base files with %s', (_name, content) => {
    if (content !== undefined) {
      writeDotenv(content);
    }
    writeFresh(ROOT_OUTPUTS);
    const before = remoteHead();
    const result = tick(FRESH_RATES);
    expect(result.status, result.output).toBe(0);
    expectOneCommit(before, [...ROOT_OUTPUTS, RATES].map((file) => `M\t${file}`));
  });

  it.each([
    ['double quotes', 'POE_SYNC_PROFILE="rare-jewels"\n'],
    ['single quotes', "POE_SYNC_PROFILE='rare-jewels'\n"],
    ['an inline comment', 'POE_SYNC_PROFILE=rare-jewels # until the league ends\n'],
    ['spaces around the value', 'POE_SYNC_PROFILE =  rare-jewels  \n'],
    ['CRLF line ends', `${SECRET_LINE}\r\nPOE_SYNC_PROFILE=rare-jewels\r\n`],
    ['no final newline', `${SECRET_LINE}\nPOE_SYNC_PROFILE=rare-jewels`],
    ['a commented line after it', `${RARE_JEWELS}#POE_SYNC_PROFILE=crafting-bases\n`],
    ['an earlier line with another value', `POE_SYNC_PROFILE=crafting-bases\n${RARE_JEWELS}`],
  ])('reads rare-jewels from a line with %s', (_name, content) => {
    writeDotenv(content);
    writeFresh(JEWEL_OUTPUTS.slice(0, 1));
    const before = remoteHead();
    const result = tick();
    expect(result.status, result.output).toBe(0);
    expectOneCommit(before, [`A\t${JEWEL_OUTPUTS[0]}`]);
  });

  it('does not run a command that .env holds', () => {
    const mark = path.join(sandbox.work, 'sourced');
    writeDotenv(`touch "${mark}"\nNOTE=$(touch "${mark}")\n${RARE_JEWELS}`);
    writeFresh(JEWEL_OUTPUTS.slice(0, 1));
    const result = tick();
    expect(result.status, result.output).toBe(0);
    expect(pushed()).toEqual(new Set([`A\t${JEWEL_OUTPUTS[0]}`]));
    expect(existsSync(mark)).toBe(false);
  });

  it.each([
    ['x', `POE_SYNC_PROFILE=x-${SECRET}\n`],
    ['another case', 'POE_SYNC_PROFILE=Rare-Jewels\n'],
    ['a space inside the quotes', 'POE_SYNC_PROFILE=" rare-jewels"\n'],
    ['a newline inside the quotes', 'POE_SYNC_PROFILE="rare-jewels\n"\n'],
    ['the next line, which Node takes for a value of spaces only', `POE_SYNC_PROFILE=   \n${SECRET_LINE}\n`],
  ])('exits 2 and changes nothing when the value is unknown: %s', (_name, content) => {
    writeDotenv(content);
    writeLine(pi, '.git/index.lock', '');
    writeFresh(ROOT_OUTPUTS.slice(0, 1));
    const before = remoteHead();
    const result = tick();
    expectRefusal(result, 2, before);
    expect(result.output).toContain('The allowed values are crafting-bases and rare-jewels.');
    expect(result.output).not.toMatch(/Rare-Jewels|" rare-jewels/);
    expect(existsSync(path.join(pi, '.git/index.lock'))).toBe(true);
  });

  it('exits 2 when node cannot read .env', () => {
    mkdirSync(path.join(pi, '.env'));
    const before = remoteHead();
    const result = tick();
    expectRefusal(result, 2, before);
    expect(result.output).toContain('could not read POE_SYNC_PROFILE');
    expect(result.output).toContain('EISDIR');
  });

  it('commits a deleted owned file and accepts one that never existed', () => {
    writeDotenv(RARE_JEWELS);
    rmSync(path.join(pi, JEWEL_OUTPUTS[2] ?? ''));
    const before = remoteHead();
    const result = tick();
    expect(result.status, result.output).toBe(0);
    expectOneCommit(before, [`D\t${JEWEL_OUTPUTS[2]}`]);
  });

  it.each([
    ['rare-jewels', 'data/dataset.json'],
    ['crafting-bases', 'data/rare-jewels/dataset.json'],
    ['rare-jewels', TRACKED_JEWELS],
    ['crafting-bases', TRACKED_JEWELS],
  ])('exits 3 under %s when %s is dirty', (profile, file) => {
    writeDotenv(`${SECRET_LINE}\nPOE_SYNC_PROFILE=${profile}\n`);
    writeFresh([file]);
    const before = remoteHead();
    const result = tick();
    expectRefusal(result, 3, before);
    expect(result.output).toContain(`outside the tick-owned list: ${file}`);
  });

  it.each([
    {
      name: 'crafting-bases to rare-jewels',
      from: { line: CRAFTING_BASES, outputs: ROOT_OUTPUTS, changes: ROOT_CHANGES },
      to: { line: RARE_JEWELS, outputs: JEWEL_OUTPUTS, changes: JEWEL_CHANGES },
    },
    {
      name: 'rare-jewels to crafting-bases',
      from: { line: RARE_JEWELS, outputs: JEWEL_OUTPUTS, changes: JEWEL_CHANGES },
      to: { line: CRAFTING_BASES, outputs: ROOT_OUTPUTS, changes: ROOT_CHANGES },
    },
  ])('publishes only the files of the active profile on each side of a switch from $name', ({ from, to }) => {
    for (const { line, outputs, changes } of [from, to]) {
      writeDotenv(line);
      writeFresh(outputs);
      const before = remoteHead();
      const result = tick();
      expect(result.status, result.output).toBe(0);
      expectOneCommit(before, changes);
    }
  });

  it('publishes both profiles after the hand commit of the runbook', () => {
    const untracked = JEWEL_OUTPUTS.slice(0, 2);
    writeDotenv(CRAFTING_BASES);
    writeFresh([...ROOT_OUTPUTS, ...untracked]);
    const before = remoteHead();
    expectRefusal(tick(), 3, before);
    git(pi, 'add', '--', ...untracked);
    git(pi, 'commit', '-q', '-m', 'chore(data): sync dataset');
    const byHand = git(pi, 'rev-parse', 'HEAD');
    const result = tick();
    expect(result.status, result.output).toBe(0);
    expect(git(remote, 'rev-parse', `${byHand}^`)).toBe(before);
    expectOneCommit(byHand, ROOT_CHANGES);
  });

  it('finishes the old script when its own pull replaces it', () => {
    const script = 'ops/pi/tick.sh';
    const mark = path.join(sandbox.work, 'new-script-ran');
    mkdirSync(path.join(pc, 'ops/pi'), { recursive: true });
    copyFileSync(TICK, path.join(pc, script));
    git(pc, 'add', '-A');
    git(pc, 'commit', '-q', '-m', 'chore: add the tick');
    git(pc, 'push', '-q', 'origin', 'master');
    git(pi, 'pull', '-q', '--rebase', 'origin', 'master');

    const touch = `touch '${mark}'\n`;
    const longer = `${touch.repeat(50)}${readFileSync(TICK, 'utf8')}\n${touch.repeat(500)}`;
    writeFileSync(path.join(pc, script), longer);
    git(pc, 'commit', '-q', '-am', 'chore: replace the tick');
    git(pc, 'push', '-q', 'origin', 'master');

    writeFresh(ROOT_OUTPUTS.slice(0, 1));
    const result = tick({}, path.join(pi, script));
    expect(result.status, result.output).toBe(0);
    expect(git(pi, 'rev-parse', 'HEAD')).toBe(remoteHead());
    expect(pushed()).toEqual(new Set(['M\tdata/dataset.json']));
    expect(existsSync(mark)).toBe(false);
    expect(readText(pi, script)).toBe(longer);
  });
});
