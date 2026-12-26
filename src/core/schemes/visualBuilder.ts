import { COMMON_SINGLE_INITIALS } from './builder';
import {
  normalizeCustomSchemeId,
  REQUIRED_STANDARD_FINALS,
  sanitizeSchemeDisplayName,
  VALID_KEY_CHAR_RE,
  VALID_OVERRIDE_CODE_RE,
  type CustomShuangpinScheme,
  type ZeroInitialMode
} from './customSchemes';
import type { ShuangpinScheme } from './types';

export type TileKind = 'initial' | 'final';

export type TileGroupKey =
  | 'retroflex'
  | 'single_initial'
  | 'simple_final'
  | 'compound_final'
  | 'nasal_final'
  | 'medial_final';

export interface PinyinTileDef {
  id: string;
  kind: TileKind;
  value: string;
  label: string;
  group: TileGroupKey;
  required: boolean;
}

export interface TileGroupMeta {
  key: TileGroupKey;
  label: string;
  count: number;
}

export const RETROFLEX_INITIALS = ['zh', 'ch', 'sh'] as const;

export const SINGLE_INITIALS = [
  'b', 'p', 'm', 'f',
  'd', 't', 'n', 'l',
  'g', 'k', 'h',
  'j', 'q', 'x',
  'r', 'z', 'c', 's',
  'y', 'w'
] as const;

export const SIMPLE_FINALS = ['a', 'o', 'e', 'i', 'u', 'v'] as const;
export const COMPOUND_FINALS = [
  'ai', 'ei', 'ui', 'ao', 'ou', 'iu', 'ie', 'ue', 've', 'er'
] as const;
export const NASAL_FINALS = [
  'an', 'en', 'in', 'un', 'ang', 'eng', 'ing', 'ong'
] as const;
export const MEDIAL_FINALS = [
  'ia', 'iao', 'ian', 'iang', 'iong',
  'ua', 'uo', 'uai', 'uan', 'uang'
] as const;

export const ZERO_INITIAL_SYLLABLES = [
  'a', 'o', 'e', 'ai', 'ei', 'ao', 'ou', 'an', 'en', 'ang', 'eng', 'er'
] as const;

function makeFinalTile(value: string, group: TileGroupKey): PinyinTileDef {
  return {
    id: `final:${value}`,
    kind: 'final',
    value,
    label: value === 'v' ? 'ü(v)' : value,
    group,
    required: value !== 've'
  };
}

export const ALL_PINYIN_TILES: readonly PinyinTileDef[] = [
  ...RETROFLEX_INITIALS.map(
    (v): PinyinTileDef => ({
      id: `initial:${v}`,
      kind: 'initial',
      value: v,
      label: v,
      group: 'retroflex',
      required: true
    })
  ),
  ...SIMPLE_FINALS.map((v) => makeFinalTile(v, 'simple_final')),
  ...COMPOUND_FINALS.map((v) => makeFinalTile(v, 'compound_final')),
  ...NASAL_FINALS.map((v) => makeFinalTile(v, 'nasal_final')),
  ...MEDIAL_FINALS.map((v) => makeFinalTile(v, 'medial_final'))
];

export const TILE_GROUPS: readonly TileGroupMeta[] = [
  { key: 'retroflex', label: '翘舌声母', count: RETROFLEX_INITIALS.length },
  { key: 'simple_final', label: '单韵母', count: SIMPLE_FINALS.length },
  { key: 'compound_final', label: '复韵母', count: COMPOUND_FINALS.length },
  { key: 'nasal_final', label: '鼻韵母', count: NASAL_FINALS.length },
  { key: 'medial_final', label: '三拼韵母', count: MEDIAL_FINALS.length }
];

export interface VisualBuilderState {
  id?: string;
  name: string;
  author: string;
  usesSemicolon: boolean;
  initials: Record<string, string>;
  finals: Record<string, string>;
  zeroInitialMode: ZeroInitialMode;
  zeroFixedKey: string;
  zeroOverrides: Record<string, string>;
}

export function createEmptyVisualState(): VisualBuilderState {
  return {
    name: '',
    author: '',
    usesSemicolon: false,
    initials: {},
    finals: {},
    zeroInitialMode: 'first_letter',
    zeroFixedKey: 'o',
    zeroOverrides: {}
  };
}

