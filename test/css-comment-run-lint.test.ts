import { beforeAll, describe, expect, it } from 'vitest';

import { WARM_UP_TIMEOUT_MS, warmRepositoryEslint } from './repository-eslint';

// The real eslint.config.mjs must carry `local/max-comment-run` to CSS (epic 4 retro A6).
const CSS_FILE = 'packages/web/src/probe.css';

beforeAll(async () => {
  await warmRepositoryEslint();
}, WARM_UP_TIMEOUT_MS);

async function commentRunErrors(code: string): Promise<number> {
  const eslint = await warmRepositoryEslint();
  const [result] = await eslint.lintText(code, { filePath: CSS_FILE });
  expect(result, `${CSS_FILE} produced no lint result`).toBeDefined();
  const messages = result?.messages ?? [];
  expect(messages.filter((message) => message.fatal === true)).toEqual([]);
  return messages.filter((message) => message.severity === 2 && message.ruleId === 'local/max-comment-run').length;
}

describe('eslint.config.mjs on CSS', () => {
  it('reports a 4-line CSS comment', async () => {
    expect(await commentRunErrors('/*\n * a\n * b\n * c\n * d\n */\n.x { color: red; }\n')).toBe(1);
  });

  it('accepts a 3-line CSS comment', async () => {
    expect(await commentRunErrors('/*\n * a\n * b\n * c\n */\n.x { color: red; }\n')).toBe(0);
  });
});
