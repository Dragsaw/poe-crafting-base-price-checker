import type { BrowserWindow } from 'electron';
import type { IKoffiLib } from 'koffi';
import type { Stats } from 'node:fs';

import type { ContractsShape } from '../../../contracts/src/index';
import type { AdvisorDomainShape } from '../domain/index';

export type AdvisorShellShape = {
  readonly window: BrowserWindow;
  readonly lib: IKoffiLib;
  readonly stats: Stats;
  readonly contracts: ContractsShape;
  readonly domain: AdvisorDomainShape;
};
