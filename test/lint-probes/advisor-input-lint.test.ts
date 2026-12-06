import { beforeAll, describe, expect, it } from 'vitest';

import { WARM_UP_TIMEOUT_MS, warmRepositoryEslint } from '../repository-eslint';

// AD-41, AD-34: dependency-cruiser sees imports only, so `advisor` blocks in `eslint.config.mjs`
// ban synthetic input outside `copy-key.ts`, screen reads, registered hotkeys and clipboard
// writes. These probes prove each ban fires, and that the uses the shell needs stay legal.
const PROPERTIES = 'no-restricted-properties';
const IMPORTS = 'no-restricted-imports';
const GLOBALS = 'no-restricted-globals';
const BAN_RULES: ReadonlySet<string> = new Set([PROPERTIES, IMPORTS, GLOBALS, 'no-restricted-syntax']);

const SHELL_FILE = 'packages/advisor/src/shell/input-probe.ts';
const COPY_KEY_FILE = 'packages/advisor/src/shell/copy-key.ts';
const DOMAIN_FILE = 'packages/advisor/src/domain/input-probe.ts';
const DOMAIN_TEST_FILE = 'packages/advisor/src/domain/input-probe.test.ts';
const BADGE_FILE = 'packages/advisor/src/badge/input-probe.ts';
const BADGE_DISPLAY_FILE = 'packages/advisor/src/shell/badge-display-electron.ts';
const SYNTAX = 'no-restricted-syntax';

beforeAll(async () => {
  await warmRepositoryEslint();
}, WARM_UP_TIMEOUT_MS);

interface BanError {
  readonly ruleId: string;
  readonly message: string;
}

async function banErrors(code: string, filePath: string): Promise<BanError[]> {
  const eslint = await warmRepositoryEslint();
  const [result] = await eslint.lintText(code, { filePath });
  expect(result, `${filePath} produced no lint result`).toBeDefined();
  const messages = result?.messages ?? [];
  // A parse failure or an ignored path would make every "no error" assertion vacuous.
  expect(messages.filter((message) => message.fatal === true)).toEqual([]);
  return messages
    .filter((message) => message.severity === 2 && message.ruleId !== null && BAN_RULES.has(message.ruleId))
    .map((message) => ({ ruleId: message.ruleId as string, message: message.message }));
}

const INPUT: readonly (readonly [string, string])[] = [
  ['uIOhook.keyTap', "import { uIOhook } from 'uiohook-napi';\nuIOhook.keyTap(46);"],
  ['uIOhook.keyToggle', "import { uIOhook } from 'uiohook-napi';\nuIOhook.keyToggle(56, 'down');"],
  ['destructured keyTap', "import { uIOhook } from 'uiohook-napi';\nconst { keyTap } = uIOhook;\nkeyTap(46);"],
  ['webContents.sendInputEvent', "import { webContents } from 'electron';\nwebContents.getFocusedWebContents()?.sendInputEvent({ type: 'keyDown', keyCode: 'C' });"],
];

const READ_ONLY: readonly (readonly [string, string, string])[] = [
  ['desktopCapturer import', IMPORTS, "import { desktopCapturer } from 'electron';\nexport const d = desktopCapturer;"],
  ['desktopCapturer member', PROPERTIES, "import electron from 'electron';\nexport const d = electron.desktopCapturer;"],
  ['capturePage', PROPERTIES, "import { BrowserWindow } from 'electron';\nexport const p = BrowserWindow.getAllWindows()[0]?.capturePage();"],
  ['globalShortcut import', IMPORTS, "import { globalShortcut } from 'electron';\nexport const g = globalShortcut;"],
  ['globalShortcut member', PROPERTIES, "import electron from 'electron';\nexport const g = electron.globalShortcut;"],
  ...['writeText', 'writeHTML', 'writeRTF', 'writeImage', 'writeBookmark', 'writeBuffer', 'write', 'clear'].map(
    (method) =>
      [`clipboard.${method}`, PROPERTIES, `import { clipboard } from 'electron';\nexport const w = clipboard.${method};`] as const,
  ),
];

