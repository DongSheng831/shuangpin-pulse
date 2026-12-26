import { encodeZeroInitial } from '../schemes/customSchemes';
import type { ShuangpinScheme } from '../schemes/types';
import { splitSyllable } from './syllable';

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

const VALID_CODE_26_RE = /^[a-z]{2}$/;
const VALID_CODE_27_RE = /^[a-z;]{2}$/;

function isValidEncodedCode(code: string, usesSemicolon: boolean): boolean {
  if (!usesSemicolon) return VALID_CODE_26_RE.test(code);
  return VALID_CODE_27_RE.test(code);
}

export function encodeSyllable(
  rawPinyin: string,
  scheme: ShuangpinScheme
): EncodedSyllable | null {
  const parsed = splitSyllable(rawPinyin);
  if (!parsed) return null;

  const { initial, final, full } = parsed;

  if (!initial) {
    let code = '';
    if (scheme.customZeroInitial) {
      code = encodeZeroInitial(full, {
        finals: scheme.finals,
        zeroInitial: scheme.customZeroInitial
      });
    } else if (scheme.zeroInitialMode === 'fixed_o') {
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
    if (!isValidEncodedCode(code, scheme.usesSemicolon)) return null;
    return { code, initial: '', final, full };
  }

  const iKey = scheme.initials[initial];
  const fKey = scheme.finals[final];
  if (!iKey || !fKey) return null;

  const code = iKey + fKey;
  if (!isValidEncodedCode(code, scheme.usesSemicolon)) return null;

  return { code, initial, final, full };
}
