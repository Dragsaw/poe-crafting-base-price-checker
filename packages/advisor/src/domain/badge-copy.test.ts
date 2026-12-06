import { expect, it } from 'vitest';

import { badgeWords } from './badge-copy.ts';
import { NO_VERDICT_CAUSES } from './no-verdict-cause.ts';

it('an empty Badge has no words', () => {
  expect(badgeWords({ kind: 'empty' })).toBe('');
});

it.each(NO_VERDICT_CAUSES)('the cause %s has words', (cause) => {
  expect(badgeWords({ kind: 'no-verdict', cause })).not.toBe('');
});
