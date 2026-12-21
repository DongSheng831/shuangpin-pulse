import { COMMON_SINGLE_INITIALS, createScheme } from '../builder';

export const ABC_SCHEME = createScheme({
  id: 'abc',
  name: '智能 ABC',
  shortName: '智能ABC',
  englishName: 'ABC',
  usesSemicolon: false,
  zeroInitialMode: 'fixed_o',
  summaryRule: '智能 ABC：A = zh · E = ch · V = sh · 零声母加 O',
  previewBadges: ['zh→A ch→E sh→V', '零声母：O+韵母', '26键'],
  initials: { ...COMMON_SINGLE_INITIALS, zh: 'a', ch: 'e', sh: 'v' },
  finals: {
    a: 'a', o: 'o', e: 'e', i: 'i', u: 'u', v: 'v',
    ei: 'q', ian: 'w', iu: 'r', er: 'r', iang: 't', uang: 't',
    ing: 'y', uo: 'o', uan: 'p', ong: 's', iong: 's', ia: 'd',
    ua: 'd', en: 'f', eng: 'g', ang: 'h', an: 'j', ao: 'k',
    ai: 'l', iao: 'z', ie: 'x', in: 'c', uai: 'c', ou: 'b',
    un: 'n', ui: 'm', ue: 'm', ve: 'm'
  }
});
