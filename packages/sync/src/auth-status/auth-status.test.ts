import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { createFakeClockPort, createFakeFilesystemPort, SYNC_PROGRESS_SCHEMA_VERSION } from '@poe/contracts';
import type { FilesystemPort } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { authStatusCommand } from './auth-status.ts';
import { PROGRESS_PATH } from '../chunk/run-chunk/data-paths.ts';
import { PAUSE_PATH } from '../chunk/run-chunk/pause-store.ts';
import { CANARY, leaksIn } from '../session-auth-canary/test-support.ts';
import { SESSION_COOKIE_ENV_VAR } from '../trade/session-auth.ts';
import { AUTH_STATUS_PATH, createSettleRecorder, recordSettle } from './status-file.ts';

const NOW = '2026-12-14T08:00:00.000Z';
const UNTIL = '2026-12-14T09:00:39.000Z';
const WRITTEN = '2026-12-13T09:00:39.000Z';
const PAST = '2026-12-14T07:00:00.000Z';

function progressWith(authHoldOffUntil?: string): string {
  return JSON.stringify({ schemaVersion: SYNC_PROGRESS_SCHEMA_VERSION, completed: [], ...(authHoldOffUntil !== undefined && { authHoldOffUntil }) });
}

const STATUS = JSON.stringify({
  at: WRITTEN,
  command: 'pnpm sync',
  line: 'unauthenticated (expired): leg=fetch status=403 policy=- rules=- baseline=Ip',
  outcome: 'expired',
  evidence: 'leg=fetch status=403 policy=- rules=- baseline=Ip',
});

async function statusLines(
  files: Readonly<Record<string, string>>,
  environment: Readonly<Record<string, string | undefined>>,
): Promise<{ readonly code: number; readonly lines: string[] }> {
  const lines: string[] = [];
  const seeded = Object.fromEntries(Object.entries(files).map(([path, contents]) => [path, { contents }]));
  const code = await authStatusCommand({
    fs: createFakeFilesystemPort(seeded),
    clock: createFakeClockPort(NOW),
    env: environment,
    stdout: (line) => {
      lines.push(line);
    },
  });
  return { code, lines };
}

