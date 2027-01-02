import { useCallback, useEffect, useState, type JSX } from 'react';

import { FailureScreen, TRY_AGAIN } from '../frame/FailureScreen';
import { Frame } from '../frame/Frame';
import { HeaderBar } from '../frame/HeaderBar';
import { syncedAt } from '../frame/header-facts';
import { syncAgeFace } from '../frame/sync-button-face';
import { loadDescriptorSet, type LoadOutcomeOf } from '../load/load-artifacts';
import { PendingFrame } from '../mode/PendingFrame';
import { ShowMore } from '../shared/ShowMore';
import { StatementLine } from '../shared/StatementLine';
import { colors, typeStyle } from '../theme/tokens';
import { ModeViews } from './ModeViews';
import { RARE_JEWEL_ARTIFACT_ORDER, RARE_JEWEL_ARTIFACTS, type RareJewelSet } from './rare-jewel-artifacts';

/** EXPERIENCE.md, *Rare Jewels mode*, *Strings*: state 52. */
export const NO_PRICES_PUBLISHED = 'No rare-jewel prices are published yet.';

type Outcome = LoadOutcomeOf<typeof RARE_JEWEL_ARTIFACTS>;

/** One finished load. `now` is read once, as the files arrive, so the age never ticks. */
interface Loaded {
  readonly attempt: number;
  readonly outcome: Outcome;
  readonly now: number;
}

/** The Rare Jewels mode (AD-51). Its files load when it mounts. */
export function RareJewels(): JSX.Element {
  const [loaded, retry] = useRareJewelFiles();
  if (loaded === undefined) {
    return <PendingFrame />;
  }
  const { outcome, now } = loaded;
  switch (outcome.kind) {
    case 'ready': {
      return <ReadyFrame set={outcome.set} now={now} />;
    }
    case 'refused': {
      return (
        <Frame state="refused">
          <FailureScreen variant="refused" path={outcome.path} cause={outcome.cause} declared={outcome.declared} expected={outcome.expected} />
          <ShowMore name="retry" onToggle={retry}>
            {TRY_AGAIN}
          </ShowMore>
        </Frame>
      );
    }
    case 'failed': {
      return (
        <Frame state="failed">
          <FailureScreen variant="failed" path={outcome.path} onRetry={retry} />
        </Frame>
      );
    }
  }
}

function ReadyFrame({ set, now }: { readonly set: RareJewelSet; readonly now: number }): JSX.Element {
  const age = (
    <span data-sync-age="" style={{ ...typeStyle('label'), color: colors['text-secondary'], marginLeft: 'auto' }}>
      {syncAgeFace(syncedAt(set.syncReport, set.dataset?.entries ?? []), now).text}
    </span>
  );
  const { tracked, dataset } = set;
  return (
    <Frame state="ready">
      {tracked === undefined || dataset === undefined ? (
        <>
          <HeaderBar league={set.config.league} controls={{ sync: age }} />
          <StatementLine kind="not-published">{NO_PRICES_PUBLISHED}</StatementLine>
        </>
      ) : (
        <ModeViews set={{ ...set, tracked, dataset }} now={now} age={age} />
      )}
    </Frame>
  );
}

/** The load of the current attempt, or `undefined` while it runs. */
function useRareJewelFiles(): readonly [Loaded | undefined, () => void] {
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<Loaded>();
  useEffect(() => {
    const controller = new AbortController();
    const load = async (): Promise<void> => {
      const outcome = await loadDescriptorSet(RARE_JEWEL_ARTIFACTS, RARE_JEWEL_ARTIFACT_ORDER, { signal: controller.signal });
      if (!controller.signal.aborted) {
        setLoaded({ attempt, outcome, now: Date.now() });
      }
    };
    void load();
    return () => {
      controller.abort();
    };
  }, [attempt]);
  const retry = useCallback(() => {
    setAttempt((count) => count + 1);
  }, []);
  return [loaded?.attempt === attempt ? loaded : undefined, retry];
}