export function schemeToVisualState(
  scheme: CustomShuangpinScheme | ShuangpinScheme,
  options: { asTemplate?: boolean } = {}
): VisualBuilderState {
  const isRuntime = 'keyLabels' in scheme;
  const initials: Record<string, string> = {};

  for (const k of RETROFLEX_INITIALS) {
    const val = scheme.initials?.[k];
    if (typeof val === 'string' && VALID_KEY_CHAR_RE.test(val)) {
      initials[k] = val.toLowerCase();
    }
  }
  for (const k of SINGLE_INITIALS) {
    const val = scheme.initials?.[k];
    if (
      typeof val === 'string' &&
      VALID_KEY_CHAR_RE.test(val) &&
      val.toLowerCase() !== k
    ) {
      initials[k] = val.toLowerCase();
    }
  }

  const finals: Record<string, string> = {};
  for (const f of [...REQUIRED_STANDARD_FINALS, 've']) {
    const val = scheme.finals?.[f];
    if (typeof val === 'string' && VALID_KEY_CHAR_RE.test(val)) {
      finals[f] = val.toLowerCase();
    }
  }

  let zeroInitialMode: ZeroInitialMode = 'first_letter';
  let zeroFixedKey = 'o';
  let zeroOverrides: Record<string, string> = {};

  if (isRuntime) {
    if (scheme.customZeroInitial) {
      zeroInitialMode = scheme.customZeroInitial.mode;
      zeroFixedKey = scheme.customZeroInitial.fixedKey || 'o';
      zeroOverrides = { ...(scheme.customZeroInitial.overrides || {}) };
    } else if (scheme.zeroInitialMode === 'fixed_o') {
      zeroInitialMode = 'fixed_key';
      zeroFixedKey = 'o';
    } else {
      zeroInitialMode = 'first_letter';
    }
  } else {
    zeroInitialMode = scheme.zeroInitial.mode;
    zeroFixedKey = scheme.zeroInitial.fixedKey || 'o';
    zeroOverrides = { ...(scheme.zeroInitial.overrides || {}) };
  }

  const usesSemicolon =
    (isRuntime && scheme.usesSemicolon) ||
    Object.values(initials).some((v) => v === ';') ||
    Object.values(finals).some((v) => v === ';') ||
    zeroFixedKey === ';' ||
    Object.values(zeroOverrides).some((v) => v.includes(';'));

  let nextName = sanitizeSchemeDisplayName(scheme.name);
  if (options.asTemplate) {
    const base = nextName.replace(/魔改版$/, '');
    const candidate = `${base}魔改`;
    nextName = Array.from(candidate).length <= 12 ? candidate : Array.from(nextName).slice(0, 12).join('');
  }

  return {
    ...(options.asTemplate ? {} : { id: scheme.id }),
    name: nextName,
    author: options.asTemplate ? '' : sanitizeSchemeDisplayName(scheme.author || ''),
    usesSemicolon,
    initials,
    finals,
    zeroInitialMode,
    zeroFixedKey: zeroFixedKey.toLowerCase(),
    zeroOverrides
  };
}

export function applyDefaultSingleInitials(
  state: VisualBuilderState
): VisualBuilderState {
  const nextInitials = { ...state.initials };
  for (const k of SINGLE_INITIALS) {
    nextInitials[k] = k;
  }
  return {
    ...state,
    initials: nextInitials
  };
}

export function placeTileOnKey(
  state: VisualBuilderState,
  tile: { kind: TileKind; value: string },
  key: string
): VisualBuilderState {
  const k = key.toLowerCase();
  if (!VALID_KEY_CHAR_RE.test(k)) return state;
  const usesSemicolon = state.usesSemicolon || k === ';';

  if (tile.kind === 'initial') {
    return {
      ...state,
      usesSemicolon,
      initials: {
        ...state.initials,
        [tile.value]: k
      }
    };
  }

  return {
    ...state,
    usesSemicolon,
    finals: {
      ...state.finals,
      [tile.value]: k
    }
  };
}

export function removeTileFromCanvas(
  state: VisualBuilderState,
  tile: { kind: TileKind; value: string }
): VisualBuilderState {
  if (tile.kind === 'initial') {
    if (!(tile.value in state.initials)) return state;
    const next = { ...state.initials };
    delete next[tile.value];
    return { ...state, initials: next };
  }

  if (!(tile.value in state.finals)) return state;
  const next = { ...state.finals };
  delete next[tile.value];
  return { ...state, finals: next };
}

