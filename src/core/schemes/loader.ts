import { ZRM_SCHEME } from './data/zrm';
import { getCustomSchemeRuntimeById } from './customSchemes';
import { isCustomSchemeId, SCHEME_ORDER } from './meta';
import type { SchemeId, ShuangpinScheme } from './types';

export { ZRM_SCHEME };

const loadedSchemes: Partial<Record<SchemeId, ShuangpinScheme>> = {
  zrm: ZRM_SCHEME
};

const loadingPromises: Partial<Record<SchemeId, Promise<ShuangpinScheme>>> = {};

export function getCachedScheme(id: SchemeId): ShuangpinScheme | null {
  if (isCustomSchemeId(id)) {
    return getCustomSchemeRuntimeById(id);
  }
  return loadedSchemes[id] ?? null;
}

export async function loadSchemeById(id: SchemeId): Promise<ShuangpinScheme> {
  if (isCustomSchemeId(id)) {
    return getCustomSchemeRuntimeById(id) ?? ZRM_SCHEME;
  }

  const cached = loadedSchemes[id];
  if (cached) return cached;

  const inflight = loadingPromises[id];
  if (inflight) return inflight;

  const promise = (async () => {
    let scheme: ShuangpinScheme;
    switch (id) {
      case 'xiaohe': {
        const mod = await import('./data/xiaohe');
        scheme = mod.XIAOHE_SCHEME;
        break;
      }
      case 'ms': {
        const mod = await import('./data/ms');
        scheme = mod.MS_SCHEME;
        break;
      }
      case 'sogou': {
        const mod = await import('./data/sogou');
        scheme = mod.SOGOU_SCHEME;
        break;
      }
      case 'abc': {
        const mod = await import('./data/abc');
        scheme = mod.ABC_SCHEME;
        break;
      }
      case 'zrm':
      default:
        scheme = ZRM_SCHEME;
        break;
    }
    loadedSchemes[id] = scheme;
    delete loadingPromises[id];
    return scheme;
  })();

  loadingPromises[id] = promise;
  return promise;
}

export function preloadOtherSchemes(excludeId?: SchemeId): void {
  for (const id of SCHEME_ORDER) {
    if (id !== excludeId && !loadedSchemes[id]) {
      void loadSchemeById(id);
    }
  }
}
