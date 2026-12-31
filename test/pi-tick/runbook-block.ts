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