export function toggleSemicolonKey(
  state: VisualBuilderState,
  enabled: boolean
): VisualBuilderState {
  if (enabled) {
    return { ...state, usesSemicolon: true };
  }

  const nextInitials: Record<string, string> = {};
  for (const [k, v] of Object.entries(state.initials)) {
    if (v !== ';') nextInitials[k] = v;
  }

  const nextFinals: Record<string, string> = {};
  for (const [k, v] of Object.entries(state.finals)) {
    if (v !== ';') nextFinals[k] = v;
  }

  const nextOverrides: Record<string, string> = {};
  for (const [py, code] of Object.entries(state.zeroOverrides)) {
    if (!code.includes(';')) nextOverrides[py] = code;
  }

  return {
    ...state,
    usesSemicolon: false,
    initials: nextInitials,
    finals: nextFinals,
    zeroFixedKey: state.zeroFixedKey === ';' ? 'o' : state.zeroFixedKey,
    zeroOverrides: nextOverrides
  };
}

export function visualStateToCustomScheme(
  state: VisualBuilderState
): CustomShuangpinScheme {
  const cleanName = sanitizeSchemeDisplayName(state.name) || '自定义方案';
  const cleanAuthor = sanitizeSchemeDisplayName(state.author);
  const id = state.id
    ? normalizeCustomSchemeId(state.id, cleanName)
    : normalizeCustomSchemeId(undefined, cleanName);

  const initials: CustomShuangpinScheme['initials'] = {
    zh: (state.initials.zh || '').toLowerCase(),
    ch: (state.initials.ch || '').toLowerCase(),
    sh: (state.initials.sh || '').toLowerCase()
  };
  for (const s of SINGLE_INITIALS) {
    const val = state.initials[s];
    initials[s] = val && VALID_KEY_CHAR_RE.test(val) ? val.toLowerCase() : s;
  }

  const finals: Record<string, string> = {};
  for (const [f, key] of Object.entries(state.finals)) {
    if (VALID_KEY_CHAR_RE.test(key)) {
      finals[f] = key.toLowerCase();
    }
  }
  if (!finals.ve && finals.ue) {
    finals.ve = finals.ue;
  }

  const cleanOverrides: Record<string, string> = {};
  for (const [py, code] of Object.entries(state.zeroOverrides)) {
    if (VALID_OVERRIDE_CODE_RE.test(code)) {
      cleanOverrides[py] = code.toLowerCase();
    }
  }

  const zeroInitial: CustomShuangpinScheme['zeroInitial'] = {
    mode: state.zeroInitialMode,
    ...(state.zeroInitialMode === 'fixed_key'
      ? {
          fixedKey: VALID_KEY_CHAR_RE.test(state.zeroFixedKey)
            ? state.zeroFixedKey.toLowerCase()
            : 'o'
        }
      : {}),
    ...(Object.keys(cleanOverrides).length > 0 ? { overrides: cleanOverrides } : {})
  };

  return {
    version: 1,
    id,
    name: cleanName,
    ...(cleanAuthor ? { author: cleanAuthor } : {}),
    initials,
    finals,
    zeroInitial
  };
}

export interface VisualBuilderProgress {
  placedRetroflex: number;
  totalRetroflex: number;
  placedSingleInitials: number;
  totalSingleInitials: number;
  placedRequiredFinals: number;
  totalRequiredFinals: number;
  missingRequired: string[];
  readyToSave: boolean;
}

