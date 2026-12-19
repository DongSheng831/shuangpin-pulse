import { getKeyboardRows } from './keyboardLayout';
import type { KeyLabelInfo, SchemeId, ShuangpinScheme } from './types';

const COMMON_SINGLE_INITIALS: Record<string, string> = {
  b: 'b',
  p: 'p',
  m: 'm',
  f: 'f',
  d: 'd',
  t: 't',
  n: 'n',
  l: 'l',
  g: 'g',
  k: 'k',
  h: 'h',
  j: 'j',
  q: 'q',
  x: 'x',
  r: 'r',
  z: 'z',
  c: 'c',
  s: 's',
  y: 'y',
  w: 'w'
};

const FINAL_DISPLAY_ORDER = [
  'a', 'o', 'e', 'i', 'u', 'v',
  'ai', 'ei', 'ui', 'ao', 'ou', 'iu',
  'ie', 've', 'ue', 'er',
  'an', 'en', 'in', 'un',
  'ang', 'eng', 'ing', 'ong',
  'ia', 'iao', 'ian', 'iang', 'iong',
  'ua', 'uo', 'uai', 'uan', 'uang'
];

function formatFinalLabel(finalKey: string, schemeId: SchemeId): string {
  if (finalKey === 'v') return 'ü';
  if (finalKey === 've') return schemeId === 'ms' ? 'üe(v)' : 'üe';
  if (finalKey === 'ue') return 'üe';
  return finalKey;
}

function buildKeyLabels(
  schemeId: SchemeId,
  usesSemicolon: boolean,
  initials: Record<string, string>,
  finals: Record<string, string>
): Record<string, KeyLabelInfo> {
  const keys = getKeyboardRows(usesSemicolon).flat();
  const labels: Record<string, KeyLabelInfo> = {};

  for (const k of keys) {
    const shList: string[] = [];
    for (const sh of ['zh', 'ch', 'sh']) {
      if (initials[sh] === k) shList.push(sh);
    }

    const subTokens: string[] = [];
    const seen = new Set<string>();
    for (const f of FINAL_DISPLAY_ORDER) {
      if (finals[f] === k) {
        const display = formatFinalLabel(f, schemeId);
        // Avoid duplicating üe when both ue and ve share the same key (e.g., zrm/xiaohe/sogou/abc)
        if (!seen.has(display)) {
          seen.add(display);
          subTokens.push(display);
        }
      }
    }

    labels[k] = {
      sh: shList.join(' '),
      sub: subTokens.join(' ')
    };
  }

  return labels;
}

function createScheme(
  config: Omit<ShuangpinScheme, 'keyLabels'>
): ShuangpinScheme {
  return {
    ...config,
    keyLabels: buildKeyLabels(
      config.id,
      config.usesSemicolon,
      config.initials,
      config.finals
    )
  };
}

