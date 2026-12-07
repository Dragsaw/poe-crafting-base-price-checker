import { createBadgePool } from '../badge-pool.ts';
import type { ForegroundWindowPort } from '../ports/foreground-window.ts';
import type { KeyEvent } from '../ports/keyboard-hook.ts';
import { createTapHandler, type TapPorts } from '../tap-handler.ts';
import { type TapRecord, TapRecordSchema } from '../tap-record.ts';
import { FakeBadgeDisplay } from './fake-badge-display.ts';
import { type ClipboardWrite, FakeClipboard } from './fake-clipboard.ts';
import { FakeClock } from './fake-clock.ts';
import { fakeCopyKey, fakeForeground, fakeModifierState, fakeTapLogStore } from './fake-ports.ts';
import { fixedLocalData, fixedSettings, localDataAt, PRESENT_SETTINGS } from './local-data-fixtures.ts';

export const CTRL_DOWN: KeyEvent = { type: 'down', key: 'ctrl-left' };
export const A_DOWN: KeyEvent = { type: 'down', key: 'a' };
export const A_UP: KeyEvent = { type: 'up', key: 'a' };
export const GAME = 'PathOfExileSteam.exe';
/** The hybrid body armour capture: two modifiers of a class no crafted entry tracks, so *vendor*. */
export const ITEM_TEXT = [
  'Item Class: Body Armours',
  'Rarity: Magic',
  "Brute's Trailblazer Armour of the Cure",
  '--------',
  'Armour: 311 (augmented)',
  'Evasion Rating: 283 (augmented)',
  '--------',
  'Requires: Level 59, 52 Str, 52 Dex',
  '--------',
  'Item Level: 65',
  '--------',
  `{ Prefix Modifier "Brute's" (Tier: 4) — Life, Armour, Evasion }`,
  '25(21-26)% increased Armour and Evasion',
  '+22(20-25) to maximum Life',
  '{ Suffix Modifier "of the Cure" (Tier: 3) — Chaos, Ailment }',
  '46(50-46)% reduced Poison Duration on you',
].join('\n');

interface RigOptions {
  readonly writes?: readonly ClipboardWrite[];
  readonly startText?: string;
  readonly foreground?: ForegroundWindowPort;
  /** The OS's Ctrl state at each send-time check. */
  readonly ctrlDown?: readonly (boolean | Error)[];
  readonly copyFailure?: Error;
  /** Text the copy puts on the clipboard at the moment it is sent. */
  readonly copiedText?: string;
  readonly logFailure?: Error;
  readonly localData?: TapPorts['localData'];
  readonly settings?: TapPorts['settings'];
}

/** A tap handler over fakes; Local Data and the Settings Line are present unless an option says otherwise. */
export function rig(options: RigOptions = {}) {
  const clock = new FakeClock();
  const clipboard = new FakeClipboard(clock, options.writes, options.startText);
  const { copiedText } = options;
  const copyKey = fakeCopyKey({
    failure: options.copyFailure,
    onSend: copiedText === undefined ? undefined : () => clipboard.land(copiedText),
  });
  const display = new FakeBadgeDisplay(clock, 12);
  const log = fakeTapLogStore(options.logFailure);
  const handle = createTapHandler(
    {
      copyKey,
      clipboard,
      foreground: options.foreground ?? fakeForeground(GAME),
      modifiers: fakeModifierState(...(options.ctrlDown ?? [true])),
      clock,
      badges: createBadgePool(display, clock),
      log,
      localData: options.localData ?? fixedLocalData(localDataAt()),
      settings: options.settings ?? fixedSettings(PRESENT_SETTINGS),
    },
    '0.0.0',
  );
  const feed = async (...events: readonly KeyEvent[]): Promise<void> => {
    for (const event of events) {
      // eslint-disable-next-line no-await-in-loop -- sequential on purpose: key events arrive in order
      await handle(event);
    }
  };
  const records = (): TapRecord[] => log.lines.map((line) => TapRecordSchema.parse(JSON.parse(line)));
  const shows = () => display.calls.filter((call) => call.action === 'show');
  return { clock, clipboard, copyKey, display, log, handle, feed, records, shows };
}
