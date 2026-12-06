import type { CopyKeyShape } from './copy-key';
import type { AdvisorShellShape } from './index';
import type { HookShape } from './keyboard-hook-uiohook';

export type MainShape = { readonly copyKey: CopyKeyShape; readonly hook: HookShape; readonly shell: AdvisorShellShape };
