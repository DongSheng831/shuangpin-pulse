import { COMMON_SINGLE_INITIALS, createScheme } from '../builder';

export const ZRM_SCHEME = createScheme({
  id: 'zrm',
  name: '自然码',
  shortName: '自然码',
  englishName: 'ZRM',
  usesSemicolon: false,
  zeroInitialMode: 'double_or_first_final',
  summaryRule: '自然码声母：V = zh · I = ch · U = sh · 零声母双写/首尾键',
  previewBadges: ['zh→V ch→I sh→U', '零声母：双写/首尾', '26键'],
  initials: { ...COMMON_SINGLE_INITIALS, zh: 'v', ch: 'i', sh: 'u' },
  finals: {
    a: 'a', o: 'o', e: 'e', i: 'i', u: 'u', v: 'v',
    ai: 'l', ei: 'z', ui: 'v', ao: 'k', ou: 'b', iu: 'q',
    ie: 'x', ue: 't', ve: 't', er: 'r',
    an: 'j', en: 'f', in: 'n', un: 'p',
    ang: 'h', eng: 'g', ing: 'y', ong: 's',
    ia: 'w', iao: 'c', ian: 'm', iang: 'd', iong: 's',
    ua: 'w', uo: 'o', uai: 'y', uan: 'r', uang: 'd'
  }
});
