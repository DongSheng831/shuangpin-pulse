import { ABC_SCHEME } from './data/abc';
import { MS_SCHEME } from './data/ms';
import { SOGOU_SCHEME } from './data/sogou';
import { XIAOHE_SCHEME } from './data/xiaohe';
import { ZRM_SCHEME } from './data/zrm';
import { getSchemeSlug, resolveSchemeParam, SCHEME_ORDER, SCHEME_SLUGS } from './meta';
import type { BuiltInSchemeId, ShuangpinScheme } from './types';

export { getSchemeSlug, resolveSchemeParam, SCHEME_ORDER, SCHEME_SLUGS };

export const SCHEME_REGISTRY: Record<BuiltInSchemeId, ShuangpinScheme> = {
  zrm: ZRM_SCHEME,
  xiaohe: XIAOHE_SCHEME,
  ms: MS_SCHEME,
  sogou: SOGOU_SCHEME,
  abc: ABC_SCHEME
};

export function getScheme(id: string | null | undefined): ShuangpinScheme {
  if (id && id in SCHEME_REGISTRY) {
    return SCHEME_REGISTRY[id as BuiltInSchemeId];
  }
  return SCHEME_REGISTRY.zrm;
}

export function listSchemes(): ShuangpinScheme[] {
  return SCHEME_ORDER.map((id) => SCHEME_REGISTRY[id]);
}
