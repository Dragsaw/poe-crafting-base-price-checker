import { createFakeClockPort, createFakeGitPort } from '@poe/contracts';
import type { HttpPort } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { composeChunk } from '../compose-chunk.ts';
import { SYNC_PROFILE_PATHS } from '../rare-jewels/profile-selection.ts';
import { TRADE_LEAGUES_URL } from '../trade/endpoints.ts';
import { createSessionAuth, SESSION_COOKIE_ENV_VAR } from '../trade/session-auth.ts';
import { USER_AGENT_ENV_VAR } from '../trade/user-agent.ts';
import { CANARY, capturing, CONTACT, LEAGUES_BODY, NOW, runBatch, runSession } from './test-support.ts';

const ENV = { [USER_AGENT_ENV_VAR]: CONTACT, [SESSION_COOKIE_ENV_VAR]: CANARY };
const REPORT_PATH = SYNC_PROFILE_PATHS['crafting-bases'].report;
const UPPER = CANARY.toUpperCase();

/** The league check is answered, and each search throws `error`. */
function searchThrows(error: unknown): HttpPort {
  return {
    send: (request) =>
      request.url === TRADE_LEAGUES_URL
        ? Promise.resolve({ status: 200, headers: {}, body: LEAGUES_BODY })
        : Promise.reject(error),
  };
}

/** Each 8-character piece of the value, in any letter case. */
function piecesIn(text: string): string[] {
  const lower = text.toLowerCase();
  return Array.from({ length: CANARY.length - 7 }, (_, start) => CANARY.slice(start, start + 8).toLowerCase()).filter((piece) =>
    lower.includes(piece),
  );
}

const SHOWN = [
  ['the value in upper case', () => new TypeError(`bad ${UPPER}`), '[withheld]'],
  ['a cut value after its name', () => new TypeError(`bad POESESSID=${CANARY.slice(0, 20)}`), '[withheld]'],
  ['a DOMException', () => new DOMException(`bad ${CANARY}`, 'AbortError'), 'bad [redacted]'],
  ['a DOMException in upper case', () => new DOMException(`bad ${UPPER}`, 'AbortError'), '[withheld]'],
  ['a frozen error', () => Object.freeze(new TypeError(`bad ${CANARY}`)), 'bad [redacted]'],
  ['a thrown string', () => `bad ${UPPER}`, '[withheld]'],
  ['no cookie', () => new TypeError('bad answer'), 'bad answer'],
] as const;

describe('the message of a thrown error, on the console and in the report', () => {
  it.each(SHOWN)('pnpm sync:batch: %s', async (_label, makeError, message) => {
    const captured = capturing();

    const { code, lines } = await runBatch(captured, searchThrows(makeError()), ENV);

    expect(code).toBe(1);
    expect(lines).toContain(`pnpm sync:batch: ${message}`);
    expect(JSON.parse((await captured.fs.readTextFile(REPORT_PATH)) ?? '')).toMatchObject({
      records: [{ kind: 'run-failure', reason: 'unrecoverable-error', message }],
    });
    expect(piecesIn([...lines, ...captured.texts, ...(await captured.files())].join('\n'))).toEqual([]);
  });

  it.each(SHOWN)('pnpm sync: %s', async (_label, makeError, message) => {
    const captured = capturing();

    const { code, lines } = await runSession(captured, searchThrows(makeError()), ENV);

    expect(code).toBe(0);
    expect(lines).toContain(`pnpm sync: ${message}`);
    expect(lines.some((line) => line.includes('(an unexpected failure'))).toBe(true);
    expect(piecesIn([...lines, ...captured.texts, ...(await captured.files())].join('\n'))).toEqual([]);
  });

  it.each([
    ['pnpm sync:batch', runBatch, 1],
    ['pnpm sync', runSession, 0],
  ] as const)('%s: an error whose message is no text ends in the same way as before', async (command, run, exit) => {
    const captured = capturing();
    const error = Object.defineProperty(new TypeError('x'), 'message', { value: undefined });

    const { code, lines } = await run(captured, searchThrows(error), ENV);

    expect(code).toBe(exit);
    expect(lines).toContain(`${command}: undefined`);
    expect(JSON.parse((await captured.fs.readTextFile(REPORT_PATH)) ?? '')).toMatchObject({
      records: [{ kind: 'run-failure', message: 'unknown error' }],
    });
  });

  // `pnpm sync` writes the same record, and then waits for a change of an input file.
  it('pnpm sync:batch: a league name that is the cookie does not reach the report', async () => {
    const captured = capturing();
    const names = ['Standard', CANARY, UPPER];
    const body = JSON.stringify({ result: names.map((id) => ({ id, realm: 'poe2', text: id })) });

    const { lines } = await runBatch(captured, { send: () => Promise.resolve({ status: 200, headers: {}, body }) }, ENV);

    expect(JSON.parse((await captured.fs.readTextFile(REPORT_PATH)) ?? '')).toMatchObject({
      records: [{ kind: 'league-mismatch', availableLeagues: ['Standard', '[redacted]', '[withheld]'] }],
    });
    expect(piecesIn([...lines, ...captured.texts, ...(await captured.files())].join('\n'))).toEqual([]);
  });

  it.each(SHOWN)('the caller of a chunk gets the same thrown value: %s', async (_label, makeError) => {
    const error = makeError();
    const { run } = composeChunk({
      fs: capturing().fs,
      clock: createFakeClockPort(NOW),
      http: searchThrows(error),
      git: createFakeGitPort(),
      wait: () => Promise.resolve(),
      userAgent: CONTACT,
      pid: 4242,
      log: () => {},
      auth: createSessionAuth(ENV),
    });

    await expect(run()).rejects.toBe(error);
  });
});
