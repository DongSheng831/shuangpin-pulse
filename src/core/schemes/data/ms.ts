import { COMMON_SINGLE_INITIALS, createScheme } from '../builder';

export const MS_SCHEME = createScheme({
  id: 'ms',
  name: '微软双拼',
  shortName: '微软',
  englishName: 'MSPY',
  usesSemicolon: true,
  zeroInitialMode: 'fixed_o',
  summaryRule: '微软双拼：V = zh · I = ch · U = sh · ing 在 ; 键 · 零声母加 O',
  previewBadges: ['zh→V ch→I sh→U', '零声母：O+韵母', '27键(含;)'],
  initials: { ...COMMON_SINGLE_INITIALS, zh: 'v', ch: 'i', sh: 'u' },
  finals: {
    a: 'a', o: 'o', e: 'e', i: 'i', u: 'u', v: 'y',
    iu: 'q', ia: 'w', ua: 'w', uan: 'r', er: 'r', ue: 't',
    ve: 'v', uai: 'y', uo: 'o', un: 'p', ong: 's', iong: 's',
    uang: 'd', iang: 'd', en: 'f', eng: 'g', ang: 'h', an: 'j',
    ao: 'k', ai: 'l', ing: ';', ei: 'z', ie: 'x', iao: 'c',
    ui: 'v', ou: 'b', in: 'n', ian: 'm'
  }
});