describe('advisor input and read-only lint (AD-41, AD-34)', () => {
  it.each(INPUT)('%s outside copy-key.ts is an error naming AD-41', async (_label, code) => {
    const files = [SHELL_FILE, DOMAIN_FILE, BADGE_FILE];
    const results = await Promise.all(files.map((file) => banErrors(code, file)));
    for (const [index, errors] of results.entries()) {
      expect(errors.map((error) => error.ruleId), files[index]).toContain(PROPERTIES);
      expect(errors.some((error) => error.message.includes('AD-41')), files[index]).toBe(true);
    }
  });

  it.each(INPUT)('%s in copy-key.ts is allowed', async (_label, code) => {
    expect(await banErrors(code, COPY_KEY_FILE)).toEqual([]);
  });

  it.each(READ_ONLY)('%s is a %s error, copy-key.ts included', async (_label, rule, code) => {
    const files = [SHELL_FILE, COPY_KEY_FILE, DOMAIN_FILE];
    const results = await Promise.all(files.map((file) => banErrors(code, file)));
    for (const [index, errors] of results.entries()) {
      expect(errors.map((error) => error.ruleId), files[index]).toContain(rule);
    }
  });

  it.each(['window.show()', 'window.focus()'])('%s on a Badge window is an error naming INV-8', async (call) => {
    const code = `import { BrowserWindow } from 'electron';\nconst window = new BrowserWindow();\n${call};`;
    const errors = await banErrors(code, BADGE_DISPLAY_FILE);
    expect(errors.map((error) => error.ruleId)).toContain(PROPERTIES);
    expect(errors.some((error) => error.message.includes('INV-8'))).toBe(true);
  });

  it('showInactive() on a Badge window is allowed, and the input bans still hold there', async () => {
    const code = "import { BrowserWindow } from 'electron';\nconst window = new BrowserWindow();\nwindow.showInactive();";
    expect(await banErrors(code, BADGE_DISPLAY_FILE)).toEqual([]);
    const input = await banErrors("import { uIOhook } from 'uiohook-napi';\nuIOhook.keyTap(46);", BADGE_DISPLAY_FILE);
    expect(input.map((error) => error.ruleId)).toContain(PROPERTIES);
  });

  it.each(['SendInput', 'keybd_event', 'mouse_event', 'OpenProcess', 'SetClipboardData', 'EmptyClipboard'])(
    'binding %s through koffi is an error naming AD-41',
    async (name) => {
      const literal = `import { load } from 'koffi';\nexport const f = load('user32.dll').func('uint32 __stdcall ${name}()');`;
      const template = `import { load } from 'koffi';\nconst n = 1;\nexport const f = load('user32.dll').func(\`uint32 __stdcall ${name}(\${n})\`);`;
      const files = [SHELL_FILE, COPY_KEY_FILE, DOMAIN_FILE];
      const results = await Promise.all([...files.map((file) => banErrors(literal, file)), banErrors(template, SHELL_FILE)]);
      for (const errors of results) {
        expect(errors.filter((error) => error.ruleId === SYNTAX).some((error) => error.message.includes('AD-41'))).toBe(true);
      }
    },
  );

  it('the shell may bind the read-only Win32 functions it uses', async () => {
    const code = "import { load } from 'koffi';\nexport const f = load('user32.dll').func('uint32 __stdcall GetClipboardSequenceNumber()');";
    expect(await banErrors(code, SHELL_FILE)).toEqual([]);
  });

  it('the shell may read the clipboard', async () => {
    expect(await banErrors("import { clipboard } from 'electron';\nexport const t = clipboard.readText();", SHELL_FILE)).toEqual([]);
  });
});

describe('advisor domain purity (AD-32)', () => {
  it.each([
    ['Date.now()', PROPERTIES, 'export const t = Date.now();'],
    ['performance.now()', GLOBALS, 'export const t = performance.now();'],
    ['process.env', GLOBALS, 'export const v = process.env.X;'],
  ])('%s in domain source is a %s error', async (_label, rule, code) => {
    const errors = await banErrors(code, DOMAIN_FILE);
    expect(errors.map((error) => error.ruleId)).toContain(rule);
  });

  it('a domain file takes the purity bans and the input bans together', async () => {
    const errors = await banErrors(
      "import { uIOhook } from 'uiohook-napi';\nuIOhook.keyTap(46);\nexport const t = Date.now();",
      DOMAIN_FILE,
    );
    expect(errors.filter((error) => error.ruleId === PROPERTIES)).toHaveLength(2);
  });

  it('a domain test file and the shell may read the clock', async () => {
    expect(await banErrors('export const t = Date.now();', DOMAIN_TEST_FILE)).toEqual([]);
    expect(await banErrors('export const t = performance.now();', SHELL_FILE)).toEqual([]);
  });
});
