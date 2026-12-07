import type { BadgeContent } from '../domain/badge-content.ts';
import { badgeWords, staleMarkWords } from '../domain/badge-copy.ts';

/** Paints `content` into a pooled Badge element; a reused window keeps nothing of its last show. */
export function paintBadge(element: HTMLElement, content: BadgeContent): void {
  element.dataset.kind = content.kind;
  if (content.kind === 'verdict') {
    element.dataset.verdict = content.verdict;
  } else {
    delete element.dataset.verdict;
  }
  const document = element.ownerDocument;
  const words = document.createElement('span');
  words.textContent = badgeWords(content);
  const mark = staleMarkWords(content);
  if (mark === undefined) {
    delete element.dataset.stale;
    element.replaceChildren(words);
  } else {
    element.dataset.stale = 'true';
    const markLine = document.createElement('span');
    markLine.className = 'badge-mark';
    markLine.textContent = mark;
    element.replaceChildren(words, markLine);
  }
  element.hidden = false;
}
