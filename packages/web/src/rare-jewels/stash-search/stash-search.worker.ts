import { buildRequest, type JewelPools, type StashSearchRequest } from './build-request';
import pools from './jewel-pools.json';

// The only import of the pool file, so it loads with the worker and never on the main thread (AD-53).
globalThis.addEventListener('message', ({ data }: MessageEvent<StashSearchRequest>) => {
  globalThis.postMessage(buildRequest(pools as unknown as JewelPools, data));
});
