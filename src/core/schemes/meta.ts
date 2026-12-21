import type { SchemeId } from './types';

export interface SchemeMeta {
  id: SchemeId;
  name: string;
  shortName: string;
  englishName: string;
  usesSemicolon: boolean;
  previewBadges: string[];
}

export const SCHEME_META_REGISTRY: Record<SchemeId, SchemeMeta> = {
  zrm: {
    id: 'zrm',
    name: '自然码',
    shortName: '自然码',
    englishName: 'ZRM',
    usesSemicolon: false,
    previewBadges: ['zh→V ch→I sh→U', '零声母：双写/首尾', '26键']
  },
  xiaohe: {
    id: 'xiaohe',
    name: '小鹤双拼',
    shortName: '小鹤',
    englishName: 'XIAOHE',
    usesSemicolon: false,
    previewBadges: ['zh→V ch→I sh→U', '零声母：双写/首尾', '26键']
  },
  ms: {
    id: 'ms',
    name: '微软双拼',
    shortName: '微软',
    englishName: 'MSPY',
    usesSemicolon: true,
    previewBadges: ['zh→V ch→I sh→U', '零声母：O+韵母', '27键(含;)']
  },
  sogou: {
    id: 'sogou',
    name: '搜狗双拼',
    shortName: '搜狗',
    englishName: 'SOGOU',
    usesSemicolon: true,
    previewBadges: ['zh→V ch→I sh→U', '零声母：O+韵母', '27键(含;)']
  },
  abc: {
    id: 'abc',
    name: '智能 ABC',
    shortName: '智能ABC',
    englishName: 'ABC',
    usesSemicolon: false,
    previewBadges: ['zh→A ch→E sh→V', '零声母：O+韵母', '26键']
  }
};

export const SCHEME_ORDER: SchemeId[] = ['zrm', 'xiaohe', 'ms', 'sogou', 'abc'];

export const SCHEME_META_LIST: SchemeMeta[] = SCHEME_ORDER.map(
  (id) => SCHEME_META_REGISTRY[id]
);

export function getSchemeMeta(id: string | null | undefined): SchemeMeta {
  if (id && id in SCHEME_META_REGISTRY) {
    return SCHEME_META_REGISTRY[id as SchemeId];
  }
  return SCHEME_META_REGISTRY.zrm;
}

export const SCHEME_SLUGS: Record<SchemeId, string> = {
  zrm: 'ziranma',
  xiaohe: 'xiaohe',
  ms: 'microsoft',
  sogou: 'sogou',
  abc: 'abc'
};

const SCHEME_ALIAS_MAP: Record<string, SchemeId> = {
  zrm: 'zrm',
  ziranma: 'zrm',
  xiaohe: 'xiaohe',
  ms: 'ms',
  microsoft: 'ms',
  mspy: 'ms',
  sogou: 'sogou',
  sougou: 'sogou',
  abc: 'abc'
};

export function getSchemeSlug(id: SchemeId): string {
  return SCHEME_SLUGS[id];
}

export function resolveSchemeParam(raw: string | null | undefined): SchemeId | null {
  if (!raw) return null;
  const normalized = raw.trim().toLowerCase();
  return SCHEME_ALIAS_MAP[normalized] ?? null;
}
