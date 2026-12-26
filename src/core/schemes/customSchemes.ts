import { COMMON_SINGLE_INITIALS, createScheme } from './builder';
import type {
  CustomSchemeId,
  CustomZeroInitialMode,
  ShuangpinScheme
} from './types';

export type ZeroInitialMode = CustomZeroInitialMode;

export interface CustomShuangpinScheme {
  version: 1;
  id: string;
  name: string;
  author?: string;
  updatedAt?: number;
  initials: {
    zh: string;
    ch: string;
    sh: string;
    [key: string]: string;
  };
  finals: Record<string, string>;
  zeroInitial: {
    mode: ZeroInitialMode;
    fixedKey?: string;
    overrides?: Record<string, string>;
  };
}

export const CUSTOM_SCHEMES_STORAGE_KEY = 'shuangpin_custom_schemes_v1';

export const REQUIRED_STANDARD_FINALS: readonly string[] = [
  'a', 'o', 'e', 'i', 'u', 'v',
  'ai', 'ei', 'ui', 'ao', 'ou', 'iu',
  'ie', 'ue', 'er',
  'an', 'en', 'in', 'un',
  'ang', 'eng', 'ing', 'ong',
  'ia', 'iao', 'ian', 'iang', 'iong',
  'ua', 'uo', 'uai', 'uan', 'uang'
];

