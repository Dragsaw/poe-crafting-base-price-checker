import { badgeWords, staleMarkWords } from '../domain/badge-copy.ts';
import { BADGE_BRIDGE_KEY, type BadgeBridge, type BadgeMessage } from '../domain/badge-message.ts';

const bridge = (globalThis as unknown as Record<typeof BADGE_BRIDGE_KEY, BadgeBridge>)[BADGE_BRIDGE_KEY];
const element = document.querySelector<HTMLElement>('#badge');

function paint(message: BadgeMessage): void {
  if (element !== null) {
    const { content } = message;
    element.dataset.kind = content.kind;
    if (content.kind === 'verdict') {
      element.dataset.verdict = content.verdict;
    } else {
      delete element.dataset.verdict;
    }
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
  // The second frame callback runs after the first frame with the new content was presented.
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      bridge.painted(message.showId);
    });
  });
}

bridge.onMessage(paint);
