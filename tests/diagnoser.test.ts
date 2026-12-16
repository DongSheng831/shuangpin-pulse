import { describe, expect, it } from 'vitest';
import { diagnoseError } from '../src/core/diagnosis/diagnoser';
import {
  findPhoneticFamily,
  groupCharsByPhoneticFamily
} from '../src/core/diagnosis/phoneticFamilies';
import { parseTextToTokens } from '../src/core/pinyin/encoder';
import { getScheme } from '../src/core/schemes/registry';

describe('7-Dim Diagnoser & Phonetic Families', () => {
  it('prevents false nasal diagnosis when key is shared with non-nasal final (e.g. ZRM y = ing/uai)', () => {
    const zrm = getScheme('zrm');
    const tokens = parseTextToTokens('快乐', zrm);
    const kuai = tokens[0];
    expect(kuai.isHan).toBe(true);
    if (kuai.isHan) {
      expect(kuai.final).toBe('uai');
      expect(kuai.code).toBe('ky');
      // Typing 'kn' on 'kuai' must NOT be misdiagnosed as 'nasal' (in vs ing)
      const diag = diagnoseError(kuai, 'kn', zrm);
      expect(diag.dimension).not.toBe('nasal');
      expect(diag.dimension).toBe('scheme_map');
    }
  });

  it('accurately diagnoses nasal confusion across different schemes (ZRM, Xiaohe, MS)', () => {
    const zrm = getScheme('zrm');
    const xiaohe = getScheme('xiaohe');
    const ms = getScheme('ms');

    const [jinZrm] = parseTextToTokens('进', zrm);
    if (jinZrm.isHan) {
      expect(diagnoseError(jinZrm, 'jy', zrm).dimension).toBe('nasal');
    }

    const [jinXh] = parseTextToTokens('进', xiaohe);
    if (jinXh.isHan) {
      // Xiaohe: in -> b, ing -> k
      expect(jinXh.code).toBe('jb');
      expect(diagnoseError(jinXh, 'jk', xiaohe).dimension).toBe('nasal');
    }

    const [jinMs] = parseTextToTokens('进', ms);
    if (jinMs.isHan) {
      // MS: in -> n, ing -> ;
      expect(jinMs.code).toBe('jn');
      expect(diagnoseError(jinMs, 'j;', ms).dimension).toBe('nasal');
    }
  });

  it('detects semicolon adjacent slip in MS / Sogou schemes', () => {
    const ms = getScheme('ms');
    const [jing] = parseTextToTokens('京', ms);
    if (jing.isHan) {
      expect(jing.code).toBe('j;');
      // Slipping from ';' to 'l' or 'p'
      expect(diagnoseError(jing, 'jl', ms).dimension).toBe('adjacent');
      expect(diagnoseError(jing, 'jp', ms).dimension).toBe('adjacent');
    }
  });

  it('dynamically adapts retroflex & fullpy diagnosis for Smart ABC (zh=a, ch=e, sh=v)', () => {
    const abc = getScheme('abc');
    const [zhi] = parseTextToTokens('知', abc);
    if (zhi.isHan) {
      expect(zhi.code).toBe('ai');
      // Typing 'zi' instead of 'ai' -> retroflex confusion
      expect(diagnoseError(zhi, 'zi', abc).dimension).toBe('retroflex');
    }

    const [shang] = parseTextToTokens('商', abc);
    if (shang.isHan) {
      expect(shang.code).toBe('vh');
      // Typing 'sh' (flat 's' + 'h') -> retroflex; typing 'zh' on 'chi' -> fullpy
    }

    const [chi] = parseTextToTokens('吃', abc);
    if (chi.isHan) {
      expect(chi.code).toBe('ei');
      // Typing 'ci' is retroflex, typing 'xi' is adjacent? wait c vs e -> 'ci' is retroflex, 'zh' on zhi is 'zi'
      expect(diagnoseError(chi, 'ci', abc).dimension).toBe('retroflex');
    }
  });

  it('detects transpose and n/l & f/h accurately', () => {
    const zrm = getScheme('zrm');
    const [kong] = parseTextToTokens('空', zrm);
    if (kong.isHan) {
      expect(kong.code).toBe('ks');
      expect(diagnoseError(kong, 'sk', zrm).dimension).toBe('transpose');
    }

    const [nan] = parseTextToTokens('南', zrm);
    if (nan.isHan) {
      expect(nan.code).toBe('nj');
      expect(diagnoseError(nan, 'lj', zrm).dimension).toBe('nlfh');
    }
  });

  it('groups mistaken characters by phonetic family', () => {
    expect(findPhoneticFamily('清')?.familyChar).toBe('青');
    expect(findPhoneticFamily('份')?.familyChar).toBe('分');
    const grouped = groupCharsByPhoneticFamily(['清', '情', '份']);
    expect(grouped.length).toBe(2);
    expect(grouped[0].matchedChars).toEqual(['清', '情']);
  });
});
