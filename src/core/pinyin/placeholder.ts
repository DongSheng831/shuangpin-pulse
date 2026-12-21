import type { TypingToken } from './encoder';

export function createPlaceholderTokens(text: string): TypingToken[] {
  const safeText = String(text || '').replace(
    /[\uFFFD\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,
    ''
  );
  const result: TypingToken[] = [];
  for (let i = 0; i < safeText.length; i++) {
    const ch = safeText[i];
    if (/[\u4e00-\u9fa5]/.test(ch)) {
      result.push({
        char: ch,
        isHan: true,
        pinyin: '',
        tonePinyin: '',
        initial: '',
        final: '',
        code: '',
        validReadings: []
      });
    } else {
      result.push({ char: ch, isHan: false });
    }
  }
  return result;
}
