import { RareJewelTypeSchema, type RareJewelTrackedFile } from '@poe/contracts';
import { rankRareJewels, summariseModSynergy, type RareJewelInput, type RareJewelSynergyOrder } from '@poe/core';
import { useMemo, useState, type JSX, type ReactNode } from 'react';

import { HeaderBar } from '../frame/HeaderBar';
import { statTexts, type StatTexts } from '../list/combination-text';
import { FooterLegend } from '../list/FooterLegend';
import { SegmentedGroup } from '../shared/SegmentedGroup';
import { StatementLine } from '../shared/StatementLine';
import { layout, px } from '../theme/tokens';
import { PayoutThreshold } from '../threshold/PayoutThreshold';
import { Leaderboard } from './Leaderboard';
import { ALL_TYPES, ARCHETYPE, JEWEL_TYPE, MODIFIERS, modeStatement, RARE_JEWELS_LEGEND } from './mode-copy';
import { archetypeGroups, modifierGroups, modifierTexts, RARE_JEWELS_THRESHOLD, useModeFilters, type ModeFilters } from './mode-filters';
import { PickerButton, PickerPanel, type PickerName, type PickerView } from './Picker';
import type { RareJewelSet } from './rare-jewel-artifacts';
import { Synergy } from './Synergy';

type ViewName = 'leaderboard' | 'synergy';

const VIEW_SEGMENTS: readonly { readonly id: ViewName; readonly word: string }[] = [
  { id: 'leaderboard', word: 'Leaderboard' },
  { id: 'synergy', word: 'Synergy' },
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

function ViewBar({ view, onView, order, onOrder }: {
  readonly view: ViewName;
  readonly onView: (view: ViewName) => void;
  readonly order: RareJewelSynergyOrder;
  readonly onOrder: (order: RareJewelSynergyOrder) => void;
}): JSX.Element {
  return (
    <div data-view-bar="" style={{ display: 'flex', justifyContent: 'space-between', paddingTop: px(layout.s3), paddingBottom: px(layout.s2) }}>
      <SegmentedGroup
        name="view"
        label="View"
        segments={VIEW_SEGMENTS}
        activeId={view}
        onChange={(id) => {
          onView(id === 'synergy' ? id : 'leaderboard');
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
    </div>
  );
}

/** The two views under one set of filters. `core` filters, orders and computes (AD-49). */
export function ModeViews({ set, now, age }: { readonly set: ReadySet; readonly now: number; readonly age: ReactNode }): JSX.Element {
  const { tracked, dataset, config, catalogueStats } = set;
  const tradeTexts = useMemo(() => statTexts(catalogueStats), [catalogueStats]);
  const stats = useMemo(() => modifierTexts(tradeTexts), [tradeTexts]);
  const filters = useModeFilters(tracked, stats);
  const pickers = usePickers(set, { stats, tradeTexts }, filters);
  // Tabs and the order are reading state: a reload starts them over (Interaction 13).
  const [view, setView] = useState<ViewName>('leaderboard');
  const [order, setOrder] = useState<RareJewelSynergyOrder>('median');
  const { filter } = filters;
  const { league } = config;

  const input = useMemo<RareJewelInput>(
    () => ({ tracked, dataset: dataset.entries, activeLeague: league, now: new Date(now).toISOString(), filter }),
    [tracked, dataset, league, now, filter],
  );
  const board = useMemo(() => rankRareJewels(input), [input]);
  const synergy = useMemo(() => (view === 'synergy' ? summariseModSynergy(input, order) : undefined), [input, order, view]);
  const archetypeNames = useMemo(() => new Map(tracked.archetypes.map(({ id, name }) => [id, name])), [tracked]);

  const rowCount = synergy === undefined ? board.rows.length : synergy.singles.length + synergy.pairs.length;
  const statement = modeStatement(board.counts, league, {
    hasRow: rowCount > 0,
    threshold: filter.threshold,
    isPastPairs: view === 'synergy' && filter.statIds.length > 2,
    isPastTriples: filter.statIds.length > 3,
  });
  return (
    <>
      <FilterHeader league={league} age={age} filters={filters} pickers={pickers} />
      <ViewBar view={view} onView={setView} order={order} onOrder={setOrder} />
      {statement === undefined ? undefined : <StatementLine kind={statement.kind}>{statement.text}</StatementLine>}
      {synergy === undefined ? <Leaderboard board={board} context={{ stats, archetypeNames, activeLeague: league }} /> : <Synergy synergy={synergy} stats={stats} />}
      <FooterLegend items={RARE_JEWELS_LEGEND} />
    </>
  );
}
