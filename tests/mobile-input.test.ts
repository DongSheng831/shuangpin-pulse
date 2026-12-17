import { describe, expect, it } from 'vitest';
import {
  hasNonAsciiOrImeMarker,
  MOBILE_INPUT_SENTINEL,
  parseMobileCompositionEnd,
  parseMobileInputValue
} from '../src/core/input/mobileInput';

describe('Mobile Native Keyboard Input Adapter', () => {
  it('detects backspace when zero-width sentinel is deleted', () => {
    expect(parseMobileInputValue('', false)).toEqual({ kind: 'backspace' });
    expect(parseMobileInputValue(MOBILE_INPUT_SENTINEL, false)).toEqual({
      kind: 'noop'
    });
  });

  it('extracts lowercase ASCII letters and semicolon when scheme uses semicolon', () => {
    expect(
      parseMobileInputValue(`${MOBILE_INPUT_SENTINEL}A`, false)
    ).toEqual({
      kind: 'keys',
      keys: ['a']
    });

    expect(
      parseMobileInputValue(`j${MOBILE_INPUT_SENTINEL}u`, false)
    ).toEqual({
      kind: 'keys',
      keys: ['j', 'u']
    });

    expect(
      parseMobileInputValue(`${MOBILE_INPUT_SENTINEL};`, false)
    ).toEqual({
      kind: 'noop'
    });

    expect(
      parseMobileInputValue(`${MOBILE_INPUT_SENTINEL};`, true)
    ).toEqual({
      kind: 'keys',
      keys: [';']
    });
  });

  it('triggers gentle IME warning on Chinese characters, fullwidth punctuation, or pinyin markers', () => {
    expect(hasNonAsciiOrImeMarker('中')).toBe(true);
    expect(hasNonAsciiOrImeMarker("xi'an")).toBe(true);
    expect(hasNonAsciiOrImeMarker('，')).toBe(true);
    expect(hasNonAsciiOrImeMarker(`${MOBILE_INPUT_SENTINEL}abc`)).toBe(false);

    expect(parseMobileInputValue(`${MOBILE_INPUT_SENTINEL}你`, false)).toEqual({
      kind: 'ime_warning'
    });
    expect(parseMobileInputValue(`${MOBILE_INPUT_SENTINEL}xi'an`, false)).toEqual({
      kind: 'ime_warning'
    });
  });

  it('handles mobile compositionend for single English letters vs Chinese IME commits', () => {
    expect(parseMobileCompositionEnd('k', false)).toEqual({
      kind: 'keys',
      keys: ['k']
    });
    expect(parseMobileCompositionEnd(';', true)).toEqual({
      kind: 'keys',
      keys: [';']
    });
    expect(parseMobileCompositionEnd('你好', false)).toEqual({
      kind: 'ime_warning'
    });
    expect(parseMobileCompositionEnd('zhongguo', false)).toEqual({
      kind: 'ime_warning'
    });
  });
});
