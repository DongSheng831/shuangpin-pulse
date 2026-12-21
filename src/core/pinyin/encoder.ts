import { pinyin } from 'pinyin-pro';
import type { ShuangpinScheme } from '../schemes/types';
import {
  encodeSyllable,
  type EncodedSyllable,
  type HanToken,
  type PunctToken,
  type TypingToken,
  type ValidReading
} from './coreEncoder';
import { resolvePolyphoneContextOverrides } from './polyphoneContext';
import { normalizePinyin } from './syllable';

export {
  encodeSyllable,
  type EncodedSyllable,
  type HanToken,
  type PunctToken,
  type TypingToken,
  type ValidReading
};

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
