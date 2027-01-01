import { RareJewelTypeSchema, type RareJewelTrackedFile } from '@poe/contracts';
import {
  inferFourModJackpots,
  rankRareJewels,
  stashSearchTriples,
  summariseModSynergy,
  type RareJewelInput,
  type RareJewelJackpot,
  type RareJewelLeaderboard,
  type RareJewelSynergy,
  type RareJewelSynergyOrder,
} from '@poe/core';
import { useMemo, useState, type JSX, type ReactNode } from 'react';

import { HeaderBar } from '../frame/HeaderBar';
import { statTexts, type StatTexts } from '../list/combination-text';
import { FooterLegend } from '../list/FooterLegend';
import { SegmentedGroup } from '../shared/SegmentedGroup';
import { StatementLine } from '../shared/StatementLine';
import { colors, layout, px, typeStyle } from '../theme/tokens';
import { PayoutThreshold } from '../threshold/PayoutThreshold';
import { Jackpots } from './Jackpots';
import { Leaderboard } from './Leaderboard';
import { ALL_TYPES, ARCHETYPE, JEWEL_TYPE, MODIFIERS, modeStatement, RARE_JEWELS_LEGEND, SCARCE_CONTROL } from './mode-copy';
import { archetypeGroups, modifierGroups, modifierTexts, RARE_JEWELS_THRESHOLD, useModeFilters, type ModeFilters } from './mode-filters';
import { CheckOption, PickerButton, PickerPanel, type PickerName, type PickerView } from './Picker';
import type { RareJewelSet } from './rare-jewel-artifacts';
import type { TriplesByType } from './stash-search/build-queue';
import { StashSearchStrip } from './stash-search/StashSearchStrip';
import { Synergy } from './Synergy';

type ViewName = 'leaderboard' | 'synergy' | 'jackpots';

const VIEW_SEGMENTS: readonly { readonly id: ViewName; readonly word: string }[] = [
  { id: 'leaderboard', word: 'Leaderboard' },
  { id: 'synergy', word: 'Synergy' },
  { id: 'jackpots', word: 'Jackpots' },
];

const ORDER_SEGMENTS: readonly { readonly id: RareJewelSynergyOrder; readonly word: string }[] = [
  { id: 'median', word: 'Median price' },
  { id: 'count', word: 'Times it qualifies' },
];

const TYPE_SEGMENTS = [ALL_TYPES, ...RareJewelTypeSchema.options].map((word) => ({ id: word, word }));

/** The files of the mode, with the two that state 52 lacks. */
export type ReadySet = RareJewelSet & {
  readonly tracked: RareJewelTrackedFile;
  readonly dataset: NonNullable<RareJewelSet['dataset']>;
};

/** One picker panel at a time; an open one comes into view, as the sync report does (Interaction 5). The page keeps its sideways position. */
function useOpenPicker(): readonly [PickerName | undefined, (name: PickerName) => void] {
  const [open, setOpen] = useState<PickerName>();
  const toggle = (name: PickerName): void => {
    if (open !== name && globalThis.scrollY > 0) {
      globalThis.scrollTo(globalThis.scrollX, 0);
    }
    setOpen(open === name ? undefined : name);
  };
  return [open, toggle];
}

function usePickers(set: ReadySet, { stats, tradeTexts }: Record<'stats' | 'tradeTexts', StatTexts>, { filter, pickArchetype, pickModifier }: ModeFilters): readonly PickerView[] {
  const { tracked } = set;
  const { jewelType } = filter;
  const archetypes = useMemo(() => archetypeGroups(tracked, jewelType), [tracked, jewelType]);
  const modifiers = useMemo(() => modifierGroups(tracked, jewelType, stats, tradeTexts), [tracked, jewelType, stats, tradeTexts]);
  return [
    { name: 'archetype', label: ARCHETYPE, groups: archetypes, chosen: filter.archetypeTags, onPick: pickArchetype },
    { name: 'modifiers', label: MODIFIERS, groups: modifiers, chosen: filter.statIds, onPick: pickModifier, hasSearch: true },
  ];
}