export const SCHEME_REGISTRY: Record<SchemeId, ShuangpinScheme> = {
  zrm: createScheme({
    id: 'zrm',
    name: '自然码',
    shortName: '自然码',
    englishName: 'ZRM',
    usesSemicolon: false,
    zeroInitialMode: 'double_or_first_final',
    summaryRule: '自然码声母：V = zh · I = ch · U = sh · 零声母双写/首尾键',
    previewBadges: ['zh→V ch→I sh→U', '零声母：双写/首尾', '26键'],
    initials: { ...COMMON_SINGLE_INITIALS, zh: 'v', ch: 'i', sh: 'u' },
    finals: {
      a: 'a', o: 'o', e: 'e', i: 'i', u: 'u', v: 'v',
      ai: 'l', ei: 'z', ui: 'v', ao: 'k', ou: 'b', iu: 'q',
      ie: 'x', ue: 't', ve: 't', er: 'r',
      an: 'j', en: 'f', in: 'n', un: 'p',
      ang: 'h', eng: 'g', ing: 'y', ong: 's',
      ia: 'w', iao: 'c', ian: 'm', iang: 'd', iong: 's',
      ua: 'w', uo: 'o', uai: 'y', uan: 'r', uang: 'd'
    }
  }),

  xiaohe: createScheme({
    id: 'xiaohe',
    name: '小鹤双拼',
    shortName: '小鹤',
    englishName: 'XIAOHE',
    usesSemicolon: false,
    zeroInitialMode: 'double_or_first_final',
    summaryRule: '小鹤声母：V = zh · I = ch · U = sh · 零声母双写/首尾键',
    previewBadges: ['zh→V ch→I sh→U', '零声母：双写/首尾', '26键'],
    initials: { ...COMMON_SINGLE_INITIALS, zh: 'v', ch: 'i', sh: 'u' },
    finals: {
      a: 'a', o: 'o', e: 'e', i: 'i', u: 'u', v: 'v',
      iu: 'q', ei: 'w', uan: 'r', ue: 't', ve: 't', un: 'y',
      uo: 'o', ie: 'p', ong: 's', iong: 's', ai: 'd', en: 'f',
      eng: 'g', ang: 'h', an: 'j', uai: 'k', ing: 'k', uang: 'l',
      iang: 'l', ou: 'z', ia: 'x', ua: 'x', ao: 'c', ui: 'v',
      in: 'b', iao: 'n', ian: 'm', er: 'r'
    }
  }),

  ms: createScheme({
    id: 'ms',
    name: '微软双拼',
    shortName: '微软',
    englishName: 'MSPY',
    usesSemicolon: true,
    zeroInitialMode: 'fixed_o',
    summaryRule: '微软双拼：V = zh · I = ch · U = sh · ing 在 ; 键 · 零声母加 O',
    previewBadges: ['zh→V ch→I sh→U', '零声母：O+韵母', '27键(含;)'],
    initials: { ...COMMON_SINGLE_INITIALS, zh: 'v', ch: 'i', sh: 'u' },
    finals: {
      a: 'a', o: 'o', e: 'e', i: 'i', u: 'u', v: 'y',
      iu: 'q', ia: 'w', ua: 'w', uan: 'r', er: 'r', ue: 't',
      ve: 'v', uai: 'y', uo: 'o', un: 'p', ong: 's', iong: 's',
      uang: 'd', iang: 'd', en: 'f', eng: 'g', ang: 'h', an: 'j',
      ao: 'k', ai: 'l', ing: ';', ei: 'z', ie: 'x', iao: 'c',
      ui: 'v', ou: 'b', in: 'n', ian: 'm'
    }
  }),

  sogou: createScheme({
    id: 'sogou',
    name: '搜狗双拼',
    shortName: '搜狗',
    englishName: 'SOGOU',
    usesSemicolon: true,
    zeroInitialMode: 'fixed_o',
    summaryRule: '搜狗双拼：V = zh · I = ch · U = sh · ing 在 ; 键 · 零声母加 O',
    previewBadges: ['zh→V ch→I sh→U', '零声母：O+韵母', '27键(含;)'],
    initials: { ...COMMON_SINGLE_INITIALS, zh: 'v', ch: 'i', sh: 'u' },
    finals: {
      a: 'a', o: 'o', e: 'e', i: 'i', u: 'u', v: 'v',
      iu: 'q', ia: 'w', ua: 'w', uan: 'r', er: 'r', ue: 't',
      ve: 't', uai: 'y', uo: 'o', un: 'p', ong: 's', iong: 's',
      uang: 'd', iang: 'd', en: 'f', eng: 'g', ang: 'h', an: 'j',
      ao: 'k', ai: 'l', ing: ';', ei: 'z', ie: 'x', iao: 'c',
      ui: 'v', ou: 'b', in: 'n', ian: 'm'
    }
  }),

  abc: createScheme({
    id: 'abc',
    name: '智能 ABC',
    shortName: '智能ABC',
    englishName: 'ABC',
    usesSemicolon: false,
    zeroInitialMode: 'fixed_o',
    summaryRule: '智能 ABC：A = zh · E = ch · V = sh · 零声母加 O',
    previewBadges: ['zh→A ch→E sh→V', '零声母：O+韵母', '26键'],
    initials: { ...COMMON_SINGLE_INITIALS, zh: 'a', ch: 'e', sh: 'v' },
    finals: {
      a: 'a', o: 'o', e: 'e', i: 'i', u: 'u', v: 'v',
      ei: 'q', ian: 'w', iu: 'r', er: 'r', iang: 't', uang: 't',
      ing: 'y', uo: 'o', uan: 'p', ong: 's', iong: 's', ia: 'd',
      ua: 'd', en: 'f', eng: 'g', ang: 'h', an: 'j', ao: 'k',
      ai: 'l', iao: 'z', ie: 'x', in: 'c', uai: 'c', ou: 'b',
      un: 'n', ui: 'm', ue: 'm', ve: 'm'
    }
  })
};

export const SCHEME_ORDER: SchemeId[] = ['zrm', 'xiaohe', 'ms', 'sogou', 'abc'];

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

export function getScheme(id: string | null | undefined): ShuangpinScheme {
  if (id && id in SCHEME_REGISTRY) {
    return SCHEME_REGISTRY[id as SchemeId];
  }
  return SCHEME_REGISTRY.zrm;
}

export function listSchemes(): ShuangpinScheme[] {
  return SCHEME_ORDER.map((id) => SCHEME_REGISTRY[id]);
}