export const VALID_KEY_CHAR_RE = /^[a-z;]$/i;
export const VALID_OVERRIDE_CODE_RE = /^[a-z;]{2}$/i;
const ILLEGAL_NAME_CHARS_RE = /[<>"'`&\u0000-\u001F\u007F]/;

export interface ValidationGateState {
  passed: boolean;
  message: string;
}

export interface CustomSchemeValidationResult {
  valid: boolean;
  gates: {
    format: ValidationGateState;
    completeness: ValidationGateState;
    keyLegality: ValidationGateState;
    duplicateId: ValidationGateState;
  };
  errors: string[];
  duplicateDetected: boolean;
  existingName?: string;
  suggestedNewId?: CustomSchemeId;
  scheme?: CustomShuangpinScheme;
}

export const STANDARD_CUSTOM_SCHEME_TEMPLATE: CustomShuangpinScheme = {
  version: 1,
  id: 'custom_demo_shuangpin',
  name: '示例自定义方案',
  author: '诊友自制',
  initials: {
    zh: 'v',
    ch: 'i',
    sh: 'u'
  },
  finals: {
    a: 'a',
    o: 'o',
    e: 'e',
    i: 'i',
    u: 'u',
    v: 'y',
    ai: 'l',
    ei: 'z',
    ui: 'v',
    ao: 'k',
    ou: 'b',
    iu: 'q',
    ie: 'x',
    ue: 't',
    ve: 't',
    er: 'r',
    an: 'j',
    en: 'f',
    in: 'n',
    un: 'p',
    ang: 'h',
    eng: 'g',
    ing: ';',
    ong: 's',
    ia: 'w',
    iao: 'c',
    ian: 'm',
    iang: 'd',
    iong: 's',
    ua: 'w',
    uo: 'o',
    uai: 'y',
    uan: 'r',
    uang: 'd'
  },
  zeroInitial: {
    mode: 'fixed_key',
    fixedKey: 'o',
    overrides: {
      a: 'oa',
      ang: 'oh'
    }
  }
};

export const STANDARD_CUSTOM_SCHEME_TEMPLATE_JSON = JSON.stringify(
  STANDARD_CUSTOM_SCHEME_TEMPLATE,
  null,
  2
);

export function sanitizeSchemeDisplayName(raw: string): string {
  return String(raw || '')
    .replace(/<[^>]*>/g, '')
    .replace(/[<>"'`&\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizeBoardSchemeName(
  raw: string | null | undefined
): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = sanitizeSchemeDisplayName(raw);
  if (!cleaned) return null;
  return Array.from(cleaned).slice(0, 10).join('');
}

export function normalizeCustomSchemeId(
  rawId: string | undefined,
  fallbackName: string
): CustomSchemeId {
  const source = (rawId || '').trim() || fallbackName.trim();
  let slug = source
    .toLowerCase()
    .replace(/^custom_+/i, '')
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');

  if (!slug) {
    slug = `scheme_${Date.now().toString(36)}`;
  }
  return `custom_${slug}`;
}

export function generateUniqueCustomId(
  baseId: CustomSchemeId,
  existingIds: Set<string>
): CustomSchemeId {
  if (!existingIds.has(baseId)) return baseId;
  let counter = 2;
  while (existingIds.has(`${baseId}_${counter}`)) {
    counter += 1;
  }
  return `${baseId}_${counter}`;
}

/**
 * Deterministic zero-initial encoder supporting overrides, fixed_key,
 * first_letter, and custom_map with safe 2-key fallback.
 */
export function encodeZeroInitial(
  pinyin: string,
  scheme: Pick<CustomShuangpinScheme, 'finals' | 'zeroInitial'>
): string {
  const py = String(pinyin || '').toLowerCase().trim();
  if (!py) return '';

  const zi = scheme.zeroInitial || { mode: 'first_letter' as ZeroInitialMode };
  const override = zi.overrides?.[py];
  if (typeof override === 'string' && VALID_OVERRIDE_CODE_RE.test(override)) {
    return override.toLowerCase();
  }

  if (zi.mode === 'fixed_key') {
    const fk =
      typeof zi.fixedKey === 'string' && VALID_KEY_CHAR_RE.test(zi.fixedKey)
        ? zi.fixedKey.toLowerCase()
        : 'o';
    const second = (scheme.finals?.[py] || py[0] || 'a').toLowerCase();
    return fk + second;
  }

  if (zi.mode === 'first_letter') {
    if (py.length === 1) return py + py;
    if (py.length === 2) return py;
    const second = (scheme.finals?.[py] || py[py.length - 1] || 'o').toLowerCase();
    return py[0] + second;
  }

  // custom_map fallback when syllable is not listed in overrides
  if (py.length === 1) return py + py;
  if (py.length === 2) return py;
  const fallbackSecond = (scheme.finals?.[py] || py[1] || 'o').toLowerCase();
  return py[0] + fallbackSecond;
}

export function validateCustomSchemeJson(
  rawText: string,
  existingSchemes: CustomShuangpinScheme[] = []
): CustomSchemeValidationResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      valid: false,
      gates: {
        format: { passed: false, message: '请粘贴 JSON 文本或上传 .json 文件' },
        completeness: { passed: false, message: '等待格式校验通过' },
        keyLegality: { passed: false, message: '等待格式校验通过' },
        duplicateId: { passed: false, message: '等待格式校验通过' }
      },
      errors: ['请先输入或上传自定义双拼方案 JSON'],
      duplicateDetected: false
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err) {
    const msg = `JSON 语法解析失败：${err instanceof Error ? err.message : '格式错误'}`;
    return {
      valid: false,
      gates: {
        format: { passed: false, message: msg },
        completeness: { passed: false, message: '未检测（JSON 解析失败）' },
        keyLegality: { passed: false, message: '未检测（JSON 解析失败）' },
        duplicateId: { passed: false, message: '未检测（JSON 解析失败）' }
      },
      errors: [msg],
      duplicateDetected: false
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    const msg = '根节点必须是 JSON 对象（{ ... }）';
    return {
      valid: false,
      gates: {
        format: { passed: false, message: msg },
        completeness: { passed: false, message: '未检测' },
        keyLegality: { passed: false, message: '未检测' },
        duplicateId: { passed: false, message: '未检测' }
      },
      errors: [msg],
      duplicateDetected: false
    };
  }

  const obj = parsed as Record<string, unknown>;
  const errors: string[] = [];

  // Gate 1: Format, version, name & zeroInitial.mode
  const formatIssues: string[] = [];
  if (obj.version !== 1) {
    formatIssues.push('version 必须为数字 1');
  }

  const rawName = typeof obj.name === 'string' ? obj.name.trim() : '';
  if (!rawName) {
    formatIssues.push('name 必须为非空字符串');
  } else if (ILLEGAL_NAME_CHARS_RE.test(rawName)) {
    formatIssues.push('name 包含非法字符（禁止 < > " \' & 或控制字符）');
  } else {
    const cleanName = sanitizeSchemeDisplayName(rawName);
    const len = Array.from(cleanName).length;
    if (len < 1 || len > 12) {
      formatIssues.push(`name 长度需为 1–12 个字符（当前 ${len} 字）`);
    }
  }

  const rawZi = obj.zeroInitial;
  const ziObj =
    rawZi && typeof rawZi === 'object' && !Array.isArray(rawZi)
      ? (rawZi as Record<string, unknown>)
      : null;
  const ziMode = ziObj?.mode;
  if (
    ziMode !== 'fixed_key' &&
    ziMode !== 'first_letter' &&
    ziMode !== 'custom_map'
  ) {
    formatIssues.push(
      'zeroInitial.mode 必须为 "fixed_key"、"first_letter" 或 "custom_map"'
    );
  }

  const formatGate: ValidationGateState =
    formatIssues.length === 0
      ? { passed: true, message: '格式校验通过（version=1，名称合法）' }
      : { passed: false, message: formatIssues.join('；') };
  if (!formatGate.passed) errors.push(formatGate.message);

  // Gate 2: Completeness (zh/ch/sh + all 33 required standard finals)
  const rawInitials =
    obj.initials && typeof obj.initials === 'object' && !Array.isArray(obj.initials)
      ? (obj.initials as Record<string, unknown>)
      : null;
  const rawFinals =
    obj.finals && typeof obj.finals === 'object' && !Array.isArray(obj.finals)
      ? (obj.finals as Record<string, unknown>)
      : null;

  const missingInitials: string[] = [];
  for (const reqInit of ['zh', 'ch', 'sh']) {
    const val = rawInitials?.[reqInit];
    if (typeof val !== 'string' || val.trim().length === 0) {
      missingInitials.push(reqInit);
    }
  }

  const missingFinals: string[] = [];
  for (const reqFinal of REQUIRED_STANDARD_FINALS) {
    const val = rawFinals?.[reqFinal];
    if (typeof val !== 'string' || val.trim().length === 0) {
      missingFinals.push(reqFinal);
    }
  }

  const completenessParts: string[] = [];
  if (!rawInitials) {
    completenessParts.push('缺少 initials 对象');
  } else if (missingInitials.length > 0) {
    completenessParts.push(`缺少翘舌声母：${missingInitials.join(', ')}`);
  }
  if (!rawFinals) {
    completenessParts.push('缺少 finals 对象');
  } else if (missingFinals.length > 0) {
    completenessParts.push(
      `缺少标准韵母（${missingFinals.length} 项）：${missingFinals.join(', ')}`
    );
  }

  const completenessGate: ValidationGateState =
    completenessParts.length === 0
      ? {
          passed: true,
          message: `键位完整（zh/ch/sh 及 ${REQUIRED_STANDARD_FINALS.length} 项标准韵母齐全）`
        }
      : { passed: false, message: completenessParts.join('；') };
  if (!completenessGate.passed) errors.push(completenessGate.message);

  // Gate 3: Key legality (/^[a-z;]$/i for mappings, /^[a-z;]{2}$/i for overrides)
  const illegalKeyIssues: string[] = [];

  if (rawInitials) {
    for (const [k, v] of Object.entries(rawInitials)) {
      if (typeof v !== 'string' || !VALID_KEY_CHAR_RE.test(v)) {
        illegalKeyIssues.push(
          `声母 "${k}" 的键值 ${JSON.stringify(v)} 非法（仅限 a-z 或 ;）`
        );
      }
    }
  }

  if (rawFinals) {
    for (const [k, v] of Object.entries(rawFinals)) {
      if (typeof v !== 'string' || !VALID_KEY_CHAR_RE.test(v)) {
        illegalKeyIssues.push(
          `韵母 "${k}" 的键值 ${JSON.stringify(v)} 非法（仅限 a-z 或 ;）`
        );
      }
    }
  }

  if (ziObj?.fixedKey !== undefined) {
    if (typeof ziObj.fixedKey !== 'string' || !VALID_KEY_CHAR_RE.test(ziObj.fixedKey)) {
      illegalKeyIssues.push(
        `zeroInitial.fixedKey=${JSON.stringify(ziObj.fixedKey)} 非法（仅限 a-z 或 ;）`
      );
    }
  } else if (ziMode === 'fixed_key') {
    illegalKeyIssues.push('zeroInitial.mode 为 fixed_key 时需提供合法的 fixedKey');
  }

  if (ziObj?.overrides !== undefined) {
    if (
      !ziObj.overrides ||
      typeof ziObj.overrides !== 'object' ||
      Array.isArray(ziObj.overrides)
    ) {
      illegalKeyIssues.push('zeroInitial.overrides 必须是键值对象');
    } else {
      for (const [py, code] of Object.entries(
        ziObj.overrides as Record<string, unknown>
      )) {
        if (typeof code !== 'string' || !VALID_OVERRIDE_CODE_RE.test(code)) {
          illegalKeyIssues.push(
            `零声母特例 "${py}" 的双拼码 ${JSON.stringify(code)} 非法（须为 2 个 a-z 或 ; 字符）`
          );
        }
      }
    }
  }

  const keyLegalityGate: ValidationGateState =
    illegalKeyIssues.length === 0
      ? { passed: true, message: '按键映射均合法（仅包含 a-z 与 ;）' }
      : {
          passed: false,
          message:
            illegalKeyIssues.slice(0, 3).join('；') +
            (illegalKeyIssues.length > 3
              ? `（另有 ${illegalKeyIssues.length - 3} 项）`
              : '')
        };
  if (!keyLegalityGate.passed) errors.push(keyLegalityGate.message);

  // Gate 4: Prefix enforcement & duplicate ID check
  const cleanName = sanitizeSchemeDisplayName(rawName) || '自定义方案';
  const normalizedId = normalizeCustomSchemeId(
    typeof obj.id === 'string' ? obj.id : undefined,
    cleanName
  );
  const existingMap = new Map(existingSchemes.map((s) => [s.id, s]));
  const existing = existingMap.get(normalizedId);
  const existingIds = new Set(existingSchemes.map((s) => s.id));
  const suggestedNewId = existing
    ? generateUniqueCustomId(normalizedId, existingIds)
    : undefined;

  const duplicateIdGate: ValidationGateState = existing
    ? {
        passed: true,
        message: `检测到同 ID 方案「${existing.name}」(${normalizedId})，可选择覆盖或另存为 ${suggestedNewId}`
      }
    : {
        passed: true,
        message: `方案 ID 可用：${normalizedId}`
      };

  const gatesPass =
    formatGate.passed && completenessGate.passed && keyLegalityGate.passed;

  if (!gatesPass) {
    return {
      valid: false,
      gates: {
        format: formatGate,
        completeness: completenessGate,
        keyLegality: keyLegalityGate,
        duplicateId: duplicateIdGate
      },
      errors,
      duplicateDetected: Boolean(existing),
      existingName: existing?.name,
      suggestedNewId
    };
  }

  const normalizedInitials: CustomShuangpinScheme['initials'] = {
    zh: String(rawInitials!.zh).toLowerCase(),
    ch: String(rawInitials!.ch).toLowerCase(),
    sh: String(rawInitials!.sh).toLowerCase()
  };
  for (const [k, v] of Object.entries(rawInitials!)) {
    normalizedInitials[k.toLowerCase()] = String(v).toLowerCase();
  }

  const normalizedFinals: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawFinals!)) {
    normalizedFinals[k.toLowerCase()] = String(v).toLowerCase();
  }
  if (!normalizedFinals.ve && normalizedFinals.ue) {
    normalizedFinals.ve = normalizedFinals.ue;
  }

  const normalizedOverrides: Record<string, string> | undefined =
    ziObj?.overrides && typeof ziObj.overrides === 'object'
      ? Object.fromEntries(
          Object.entries(ziObj.overrides as Record<string, string>).map(([k, v]) => [
            k.toLowerCase(),
            v.toLowerCase()
          ])
        )
      : undefined;

  const cleanAuthor =
    typeof obj.author === 'string'
      ? sanitizeSchemeDisplayName(obj.author)
      : undefined;

  const updatedAt =
    typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) && obj.updatedAt > 0
      ? obj.updatedAt
      : undefined;

  const scheme: CustomShuangpinScheme = {
    version: 1,
    id: normalizedId,
    name: cleanName,
    ...(cleanAuthor ? { author: cleanAuthor } : {}),
    ...(updatedAt !== undefined ? { updatedAt } : {}),
    initials: normalizedInitials,
    finals: normalizedFinals,
    zeroInitial: {
      mode: ziMode as ZeroInitialMode,
      ...(typeof ziObj?.fixedKey === 'string'
        ? { fixedKey: ziObj.fixedKey.toLowerCase() }
        : {}),
      ...(normalizedOverrides ? { overrides: normalizedOverrides } : {})
    }
  };

  return {
    valid: true,
    gates: {
      format: formatGate,
      completeness: completenessGate,
      keyLegality: keyLegalityGate,
      duplicateId: duplicateIdGate
    },
    errors: [],
    duplicateDetected: Boolean(existing),
    existingName: existing?.name,
    suggestedNewId,
    scheme
  };
}

