import type { BadgeContent } from '../../domain/badge-content.ts';
import type { BadgeDisplayPort } from '../ports/badge-display.ts';
import type { ClockPort } from '../ports/clock.ts';

export interface DisplayCall {
  readonly action: 'show' | 'hide';
  readonly slot: number;
  readonly at: number;
  readonly content?: BadgeContent;
}

/** Records each show and hide; a show reports its paint at once, unless `paints` is false. */
export class FakeBadgeDisplay implements BadgeDisplayPort {
  private readonly clock: ClockPort;
  readonly size: number;
  readonly calls: DisplayCall[] = [];
  readonly visible = new Set<number>();
  paints = true;

  constructor(clock: ClockPort, size: number) {
    this.clock = clock;
    this.size = size;
  }

  show(slot: number, content: BadgeContent): Promise<number | undefined> {
    this.calls.push({ action: 'show', slot, at: this.clock.now(), content });
    this.visible.add(slot);
    return this.paints ? Promise.resolve(this.clock.now()) : new Promise<undefined>(() => {});
  }

  hide(slot: number): void {
    this.calls.push({ action: 'hide', slot, at: this.clock.now() });
    this.visible.delete(slot);
  }
}
