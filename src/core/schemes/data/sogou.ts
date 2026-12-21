import { COMMON_SINGLE_INITIALS, createScheme } from '../builder';

export const SOGOU_SCHEME = createScheme({
  id: 'sogou',
  name: '搜狗双拼',
  shortName: '搜狗',
  englishName: 'SOGOU',
  usesSemicolon: true,
  zeroInitialMode: 'fixed_o',
  summaryRule: '搜狗双拼：V = zh · I = ch · U = sh · ing 在 ; 键 · 零声母加 O',
  previewBadges: ['zh→V ch→I sh→U', '零声母：O+韵母', '27键(含;)'],
  initials: { ...COMMON_SINGLE_INITIALS, zh: 'v', ch: 'i', sh: 'u' },
  finals: {
    a: 'a', o: 'o', e: 'e', i: 'i', u: 'u', v: 'v',
    iu: 'q', ia: 'w', ua: 'w', uan: 'r', er: 'r', ue: 't',
    ve: 't', uai: 'y', uo: 'o', un: 'p', ong: 's', iong: 's',
    uang: 'd', iang: 'd', en: 'f', eng: 'g', ang: 'h', an: 'j',
    ao: 'k', ai: 'l', ing: ';', ei: 'z', ie: 'x', iao: 'c',
    ui: 'v', ou: 'b', in: 'n', ian: 'm'
  }
});
