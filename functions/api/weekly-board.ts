import type { EnvMap } from '../../api/_rateLimit';
import { handleWeeklyBoardRequest } from '../../api/weekly-board';

interface CfPagesContext {
  request: Request;
  env?: EnvMap;
  waitUntil?: (promise: Promise<unknown>) => void;
}

function getEdgeDefaultCache(): Cache | null {
  try {
    const g = globalThis as unknown as {
      caches?: { default?: Cache };
    };
    return g.caches?.default ?? null;
  } catch {
    return null;
  }
}

export async function onRequestGet(context: CfPagesContext): Promise<Response> {
  const edgeCache = getEdgeDefaultCache();
  let cacheKey: Request | null = null;

  if (edgeCache) {
    try {
      const reqUrl = new URL(context.request.url);
      const normalizedUrl = new URL(
        `${reqUrl.origin}${reqUrl.pathname}`
      );
      const scheme = reqUrl.searchParams.get('scheme');
      const week = reqUrl.searchParams.get('week');
      if (scheme) normalizedUrl.searchParams.set('scheme', scheme);
      if (week) normalizedUrl.searchParams.set('week', week);
      cacheKey = new Request(normalizedUrl.toString(), { method: 'GET' });
      const hit = await edgeCache.match(cacheKey);
      if (hit) {
        return hit;
      }
    } catch {
      cacheKey = null;
    }
  }

  const response = await handleWeeklyBoardRequest(context.request, context.env);

  if (
    edgeCache &&
    cacheKey &&
    response.status === 200 &&
    (response.headers.get('cache-control') || '').includes('public')
  ) {
    const putPromise = edgeCache.put(cacheKey, response.clone()).catch(() => {});
    if (typeof context.waitUntil === 'function') {
      context.waitUntil(putPromise);
    } else {
      await putPromise;
    }
  }

  return response;
}
