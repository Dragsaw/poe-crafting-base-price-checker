// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';

import { badgeContentOf } from '../domain/badge-content.ts';
import { badgeWords, staleMarkWords } from '../domain/badge-copy.ts';
import { paintBadge } from './badge-paint.ts';

const spanTexts = (element: HTMLElement): (string | null)[] => [...element.children].map((child) => child.textContent);

describe('painting the stale mark (E04-REQ-04, INV-17)', () => {
  it('paints a stale sell with the mark line, then a fresh Badge in the same window without it', () => {
    const element = document.createElement('div');
    element.hidden = true;
    const stale = badgeContentOf('sell', true);
    paintBadge(element, stale);
    expect(element.dataset).toMatchObject({ kind: 'verdict', verdict: 'sell', stale: 'true' });
    expect(spanTexts(element)).toEqual([badgeWords(stale), staleMarkWords(stale)]);
    expect(element.querySelector('.badge-mark')?.textContent).toBe(staleMarkWords(stale));
    expect(element.hidden).toBe(false);

    const fresh = badgeContentOf('several-tiers', false);
    paintBadge(element, fresh);
    expect(element.dataset.stale).toBeUndefined();
    expect(element.dataset.verdict).toBeUndefined();
    expect(element.dataset.kind).toBe('no-verdict');
    expect(spanTexts(element)).toEqual([badgeWords(fresh)]);
    expect(element.querySelector('.badge-mark')).toBeNull();
  });
});
