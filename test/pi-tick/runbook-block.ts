import path from 'node:path';

import { expect } from 'vitest';

import { OPS_PI, readText } from '../pi-tick-sandbox.ts';

/** The first `sh` block after the bold `title` that holds `content`, as an operator pastes it. */
export function runbookBlock(title: string, content: string): string {
  const [, section = ''] = readText(OPS_PI, 'README.md').split(`\n**${title}.**`, 2);
  const blocks = section.matchAll(/^ *```sh\n([\s\S]*?)\n *```$/gm).map(([, block = '']) => block);
  const found = blocks.find((block) => block.includes(content));
  expect(found, `${title}: ${content}`).toBeDefined();
  return found ?? '';
}

/** The block with its placeholders filled in. The tick is the script under test. */
export function filledBlock(title: string, content: string, cwd: string, values: Readonly<Record<string, string>> = {}): string {
  const all = { '<repo-dir>/ops/pi/tick.sh': path.join(OPS_PI, 'tick.sh'), '<repo-dir>': cwd, ...values };
  let block = runbookBlock(title, content);
  for (const [name, value] of Object.entries(all)) {
    block = block.replaceAll(name, () => value.replaceAll('\\', '/'));
  }
  expect(block).not.toMatch(/<[a-z][a-z-]*>/);
  return block;
}