export function customSchemeToRuntime(
  custom: CustomShuangpinScheme
): ShuangpinScheme {
  const initials: Record<string, string> = {
    ...COMMON_SINGLE_INITIALS,
    ...custom.initials
  };
  const finals: Record<string, string> = {
    ...custom.finals,
    ve: custom.finals.ve || custom.finals.ue
  };

  const usesSemicolon =
    Object.values(initials).some((v) => v === ';') ||
    Object.values(finals).some((v) => v === ';') ||
    custom.zeroInitial.fixedKey === ';' ||
    Object.values(custom.zeroInitial.overrides || {}).some((v) => v.includes(';'));

  const zh = (initials.zh || 'v').toUpperCase();
  const ch = (initials.ch || 'i').toUpperCase();
  const sh = (initials.sh || 'u').toUpperCase();

  let zeroDesc = '零声母：首字母/双写';
  if (custom.zeroInitial.mode === 'fixed_key') {
    zeroDesc = `零声母：${(custom.zeroInitial.fixedKey || 'o').toUpperCase()}+韵母`;
  } else if (custom.zeroInitial.mode === 'custom_map') {
    zeroDesc = '零声母：自定义特例';
  }

  const id = custom.id.startsWith('custom_')
    ? (custom.id as CustomSchemeId)
    : normalizeCustomSchemeId(custom.id, custom.name);

  return createScheme({
    id,
    name: custom.name,
    shortName: Array.from(custom.name).slice(0, 6).join(''),
    englishName: 'CUSTOM',
    usesSemicolon,
    zeroInitialMode:
      custom.zeroInitial.mode === 'fixed_key' ? 'fixed_o' : 'double_or_first_final',
    isCustom: true,
    author: custom.author,
    customZeroInitial: custom.zeroInitial,
    summaryRule: `${custom.name}：${zh} = zh · ${ch} = ch · ${sh} = sh · ${zeroDesc}`,
    previewBadges: [
      `zh→${zh} ch→${ch} sh→${sh}`,
      zeroDesc,
      usesSemicolon ? '27键(含;)' : '26键'
    ],
    initials,
    finals
  });
}

