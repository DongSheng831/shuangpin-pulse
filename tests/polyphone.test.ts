import { describe, expect, it } from 'vitest';
import { parseTextToTokens } from '../src/core/pinyin/encoder';
import { getScheme, listSchemes } from '../src/core/schemes/registry';

describe('Polyphone Tolerance & Context Pinyin Parsing', () => {
  it('resolves contextual primary reading while keeping all valid readings across all schemes', () => {
    for (const scheme of listSchemes()) {
      const bankTokens = parseTextToTokens('银行', scheme);
      expect(bankTokens).toHaveLength(2);
      const bankHang = bankTokens[1];
      expect(bankHang.isHan).toBe(true);
      if (bankHang.isHan) {
        expect(bankHang.pinyin).toBe('hang');
        const codes = bankHang.validReadings.map((r) => r.code);
        expect(codes).toContain(scheme.initials.h + scheme.finals.ang);
        expect(codes).toContain(scheme.initials.x + scheme.finals.ing);
      }

      const walkTokens = parseTextToTokens('行走', scheme);
      const walkXing = walkTokens[0];
      expect(walkXing.isHan).toBe(true);
      if (walkXing.isHan) {
        expect(walkXing.pinyin).toBe('xing');
        const codes = walkXing.validReadings.map((r) => r.code);
        expect(codes).toContain(scheme.initials.x + scheme.finals.ing);
        expect(codes).toContain(scheme.initials.h + scheme.finals.ang);
      }
    }
  });

  it('supports common polyphones 长/重/乐/得/着 in natural contexts', () => {
    const zrm = getScheme('zrm');
    const ms = getScheme('ms');

    const changTokens = parseTextToTokens('成长', zrm);
    const chang = changTokens[1];
    expect(chang.isHan).toBe(true);
    if (chang.isHan) {
      const codes = chang.validReadings.map((r) => r.code);
      expect(codes).toContain('vh'); // zhang -> vh
      expect(codes).toContain('ih'); // chang -> ih
    }

    const zhongTokens = parseTextToTokens('重复', ms);
    const chong = zhongTokens[0];
    expect(chong.isHan).toBe(true);
    if (chong.isHan) {
      const codes = chong.validReadings.map((r) => r.code);
      expect(codes).toContain('is'); // chong -> is
      expect(codes).toContain('vs'); // zhong -> vs
    }

    const yueTokens = parseTextToTokens('音乐快乐', zrm);
    const yue = yueTokens[1];
    expect(yue.isHan).toBe(true);
    if (yue.isHan) {
      const codes = yue.validReadings.map((r) => r.code);
      expect(codes).toContain('yt'); // yue -> yt
      expect(codes).toContain('le'); // le -> le
    }
  });
});
