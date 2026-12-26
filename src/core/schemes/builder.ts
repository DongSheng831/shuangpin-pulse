import { getKeyboardRows } from './keyboardLayout';
import type { KeyLabelInfo, SchemeId, ShuangpinScheme } from './types';

export const COMMON_SINGLE_INITIALS: Record<string, string> = {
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

export function buildKeyLabels(
  schemeId: SchemeId,
  usesSemicolon: boolean,
  initials: Record<string, string>,
  finals: Record<string, string>,
  isCustom = false
): Record<string, KeyLabelInfo> {
  const keys = getKeyboardRows(usesSemicolon).flat();
  const labels: Record<string, KeyLabelInfo> = {};

  for (const k of keys) {
    const shList: string[] = [];
    for (const sh of ['zh', 'ch', 'sh']) {
      if (initials[sh] === k) shList.push(sh);
    }
    if (isCustom) {
      for (const [initKey, mappedKey] of Object.entries(initials)) {
        if (
          initKey !== 'zh' &&
          initKey !== 'ch' &&
          initKey !== 'sh' &&
          mappedKey === k &&
          initKey !== k
        ) {
          shList.push(initKey);
        }
      }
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

export function createScheme(
  config: Omit<ShuangpinScheme, 'keyLabels'>
): ShuangpinScheme {
  return {
    ...config,
    keyLabels: buildKeyLabels(
      config.id,
      config.usesSemicolon,
      config.initials,
      config.finals,
      Boolean(config.isCustom)
    )
  };
}
