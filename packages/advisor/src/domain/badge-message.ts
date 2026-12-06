import type { BadgeContent } from './badge-content.ts';

/** One show of one Badge window. `showId` ties the paint report to this show, not a later one. */
export interface BadgeMessage {
  readonly showId: number;
  readonly content: BadgeContent;
}

/** What the preload exposes to the renderer under `BADGE_BRIDGE_KEY`. */
export interface BadgeBridge {
  onMessage(listener: (message: BadgeMessage) => void): void;
  painted(showId: number): void;
}

export const BADGE_BRIDGE_KEY = 'badgeBridge';
