import { RareJewelTypeSchema, type RareJewelTrackedFile } from '@poe/contracts';
import {
  inferFourModJackpots,
  rankRareJewels,
  stashSearchTriples,
  type RareJewelInput,
  type RareJewelJackpot,
  type RareJewelLeaderboard,
} from '@poe/core';
import { useMemo, useState, type JSX, type ReactNode } from 'react';

import { HeaderBar } from '../frame/HeaderBar';
import { statTexts, type StatTexts } from '../list/combination-text';
import { FooterLegend } from '../list/FooterLegend';
import { SegmentedGroup } from '../shared/SegmentedGroup';
import { StatementLine } from '../shared/StatementLine';
import { colors, layout, px, typeStyle } from '../theme/tokens';
import { PayoutThreshold } from '../threshold/PayoutThreshold';
import { Craft } from './craft/Craft';
import { CRAFT_LIST_WORDS, CRAFT_SWITCH_LABEL, type CraftList } from './craft/craft-copy';
import { Jackpots } from './Jackpots';
import { Leaderboard } from './Leaderboard';
import { ALL_TYPES, ARCHETYPE, JEWEL_TYPE, MODIFIERS, modeStatement, RARE_JEWELS_LEGEND, SCARCE_CONTROL } from './mode-copy';
import { archetypeGroups, modifierGroups, modifierTexts, RARE_JEWELS_THRESHOLD, useModeFilters, type ModeFilters } from './mode-filters';
import { CheckOption, PickerButton, PickerPanel, type PickerName, type PickerView } from './Picker';
import type { RareJewelSet } from './rare-jewel-artifacts';
import { WITHIN_WINDOW } from './row-cells';
import type { TriplesByType } from './stash-search/build-queue';
import { StashSearchStrip } from './stash-search/StashSearchStrip';

type ViewName = 'leaderboard' | 'craft' | 'jackpots';

const VIEW_SEGMENTS: readonly { readonly id: ViewName; readonly word: string }[] = [
  { id: 'leaderboard', word: 'Leaderboard' },
  { id: 'craft', word: 'Craft' },
  { id: 'jackpots', word: 'Jackpots' },
];

const CRAFT_SEGMENTS = (['singles', 'pairs'] as const).map((id) => ({ id, word: CRAFT_LIST_WORDS[id] }));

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

/** The switch of the Craft tab stands beside the tabs, so that a narrow window holds it too. */
const CRAFT_BAR = { justifyContent: 'flex-start', flexWrap: 'wrap', gap: px(layout.s3), maxWidth: WITHIN_WINDOW } as const;

function ViewBar({ view, onView, craftList, onCraftList, isScarceShown, onScarce }: {
  readonly view: ViewName;
  readonly onView: (view: ViewName) => void;
  readonly craftList: CraftList;
  readonly onCraftList: (list: CraftList) => void;
  readonly isScarceShown: boolean;
  readonly onScarce: (isScarceShown: boolean) => void;
}): JSX.Element {
  return (
    <div data-view-bar="" style={{ display: 'flex', justifyContent: 'space-between', paddingTop: px(layout.s3), paddingBottom: px(layout.s2), ...(view === 'craft' && CRAFT_BAR) }}>
      <SegmentedGroup
        name="view"
        label="View"
        segments={VIEW_SEGMENTS}
        activeId={view}
        onChange={(id) => {
          onView(VIEW_SEGMENTS.find((segment) => segment.id === id)?.id ?? 'leaderboard');
        }}
      />
      {view === 'craft' ? (
        <SegmentedGroup
          name="craft-list"
          label={CRAFT_SWITCH_LABEL}
          segments={CRAFT_SEGMENTS}
          activeId={craftList}
          onChange={(id) => {
            onCraftList(id === 'singles' ? id : 'pairs');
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
  readonly isScarceShown: boolean;
}

interface ViewRows {
  readonly board: RareJewelLeaderboard;
  readonly jackpots?: readonly RareJewelJackpot[];
  readonly hasRow: boolean;
  /** State 63: no set makes a row, whatever the filters. */
  readonly isWithoutSets: boolean;
}

/** The rows of the open view; the Craft tab makes its own. The leaderboard always runs, because its counts give the statement. */
function useViewRows(input: RareJewelInput, { view, isScarceShown }: Reading): ViewRows {
  const board = useMemo(() => rankRareJewels(input), [input]);
  return useMemo((): ViewRows => {
    switch (view) {
      case 'leaderboard':
      case 'craft': {
        return { board, hasRow: board.rows.length > 0, isWithoutSets: false };
      }
      case 'jackpots': {
        const jackpots = inferFourModJackpots(input, isScarceShown);
        const hasRow = jackpots.length > 0;
        // The second call runs only when it can explain an empty list.
        const isWithoutSets = !hasRow && board.counts.notYetSearched > 0 && inferFourModJackpots({ ...input, filter: NO_FILTER }, isScarceShown).length === 0;
        return { board, jackpots, hasRow, isWithoutSets };
      }
    }
  }, [board, input, view, isScarceShown]);
}

/** The input of the stash searches and of the chances. It takes no filter, so a filter change starts no build (OQ-57). */
function useTriplesByType({ tracked, dataset, config: { league } }: ReadySet, now: number): TriplesByType {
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
  const [craftList, setCraftList] = useState<CraftList>('pairs');
  const [isScarceShown, setScarceShown] = useState(false);
  const { filter } = filters;
  const { league } = config;

  const input = useMemo<RareJewelInput>(
    () => ({ tracked, dataset: dataset.entries, activeLeague: league, now: new Date(now).toISOString(), filter }),
    [tracked, dataset, league, now, filter],
  );
  const { board, jackpots, hasRow, isWithoutSets } = useViewRows(input, { view, isScarceShown });
  const triples = useTriplesByType(set, now);
  const archetypeNames = useMemo(() => new Map(tracked.archetypes.map(({ id, name }) => [id, name])), [tracked]);

  const chosenCount = view === 'jackpots' ? 0 : filter.statIds.length;
  const statement = view === 'craft' ? undefined : modeStatement(board.counts, league, { hasRow, threshold: filter.threshold, chosenCount, isWithoutSets });
  return (
    <>
      <FilterHeader league={league} age={age} filters={filters} pickers={pickers} />
      <StashSearchStrip triples={triples} threshold={filter.threshold} />
      <ViewBar view={view} onView={setView} craftList={craftList} onCraftList={setCraftList} isScarceShown={isScarceShown} onScarce={setScarceShown} />
      {statement === undefined ? undefined : <StatementLine kind={statement.kind}>{statement.text}</StatementLine>}
      {view === 'leaderboard' ? <Leaderboard board={board} context={{ stats, archetypeNames, activeLeague: league }} /> : undefined}
      {view === 'craft' ? <Craft input={input} counts={board.counts} triples={triples} list={craftList} stats={stats} /> : undefined}
      {jackpots === undefined ? undefined : <Jackpots jackpots={jackpots} chosenCount={filter.statIds.length} isScarceShown={isScarceShown} context={{ stats, activeLeague: league }} />}
      <FooterLegend items={RARE_JEWELS_LEGEND} />
    </>
  );
}
