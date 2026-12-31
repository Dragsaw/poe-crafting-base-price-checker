import { crossFileChecks, rank } from '@poe/core';
import type { CraftingItemLevel, CrossFileFailure, Ranking } from '@poe/core';
import { useCallback, useEffect, useMemo, useState, type JSX, type ReactNode } from 'react';

import { FailureScreen } from './frame/FailureScreen';
import { Frame } from './frame/Frame';
import { HeaderBar } from './frame/HeaderBar';
import { pendingControls, readyControls, useReportToggle, type PendingControlsInput, type ReadyControlsInput } from './frame/header-controls';
import { RowSlots } from './frame/RowSlots';
import { readStoredLevel, writeStoredLevel } from './level/level-storage';
import { forRecipe, type ListRecipe } from './list/active-ranking';
import { statTexts } from './list/combination-text';
import { toListBranches } from './list/display-rows';
import { FooterLegend } from './list/FooterLegend';
import { listStatement, unitEmptyCopy } from './list/list-statement';
import { ListStatement } from './list/ListStatement';
import { RankedList } from './list/RankedList';
import { appendixClassKey, UnrankableAppendix } from './list/UnrankableAppendix';
import { isRowShown, type UnitView } from './list/ranked-list/unit-view';
import type { ArtifactSet } from './load/artifacts';
import { loadArtifacts, type LoadOutcome } from './load/load-artifacts';
import { frozenStatement, leagueRowText, shownLeague, type ShownLeague } from './load/shown-league';
import { readStoredRecipe, writeStoredRecipe } from './recipe/recipe-storage';
import { expectedValueCost } from './recipe/recipe-view';
import type { ExpectedValueNote } from './list/ColumnHeader';
import { StatementLine } from './shared/StatementLine';
import { readStoredThreshold, writeStoredThreshold } from './threshold/threshold-storage';

type ReadyOutcome = Extract<LoadOutcome, { readonly kind: 'ready' }>;

/** A ready outcome holds the "now" its ages read against, the cross-file failures (AD-17) and the shown league (AD-19). */
type ReadyView = ReadyOutcome & {
  readonly now: number;
  readonly crossFileFailures: readonly CrossFileFailure[];
  readonly shown: ShownLeague;
};

type ViewState = Exclude<LoadOutcome, ReadyOutcome> | ReadyView | { readonly kind: 'pending' };

/** One transition from skeleton to one outcome, never row by row (AD-24, FR-33). */
export function App(): JSX.Element {
  const [view, retry] = useLoadedView();
  const [threshold, changeThreshold] = usePersistedThreshold();
  const [storedRecipe, changeRecipe] = usePersistedRecipe();
  const [level, changeLevel] = usePersistedLevel();
  const ranking = useRanking(view, threshold, level);
  const [isReportOpen, toggleReport] = useReportToggle();
  const dials = { threshold, onThresholdChange: changeThreshold, level, onLevelChange: changeLevel };

  switch (view.kind) {
    case 'pending': {
      return renderPending(dials);
    }
    case 'ready': {
      if (ranking === undefined) {
        throw new Error('a ready view always has a ranking');
      }
      return renderReady({
        ...dials,
        view,
        ranking,
        storedRecipe,
        onRecipeChange: changeRecipe,
        isReportOpen,
        onReportToggle: toggleReport,
      });
    }
    case 'refused': {
      return (
        <Frame state="refused">
          <FailureScreen
            variant="refused"
            path={view.path}
            cause={view.cause}
            declared={view.declared}
            expected={view.expected}
          />
        </Frame>
      );
    }
    case 'failed': {
      return (
        <Frame state="failed">
          <FailureScreen variant="failed" path={view.path} onRetry={retry} />
        </Frame>
      );
    }
  }
}

/** "Now" is read once, as the set resolves, and held: ages never tick. */
function resolveView(outcome: LoadOutcome): ViewState {
  return outcome.kind === 'ready'
    ? {
        ...outcome,
        now: Date.now(),
        crossFileFailures: crossFileChecks(outcome.set.tracked.entries, outcome.set.weights).failures,
        shown: shownLeague(outcome.set),
      }
    : outcome;
}