export function getVisualBuilderProgress(
  state: VisualBuilderState
): VisualBuilderProgress {
  const missingRequired: string[] = [];
  let placedRetroflex = 0;
  for (const r of RETROFLEX_INITIALS) {
    if (state.initials[r]) placedRetroflex += 1;
    else missingRequired.push(r);
  }

  let placedSingleInitials = 0;
  for (const s of SINGLE_INITIALS) {
    if (state.initials[s]) placedSingleInitials += 1;
  }

  let placedRequiredFinals = 0;
  for (const f of REQUIRED_STANDARD_FINALS) {
    if (state.finals[f]) placedRequiredFinals += 1;
    else missingRequired.push(f === 'v' ? 'ü(v)' : f);
  }

  const cleanName = sanitizeSchemeDisplayName(state.name);
  const nameOk = Array.from(cleanName).length >= 1 && Array.from(cleanName).length <= 12;

  return {
    placedRetroflex,
    totalRetroflex: RETROFLEX_INITIALS.length,
    placedSingleInitials,
    totalSingleInitials: SINGLE_INITIALS.length,
    placedRequiredFinals,
    totalRequiredFinals: REQUIRED_STANDARD_FINALS.length,
    missingRequired,
    readyToSave: nameOk && missingRequired.length === 0
  };
}

/**
 * Canonical consonant+final syllable pairs for real-time Shuangpin collision detection.
 * Stored as [initial, final, displaySyllable].
 */