function FilterHeader({ league, age, filters, pickers }: { readonly league: string; readonly age: ReactNode; readonly filters: ModeFilters; readonly pickers: readonly PickerView[] }): JSX.Element {
  const [open, toggle] = useOpenPicker();
  const { filter } = filters;
  const panel = pickers.find(({ name }) => name === open);
  return (
    <>
      <HeaderBar
        league={league}
        controls={{
          sync: age,
          recipe: (
            <SegmentedGroup
              name="jewel-type"
              label={JEWEL_TYPE}
              segments={TYPE_SEGMENTS}
              activeId={filter.jewelType ?? ALL_TYPES}
              onChange={(id) => {
                filters.changeType(RareJewelTypeSchema.safeParse(id).data);
              }}
            />
          ),
          level: (
            <div style={{ display: 'flex', gap: px(layout.s2) }}>
              {pickers.map((picker) => (
                <PickerButton
                  key={picker.name}
                  picker={picker}
                  isOpen={picker.name === open}
                  onToggle={() => {
                    toggle(picker.name);
                  }}
                />
              ))}
            </div>
          ),
          threshold: <PayoutThreshold value={filter.threshold} onChange={filters.changeThreshold} max={RARE_JEWELS_THRESHOLD.max} />,
        }}
      />
      {panel === undefined ? undefined : <PickerPanel key={panel.name} picker={panel} />}
    </>
  );
}

function ViewBar({ view, onView, order, onOrder, isScarceShown, onScarce }: {
  readonly view: ViewName;
  readonly onView: (view: ViewName) => void;
  readonly order: RareJewelSynergyOrder;
  readonly onOrder: (order: RareJewelSynergyOrder) => void;
  readonly isScarceShown: boolean;
  readonly onScarce: (isScarceShown: boolean) => void;
}): JSX.Element {
  return (
    <div data-view-bar="" style={{ display: 'flex', justifyContent: 'space-between', paddingTop: px(layout.s3), paddingBottom: px(layout.s2) }}>
      <SegmentedGroup
        name="view"
        label="View"
        segments={VIEW_SEGMENTS}
        activeId={view}
        onChange={(id) => {
          onView(VIEW_SEGMENTS.find((segment) => segment.id === id)?.id ?? 'leaderboard');
        }}
      />
      {view === 'synergy' ? (
        <SegmentedGroup
          name="order"
          label="Order"
          segments={ORDER_SEGMENTS}
          activeId={order}
          onChange={(id) => {
            onOrder(id === 'count' ? id : 'median');
          }}
        />
      ) : undefined}
      {view === 'jackpots' ? (
        <div style={{ ...typeStyle('trust'), color: colors.text, alignSelf: 'center' }}>
          <CheckOption
            id="scarce"
            isChecked={isScarceShown}
            onToggle={() => {
              onScarce(!isScarceShown);
            }}
          >
            {SCARCE_CONTROL}
          </CheckOption>
        </div>
      ) : undefined}
    </div>
  );
}

const NO_FILTER = { archetypeTags: [], statIds: [], threshold: 0 } as const;

/** What the open view chooses, apart from the filters. */
interface Reading {
  readonly view: ViewName;
  readonly order: RareJewelSynergyOrder;
  readonly isScarceShown: boolean;
}

interface ViewRows {
  readonly board: RareJewelLeaderboard;
  readonly synergy?: RareJewelSynergy;
  readonly jackpots?: readonly RareJewelJackpot[];
  readonly hasRow: boolean;
  /** State 63: no set makes a row, whatever the filters. */
  readonly isWithoutSets: boolean;
}

