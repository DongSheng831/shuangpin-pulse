import type { CampCategory } from '../corpus/presets';
import { encodeSyllable, type HanToken } from '../pinyin/coreEncoder';
import { isAdjacentKey } from '../schemes/keyboardLayout';
import { listSchemes } from '../schemes/registry';
import type { ShuangpinScheme } from '../schemes/types';

export type PhoneticDimKey = 'nasal' | 'retroflex' | 'nlfh';
export type MotorDimKey =
  | 'adjacent'
  | 'scheme_map'
  | 'zero_initial'
  | 'transpose'
  | 'fullpy'
  | 'cross_scheme';
export type DiagDimensionKey = PhoneticDimKey | MotorDimKey;
export type DiagCategoryKey = 'phonetic' | 'mapping' | 'habit' | 'physical';

export const PHONETIC_DIMS: PhoneticDimKey[] = ['nasal', 'retroflex', 'nlfh'];
export const MOTOR_DIMS: MotorDimKey[] = [
  'adjacent',
  'scheme_map',
  'zero_initial',
  'transpose',
  'fullpy',
  'cross_scheme'
];
export const ALL_DIAG_DIMS: DiagDimensionKey[] = [...PHONETIC_DIMS, ...MOTOR_DIMS];
export const TOTAL_DIAG_DIMS = ALL_DIAG_DIMS.length;

export const DIAG_CATEGORY_GROUPS: Array<{
  key: DiagCategoryKey;
  label: string;
  dims: DiagDimensionKey[];
}> = [
  { key: 'phonetic', label: '语音基础', dims: ['nasal', 'retroflex', 'nlfh'] },
  { key: 'mapping', label: '映射记忆', dims: ['scheme_map', 'zero_initial'] },
  { key: 'habit', label: '习惯迁移', dims: ['fullpy', 'cross_scheme'] },
  { key: 'physical', label: '物理操作', dims: ['adjacent', 'transpose'] }
];

export interface DiagDimensionMeta {
  key: DiagDimensionKey;
  name: string;
  group: 'phonetic' | 'motor';
  category: DiagCategoryKey;
  categoryShort: string;
  camp: CampCategory;
  actionLabel: string;
  desc: string;
}

export interface DiagnosisResult {
  dimension: DiagDimensionKey;
  badge: string;
  badgeClass: 'badge-phonetic' | 'badge-motor' | 'badge-habit';
  title: string;
  tip: string;
  exampleLabel: string;
}

