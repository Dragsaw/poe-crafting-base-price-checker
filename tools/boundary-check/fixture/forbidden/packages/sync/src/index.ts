// Carries the edges `no-sync-to-web`, `no-package-to-advisor` and `no-package-to-tools` forbid.
import type { CurateShape } from '../../../tools/jewels-curate/index';
import type { ReExportedShape } from '../../../tools/re-export/index';
import type { AdvisorDomainShape } from '../../advisor/src/domain/index';
import type { WebShape } from '../../web/src/index';

export type SyncShape = { readonly web: WebShape; readonly advisor: AdvisorDomainShape; readonly curate: CurateShape; readonly indirect: ReExportedShape };
