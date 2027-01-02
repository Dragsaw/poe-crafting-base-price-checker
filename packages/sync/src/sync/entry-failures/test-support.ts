import { canonicalKey, SyncReportFileSchema } from '@poe/contracts';
import type { FakeFilesystemPort, HttpPort, HttpRequest, HttpResponse } from '@poe/contracts';
import { expect } from 'vitest';

import { SYNC_PROFILE_PATHS } from '../../rare-jewels/profile-selection.ts';
import type { SyncProfileName } from '../../rare-jewels/profile-selection.ts';
import { environmentFor } from '../../rare-jewels/test-support.ts';
import { PRICED_ANSWERS, searchedKeys } from '../../rare-jewels/triples.test-support.ts';
import { syncSessionCommand } from '../../sync.ts';
import { TRADE_LEAGUES_URL } from '../../trade/endpoints.ts';
import { ENTRY, sessionFor } from '../test-support.ts';
import type { Files, List } from './lists.test-support.ts';

export const HOUR_MS = 3_600_000;
export const SIX_HOURS_MS = 6 * HOUR_MS;
/** AD-7: no wait after a failed attempt is shorter. */
export const COLD_MS = 36_000;
const ANSWER_MS = 1000;

/** `undefined` is the usual answer: one listing at 1 divine. */
export type Answer = HttpResponse | Error | undefined;

export interface Sent {
  readonly key: string;
  readonly at: number;
  readonly isFailed: boolean;
}

interface Saved {
  readonly at: number;
  readonly completed: readonly string[];
  readonly notBefore?: string;
}

export const status = (code: number, headers: Record<string, string> = {}): HttpResponse => ({ status: code, headers, body: '{"error":{}}' });
export const HTML: HttpResponse = { status: 200, headers: {}, body: '<html></html>' };
export const LIMITS: Record<string, string> = {
  'x-rate-limit-policy': 'short-policy',
  'x-rate-limit-rules': 'Ip',
  'x-rate-limit-ip': '5:10:60',
  'x-rate-limit-ip-state': '1:10:0',
};

function keyOfSearch(name: SyncProfileName, request: HttpRequest): string {
  if (name === 'rare-jewels') {
    return searchedKeys([request])[0] ?? '';
  }
  const { query } = JSON.parse(String(request.body)) as {
    query: { filters: { type_filters: { filters: { ilvl: { min: number } } } } };
  };
  return canonicalKey({ ...ENTRY, itemLevelMin: query.filters.type_filters.filters.ilvl.min });
}

export interface World {
  /** The answer to the nth search of the run; `at` is its instant. */
  readonly answer: (key: string, context: { readonly nth: number; readonly at: number }) => Answer;
  /** The answer to the fetch that follows an answered search of `key`. */
  readonly fetchAnswer?: (key: string) => Answer;
  /** Runs at the start of each wait of the session. */
  readonly onWait?: (context: { readonly fs: FakeFilesystemPort; readonly now: string; readonly saves: readonly Saved[] }) => void;
  /** Read after each chunk. The session has to end by this. */
  readonly isEnd: (run: { readonly searches: readonly Sent[]; readonly passes: number; readonly now: number }) => boolean;
  /** The files of an earlier process, and the instant at which the new one starts. */
  readonly resumed?: { readonly files: Files; readonly at: number };
  readonly answerMs?: number;
  readonly argv?: readonly string[];
  readonly env?: Readonly<Record<string, string>>;
}

const MAX_CHUNKS = 400;
const MAX_SLEEPS = 12_000;

type Session = ReturnType<typeof sessionFor>;

/** The instants of the fake clock. */
function timeOf({ clock }: Session) {
  const now = (): number => Date.parse(clock.now());
  return {
    now,
    advance: (ms: number): void => {
      clock.set(new Date(now() + ms).toISOString());
    },
  };
}

type Time = ReturnType<typeof timeOf>;

/** The trade site of `world`, and each request that it got. */
function siteOf(name: SyncProfileName, world: World, { http }: Session, { now, advance }: Time) {
  const searches: Sent[] = [];
  const requests: { readonly at: number; readonly isFailed: boolean }[] = [];
  const reply = (request: HttpRequest, answer: Answer): Promise<HttpResponse> => {
    requests.push({ at: now(), isFailed: answer !== undefined });
    advance(world.answerMs ?? ANSWER_MS);
    if (answer instanceof Error) {
      return Promise.reject(answer);
    }
    return answer === undefined ? http.send(request) : Promise.resolve(answer);
  };
  const search = (request: HttpRequest): Promise<HttpResponse> => {
    const at = now();
    const key = keyOfSearch(name, request);
    const answer = world.answer(key, { nth: searches.length + 1, at });
    searches.push({ key, at, isFailed: answer !== undefined });
    return reply(request, answer);
  };
  const port: HttpPort = {
    send: (request) => {
      if (request.method === 'POST') {
        return search(request);
      }
      const fetchAnswer = request.url === TRADE_LEAGUES_URL ? undefined : world.fetchAnswer?.(searches.at(-1)?.key ?? '');
      if (fetchAnswer !== undefined) {
        return reply(request, fetchAnswer);
      }
      requests.push({ at: now(), isFailed: false });
      return http.send(request);
    },
  };
  return { port, searches, requests };
}

/** One write of the report: the requests of the process so far, and those that the report counts. */
interface Reported {
  readonly passes: number;
  readonly sent: number;
  readonly counted: number;
}