function useLoadedView(): readonly [ViewState, () => void] {
  const [attempt, setAttempt] = useState(0);
  const [view, setView] = useState<ViewState>({ kind: 'pending' });

  useEffect(() => {
    let isLive = true;
    const controller = new AbortController();
    void loadArtifacts({ signal: controller.signal }).then((outcome) => {
      if (isLive) {
        setView(resolveView(outcome));
      }
    });
    return () => {
      isLive = false;
      controller.abort();
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setView({ kind: 'pending' });
    setAttempt((count) => count + 1);
  }, []);
  return [view, retry];
}

/** The threshold survives a reload (FR-7): read once at mount, written on each change. */
function usePersistedThreshold(): readonly [number, (value: number) => void] {
  const [threshold, setThreshold] = useState(() => readStoredThreshold());
  const changeThreshold = useCallback((value: number) => {
    setThreshold(value);
    writeStoredThreshold(value);
  }, []);
  return [threshold, changeThreshold];
}

/** The active Craft Recipe survives a reload beside the threshold (EXPERIENCE.md). */
function usePersistedRecipe(): readonly [string | undefined, (recipeId: string) => void] {
  const [storedRecipe, setStoredRecipe] = useState(() => readStoredRecipe());
  const changeRecipe = useCallback((recipeId: string) => {
    setStoredRecipe(recipeId);
    writeStoredRecipe(recipeId);
  }, []);
  return [storedRecipe, changeRecipe];
}

/** The Crafting Item Level survives a reload beside the recipe (EXPERIENCE.md *What survives a reload*). */
function usePersistedLevel(): readonly [CraftingItemLevel, (level: CraftingItemLevel) => void] {
  const [level, setLevel] = useState(() => readStoredLevel());
  const changeLevel = useCallback((next: CraftingItemLevel) => {
    setLevel(next);
    writeStoredLevel(next);
  }, []);
  return [level, changeLevel];
}

/** `core` ranks every (Item Class, recipe) pair at once: a recipe switch re-filters only. */
function useRanking(view: ViewState, threshold: number, level: CraftingItemLevel): Ranking | undefined {
  const readySet = view.kind === 'ready' ? view.set : undefined;
  const readyFailures = view.kind === 'ready' ? view.crossFileFailures : undefined;
  const readyNow = view.kind === 'ready' ? view.now : undefined;
  const readyLeague = view.kind === 'ready' ? view.shown.league : undefined;
  return useMemo(
    () =>
      readySet === undefined || readyNow === undefined || readyLeague === undefined
        ? undefined
        : rank({
            now: new Date(readyNow).toISOString(),
            tracked: readySet.tracked.entries,
            dataset: readySet.dataset.entries,
            activeLeague: readyLeague,
            threshold,
            weights: readySet.weights,
            crossFileFailures: readyFailures,
            recipes: readySet.recipes?.recipes ?? [],
            currencyRates: readySet.dataset.currencyRates,
            craftingItemLevel: level,
          }),
    [readySet, readyFailures, readyNow, readyLeague, threshold, level],
  );
}

/** A plain call, not a component: the frame and header bar keep their identity into ready. */
function renderPending(dials: PendingControlsInput): JSX.Element {
  return (
    <Frame state="pending">
      <HeaderBar league={undefined} controls={pendingControls(dials)} />
      <RowSlots />
      <PageTail />
    </Frame>
  );
}

function renderReady({
  view,
  ...rest
}: Omit<ReadyControlsInput, 'set' | 'league' | 'absent' | 'now' | 'crossFileFailures'> & {
  readonly view: ReadyView;
}): JSX.Element {
  const { set, shown } = view;
  const { controls, panel, active, cost } = readyControls({
    ...rest,
    set,
    league: shown.league,
    absent: view.absent,
    now: view.now,
    crossFileFailures: view.crossFileFailures,
  });
  return (
    <Frame state="ready">
      <HeaderBar league={leagueRowText(shown)} controls={controls} />
      {panel}
      <ReadyBody
        set={set}
        shown={shown}
        threshold={rest.threshold}
        level={rest.level}
        ranking={rest.ranking}
        recipe={active}
        note={{ threshold: rest.threshold, cost: expectedValueCost(cost) }}
      />
    </Frame>
  );
}

/** `web` renders the one ranking and orders nothing (AD-4); a recipe click narrows it. */
function ReadyBody({
  set,
  shown,
  threshold,
  level,
  ranking,
  recipe,
  note,
}: {
  readonly set: ArtifactSet;
  readonly shown: ShownLeague;
  readonly threshold: number;
  readonly level: CraftingItemLevel;
  readonly ranking: Ranking;
  /** The active Craft Recipe, or `undefined` when no recipe is loaded. */
  readonly recipe: ListRecipe | undefined;
  readonly note: ExpectedValueNote;
}): JSX.Element {
  const { league } = shown;
  const frozen = frozenStatement(shown, set.config.league);
  // The catalogue's stat texts, for the Combination fallback: built once per load.
  const stats = useMemo(() => statTexts(set.catalogueStats), [set]);
  // The unit control is reading state: a reload starts at `All` (EXPERIENCE.md, *What survives a reload*).
  const [unit, setUnit] = useState<UnitView>('all');
  const { branches, statement: rankingStatement, unrankable, rawRanks } = useMemo(() => {
    const active = forRecipe(ranking, recipe);
    return {
      branches: toListBranches(active, set.dataset.entries, { tracked: set.tracked.entries, stats, itemLevel: level, recipeWord: recipe?.word }),
      statement: listStatement(active, threshold, league),
      unrankable: active.unrankable,
      rawRanks: new Set(active.ordering.filter((row) => row.kind === 'raw').map((row) => appendixClassKey(row))),
    };
  }, [ranking, recipe, set, league, threshold, stats, level]);
  const statement =
    unit !== 'all' && branches.every((branch) => branch.every((row) => !isRowShown(unit, row)))
      ? ({ kind: 'unit-empty', text: unitEmptyCopy(unit, threshold, level) } as const)
      : rankingStatement;
  return (
    <>
      {frozen === undefined ? undefined : <StatementLine kind="frozen-prices">{frozen}</StatementLine>}
      <ListStatement statement={statement} />
      <RankedList
        branches={branches}
        activeLeague={league}
        note={note}
        control={{ unit, onUnitChange: setUnit }}
      />
      <PageTail
        appendix={<UnrankableAppendix classes={unrankable} rawRanks={rawRanks} recipeWord={recipe?.word} itemLevel={level} />}
      />
    </>
  );
}

/** Pushed to the frame's foot by `margin-top: auto`; the appendix is ready only. */
function PageTail({ appendix }: { readonly appendix?: ReactNode }): JSX.Element {
  return (
    <div data-page-tail="" style={{ marginTop: 'auto' }}>
      {appendix}
      <FooterLegend />
    </div>
  );
}
