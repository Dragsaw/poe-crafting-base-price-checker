import { expect, it } from 'vitest';

import { isGameImage } from './game-window.ts';

it.each(['PathOfExile.exe', 'PathOfExileSteam.exe', 'PathOfExile_x64.exe', 'pathofexile_kg.EXE'])('%s is the game', (name) => {
  expect(isGameImage(name)).toBe(true);
});

it.each(['Code.exe', 'explorer.exe', 'PathOfExile.exe.bak', 'NotPathOfExile.exe', 'PathOfExile Launcher.exe', ''])(
  '%s is not the game',
  (name) => {
    expect(isGameImage(name)).toBe(false);
  },
);
