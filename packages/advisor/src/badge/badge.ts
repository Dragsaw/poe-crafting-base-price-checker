import { badgeWords } from '../domain/badge-copy.ts';
import { BADGE_BRIDGE_KEY, type BadgeBridge, type BadgeMessage } from '../domain/badge-message.ts';

const bridge = (globalThis as unknown as Record<typeof BADGE_BRIDGE_KEY, BadgeBridge>)[BADGE_BRIDGE_KEY];
const element = document.querySelector<HTMLElement>('#badge');

function paint(message: BadgeMessage): void {
  if (element !== null) {
    element.dataset.kind = message.content.kind;
    element.textContent = badgeWords(message.content);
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