describe('pnpm sync:auth-status (E6)', () => {
  it('a valid cookie, an active hold-off and a recorded outcome', async () => {
    const { code, lines } = await statusLines(
      { [PROGRESS_PATH]: progressWith(UNTIL), [AUTH_STATUS_PATH]: STATUS },
      { [SESSION_COOKIE_ENV_VAR]: CANARY },
    );

    expect(code).toBe(0);
    expect(lines).toEqual([
      'pnpm sync:auth-status: cookie: present, valid',
      `pnpm sync:auth-status: hold-off: until ${UNTIL} (written ${WRITTEN}), active`,
      `pnpm sync:auth-status: last outcome: ${WRITTEN} pnpm sync: unauthenticated (expired): leg=fetch status=403 policy=- rules=- baseline=Ip`,
      'pnpm sync:auth-status: profile: crafting-bases',
      'pnpm sync:auth-status: search limits: none recorded',
    ]);
    expect(leaksIn(lines.join('\n'))).toEqual([]);
  });

  it('no cookie, no hold-off, no status file', async () => {
    const { code, lines } = await statusLines({ [PROGRESS_PATH]: progressWith() }, {});

    expect(code).toBe(0);
    expect(lines).toEqual([
      'pnpm sync:auth-status: cookie: absent',
      'pnpm sync:auth-status: hold-off: none',
      'pnpm sync:auth-status: last outcome: none recorded',
      'pnpm sync:auth-status: profile: crafting-bases',
      'pnpm sync:auth-status: search limits: none recorded',
    ]);
  });

  it('a malformed cookie and a past hold-off; the cookie is never printed', async () => {
    const malformed = `${CANARY};extra`;

    const { lines } = await statusLines({ [PROGRESS_PATH]: progressWith(PAST) }, { [SESSION_COOKIE_ENV_VAR]: malformed });

    expect(lines.slice(0, 2)).toEqual([
      'pnpm sync:auth-status: cookie: present, malformed',
      `pnpm sync:auth-status: hold-off: until ${PAST} (written 2026-12-13T07:00:00.000Z), past`,
    ]);
    expect(leaksIn(lines.join('\n'))).toEqual([]);
  });

  it('shows a live hold-off that only the pause file holds', async () => {
    const { lines } = await statusLines({ [PROGRESS_PATH]: progressWith(), [PAUSE_PATH]: progressWith(UNTIL) }, {});

    expect(lines[1]).toBe(`pnpm sync:auth-status: hold-off: until ${UNTIL} (written ${WRITTEN}), active`);
  });

  it('an unreadable progress file is named, an unreadable status file is absent, exit 0', async () => {
    const { code, lines } = await statusLines({ [PROGRESS_PATH]: '{not json', [AUTH_STATUS_PATH]: '[]' }, {});

    expect(code).toBe(0);
    expect(lines.slice(1, 3)).toEqual([
      `pnpm sync:auth-status: hold-off: unreadable ${PROGRESS_PATH}`,
      'pnpm sync:auth-status: last outcome: none recorded',
    ]);
  });

  it('a recorded line that quotes the current cookie is scrubbed on output', async () => {
    const quoting = JSON.stringify({ at: WRITTEN, command: 'pnpm sync', line: `expired ${CANARY}`, outcome: 'expired' });

    const { lines } = await statusLines({ [AUTH_STATUS_PATH]: quoting }, { [SESSION_COOKIE_ENV_VAR]: CANARY });

    expect(lines[2]).toBe(`pnpm sync:auth-status: last outcome: ${WRITTEN} pnpm sync: expired [redacted]`);
  });

  it('a filesystem that throws names both progress files and the pause file', async () => {
    const throwing: FilesystemPort = {
      ...createFakeFilesystemPort(),
      readTextFile: () => Promise.reject(new Error('EACCES')),
    };
    const lines: string[] = [];

    const code = await authStatusCommand({
      fs: throwing,
      clock: createFakeClockPort(NOW),
      env: {},
      stdout: (line) => {
        lines.push(line);
      },
    });

    expect(code).toBe(0);
    expect(lines.slice(1, 3)).toEqual([
      `pnpm sync:auth-status: hold-off: unreadable ${PROGRESS_PATH}; unreadable data/rare-jewels/sync-progress.json; unreadable ${PAUSE_PATH}`,
      'pnpm sync:auth-status: last outcome: none recorded',
    ]);
  });
});

describe('the status file', () => {
  it('records the time, the command, the line, the outcome and the evidence', async () => {
    const fs = createFakeFilesystemPort();

    await recordSettle({ fs, clock: createFakeClockPort(NOW) }, 'pnpm sync:batch', 'authenticated: leg=probe', {
      outcome: 'authenticated',
      evidence: 'leg=probe',
    });

    expect(JSON.parse((await fs.readTextFile(AUTH_STATUS_PATH)) ?? '')).toEqual({
      at: NOW,
      command: 'pnpm sync:batch',
      line: 'authenticated: leg=probe',
      outcome: 'authenticated',
      evidence: 'leg=probe',
    });
  });

  it('a failed write resolves', async () => {
    const fs: FilesystemPort = {
      ...createFakeFilesystemPort(),
      writeTextFile: () => Promise.reject(new Error('EROFS')),
    };

    await expect(
      recordSettle({ fs, clock: createFakeClockPort(NOW) }, 'pnpm sync', 'line', { outcome: 'expired', evidence: 'e' }),
    ).resolves.toBeUndefined();
  });

  it('the recorder prints every line and records only an outcome a response or probe settled', async () => {
    const fs = createFakeFilesystemPort();
    const printed: string[] = [];
    const recorder = createSettleRecorder({ fs, clock: createFakeClockPort(NOW) }, 'pnpm sync', (line) => {
      printed.push(line);
    });

    recorder.onSettle('unauthenticated (expired): leg=fetch', { outcome: 'expired', evidence: 'leg=fetch' });
    await recorder.flushed();
    for (const outcome of ['absent', 'malformed', 'held-off', 'not-probed'] as const) {
      recorder.onSettle(`unauthenticated (${outcome})`, { outcome, evidence: undefined });
    }
    await recorder.flushed();

    expect(printed).toHaveLength(6);
    expect(printed).toContain(`pnpm sync: hold-off reason: unauthenticated (expired): leg=fetch (recorded ${NOW})`);
    expect(printed[0]).toBe('pnpm sync: unauthenticated (expired): leg=fetch');
    expect(JSON.parse((await fs.readTextFile(AUTH_STATUS_PATH)) ?? '')).toMatchObject({ outcome: 'expired' });
  });
});

