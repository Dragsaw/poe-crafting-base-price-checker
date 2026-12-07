import type { Cancel, ClockPort } from '../ports/clock.ts';
import type { TapLogStorePort } from '../ports/tap-log-store.ts';
import type { FetchOutcome, LocalDataHolder, LocalDataRefreshReport } from './local-data-holder.ts';
import { formatRefreshRecord, type RefreshTrigger } from './refresh-record.ts';

/** AD-36's cadence (INV-16). */
const REFRESH_INTERVAL_MS = 60 * 60 * 1000;
const FIRST_RETRY_MS = 60 * 1000;

/** One check, ending in what it did; only `kept` is a failure that retries. */
export type LocalDataCheck = (trigger: RefreshTrigger) => Promise<FetchOutcome['kind']>;

export interface LocalDataRefresher {
  /** Runs the start check now and the first hourly tick an hour later. */
  start(): void;
  stop(): void;
}

/**
 * The hourly tick and the doubling retry, one check at a time. A retry never lands at or past
 * the next tick, and the tick resets the delay (E04-REQ-02).
 */
export function createLocalDataRefresher(clock: Pick<ClockPort, 'now' | 'schedule'>, check: LocalDataCheck): LocalDataRefresher {
  let isStopped = false;
  let isInFlight = false;
  let nextTickAt = 0;
  let delay = FIRST_RETRY_MS;
  let cancelTick: Cancel | undefined;
  let cancelRetry: Cancel | undefined;

  function scheduleRetry(): void {
    if (isStopped || clock.now() + delay >= nextTickAt) {
      return;
    }
    cancelRetry = clock.schedule(delay, () => {
      cancelRetry = undefined;
      void run('retry');
    });
    delay *= 2;
  }

  async function run(trigger: RefreshTrigger): Promise<void> {
    if (isInFlight) {
      return;
    }
    isInFlight = true;
    let outcome: FetchOutcome['kind'] = 'kept';
    try {
      outcome = await check(trigger);
    } catch {
      // A check that throws is a failed check; the timer goes on.
    } finally {
      isInFlight = false;
    }
    if (outcome === 'kept') {
      scheduleRetry();
    }
  }

  function scheduleTick(): void {
    nextTickAt = clock.now() + REFRESH_INTERVAL_MS;
    cancelTick = clock.schedule(REFRESH_INTERVAL_MS, tick);
  }

  function tick(): void {
    scheduleTick();
    cancelRetry?.();
    cancelRetry = undefined;
    delay = FIRST_RETRY_MS;
    void run('tick');
  }

  return {
    start() {
      scheduleTick();
      void run('start');
    },
    stop() {
      isStopped = true;
      cancelTick?.();
      cancelRetry?.();
    },
  };
}

async function appendQuietly(log: TapLogStorePort, line: string): Promise<void> {
  try {
    await log.append(line);
  } catch {
    // A lost line only thins the log.
  }
}

export interface LocalDataCheckDependencies<I> {
  readonly holder: LocalDataHolder<I>;
  readonly clock: Pick<ClockPort, 'isoNow'>;
  readonly log: TapLogStorePort;
  /** Sees each report, as the dev run's console line does. */
  readonly onReport?: (trigger: RefreshTrigger, report: LocalDataRefreshReport) => void;
}

/** The start check loads the persisted set first (story 2.4's order); every check writes one log line. */
export function createLocalDataCheck<I>(dependencies: LocalDataCheckDependencies<I>): LocalDataCheck {
  const { holder, clock, log, onReport } = dependencies;
  return async (trigger) => {
    const report = trigger === 'start' ? await holder.start() : await holder.refresh();
    onReport?.(trigger, report);
    // Not awaited: a failed log write never delays or stops the timer.
    void appendQuietly(log, formatRefreshRecord(clock.isoNow(), trigger, report, holder.current()));
    return report.fetched.kind;
  };
}
