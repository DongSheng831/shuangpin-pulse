export const MOBILE_INPUT_SENTINEL = '\u200B';
export const MAX_BURST_KEYS_PER_INPUT = 8;

export function isPasteOrDropInputType(inputType: string): boolean {
  return inputType === 'insertFromPaste' || inputType === 'insertFromDrop';
}

export const MOBILE_IME_WARNING =
  '请将手机键盘切换至英文 26 键模式以精准诊断双拼编码';

export type MobileInputAction =
  | { kind: 'backspace' }
  | { kind: 'ime_warning' }
  | { kind: 'keys'; keys: string[] }
  | { kind: 'noop' };

export function isMobileOrTouchInputEnv(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.innerWidth <= 768) return true;
  if (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches
  ) {
    return true;
  }
  if (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) {
    return true;
  }
  return false;
}

/**
 * Detects CJK characters, fullwidth Chinese punctuation, accented pinyin,
 * or pinyin syllable separator apostrophes (`'`).
 */
export function hasNonAsciiOrImeMarker(text: string): boolean {
  if (!text) return false;
  const cleaned = text.split(MOBILE_INPUT_SENTINEL).join('');
  if (!cleaned) return false;
  return /[^\x00-\x7F]|'/.test(cleaned);
}

/**
 * Classifies a hidden <input> value update on mobile browsers / WeChat WebView.
 * - Empty value (sentinel deleted) => backspace
 * - Non-ASCII / Chinese IME marker => ime_warning
 * - Valid ASCII letters (and optional `;`) => lowercase key sequence
 */
export function parseMobileInputValue(
  rawValue: string,
  usesSemicolon: boolean
): MobileInputAction {
  if (rawValue.length === 0) {
    return { kind: 'backspace' };
  }

  const cleaned = rawValue.split(MOBILE_INPUT_SENTINEL).join('');
  if (!cleaned) {
    return { kind: 'noop' };
  }

  if (hasNonAsciiOrImeMarker(cleaned)) {
    return { kind: 'ime_warning' };
  }

  const pattern = usesSemicolon ? /[a-zA-Z;]/g : /[a-zA-Z]/g;
  const matches = cleaned.match(pattern);
  if (!matches || matches.length === 0) {
    return { kind: 'noop' };
  }

  return {
    kind: 'keys',
    keys: matches.map((ch) => ch.toLowerCase())
  };
}

/**
 * Classifies compositionend payloads on mobile keyboards.
 * Android Gboard/Samsung may commit single English letters via composition,
 * whereas Chinese IME commits CJK characters or >2 char unchosen pinyin strings.
 */
export function parseMobileCompositionEnd(
  rawData: string,
  usesSemicolon: boolean
): MobileInputAction {
  const cleaned = rawData.split(MOBILE_INPUT_SENTINEL).join('').trim();
  if (!cleaned) {
    return { kind: 'noop' };
  }

  if (hasNonAsciiOrImeMarker(cleaned)) {
    return { kind: 'ime_warning' };
  }

  const validPattern = usesSemicolon ? /^[a-zA-Z;]{1,2}$/ : /^[a-zA-Z]{1,2}$/;
  if (validPattern.test(cleaned)) {
    return {
      kind: 'keys',
      keys: Array.from(cleaned).map((ch) => ch.toLowerCase())
    };
  }

  return { kind: 'ime_warning' };
}