async function lastOutcomeLine(environmentModifiedAt: string): Promise<string | undefined> {
  const lines: string[] = [];
  await authStatusCommand({
    fs: createFakeFilesystemPort({
      [AUTH_STATUS_PATH]: { contents: STATUS },
      '.env': { contents: '', modifiedAt: environmentModifiedAt },
    }),
    clock: createFakeClockPort(NOW),
    env: {},
    stdout: (line) => {
      lines.push(line);
    },
  });
  return lines[2];
}

async function heldOffLines(files: Record<string, string>): Promise<string[]> {
  const seeded = Object.fromEntries(Object.entries(files).map(([path, contents]) => [path, { contents }]));
  const printed: string[] = [];
  const recorder = createSettleRecorder(
    { fs: createFakeFilesystemPort(seeded), clock: createFakeClockPort(NOW) },
    'pnpm sync',
    (line) => {
      printed.push(line);
    },
  );
  recorder.onSettle(`unauthenticated (held-off): until ${UNTIL}, written ${WRITTEN}`, {
    outcome: 'held-off',
    evidence: `until ${UNTIL}, written ${WRITTEN}`,
  });
  await recorder.flushed();
  return printed;
}

describe('the last outcome against the last .env change', () => {
  it('a .env changed after the record marks the outcome as about an older cookie', async () => {
    expect(await lastOutcomeLine('2026-12-13T10:00:00.000Z')).toMatch(/ \(before the last \.env change\)$/);
  });

  it('a .env changed before the record leaves the line unmarked', async () => {
    expect(await lastOutcomeLine('2026-12-13T08:00:00.000Z')).not.toContain('before the last .env change');
  });
});

describe('the held-off reason', () => {
  it('follows the held-off line with the recorded outcome and its time', async () => {
    expect(await heldOffLines({ [AUTH_STATUS_PATH]: STATUS })).toEqual([
      `pnpm sync: unauthenticated (held-off): until ${UNTIL}, written ${WRITTEN}`,
      `pnpm sync: hold-off reason: unauthenticated (expired): leg=fetch status=403 policy=- rules=- baseline=Ip (recorded ${WRITTEN})`,
    ]);
  });

  it.each([
    ['absent', {}],
    ['unreadable', { [AUTH_STATUS_PATH]: '{not json' }],
  ] as const)('an %s status file prints not recorded', async (_label, files) => {
    const lines = await heldOffLines(files);
    expect(lines[1]).toBe('pnpm sync: hold-off reason: not recorded');
  });
});

describe('the status file path', () => {
  it('is git-ignored, so the Pi tick drift guard does not stop on it', () => {
    const root = fileURLToPath(new URL('../../../../', import.meta.url));

    // eslint-disable-next-line sonarjs/no-os-command-from-path -- boundary: git is resolved from PATH, as the read-only git port does
    const result = spawnSync('git', ['check-ignore', '-q', AUTH_STATUS_PATH], { cwd: root });

    expect(result.status).toBe(0);
  });
});
