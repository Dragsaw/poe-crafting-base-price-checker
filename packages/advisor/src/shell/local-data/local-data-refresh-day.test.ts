import { createFakeHttpPort, type HttpPort } from '@poe/contracts';
import { describe, expect, it } from 'vitest';

import { isStale } from '../../domain/local-data.ts';
import { FakeClock } from '../test-support/fake-clock.ts';
import { fakeTapLogStore } from '../test-support/fake-ports.ts';
import { validBodies } from '../test-support/local-data-fixtures.ts';
import { ARTIFACT_KEYS, LOCAL_DATA_ARTIFACTS } from './artifacts.ts';
import { createLocalDataHolder } from './local-data-holder.ts';
import { createLocalDataCheck, createLocalDataRefresher } from './local-data-refresher.ts';
import { RefreshRecordSchema } from './refresh-record.ts';

const BASE = 'https://pages.test/site/';
const MINUTE = 60 * 1000;
const START = 1000;
const FIRST = '2026-12-06T21:11:47.998Z';
const SECOND = '2026-12-07T09:00:00.000Z';

const settle = (): Promise<void> =>
  new Promise((resolve) => {
    setImmediate(resolve);
  });

async function runFor(clock: FakeClock, minutes: number): Promise<void> {
  for (let minute = 0; minute < minutes; minute += 1) {
    clock.advance(MINUTE);
    // eslint-disable-next-line no-await-in-loop -- sequential on purpose: each minute's checks settle before the next
    await settle();
  }
}

/** The Pages site at one version, with ETags and `304`s, behind a switch that takes the network down. */
function pagesSite() {
  const http = createFakeHttpPort();
  const publish = (version: string): void => {
    const bodies = validBodies(version);
    for (const key of ARTIFACT_KEYS) {
      http.respondTo('GET', BASE + LOCAL_DATA_ARTIFACTS[key].path, { status: 200, headers: { etag: `"${key}-${version}"` }, body: JSON.stringify(bodies[key]) });
    }
  };
  publish(FIRST);
  const network = { isDown: false };
  const port: HttpPort = {
    async send(request) {
      if (network.isDown) {
        throw new Error('ENOTFOUND');
      }
      const response = await http.send(request);
      return response.headers.etag === request.headers['if-none-match'] ? { status: 304, headers: {}, body: '' } : response;
    },
  };
  return { port, network, publish };
}

/** The real holder, check and refresher over one fake clock, started and settled. */
async function advisor() {
  const clock = new FakeClock(START);
  const site = pagesSite();
  const store = { load: () => Promise.resolve(undefined), save: () => Promise.resolve() };
  const holder = createLocalDataHolder({ http: site.port, store, clock, build: () => ({}), baseUrl: BASE });
  const log = fakeTapLogStore();
  const refresher = createLocalDataRefresher(clock, createLocalDataCheck({ holder, clock, log }));
  refresher.start();
  await settle();
  const checks = () =>
    log.lines.map((line) => {
      const record = RefreshRecordSchema.parse(JSON.parse(line));
      return { trigger: record.trigger, minute: (Date.parse(record.at) - Date.parse('2026-12-06T12:00:00.000Z')) / MINUTE, outcome: record.outcome };
    });
  return { clock, site, holder, refresher, checks };
}

describe('a running Advisor over fake Pages (E04-REQ-01, E04-REQ-02, E04-REQ-04)', () => {
  it('checks once an hour while the site is healthy', async () => {
    const { clock, holder, refresher, checks } = await advisor();
    await runFor(clock, 180);
    refresher.stop();
    expect(checks()).toEqual([
      { trigger: 'start', minute: 0, outcome: 'swapped' },
      { trigger: 'tick', minute: 60, outcome: 'unchanged' },
      { trigger: 'tick', minute: 120, outcome: 'unchanged' },
      { trigger: 'tick', minute: 180, outcome: 'unchanged' },
    ]);
    expect(holder.current()?.fetchedAt).toBe(clock.isoNow());
  });

  it('keeps the set through an outage, retries at growing delays, and swaps on the first retry after the site is back', async () => {
    const { clock, site, holder, refresher, checks } = await advisor();
    const before = holder.current();
    site.network.isDown = true;
    await runFor(clock, 70);
    expect(holder.current()).toBe(before);
    expect(checks().slice(1)).toEqual([
      { trigger: 'tick', minute: 60, outcome: 'kept' },
      { trigger: 'retry', minute: 61, outcome: 'kept' },
      { trigger: 'retry', minute: 63, outcome: 'kept' },
      { trigger: 'retry', minute: 67, outcome: 'kept' },
    ]);
    site.network.isDown = false;
    site.publish(SECOND);
    await runFor(clock, 5);
    refresher.stop();
    expect(checks().at(-1)).toEqual({ trigger: 'retry', minute: 75, outcome: 'swapped' });
    expect(holder.current()?.version).toBe(SECOND);
  });

  it('marks the set stale only after more than 24 h of failed checks', async () => {
    const { clock, site, holder, refresher } = await advisor();
    const { fetchedAt } = holder.current() ?? { fetchedAt: '' };
    site.network.isDown = true;
    await runFor(clock, 24 * 60 - 1);
    expect(holder.current()?.fetchedAt).toBe(fetchedAt);
    expect(isStale(fetchedAt, clock.isoNow())).toBe(false);
    await runFor(clock, 2);
    refresher.stop();
    expect(holder.current()?.fetchedAt).toBe(fetchedAt);
    expect(isStale(fetchedAt, clock.isoNow())).toBe(true);
  });
});