/** Each write of the progress file and of the report, and the passes that have ended: each entry of the rotation is done. */
function recordSaves(list: List, { fs }: Session, { now }: Time, sentCount: () => number) {
  const { progress, report } = SYNC_PROFILE_PATHS[list.name];
  const rotationCount = list.tracked.filter((entry) => entry.status === 'active').length;
  const saves: Saved[] = [];
  const isEnded = (saved: Saved | undefined): boolean => saved?.completed.length === rotationCount;
  const passes = (): number => saves.filter((saved, index) => isEnded(saved) && !isEnded(saves[index - 1])).length;
  const reports: Reported[] = [];
  return {
    saves,
    reports,
    passes,
    fs: {
      ...fs,
      writeTextFile: (path: string, contents: string) => {
        if (path === progress) {
          saves.push({ at: now(), ...(JSON.parse(contents) as Omit<Saved, 'at'>) });
        }
        if (path === report) {
          const { figures } = SyncReportFileSchema.parse(JSON.parse(contents));
          const counted = Object.values(figures.requestsBySource).reduce((sum, count) => sum + count, 0);
          reports.push({ passes: passes(), sent: sentCount(), counted });
        }
        return fs.writeTextFile(path, contents);
      },
    },
  };
}

function expectGaps(requests: readonly { readonly at: number; readonly isFailed: boolean }[]): void {
  for (const [index, request] of requests.entries()) {
    const next = requests[index + 1];
    if (next !== undefined && request.isFailed) {
      expect(next.at - request.at).toBeGreaterThanOrEqual(COLD_MS);
    }
  }
}

async function filesOf({ fs }: Session, paths: readonly string[]): Promise<Files> {
  const read = await Promise.all(paths.map(async (path) => [path, await fs.readTextFile(path)] as const));
  return Object.fromEntries(read.flatMap(([path, contents]) => (contents === undefined ? [] : [[path, { contents }]])));
}

/** Ends the session at the end of `world`, or when it runs away. */
function endOfSession(world: World, { controller }: Session, progress: () => Parameters<World['isEnd']>[0]) {
  const lines: string[] = [];
  let chunks = 0;
  let sleeps = 0;
  const isRunaway = (): boolean => chunks > MAX_CHUNKS || sleeps > MAX_SLEEPS;
  return {
    lines,
    isRunaway,
    onSleep: (): void => {
      sleeps += 1;
      if (isRunaway()) {
        controller.abort();
      }
    },
    onLine: (line: string): void => {
      lines.push(line);
      if (line.includes(': waiting ')) {
        return;
      }
      chunks += 1;
      if (isRunaway() || world.isEnd(progress())) {
        controller.abort();
      }
    },
  };
}

function startSession(list: List, world: World): Session {
  const built = sessionFor({
    env: { ...environmentFor(list.name), ...world.env },
    argv: world.argv ?? [],
    tracked: list.tracked,
    minChunkSearches: 50,
    stopAfter: Infinity,
    seeded: { ...list.files, ...world.resumed?.files },
    fixtures: PRICED_ANSWERS,
  });
  if (world.resumed !== undefined) {
    built.clock.set(new Date(world.resumed.at).toISOString());
  }
  return built;
}

/** One process of `pnpm sync` over `list`, with a fake site. The clock moves only by waits and answers. */
export async function runSession(list: List, world: World) {
  const { dataset, progress, report } = SYNC_PROFILE_PATHS[list.name];
  const built = startSession(list, world);
  const time = timeOf(built);
  const site = siteOf(list.name, world, built, time);
  const disk = recordSaves(list, built, time, () => site.requests.length);
  const { searches } = site;
  const end = endOfSession(world, built, () => ({ searches, passes: disk.passes(), now: time.now() }));
  const logs: string[] = [];

  const exitCode = await syncSessionCommand({
    ...built.deps,
    http: site.port,
    fs: disk.fs,
    sleep: (ms) => {
      world.onWait?.({ fs: built.fs, now: built.clock.now(), saves: disk.saves });
      time.advance(ms);
      end.onSleep();
      return Promise.resolve();
    },
    log: (line) => {
      logs.push(line);
    },
    stdout: end.onLine,
    stderr: end.onLine,
  });

  expect(end.isRunaway(), `the session did not reach its end:\n${end.lines.slice(-4).join('\n')}`).toBe(false);
  expect(exitCode).toBe(0);
  expectGaps(site.requests);
  const files = await filesOf(built, [dataset, progress, report]);
  return {
    searches,
    searched: searches.map(({ key }) => key),
    /** The seconds between two searches in a row. */
    gaps: searches.slice(1).map(({ at }, index) => (at - (searches[index]?.at ?? 0)) / 1000),
    saves: disk.saves,
    reports: disk.reports,
    completed: disk.saves.at(-1)?.completed ?? [],
    pauses: [...new Set(disk.saves.flatMap(({ notBefore }) => notBefore ?? []))].map((until) => Date.parse(until)),
    logs,
    lines: end.lines,
    report: files[report]?.contents ?? '',
    resumed: { files, at: time.now() },
  };
}

export const countOf = (keys: readonly string[], key: string): number => keys.filter((other) => other === key).length;

/** The entry at `index`, which has to exist. */
export function keyAt(keys: readonly string[], index: number): string {
  const key = keys.at(index);
  if (key === undefined) {
    throw new Error(`no key ${String(index)}`);
  }
  return key;
}
