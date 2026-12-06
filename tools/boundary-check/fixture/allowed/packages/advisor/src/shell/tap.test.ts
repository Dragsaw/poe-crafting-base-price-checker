// An advisor test reaches only pure modules and fakes, never a native package.
import type { AdvisorDomainShape } from '../domain/index';

export type ProbeShape = AdvisorDomainShape;