const CANONICAL_SYLLABLE_PAIRS: ReadonlyArray<[string, string, string]> = [
  ['b','a','ba'],['b','o','bo'],['b','ai','bai'],['b','ei','bei'],['b','ao','bao'],['b','an','ban'],['b','en','ben'],['b','ang','bang'],['b','eng','beng'],['b','i','bi'],['b','ie','bie'],['b','iao','biao'],['b','ian','bian'],['b','in','bin'],['b','ing','bing'],['b','u','bu'],
  ['p','a','pa'],['p','o','po'],['p','ai','pai'],['p','ei','pei'],['p','ao','pao'],['p','ou','pou'],['p','an','pan'],['p','en','pen'],['p','ang','pang'],['p','eng','peng'],['p','i','pi'],['p','ie','pie'],['p','iao','piao'],['p','ian','pian'],['p','in','pin'],['p','ing','ping'],['p','u','pu'],
  ['m','a','ma'],['m','o','mo'],['m','e','me'],['m','ai','mai'],['m','ei','mei'],['m','ao','mao'],['m','ou','mou'],['m','an','man'],['m','en','men'],['m','ang','mang'],['m','eng','meng'],['m','i','mi'],['m','ie','mie'],['m','iao','miao'],['m','iu','miu'],['m','ian','mian'],['m','in','min'],['m','ing','ming'],['m','u','mu'],
  ['f','a','fa'],['f','o','fo'],['f','ei','fei'],['f','ou','fou'],['f','an','fan'],['f','en','fen'],['f','ang','fang'],['f','eng','feng'],['f','u','fu'],
  ['d','a','da'],['d','e','de'],['d','ai','dai'],['d','ei','dei'],['d','ao','dao'],['d','ou','dou'],['d','an','dan'],['d','en','den'],['d','ang','dang'],['d','eng','deng'],['d','i','di'],['d','ia','dia'],['d','ie','die'],['d','iao','diao'],['d','iu','diu'],['d','ian','dian'],['d','ing','ding'],['d','ong','dong'],['d','u','du'],['d','uo','duo'],['d','ui','dui'],['d','uan','duan'],['d','un','dun'],
  ['t','a','ta'],['t','e','te'],['t','ai','tai'],['t','ei','tei'],['t','ao','tao'],['t','ou','tou'],['t','an','tan'],['t','ang','tang'],['t','eng','teng'],['t','i','ti'],['t','ie','tie'],['t','iao','tiao'],['t','ian','tian'],['t','ing','ting'],['t','ong','tong'],['t','u','tu'],['t','uo','tuo'],['t','ui','tui'],['t','uan','tuan'],['t','un','tun'],
  ['n','a','na'],['n','e','ne'],['n','ai','nai'],['n','ei','nei'],['n','ao','nao'],['n','ou','nou'],['n','an','nan'],['n','en','nen'],['n','ang','nang'],['n','eng','neng'],['n','i','ni'],['n','ie','nie'],['n','iao','niao'],['n','iu','niu'],['n','ian','nian'],['n','in','nin'],['n','iang','niang'],['n','ing','ning'],['n','ong','nong'],['n','u','nu'],['n','uo','nuo'],['n','uan','nuan'],['n','v','nü'],['n','ve','nüe'],
  ['l','a','la'],['l','e','le'],['l','ai','lai'],['l','ei','lei'],['l','ao','lao'],['l','ou','lou'],['l','an','lan'],['l','ang','lang'],['l','eng','leng'],['l','i','li'],['l','ia','lia'],['l','ie','lie'],['l','iao','liao'],['l','iu','liu'],['l','ian','lian'],['l','in','lin'],['l','iang','liang'],['l','ing','ling'],['l','ong','long'],['l','u','lu'],['l','uo','luo'],['l','uan','luan'],['l','un','lun'],['l','v','lü'],['l','ve','lüe'],
  ['g','a','ga'],['g','e','ge'],['g','ai','gai'],['g','ei','gei'],['g','ao','gao'],['g','ou','gou'],['g','an','gan'],['g','en','gen'],['g','ang','gang'],['g','eng','geng'],['g','ong','gong'],['g','u','gu'],['g','ua','gua'],['g','uo','guo'],['g','uai','guai'],['g','ui','gui'],['g','uan','guan'],['g','un','gun'],['g','uang','guang'],
  ['k','a','ka'],['k','e','ke'],['k','ai','kai'],['k','ei','kei'],['k','ao','kao'],['k','ou','kou'],['k','an','kan'],['k','en','ken'],['k','ang','kang'],['k','eng','keng'],['k','ong','kong'],['k','u','ku'],['k','ua','kua'],['k','uo','kuo'],['k','uai','kuai'],['k','ui','kui'],['k','uan','kuan'],['k','un','kun'],['k','uang','kuang'],
  ['h','a','ha'],['h','e','he'],['h','ai','hai'],['h','ei','hei'],['h','ao','hao'],['h','hou','hou'],
  ['h','an','han'],['h','en','hen'],['h','ang','hang'],['h','eng','heng'],['h','ong','hong'],['h','u','hu'],['h','ua','hua'],['h','uo','huo'],['h','uai','huai'],['h','ui','hui'],['h','uan','huan'],['h','un','hun'],['h','uang','huang'],
  ['j','i','ji'],['j','ia','jia'],['j','ie','jie'],['j','iao','jiao'],['j','iu','jiu'],['j','ian','jian'],['j','in','jin'],['j','iang','jiang'],['j','ing','jing'],['j','iong','jiong'],['j','u','ju'],['j','ue','jue'],['j','uan','juan'],['j','un','jun'],
  ['q','i','qi'],['q','ia','qia'],['q','ie','qie'],['q','iao','qiao'],['q','iu','qiu'],['q','ian','qian'],['q','in','qin'],['q','iang','qiang'],['q','ing','qing'],['q','iong','qiong'],['q','u','qu'],['q','ue','que'],['q','uan','quan'],['q','un','qun'],
  ['x','i','xi'],['x','ia','xia'],['x','ie','xie'],['x','iao','xiao'],['x','iu','xiu'],['x','ian','xian'],['x','in','xin'],['x','iang','xiang'],['x','ing','xing'],['x','iong','xiong'],['x','u','xu'],['x','ue','xue'],['x','uan','xuan'],['x','un','xun'],
  ['zh','a','zha'],['zh','e','zhe'],['zh','i','zhi'],['zh','ai','zhai'],['zh','ei','zhei'],['zh','ao','zhao'],['zh','ou','zhou'],['zh','an','zhan'],['zh','en','zhen'],['zh','ang','zhang'],['zh','eng','zheng'],['zh','ong','zhong'],['zh','u','zhu'],['zh','ua','zhua'],['zh','uo','zhuo'],['zh','uai','zhuai'],['zh','ui','zhui'],['zh','uan','zhuan'],['zh','un','zhun'],['zh','uang','zhuang'],
  ['ch','a','cha'],['ch','e','che'],['ch','i','chi'],['ch','ai','chai'],['ch','ao','chao'],['ch','ou','chou'],['ch','an','chan'],['ch','en','chen'],['ch','ang','chang'],['ch','eng','cheng'],['ch','ong','chong'],['ch','u','chu'],['ch','ua','chua'],['ch','uo','chuo'],['ch','uai','chuai'],['ch','ui','chui'],['ch','uan','chuan'],['ch','un','chun'],['ch','uang','chuang'],
  ['sh','a','sha'],['sh','e','she'],['sh','i','shi'],['sh','ai','shai'],['sh','ei','shei'],['sh','ao','shao'],['sh','ou','shou'],['sh','an','shan'],['sh','en','shen'],['sh','ang','shang'],['sh','eng','sheng'],['sh','u','shu'],['sh','ua','shua'],['sh','uo','shuo'],['sh','uai','shuai'],['sh','ui','shui'],['sh','uan','shuan'],['sh','un','shun'],['sh','uang','shuang'],
  ['r','e','re'],['r','i','ri'],['r','ao','rao'],['r','ou','rou'],['r','an','ran'],['r','en','ren'],['r','ang','rang'],['r','eng','reng'],['r','ong','rong'],['r','u','ru'],['r','ua','rua'],['r','uo','ruo'],['r','ui','rui'],['r','uan','ruan'],['r','un','run'],
  ['z','a','za'],['z','e','ze'],['z','i','zi'],['z','ai','zai'],['z','ei','zei'],['z','ao','zao'],['z','ou','zou'],['z','an','zan'],['z','en','zen'],['z','ang','zang'],['z','eng','zeng'],['z','ong','zong'],['z','u','zu'],['z','uo','zuo'],['z','ui','zui'],['z','uan','zuan'],['z','un','zun'],
  ['c','a','ca'],['c','e','ce'],['c','i','ci'],['c','ai','cai'],['c','ao','cao'],['c','ou','cou'],['c','an','can'],['c','en','cen'],['c','ang','cang'],['c','eng','ceng'],['c','ong','cong'],['c','u','cu'],['c','uo','cuo'],['c','ui','cui'],['c','uan','cuan'],['c','un','cun'],
  ['s','a','sa'],['s','e','se'],['s','i','si'],['s','ai','sai'],['s','ao','sao'],['s','ou','sou'],['s','an','san'],['s','en','sen'],['s','ang','sang'],['s','eng','seng'],['s','ong','song'],['s','u','su'],['s','uo','suo'],['s','ui','sui'],['s','uan','suan'],['s','un','sun'],
  ['y','a','ya'],['y','o','yo'],['y','e','ye'],['y','ao','yao'],['y','ou','you'],['y','an','yan'],['y','in','yin'],['y','ang','yang'],['y','ing','ying'],['y','ong','yong'],['y','u','yu'],['y','ue','yue'],['y','uan','yuan'],['y','un','yun'],['y','i','yi'],
  ['w','a','wa'],['w','o','wo'],['w','ai','wai'],['w','ei','wei'],['w','an','wan'],['w','en','wen'],['w','ang','wang'],['w','eng','weng'],['w','u','wu']
];

