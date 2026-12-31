import { fileURLToPath } from 'node:url';

import type { ClockPort, FilesystemPort } from '@poe/contracts';

import { readRecordedOutcome } from './status-file.ts';
import { CRAFTING_BASES_PROFILE } from '../chunk/sync-profile.ts';
import type { ProfileFiles } from '../chunk/sync-profile.ts';
import { isInvokedDirectly } from '../entry/is-invoked-directly.ts';
import { createNodeFilesystemPort, systemClock } from '../shell.ts';
import { AUTH_HOLD_OFF_MS } from '../trade/auth-settle.ts';
import { createSessionAuth } from '../trade/session-auth.ts';
import type { SessionAuthState } from '../trade/session-auth.ts';

const PREFIX = 'pnpm sync:auth-status:';
const ENV_PATH = '.env';

export interface AuthStatusDependencies {
  readonly fs: FilesystemPort;
  readonly clock: ClockPort;
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly stdout: (line: string) => void;
  /** Whose progress file holds the hold-off. Defaults to the crafting bases. */
  readonly profile?: ProfileFiles;
}

async function readJson(fs: FilesystemPort, path: string): Promise<unknown> {
  try {
    const text = await fs.readTextFile(path);
    return text === undefined ? undefined : (JSON.parse(text) as unknown);
  } catch {
    return undefined;
  }
}

function stringField(value: unknown, key: string): string | undefined {
  if (typeof value !== 'object' || value === null) {
    return undefined;
  }
  const field: unknown = (value as Record<string, unknown>)[key];
  return typeof field === 'string' ? field : undefined;
}

function describeCookie(state: SessionAuthState): string {
  if (state.kind !== 'unauthenticated') {
    return 'present, valid';
  }
  return state.reason === 'absent' ? 'absent' : 'present, malformed';
}

function describeHoldOff(progress: unknown, now: string): string {
  const until = stringField(progress, 'authHoldOffUntil');
  const untilMs = until === undefined ? NaN : Date.parse(until);
  if (until === undefined || Number.isNaN(untilMs)) {
    return 'none';
  }
  const written = new Date(untilMs - AUTH_HOLD_OFF_MS).toISOString();
  return `until ${until} (written ${written}), ${Date.parse(now) < untilMs ? 'active' : 'past'}`;
}

async function lastModifiedOf(fs: FilesystemPort, path: string): Promise<string | undefined> {
  try {
    return await fs.lastModifiedAt(path);
  } catch {
    return undefined;
  }
}

/** A rotation after the record means the outcome was about an older cookie. */
async function describeLast(fs: FilesystemPort): Promise<string> {
  const recorded = await readRecordedOutcome(fs);
  if (recorded === undefined) {
    return 'none recorded';
  }
  const described = `${recorded.at} ${recorded.command}: ${recorded.line}`;
  const changed = await lastModifiedOf(fs, ENV_PATH);
  const isOlder = changed !== undefined && Date.parse(changed) > Date.parse(recorded.at);
  return isOlder ? `${described} (before the last .env change)` : described;
}

export async function authStatusCommand(dependencies: AuthStatusDependencies): Promise<number> {
  const { fs, clock, env, stdout, profile = CRAFTING_BASES_PROFILE } = dependencies;
  const holder = createSessionAuth(env);
  const print = (text: string): void => {
    stdout(`${PREFIX} ${holder.redact(text)}`);
  };
  print(`cookie: ${describeCookie(holder.state)}`);
  print(`hold-off: ${describeHoldOff(await readJson(fs, profile.paths.progress), clock.now())}`);
  print(`last outcome: ${await describeLast(fs)}`);
  return 0;
}

const REPO_ROOT = fileURLToPath(new URL('../../../../', import.meta.url));

if (isInvokedDirectly(import.meta.url)) {
  try {
    process.exitCode = await authStatusCommand({
      fs: createNodeFilesystemPort(REPO_ROOT),
      clock: systemClock,
      env: process.env,
      stdout: (line) => process.stdout.write(`${line}\n`),
    });
  } catch (error) {
    process.stderr.write(`${PREFIX} ${String(error)}\n`);
    // `process.exitCode`, not `process.exit(1)`: an immediate exit truncates a piped stderr write.
    process.exitCode = 1;
  }
}
