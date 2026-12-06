// Carries the edges `no-advisor-to-sync-or-web`, `only-main-to-copy-key`,
// `only-copy-key-and-hook-to-uiohook` and `no-screen-or-input-package` forbid. The npm specifiers do not
// resolve from this tree, so the rules must match the bare specifier as well as a resolved path.
import type { Shot } from 'screenshot-desktop';
import type { UiohookKey } from 'uiohook-napi';

import type { SyncShape } from '../../../sync/src/index';
import type { CopyKeyShape } from './copy-key';

export type AdvisorShellShape = {
  readonly sync: SyncShape;
  readonly copyKey: CopyKeyShape;
  readonly key: typeof UiohookKey;
  readonly shot: Shot;
};
