import { describe, expect, it } from 'vitest';
import { encodeSyllable } from '../src/core/pinyin/encoder';
import { isAdjacentKey, KEY_ADJACENCY } from '../src/core/schemes/keyboardLayout';
import { getScheme, listSchemes } from '../src/core/schemes/registry';
import type { BuiltInSchemeId } from '../src/core/schemes/types';

/**
 * Complete 410+ standard Mandarin syllables (excluding tone marks, using 'v' for ü).
 * Covers all zero-initial, y/w, retroflex, alveolar, palatal, velar, and ü-group syllables.
 */
const ALL_MANDARIN_SYLLABLES: string[] = [
  // Zero-initial (12)
  'a', 'o', 'e', 'ai', 'ei', 'ao', 'ou', 'an', 'en', 'ang', 'eng', 'er',
  // b (16)
  'ba', 'bo', 'bai', 'bei', 'bao', 'ban', 'ben', 'bang', 'beng', 'bi', 'bie', 'biao', 'bian', 'bin', 'bing', 'bu',
  // p (17)
  'pa', 'po', 'pai', 'pei', 'pao', 'pou', 'pan', 'pen', 'pang', 'peng', 'pi', 'pie', 'piao', 'pian', 'pin', 'ping', 'pu',
  // m (19)
  'ma', 'mo', 'me', 'mai', 'mei', 'mao', 'mou', 'man', 'men', 'mang', 'meng', 'mi', 'mie', 'miao', 'miu', 'mian', 'min', 'ming', 'mu',
  // f (9)
  'fa', 'fo', 'fei', 'fou', 'fan', 'fen', 'fang', 'feng', 'fu',
  // d (20)
  'da', 'de', 'dai', 'dei', 'dao', 'dou', 'dan', 'den', 'dang', 'deng', 'di', 'dia', 'die', 'diao', 'diu', 'dian', 'ding', 'dong', 'du', 'duo', 'dui', 'duan', 'dun',
  // t (19)
  'ta', 'te', 'tai', 'tei', 'tao', 'tou', 'tan', 'tang', 'teng', 'ti', 'tie', 'tiao', 'tian', 'ting', 'tong', 'tu', 'tuo', 'tui', 'tuan', 'tun',
  // n (24)
  'na', 'ne', 'nai', 'nei', 'nao', 'nou', 'nan', 'nen', 'nang', 'neng', 'ni', 'nie', 'niao', 'niu', 'nian', 'nin', 'niang', 'ning', 'nong', 'nu', 'nuo', 'nuan', 'nv', 'nve',
  // l (25)
  'la', 'lo', 'le', 'lai', 'lei', 'lao', 'lou', 'lan', 'lang', 'leng', 'li', 'lia', 'lie', 'liao', 'liu', 'lian', 'lin', 'liang', 'ling', 'long', 'lu', 'luo', 'luan', 'lun', 'lv', 'lve',
  // g (19)
  'ga', 'ge', 'gai', 'gei', 'gao', 'gou', 'gan', 'gen', 'gang', 'geng', 'gong', 'gu', 'gua', 'guo', 'guai', 'gui', 'guan', 'gun', 'guang',
  // k (18)
  'ka', 'ke', 'kai', 'kei', 'kao', 'kou', 'kan', 'ken', 'kang', 'keng', 'kong', 'ku', 'kua', 'kuo', 'kuai', 'kui', 'kuan', 'kun', 'kuang',
  // h (19)
  'ha', 'he', 'hai', 'hei', 'hao', 'hou', 'han', 'hen', 'hang', 'heng', 'hong', 'hu', 'hua', 'huo', 'huai', 'hui', 'huan', 'hun', 'huang',
  // j (14)
  'ji', 'jia', 'jie', 'jiao', 'jiu', 'jian', 'jin', 'jiang', 'jing', 'jiong', 'ju', 'jue', 'juan', 'jun',
  // q (14)
  'qi', 'qia', 'qie', 'qiao', 'qiu', 'qian', 'qin', 'qiang', 'qing', 'qiong', 'qu', 'que', 'quan', 'qun',
  // x (14)
  'xi', 'xia', 'xie', 'xiao', 'xiu', 'xian', 'xin', 'xiang', 'xing', 'xiong', 'xu', 'xue', 'xuan', 'xun',
  // zh (20)
  'zha', 'zhe', 'zhi', 'zhai', 'zhei', 'zhao', 'zhou', 'zhan', 'zhen', 'zhang', 'zheng', 'zhong', 'zhu', 'zhua', 'zhuo', 'zhuai', 'zhui', 'zhuan', 'zhun', 'zhuang',
  // ch (19)
  'cha', 'che', 'chi', 'chai', 'chao', 'chou', 'chan', 'chen', 'chang', 'cheng', 'chong', 'chu', 'chua', 'chuo', 'chuai', 'chui', 'chuan', 'chun', 'chuang',
  // sh (19)
  'sha', 'she', 'shi', 'shai', 'shei', 'shao', 'shou', 'shan', 'shen', 'shang', 'sheng', 'shu', 'shua', 'shuo', 'shuai', 'shui', 'shuan', 'shun', 'shuang',
  // r (15)
  're', 'ri', 'rao', 'rou', 'ran', 'ren', 'rang', 'reng', 'rong', 'ru', 'rua', 'ruo', 'rui', 'ruan', 'run',
  // z (17)
  'za', 'ze', 'zi', 'zai', 'zei', 'zao', 'zou', 'zan', 'zen', 'zang', 'zeng', 'zong', 'zu', 'zuo', 'zui', 'zuan', 'zun',
  // c (17)
  'ca', 'ce', 'ci', 'cai', 'cao', 'cou', 'can', 'cen', 'cang', 'ceng', 'cong', 'cu', 'cuo', 'cui', 'cuan', 'cun',
  // s (17)
  'sa', 'se', 'si', 'sai', 'sao', 'sou', 'san', 'sen', 'sang', 'seng', 'song', 'su', 'suo', 'sui', 'suan', 'sun',
  // y (15)
  'ya', 'yo', 'ye', 'yao', 'you', 'yan', 'yin', 'yang', 'ying', 'yong', 'yu', 'yue', 'yuan', 'yun', 'yi',
  // w (9)
  'wa', 'wo', 'wai', 'wei', 'wan', 'wen', 'wang', 'weng', 'wu'
];

