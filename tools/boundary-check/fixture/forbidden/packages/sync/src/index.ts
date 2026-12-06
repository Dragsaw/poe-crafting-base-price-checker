// Carries the edges `no-sync-to-web` and `no-package-to-advisor` forbid.
import type { AdvisorDomainShape } from '../../advisor/src/domain/index';
import type { WebShape } from '../../web/src/index';

export type SyncShape = { readonly web: WebShape; readonly advisor: AdvisorDomainShape };
