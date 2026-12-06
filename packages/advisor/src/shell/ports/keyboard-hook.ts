/** The keys the tap edge reads. Every other key is `other`. */
export type HookKey = 'ctrl-left' | 'ctrl-right' | 'a' | 'other';

export interface KeyEvent {
  readonly type: 'down' | 'up';
  readonly key: HookKey;
}

/** A passive global keyboard hook: it sees every key and consumes none (AD-34). */
export interface KeyboardHookPort {
  start(listener: (event: KeyEvent) => void): void;
  stop(): void;
}