/** The rows of the open view. The leaderboard always runs, because its counts give the statement. */
function useViewRows(input: RareJewelInput, { view, order, isScarceShown }: Reading): ViewRows {
  const board = useMemo(() => rankRareJewels(input), [input]);
  return useMemo((): ViewRows => {
    switch (view) {
      case 'leaderboard': {
        return { board, hasRow: board.rows.length > 0, isWithoutSets: false };
      }
      case 'synergy': {
        const synergy = summariseModSynergy(input, order);
        return { board, synergy, hasRow: synergy.singles.length + synergy.pairs.length > 0, isWithoutSets: false };
      }
      case 'jackpots': {
        const jackpots = inferFourModJackpots(input, isScarceShown);
        const hasRow = jackpots.length > 0;
        // The second call runs only when it can explain an empty list.
        const isWithoutSets = !hasRow && board.counts.notYetSearched > 0 && inferFourModJackpots({ ...input, filter: NO_FILTER }, isScarceShown).length === 0;
        return { board, jackpots, hasRow, isWithoutSets };
      }
    }
  }, [board, input, view, order, isScarceShown]);
}

/** The input of the stash searches. It takes no filter, so a filter change starts no build (OQ-57). */
function useStashTriples({ tracked, dataset, config: { league } }: ReadySet, now: number): TriplesByType {
  return useMemo(() => {
    const input = { tracked, dataset: dataset.entries, activeLeague: league, now: new Date(now).toISOString() };
    return { Ruby: stashSearchTriples(input, 'Ruby'), Emerald: stashSearchTriples(input, 'Emerald'), Sapphire: stashSearchTriples(input, 'Sapphire') };
  }, [tracked, dataset, league, now]);
}

/** The three views under one set of filters. `core` filters, orders and computes (AD-49). */
export function ModeViews({ set, now, age }: { readonly set: ReadySet; readonly now: number; readonly age: ReactNode }): JSX.Element {
  const { tracked, dataset, config, catalogueStats } = set;
  const tradeTexts = useMemo(() => statTexts(catalogueStats), [catalogueStats]);
  const stats = useMemo(() => modifierTexts(tradeTexts), [tradeTexts]);
  const filters = useModeFilters(tracked, stats);
  const pickers = usePickers(set, { stats, tradeTexts }, filters);
  // Reading state: a reload starts it over (Interactions 13 and 14).
  const [view, setView] = useState<ViewName>('leaderboard');
  const [order, setOrder] = useState<RareJewelSynergyOrder>('median');
  const [isScarceShown, setScarceShown] = useState(false);
  const { filter } = filters;
  const { league } = config;

  const input = useMemo<RareJewelInput>(
    () => ({ tracked, dataset: dataset.entries, activeLeague: league, now: new Date(now).toISOString(), filter }),
    [tracked, dataset, league, now, filter],
  );
  const { board, synergy, jackpots, hasRow, isWithoutSets } = useViewRows(input, { view, order, isScarceShown });
  const stashTriples = useStashTriples(set, now);
  const archetypeNames = useMemo(() => new Map(tracked.archetypes.map(({ id, name }) => [id, name])), [tracked]);

  const statement = modeStatement(board.counts, league, {
    hasRow,
    threshold: filter.threshold,
    isPastPairs: view === 'synergy' && filter.statIds.length > 2,
    pastTriples: view === 'jackpots' ? 0 : filter.statIds.length - 3,
    isWithoutSets,
  });
  return (
    <>
      <FilterHeader league={league} age={age} filters={filters} pickers={pickers} />
      <StashSearchStrip triples={stashTriples} threshold={filter.threshold} />
      <ViewBar view={view} onView={setView} order={order} onOrder={setOrder} isScarceShown={isScarceShown} onScarce={setScarceShown} />
      {statement === undefined ? undefined : <StatementLine kind={statement.kind}>{statement.text}</StatementLine>}
      {view === 'leaderboard' ? <Leaderboard board={board} context={{ stats, archetypeNames, activeLeague: league }} /> : undefined}
      {synergy === undefined ? undefined : <Synergy synergy={synergy} stats={stats} />}
      {jackpots === undefined ? undefined : <Jackpots jackpots={jackpots} chosenCount={filter.statIds.length} isScarceShown={isScarceShown} context={{ stats, activeLeague: league }} />}
      <FooterLegend items={RARE_JEWELS_LEGEND} />
    </>
  );
}