export function loadCustomSchemes(): CustomShuangpinScheme[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CUSTOM_SCHEMES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const validSchemes: CustomShuangpinScheme[] = [];
    const seenIds = new Set<string>();
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const check = validateCustomSchemeJson(JSON.stringify(item), []);
      if (check.valid && check.scheme && !seenIds.has(check.scheme.id)) {
        seenIds.add(check.scheme.id);
        validSchemes.push(check.scheme);
      }
    }
    return validSchemes;
  } catch {
    return [];
  }
}

export function saveCustomSchemes(list: CustomShuangpinScheme[]): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    localStorage.setItem(CUSTOM_SCHEMES_STORAGE_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

export function getCustomSchemeRuntimeById(
  id: string
): ShuangpinScheme | null {
  const list = loadCustomSchemes();
  const found = list.find((s) => s.id === id);
  return found ? customSchemeToRuntime(found) : null;
}

export function upsertCustomScheme(
  list: CustomShuangpinScheme[],
  scheme: CustomShuangpinScheme,
  strategy: 'overwrite' | 'rename' = 'overwrite'
): { nextList: CustomShuangpinScheme[]; saved: CustomShuangpinScheme } {
  const existingIds = new Set(list.map((s) => s.id));
  const normalizedId = scheme.id.startsWith('custom_')
    ? (scheme.id as CustomSchemeId)
    : normalizeCustomSchemeId(scheme.id, scheme.name);
  const now = Date.now();

  if (existingIds.has(normalizedId)) {
    if (strategy === 'rename') {
      const nextId = generateUniqueCustomId(normalizedId, existingIds);
      const saved: CustomShuangpinScheme = {
        ...scheme,
        id: nextId,
        updatedAt: now
      };
      return { nextList: [...list, saved], saved };
    }
    const saved: CustomShuangpinScheme = {
      ...scheme,
      id: normalizedId,
      updatedAt: now
    };
    return {
      nextList: list.map((item) => (item.id === normalizedId ? saved : item)),
      saved
    };
  }

  const saved: CustomShuangpinScheme = {
    ...scheme,
    id: normalizedId,
    updatedAt: now
  };
  return { nextList: [...list, saved], saved };
}

export function deleteCustomScheme(
  list: CustomShuangpinScheme[],
  id: string
): CustomShuangpinScheme[] {
  return list.filter((s) => s.id !== id);
}

export function exportCustomSchemeJson(scheme: CustomShuangpinScheme): string {
  return JSON.stringify(scheme, null, 2);
}
