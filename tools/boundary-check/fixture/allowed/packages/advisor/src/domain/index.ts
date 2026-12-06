import type { ContractsShape } from '../../../contracts/src/index';
import type { CoreShape } from '../../../core/src/index';

export type AdvisorDomainShape = { readonly contracts: ContractsShape; readonly core: CoreShape };
