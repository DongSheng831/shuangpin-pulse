import { pinyin } from 'pinyin-pro';
import type { ShuangpinScheme } from '../schemes/types';
import { resolvePolyphoneContextOverrides } from './polyphoneContext';
import { normalizePinyin, splitSyllable } from './syllable';

export interface EncodedSyllable {
  code: string;
  initial: string;
  final: string;
  full: string;
}

export interface ValidReading {
  code: string;
  tonePy: string;
  plainPy: string;
  initial: string;
  final: string;
}

export interface HanToken {
  char: string;
  isHan: true;
  pinyin: string;
  tonePinyin: string;
  initial: string;
  final: string;
  code: string;
  validReadings: ValidReading[];
  contextLocked?: boolean;
  contextPhrase?: string;
}

export interface PunctToken {
  char: string;
  isHan: false;
}

export type TypingToken = HanToken | PunctToken;

const VALID_CODE_RE = /^[a-z][a-z;]$/;

export function encodeSyllable(
  rawPinyin: string,
  scheme: ShuangpinScheme
): EncodedSyllable | null {
  const parsed = splitSyllable(rawPinyin);
  if (!parsed) return null;

  const { initial, final, full } = parsed;

  if (!initial) {
    let code = '';
    if (scheme.zeroInitialMode === 'fixed_o') {
      const fKey = scheme.finals[full];
      if (!fKey) return null;
      code = 'o' + fKey;
    } else {
      if (full.length === 1) {
        code = full + full;
      } else if (full.length === 2) {
        code = full;
      } else {
        const fKey = scheme.finals[full];
        if (!fKey) return null;
        code = full[0] + fKey;
      }
    }
    if (!VALID_CODE_RE.test(code)) return null;
    if (!scheme.usesSemicolon && code.includes(';')) return null;
    return { code, initial: '', final, full };
  }

  const iKey = scheme.initials[initial];
  const fKey = scheme.finals[final];
  if (!iKey || !fKey) return null;

  const code = iKey + fKey;
  if (!VALID_CODE_RE.test(code)) return null;
  if (!scheme.usesSemicolon && code.includes(';')) return null;

  return { code, initial, final, full };
}

export function getAllValidReadings(
  char: string,
  primaryTonePy: string,
  primaryPlainPy: string,
  scheme: ShuangpinScheme
): ValidReading[] {
  const readingsMap = new Map<string, ValidReading>();

  const addReading = (toneStr: string, plainStr: string) => {
    const cleanPlain = normalizePinyin(plainStr);
    const encoded = encodeSyllable(cleanPlain, scheme);
    if (encoded && !readingsMap.has(encoded.code)) {
      readingsMap.set(encoded.code, {
        code: encoded.code,
        tonePy: String(toneStr || cleanPlain).trim(),
        plainPy: encoded.full,
        initial: encoded.initial,
        final: encoded.final
      });
    }
  };

  addReading(primaryTonePy, primaryPlainPy);

  try {
    const rawTones = pinyin(char, { multiple: true, type: 'array' });
    const rawPlains = pinyin(char, { multiple: true, toneType: 'none', type: 'array' });
    const allTones = Array.isArray(rawTones) ? rawTones : String(rawTones || '').split(/\s+/);
    const allPlains = Array.isArray(rawPlains) ? rawPlains : String(rawPlains || '').split(/\s+/);
    for (let i = 0; i < allPlains.length; i++) {
      if (allPlains[i]) {
        addReading(allTones[i] || allPlains[i], allPlains[i]);
      }
    }
  } catch {
    // Ignore pinyin-pro fallback error on rare characters
  }

  return Array.from(readingsMap.values());
}

export function parseTextToTokens(
  text: string,
  scheme: ShuangpinScheme
): TypingToken[] {
  const safeText = String(text || '').replace(/[\uFFFD\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  let plainArr: string[] = [];
  let toneArr: string[] = [];

  try {
    const resPlain = pinyin(safeText, { toneType: 'none', type: 'array' });
    const resTone = pinyin(safeText, { type: 'array' });
    plainArr = Array.isArray(resPlain) ? resPlain : [];
    toneArr = Array.isArray(resTone) ? resTone : [];
  } catch {
    plainArr = [];
    toneArr = [];
  }

  const contextOverrides = resolvePolyphoneContextOverrides(safeText);
  const result: TypingToken[] = [];
  for (let i = 0; i < safeText.length; i++) {
    const ch = safeText[i];
    if (/[\u4e00-\u9fa5]/.test(ch)) {
      const override = contextOverrides.get(i);
      let py = override ? normalizePinyin(override.plain) : normalizePinyin(plainArr[i] || '');
      let tonePy = override ? override.tone : toneArr[i] || py;
      if (!py) {
        try {
          py = normalizePinyin(pinyin(ch, { toneType: 'none' }));
          tonePy = pinyin(ch);
        } catch {
          py = '';
        }
      }
      const encoded = encodeSyllable(py, scheme);
      if (encoded) {
        result.push({
          char: ch,
          isHan: true,
          pinyin: encoded.full,
          tonePinyin: tonePy,
          initial: encoded.initial,
          final: encoded.final,
          code: encoded.code,
          validReadings: getAllValidReadings(ch, tonePy, py, scheme),
          contextLocked: Boolean(override),
          contextPhrase: override?.phrase
        });
        continue;
      }
    }
    result.push({ char: ch, isHan: false });
  }

  return result;
}
