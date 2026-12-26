import type { BuiltInSchemeId, CustomSchemeId } from './types';

export interface SchemeMeta {
  id: BuiltInSchemeId;
  name: string;
  shortName: string;
  englishName: string;
  usesSemicolon: boolean;
  tagline: string;
  previewBadges: string[];
}

export const SCHEME_META_REGISTRY: Record<BuiltInSchemeId, SchemeMeta> = {
  zrm: {
    id: 'zrm',
    name: '自然码',
    shortName: '自然码',
    englishName: 'ZRM',
    usesSemicolon: false,
    tagline: '经典 26 键方案，翘舌 V/I/U，零声母双写直觉顺手',
    previewBadges: ['zh→V ch→I sh→U', '零声母：双写/首尾', '26键']
  },
  xiaohe: {
    id: 'xiaohe',
    name: '小鹤双拼',
    shortName: '小鹤',
    englishName: 'XIAOHE',
    usesSemicolon: false,
    tagline: '高人气 26 键方案，高频韵母居中，左右手击键均衡',
    previewBadges: ['zh→V ch→I sh→U', '零声母：双写/首尾', '26键']
  },
  ms: {
    id: 'ms',
    name: '微软双拼',
    shortName: '微软',
    englishName: 'MSPY',
    usesSemicolon: true,
    tagline: 'Windows / macOS 原生内置，27 键布局免装第三方输入法',
    previewBadges: ['zh→V ch→I sh→U', '零声母：O+韵母', '27键(含;)']
  },
  sogou: {
    id: 'sogou',
    name: '搜狗双拼',
    shortName: '搜狗',
    englishName: 'SOGOU',
    usesSemicolon: true,
    tagline: '主流桌面词库生态广泛，27 键布局、零声母统一 O 引导',
    previewBadges: ['zh→V ch→I sh→U', '零声母：O+韵母', '27键(含;)']
  },
  abc: {
    id: 'abc',
    name: '智能 ABC',
    shortName: '智能ABC',
    englishName: 'ABC',
    usesSemicolon: false,
    tagline: '传统 26 键老牌方案，翘舌声母采用独特 A/E/V 映射',
    previewBadges: ['zh→A ch→E sh→V', '零声母：O+韵母', '26键']
  }
};

export const SCHEME_ORDER: BuiltInSchemeId[] = ['zrm', 'xiaohe', 'ms', 'sogou', 'abc'];

export const SCHEME_META_LIST: SchemeMeta[] = SCHEME_ORDER.map(
  (id) => SCHEME_META_REGISTRY[id]
);

export function isBuiltInSchemeId(
  id: string | null | undefined
): id is BuiltInSchemeId {
  return Boolean(id && id in SCHEME_META_REGISTRY);
}

export function isCustomSchemeId(
  id: string | null | undefined
): id is CustomSchemeId {
  return typeof id === 'string' && id.startsWith('custom_');
}

export function getSchemeMeta(id: string | null | undefined): SchemeMeta {
  if (isBuiltInSchemeId(id)) {
    return SCHEME_META_REGISTRY[id];
  }
  return SCHEME_META_REGISTRY.zrm;
}

export const SCHEME_SLUGS: Record<BuiltInSchemeId, string> = {
  zrm: 'ziranma',
  xiaohe: 'xiaohe',
  ms: 'microsoft',
  sogou: 'sogou',
  abc: 'abc'
};

const SCHEME_ALIAS_MAP: Record<string, BuiltInSchemeId> = {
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

export function getSchemeSlug(id: string): string {
  if (isBuiltInSchemeId(id)) {
    return SCHEME_SLUGS[id];
  }
  return SCHEME_SLUGS.zrm;
}

export function resolveSchemeParam(
  raw: string | null | undefined
): BuiltInSchemeId | null {
  if (!raw) return null;
  const normalized = raw.trim().toLowerCase();
  return SCHEME_ALIAS_MAP[normalized] ?? null;
}