describe('SchemeRegistry & 400+ Mandarin Syllables Coverage', () => {
  it('contains at least 400 unique standard Mandarin syllables', () => {
    const unique = new Set(ALL_MANDARIN_SYLLABLES);
    expect(unique.size).toBeGreaterThanOrEqual(400);
  });

  it('encodes every single standard Mandarin syllable across all 5 schemes without failure', () => {
    const schemes = listSchemes();
    expect(schemes.map((s) => s.id)).toEqual(['zrm', 'xiaohe', 'ms', 'sogou', 'abc']);

    for (const scheme of schemes) {
      const codePattern = scheme.usesSemicolon ? /^[a-z][a-z;]$/ : /^[a-z]{2}$/;
      for (const py of ALL_MANDARIN_SYLLABLES) {
        const res = encodeSyllable(py, scheme);
        expect(res, `${scheme.id} failed to encode "${py}"`).not.toBeNull();
        expect(res!.code, `${scheme.id} invalid code for "${py}"`).toMatch(codePattern);
      }
    }
  });

  it('matches golden boundary test cases across all 5 schemes', () => {
    const cases: { py: string; expected: Record<BuiltInSchemeId, string> }[] = [
      { py: 'kong', expected: { zrm: 'ks', xiaohe: 'ks', ms: 'ks', sogou: 'ks', abc: 'ks' } },
      { py: 'yue', expected: { zrm: 'yt', xiaohe: 'yt', ms: 'yt', sogou: 'yt', abc: 'ym' } },
      { py: 'yuan', expected: { zrm: 'yr', xiaohe: 'yr', ms: 'yr', sogou: 'yr', abc: 'yp' } },
      { py: 'ang', expected: { zrm: 'ah', xiaohe: 'ah', ms: 'oh', sogou: 'oh', abc: 'oh' } },
      { py: 'a', expected: { zrm: 'aa', xiaohe: 'aa', ms: 'oa', sogou: 'oa', abc: 'oa' } },
      { py: 'an', expected: { zrm: 'an', xiaohe: 'an', ms: 'oj', sogou: 'oj', abc: 'oj' } },
      { py: 'er', expected: { zrm: 'er', xiaohe: 'er', ms: 'or', sogou: 'or', abc: 'or' } },
      { py: 'lve', expected: { zrm: 'lt', xiaohe: 'lt', ms: 'lv', sogou: 'lt', abc: 'lm' } },
      { py: 'nve', expected: { zrm: 'nt', xiaohe: 'nt', ms: 'nv', sogou: 'nt', abc: 'nm' } },
      { py: 'lv', expected: { zrm: 'lv', xiaohe: 'lv', ms: 'ly', sogou: 'lv', abc: 'lv' } },
      { py: 'nv', expected: { zrm: 'nv', xiaohe: 'nv', ms: 'ny', sogou: 'nv', abc: 'nv' } },
      { py: 'jing', expected: { zrm: 'jy', xiaohe: 'jk', ms: 'j;', sogou: 'j;', abc: 'jy' } },
      { py: 'ming', expected: { zrm: 'my', xiaohe: 'mk', ms: 'm;', sogou: 'm;', abc: 'my' } },
      { py: 'zhong', expected: { zrm: 'vs', xiaohe: 'vs', ms: 'vs', sogou: 'vs', abc: 'as' } },
      { py: 'chong', expected: { zrm: 'is', xiaohe: 'is', ms: 'is', sogou: 'is', abc: 'es' } },
      { py: 'shuang', expected: { zrm: 'ud', xiaohe: 'ul', ms: 'ud', sogou: 'ud', abc: 'vt' } },
      { py: 'qu', expected: { zrm: 'qu', xiaohe: 'qu', ms: 'qu', sogou: 'qu', abc: 'qu' } },
      { py: 'xue', expected: { zrm: 'xt', xiaohe: 'xt', ms: 'xt', sogou: 'xt', abc: 'xm' } },
      { py: 'weng', expected: { zrm: 'wg', xiaohe: 'wg', ms: 'wg', sogou: 'wg', abc: 'wg' } }
    ];

    for (const tc of cases) {
      for (const schemeId of Object.keys(tc.expected) as BuiltInSchemeId[]) {
        const scheme = getScheme(schemeId);
        const res = encodeSyllable(tc.py, scheme);
        expect(res?.code, `${schemeId} "${tc.py}"`).toBe(tc.expected[schemeId]);
      }
    }
  });

  it('maintains symmetric physical adjacency including semicolon key', () => {
    expect(isAdjacentKey(';', 'l')).toBe(true);
    expect(isAdjacentKey('l', ';')).toBe(true);
    expect(isAdjacentKey(';', 'p')).toBe(true);
    expect(isAdjacentKey('p', ';')).toBe(true);
    expect(isAdjacentKey(';', 'o')).toBe(true);
    expect(isAdjacentKey('o', ';')).toBe(true);

    for (const [k, neighbors] of Object.entries(KEY_ADJACENCY)) {
      for (const n of neighbors) {
        expect(KEY_ADJACENCY[n], `Adjacency ${k} -> ${n} not symmetric`).toContain(k);
      }
    }
  });
});
