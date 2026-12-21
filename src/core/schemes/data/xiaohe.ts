import { COMMON_SINGLE_INITIALS, createScheme } from '../builder';

export const XIAOHE_SCHEME = createScheme({
  id: 'xiaohe',
  name: '小鹤双拼',
  shortName: '小鹤',
  englishName: 'XIAOHE',
  usesSemicolon: false,
  zeroInitialMode: 'double_or_first_final',
  summaryRule: '小鹤声母：V = zh · I = ch · U = sh · 零声母双写/首尾键',
  previewBadges: ['zh→V ch→I sh→U', '零声母：双写/首尾', '26键'],
  initials: { ...COMMON_SINGLE_INITIALS, zh: 'v', ch: 'i', sh: 'u' },
  finals: {
    a: 'a', o: 'o', e: 'e', i: 'i', u: 'u', v: 'v',
    iu: 'q', ei: 'w', uan: 'r', ue: 't', ve: 't', un: 'y',
    uo: 'o', ie: 'p', ong: 's', iong: 's', ai: 'd', en: 'f',
    eng: 'g', ang: 'h', an: 'j', uai: 'k', ing: 'k', uang: 'l',
    iang: 'l', ou: 'z', ia: 'x', ua: 'x', ao: 'c', ui: 'v',
    in: 'b', iao: 'n', ian: 'm', er: 'r'
  }
});