export function getDimensionMeta(
  scheme: ShuangpinScheme
): Record<DiagDimensionKey, DiagDimensionMeta> {
  const zh = scheme.initials.zh.toUpperCase();
  const ch = scheme.initials.ch.toUpperCase();
  const sh = scheme.initials.sh.toUpperCase();
  let zeroRule =
    scheme.zeroInitialMode === 'fixed_o'
      ? '零声母固定以 O 引导（如 啊=OA）'
      : '零声母按音节首字母自映射/引导';
  if (scheme.customZeroInitial) {
    if (scheme.customZeroInitial.mode === 'fixed_key') {
      const fk = (scheme.customZeroInitial.fixedKey || 'o').toUpperCase();
      zeroRule = `零声母固定以 ${fk} 引导`;
    } else if (scheme.customZeroInitial.mode === 'custom_map') {
      zeroRule = '零声母按自定义特例映射表编码';
    } else {
      zeroRule = '零声母按音节首字母自映射/引导';
    }
  }

  return {
    nasal: {
      key: 'nasal',
      name: '前后鼻音混淆',
      group: 'phonetic',
      category: 'phonetic',
      categoryShort: '语音',
      camp: 'nasal',
      actionLabel: '练前后鼻音',
      desc: 'in/ing · en/eng · an/ang 分不清'
    },
    retroflex: {
      key: 'retroflex',
      name: '平翘舌混淆',
      group: 'phonetic',
      category: 'phonetic',
      categoryShort: '语音',
      camp: 'retroflex',
      actionLabel: '练平翘舌',
      desc: `z/zh(${zh}) · c/ch(${ch}) · s/sh(${sh}) 混淆`
    },
    nlfh: {
      key: 'nlfh',
      name: 'n/l & f/h 混淆',
      group: 'phonetic',
      category: 'phonetic',
      categoryShort: '语音',
      camp: 'nlfh',
      actionLabel: '练 n/l·f/h',
      desc: '鼻边音 n/l 或唇齿音 f/h 混淆'
    },
    scheme_map: {
      key: 'scheme_map',
      name: `${scheme.name}韵母盲区`,
      group: 'motor',
      category: 'mapping',
      categoryShort: '映射',
      camp: 'scheme_keys',
      actionLabel: '练方案盲区',
      desc: '声母正确，但当前方案韵母键位未熟'
    },
    zero_initial: {
      key: 'zero_initial',
      name: '零声母规则遗忘',
      group: 'motor',
      category: 'mapping',
      categoryShort: '映射',
      camp: 'scheme_keys',
      actionLabel: '练方案盲区',
      desc: zeroRule
    },
    fullpy: {
      key: 'fullpy',
      name: '全拼习惯干扰',
      group: 'motor',
      category: 'habit',
      categoryShort: '习惯',
      camp: 'scheme_keys',
      actionLabel: '练方案盲区',
      desc: `下意识按了全拼首字母（未切至 ${zh}/${ch}/${sh}）`
    },
    cross_scheme: {
      key: 'cross_scheme',
      name: '跨方案键位干扰',
      group: 'motor',
      category: 'habit',
      categoryShort: '习惯',
      camp: 'scheme_keys',
      actionLabel: '练方案盲区',
      desc: '敲成了其他双拼方案的编码'
    },
    adjacent: {
      key: 'adjacent',
      name: '相邻键物理误触',
      group: 'motor',
      category: 'physical',
      categoryShort: '指法',
      camp: 'mixed',
      actionLabel: '练综合节奏',
      desc: '脑子想对了，但手指偏到 QWERTY 相邻键'
    },
    transpose: {
      key: 'transpose',
      name: '抢键倒序 / 顺拐',
      group: 'motor',
      category: 'physical',
      categoryShort: '指法',
      camp: 'mixed',
      actionLabel: '练综合节奏',
      desc: '两键顺序按反（声母与韵母键颠倒）'
    }
  };
}

/**
 * Computes time + streak decayed severity weight for a diagnosis bucket.
 * - 7-day half-life time decay
 * - streak decay: each recent correct hit on related chars attenuates old weight
 */
export function computeDecayedWeight(
  bucket:
    | {
        count: number;
        lastErrorAt?: number;
        recentCorrectStreak?: number;
      }
    | undefined,
  now = Date.now()
): number {
  if (!bucket || bucket.count <= 0) return 0;
  const lastErr = bucket.lastErrorAt || 0;
  const daysElapsed = lastErr > 0 ? Math.max(0, (now - lastErr) / 86400000) : 0;
  const timeFactor = Math.pow(0.5, daysElapsed / 7);
  const streak = Math.max(0, bucket.recentCorrectStreak || 0);
  const streakFactor = 1 / (1 + streak * 0.25);
  return Math.round(bucket.count * timeFactor * streakFactor * 100) / 100;
}

const NASAL_PAIRS: Array<[string, string, string]> = [
  ['in', 'ing', 'in / ing'],
  ['en', 'eng', 'en / eng'],
  ['an', 'ang', 'an / ang']
];

const RETROFLEX_PAIRS: Array<[string, string, string]> = [
  ['z', 'zh', 'z / zh'],
  ['c', 'ch', 'c / ch'],
  ['s', 'sh', 's / sh']
];

