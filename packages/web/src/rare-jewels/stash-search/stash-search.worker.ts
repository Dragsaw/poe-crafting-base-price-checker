import { buildRequest, type JewelPools, type BuildRequest } from './build-request';
import pools from './jewel-pools.json';

// The only import of the pool file, so it loads with the worker and never on the main thread (AD-53).
globalThis.addEventListener('message', ({ data }: MessageEvent<BuildRequest>) => {
  globalThis.postMessage(buildRequest(pools as unknown as JewelPools, data));
});
