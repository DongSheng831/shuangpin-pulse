import type { CampCategory } from '../corpus/presets';
import type { HanToken } from '../pinyin/encoder';
import { isAdjacentKey } from '../schemes/keyboardLayout';
import type { ShuangpinScheme } from '../schemes/types';

export type PhoneticDimKey = 'nasal' | 'retroflex' | 'nlfh';
export type MotorDimKey = 'adjacent' | 'scheme_map' | 'transpose' | 'fullpy';
export type DiagDimensionKey = PhoneticDimKey | MotorDimKey;

export const PHONETIC_DIMS: PhoneticDimKey[] = ['nasal', 'retroflex', 'nlfh'];
export const MOTOR_DIMS: MotorDimKey[] = ['adjacent', 'scheme_map', 'transpose', 'fullpy'];
export const ALL_DIAG_DIMS: DiagDimensionKey[] = [...PHONETIC_DIMS, ...MOTOR_DIMS];

export interface DiagDimensionMeta {
  key: DiagDimensionKey;
  name: string;
  group: 'phonetic' | 'motor';
  camp: CampCategory;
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
  return {
    nasal: {
      key: 'nasal',
      name: '前后鼻音混淆',
      group: 'phonetic',
      camp: 'nasal',
      desc: 'in/ing · en/eng · an/ang 分不清'
    },
    retroflex: {
      key: 'retroflex',
      name: '平翘舌混淆',
      group: 'phonetic',
      camp: 'retroflex',
      desc: `z/zh(${zh}) · c/ch(${ch}) · s/sh(${sh}) 混淆`
    },
    nlfh: {
      key: 'nlfh',
      name: 'n/l & f/h 混淆',
      group: 'phonetic',
      camp: 'nlfh',
      desc: '鼻边音 n/l 或唇齿音 f/h 混淆'
    },
    adjacent: {
      key: 'adjacent',
      name: '相邻键物理手滑',
      group: 'motor',
      camp: 'mixed',
      desc: '脑子想对了，但手指按偏到相邻键'
    },
    scheme_map: {
      key: 'scheme_map',
      name: `${scheme.name}韵母盲区`,
      group: 'motor',
      camp: 'scheme_keys',
      desc: '声母正确，但当前方案韵母键位未熟'
    },
    transpose: {
      key: 'transpose',
      name: '左右手抢跑倒序',
      group: 'motor',
      camp: 'mixed',
      desc: '两键顺序按反（声母与韵母键颠倒）'
    },
    fullpy: {
      key: 'fullpy',
      name: '全拼习惯干扰',
      group: 'motor',
      camp: 'scheme_keys',
      desc: `下意识按了全拼首字母（未切至 ${zh}/${ch}/${sh}）`
    }
  };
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

  // 1. 抢跑倒序（两键刚好按反）
  if (t1 === e2 && t2 === e1 && e1 !== e2) {
    return {
      dimension: 'transpose',
      badge: '抢跑倒序',
      badgeClass: 'badge-habit',
      title,
      tip: '声母与韵母键按反了，先稳住左手声母再落右手韵母。',
      exampleLabel
    };
  }

  // 2. 前后鼻音混淆（必须先校验 target.final 真实属于前后鼻音韵母，再比对当前方案配对键）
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

  // 3. 平翘舌混淆（校验 target.initial 真实属于 z/c/s/zh/ch/sh，并动态查找方案键位）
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

    // 4. n/l 与 f/h 混淆（校验 target.initial 真实属于 n/l/f/h）
    if (
      (target.initial === 'n' && t1 === 'l') ||
      (target.initial === 'l' && t1 === 'n')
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

    if (
      (target.initial === 'f' && t1 === 'h') ||
      (target.initial === 'h' && t1 === 'f')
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

  // 5. 全拼习惯干扰（如 zh/ch/sh 下意识敲了 z/c/s）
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

  // 6. 物理相邻键手滑（支持 ; 键）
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
      badge: '相邻键手滑',
      badgeClass: 'badge-motor',
      title,
      tip: `大概率不是拼音问题，而是手指偏移到了相邻键（误触 ${slipped}）。`,
      exampleLabel
    };
  }

  // 7. 当前方案韵母键位盲区
  const labelInfo = scheme.keyLabels[e2]?.sub || e2;
  return {
    dimension: 'scheme_map',
    badge: `${scheme.name}键位盲区`,
    badgeClass: 'badge-motor',
    title,
    tip: `强化${scheme.name}韵母映射：键 ${e2.toUpperCase()} = [${labelInfo}]，已为你点亮底部对应键位。`,
    exampleLabel
  };
}