export interface VisualCollision {
  code: string;
  syllables: string[];
  keys: [string, string];
}

export interface VisualCollisionReport {
  totalCollisions: number;
  collisions: VisualCollision[];
  collisionsByKey: Record<string, VisualCollision[]>;
}

/**
 * Scans all canonical Mandarin consonant+final pairs currently placed on the canvas
 * to flag true duplicate 2-key codes (e.g., putting `an` and `ang` on the same key).
 * Complementary finals like `ia` + `ua` or `ong` + `iong` produce 0 false positives.
 */
export function detectVisualCollisions(
  state: VisualBuilderState
): VisualCollisionReport {
  const byCode = new Map<string, string[]>();

  for (const [init, fin, label] of CANONICAL_SYLLABLE_PAIRS) {
    const iKey =
      state.initials[init] ||
      (init.length === 1 ? COMMON_SINGLE_INITIALS[init] : undefined);
    const effectiveFin = fin === 've' ? state.finals.ve || state.finals.ue : state.finals[fin];
    if (!iKey || !effectiveFin) continue;
    const code = `${iKey}${effectiveFin}`.toLowerCase();
    const list = byCode.get(code);
    if (list) list.push(label);
    else byCode.set(code, [label]);
  }

  const collisions: VisualCollision[] = [];
  const collisionsByKey: Record<string, VisualCollision[]> = {};

  for (const [code, syllables] of byCode.entries()) {
    if (syllables.length < 2) continue;
    const col: VisualCollision = {
      code,
      syllables,
      keys: [code[0], code[1]]
    };
    collisions.push(col);
    for (const k of new Set(col.keys)) {
      if (!collisionsByKey[k]) collisionsByKey[k] = [];
      collisionsByKey[k].push(col);
    }
  }

  return {
    totalCollisions: collisions.length,
    collisions,
    collisionsByKey
  };
}