export function diagnoseError(
  target: HanToken,
  typedCode: string,
  scheme: ShuangpinScheme
): DiagnosisResult {
  const exp = target.code;
  const e1 = exp[0];
  const e2 = exp[1];
  const t1 = typedCode[0];
  const t2 = typedCode[1];
  const toneStr = target.tonePinyin || target.pinyin;
  const exampleLabel = `${target.char}(${toneStr} ${exp.toUpperCase()}≠${typedCode.toUpperCase()})`;
  const title = `${target.char} ${toneStr} [${exp.toUpperCase()}] ≠ [${typedCode.toUpperCase()}]`;

  // 1. 抢键倒序 / 左右手顺拐（两键刚好按反）
  if (t1 === e2 && t2 === e1 && e1 !== e2) {
    return {
      dimension: 'transpose',
      badge: '抢键倒序',
      badgeClass: 'badge-habit',
      title,
      tip: '声母与韵母键按反了，先稳住第 1 键声母再落第 2 键韵母。',
      exampleLabel
    };
  }

  // 2. 前后鼻音混淆
  if (t1 === e1) {
    for (const [fFront, fBack, label] of NASAL_PAIRS) {
      if (target.final === fFront || target.final === fBack) {
        const kFront = scheme.finals[fFront];
        const kBack = scheme.finals[fBack];
        if (kFront && kBack && kFront !== kBack) {
          const isShouldFront = target.final === fFront;
          const expectedPairKey = isShouldFront ? kBack : kFront;
          if (t2 === expectedPairKey) {
            return {
              dimension: 'nasal',
              badge: `前后鼻音 · ${label}`,
              badgeClass: 'badge-phonetic',
              title,
              tip: isShouldFront
                ? `这是前鼻音 ${fFront}（键 ${kFront.toUpperCase()}）：收尾时舌尖顶住上牙龈，声音偏扁短促。`
                : `这是后鼻音 ${fBack}（键 ${kBack.toUpperCase()}）：舌尖放松下沉、舌根后抬，喉咙后部共鸣。`,
              exampleLabel
            };
          }
        }
      }
    }
  }

  // 3. 平翘舌混淆
  if (t2 === e2) {
    for (const [iFlat, iCurl, label] of RETROFLEX_PAIRS) {
      if (target.initial === iFlat || target.initial === iCurl) {
        const kFlat = scheme.initials[iFlat];
        const kCurl = scheme.initials[iCurl];
        if (kFlat && kCurl && kFlat !== kCurl) {
          const isShouldCurl = target.initial === iCurl;
          const expectedWrongKey = isShouldCurl ? kFlat : kCurl;
          if (t1 === expectedWrongKey) {
            return {
              dimension: 'retroflex',
              badge: `平翘舌 · ${label}(${kCurl.toUpperCase()})`,
              badgeClass: 'badge-phonetic',
              title,
              tip: isShouldCurl
                ? `这是翘舌音 ${iCurl}（${scheme.name}键 ${kCurl.toUpperCase()}）：舌尖向硬腭前部翘起。`
                : `这是平舌音 ${iFlat}（键 ${kFlat.toUpperCase()}）：舌尖平伸轻抵上下门齿背。`,
              exampleLabel
            };
          }
        }
      }
    }

    // 4. n/l 与 f/h 混淆
    const keyN = scheme.initials.n || 'n';
    const keyL = scheme.initials.l || 'l';
    if (
      (target.initial === 'n' && t1 === keyL) ||
      (target.initial === 'l' && t1 === keyN)
    ) {
      return {
        dimension: 'nlfh',
        badge: '鼻边音 · n / l',
        badgeClass: 'badge-phonetic',
        title,
        tip:
          target.initial === 'n'
            ? '这是鼻音 n：捏住鼻子发不出声，气流从鼻腔透出。'
            : '这是边音 l：舌尖弹开，气流从舌头两侧畅通流出。',
        exampleLabel
      };
    }

    const keyF = scheme.initials.f || 'f';
    const keyH = scheme.initials.h || 'h';
    if (
      (target.initial === 'f' && t1 === keyH) ||
      (target.initial === 'h' && t1 === keyF)
    ) {
      return {
        dimension: 'nlfh',
        badge: '唇齿音 · f / h',
        badgeClass: 'badge-phonetic',
        title,
        tip:
          target.initial === 'f'
            ? '这是唇齿音 f：上门牙轻轻咬住下嘴唇摩擦出气。'
            : '这是舌根音 h：嘴唇不碰牙齿，气流直接从喉咙呼出。',
        exampleLabel
      };
    }
  }

  // 5. 零声母规则遗忘
  if (!target.initial) {
    const isNonAdjacentLeadErr = t1 !== e1 && !isAdjacentKey(e1, t1);
    const isDirectFullPySlip =
      typedCode === target.pinyin.slice(0, 2) && typedCode !== exp;
    if (isNonAdjacentLeadErr || isDirectFullPySlip) {
      let ruleHint =
        scheme.zeroInitialMode === 'fixed_o'
          ? `${scheme.name}零声母固定用 O 引导，例如「${target.char}」应敲 ${exp.toUpperCase()}。`
          : `${scheme.name}零声母以音节首字母引导（单字母韵母双击），「${target.char}」应敲 ${exp.toUpperCase()}。`;
      if (scheme.customZeroInitial?.mode === 'fixed_key') {
        const fk = (scheme.customZeroInitial.fixedKey || 'o').toUpperCase();
        ruleHint = `${scheme.name}零声母固定用 ${fk} 引导，「${target.char}」应敲 ${exp.toUpperCase()}。`;
      } else if (scheme.customZeroInitial?.mode === 'custom_map') {
        ruleHint = `${scheme.name}零声母采用自定义映射，「${target.char}」应敲 ${exp.toUpperCase()}。`;
      }
      return {
        dimension: 'zero_initial',
        badge: '零声母规则遗忘',
        badgeClass: 'badge-motor',
        title,
        tip: ruleHint,
        exampleLabel
      };
    }
  }

  // 6. 全拼习惯干扰（如 zh/ch/sh 下意识敲了 z/c/s，或长音节直接按全拼前两字母）
  if (
    ['zh', 'ch', 'sh'].includes(target.initial) &&
    t1 === target.initial[0] &&
    e1 !== t1
  ) {
    const zh = scheme.initials.zh.toUpperCase();
    const ch = scheme.initials.ch.toUpperCase();
    const sh = scheme.initials.sh.toUpperCase();
    return {
      dimension: 'fullpy',
      badge: '全拼习惯干扰',
      badgeClass: 'badge-habit',
      title,
      tip: `${scheme.name}翘舌声母直接敲单键：zh→${zh} · ch→${ch} · sh→${sh}，不要按 ${t1.toUpperCase()}。`,
      exampleLabel
    };
  }
  if (
    target.pinyin.length >= 3 &&
    typedCode === target.pinyin.slice(0, 2) &&
    typedCode !== exp &&
    !(t1 === e1 && isAdjacentKey(e2, t2))
  ) {
    return {
      dimension: 'fullpy',
      badge: '全拼习惯干扰',
      badgeClass: 'badge-habit',
      title,
      tip: `你直接敲了全拼前两字母 ${typedCode.toUpperCase()}，${scheme.name}应直接压缩为两键 ${exp.toUpperCase()}。`,
      exampleLabel
    };
  }

  // 7. 跨方案键位干扰（按成了其他主流双拼方案的编码）
  for (const other of listSchemes()) {
    if (other.id === scheme.id) continue;
    const otherEnc = encodeSyllable(target.pinyin, other);
    if (otherEnc && otherEnc.code === typedCode && typedCode !== exp) {
      return {
        dimension: 'cross_scheme',
        badge: `跨方案干扰 · ${other.shortName}`,
        badgeClass: 'badge-habit',
        title,
        tip: `你按出了「${other.name}」的编码 ${typedCode.toUpperCase()}，当前「${scheme.name}」应敲 ${exp.toUpperCase()}。`,
        exampleLabel
      };
    }
  }

  // 8. QWERTY 物理相邻键误触（支持 ; 键）
  if (
    (t1 === e1 && isAdjacentKey(e2, t2)) ||
    (t2 === e2 && isAdjacentKey(e1, t1))
  ) {
    const slipped =
      t1 === e1
        ? `${t2.toUpperCase()}→${e2.toUpperCase()}`
        : `${t1.toUpperCase()}→${e1.toUpperCase()}`;
    return {
      dimension: 'adjacent',
      badge: '相邻键误触',
      badgeClass: 'badge-motor',
      title,
      tip: `大概率不是拼音问题，而是手指偏移到了相邻键（误触 ${slipped}）。`,
      exampleLabel
    };
  }

  // 9. 当前方案韵母键位盲区
  const labelInfo = scheme.keyLabels[e2]?.sub || e2;
  return {
    dimension: 'scheme_map',
    badge: `${scheme.name}韵母盲区`,
    badgeClass: 'badge-motor',
    title,
    tip: `强化${scheme.name}韵母映射：键 ${e2.toUpperCase()} = [${labelInfo}]，已为你点亮底部对应键位。`,
    exampleLabel
  };
}
