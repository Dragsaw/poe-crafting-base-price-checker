import type { RareJewelType } from '@poe/contracts';
import type { StashSearch, StashSearches, StashSearchTriple, WorthTriple } from '@poe/core';
import { act } from 'react';
import { vi } from 'vitest';

import { find } from '../../mode/test-support';
import type { BuildKind, BuildRequest, ResultByKind } from './build-request';
import type { TriplesByType } from './build-queue';

/** A worker that answers only when a test says so. */
export class FakeWorker extends EventTarget {
  static readonly all: FakeWorker[] = [];
  private answered = 0;
  readonly requests: BuildRequest[] = [];
  isTerminated = false;

  constructor(readonly url: URL) {
    super();
    FakeWorker.all.push(this);
  }

  postMessage(request: BuildRequest): void {
    this.requests.push(structuredClone(request));
  }

  terminate(): void {
    this.isTerminated = true;
  }

  get last(): BuildRequest {
    const last = this.requests.at(-1);
    if (last === undefined) {
      throw new Error('no request');
    }
    return last;
  }

  /** Each request as `Ruby 1`. */
  get log(): string[] {
    return this.requests.map(({ jewelType, threshold }) => `${jewelType} ${String(threshold)}`);
  }

  answer(result: ResultByKind[BuildKind]): void {
    if (this.answered === this.requests.length) {
      throw new Error('no open request');
    }
    this.answered += 1;
    act(() => {
      this.dispatchEvent(new MessageEvent('message', { data: structuredClone(result) }));
    });
  }

  fail(): void {
    act(() => {
      this.dispatchEvent(new Event('error'));
    });
  }

  /** Answers the requests until none is open. */
  answerAll(resultOf: (request: BuildRequest) => ResultByKind[BuildKind]): void {
    while (this.answered < this.requests.length) {
      this.answer(resultOf(this.last));
    }
  }
}

export function stubWorker(): void {
  FakeWorker.all.length = 0;
  vi.stubGlobal('Worker', FakeWorker);
}

/** The live worker of the strip, or that of the Craft tab. */
export function worker(kind: BuildKind = 'searches'): FakeWorker {
  const live = FakeWorker.all.filter(({ isTerminated, requests }) => !isTerminated && requests[0]?.kind === kind);
  const [only] = live;
  if (only === undefined || live.length > 1) {
    throw new Error(`${String(live.length)} live workers for ${kind}`);
  }
  return only;
}

/** Replaces the clipboard, which jsdom does not have. */
export function stubClipboard(writeText: ((text: string) => Promise<void>) | undefined): void {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: writeText === undefined ? undefined : { writeText } });
}

const priced = (prices: readonly number[]): WorthTriple[] => prices.map((priceDivine, index) => ({ entryKey: String(index), statIds: [], priceDivine }));

/** `found` and `leftOut` are prices, highest first. */
export function ready(text: string, over: { readonly found?: readonly number[]; readonly leftOut?: readonly number[]; readonly markedKinds?: number; readonly worthKinds?: number } = {}): Extract<StashSearch, { state: 'ready' }> {
  const { found = [20, 12], leftOut = [], markedKinds = 50, worthKinds = 10 } = over;
  return { state: 'ready', text, found: priced(found), leftOut: priced(leftOut), markedKinds, worthKinds };
}

/** A text of its own for each search, type and threshold. */
export const plainAnswer = ({ jewelType, threshold }: BuildRequest): StashSearches => ({
  jackpot: ready(`${jewelType} jackpot`),
  good: ready(`${jewelType} good ${String(threshold)}`),
  unpricedCount: 0,
});

const one = (jewelType: RareJewelType): readonly StashSearchTriple[] => [{ entryKey: jewelType, statIds: [] }];
export const SOME_TRIPLES: TriplesByType = { Ruby: one('Ruby'), Emerald: one('Emerald'), Sapphire: one('Sapphire') };

export function button(name: 'jackpot' | 'good', jewelType: RareJewelType): HTMLButtonElement {
  const found = find(`[data-stash-button="${name}-${jewelType}"]`);
  if (found === undefined) {
    throw new Error(`no ${name} button for ${jewelType}`);
  }
  return found as HTMLButtonElement;
}

/** Clicks, and lets the promise of the clipboard settle. */
export async function press(target: HTMLElement): Promise<void> {
  await act(async () => {
    target.click();
    await Promise.resolve();
  });
}

export const coverage = (): string | undefined => find('[data-stash-coverage] [data-active]')?.textContent;
export const refusedField = (): HTMLTextAreaElement | undefined => find('[data-stash-refused] textarea') as HTMLTextAreaElement | undefined;
