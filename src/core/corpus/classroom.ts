import { encodeSyllable } from '../pinyin/coreEncoder';
import type { ShuangpinScheme } from '../schemes/types';

export type ClassroomTab = 'nasal' | 'retroflex' | 'nlfh' | 'families' | 'quiz';

interface RawPhonemeItem {
  char: string;
  tonePy: string;
  plainPy: string;
}

interface RawPairItem {
  label: string;
  a: RawPhonemeItem;
  b: RawPhonemeItem;
}

export interface RenderedPhonemeItem {
  char: string;
  tonePy: string;
  code: string;
}

export interface RenderedPairItem {
  tip: string;
  a: RenderedPhonemeItem;
  b: RenderedPhonemeItem;
}

export interface ClassroomSection {
  rule: string;
  pairs: RenderedPairItem[];
}

export interface QuizQuestion {
  opts: [RenderedPhonemeItem, RenderedPhonemeItem];
}

const RAW_NASAL_PAIRS: RawPairItem[] = [
  { label: 'in vs ing', a: { char: '进', tonePy: 'jìn', plainPy: 'jin' }, b: { char: '经', tonePy: 'jīng', plainPy: 'jing' } },
  { label: 'in vs ing', a: { char: '新', tonePy: 'xīn', plainPy: 'xin' }, b: { char: '星', tonePy: 'xīng', plainPy: 'xing' } },
  { label: 'en vs eng', a: { char: '真', tonePy: 'zhēn', plainPy: 'zhen' }, b: { char: '正', tonePy: 'zhèng', plainPy: 'zheng' } },
  { label: 'en vs eng', a: { char: '门', tonePy: 'mén', plainPy: 'men' }, b: { char: '梦', tonePy: 'mèng', plainPy: 'meng' } },
  { label: 'an vs ang', a: { char: '反', tonePy: 'fǎn', plainPy: 'fan' }, b: { char: '放', tonePy: 'fàng', plainPy: 'fang' } },
  { label: 'an vs ang', a: { char: '蓝', tonePy: 'lán', plainPy: 'lan' }, b: { char: '狼', tonePy: 'láng', plainPy: 'lang' } }
];

const RAW_RETROFLEX_PAIRS: RawPairItem[] = [
  { label: 'z vs zh', a: { char: '资', tonePy: 'zī', plainPy: 'zi' }, b: { char: '知', tonePy: 'zhī', plainPy: 'zhi' } },
  { label: 'z vs zh', a: { char: '早', tonePy: 'zǎo', plainPy: 'zao' }, b: { char: '找', tonePy: 'zhǎo', plainPy: 'zhao' } },
  { label: 'c vs ch', a: { char: '次', tonePy: 'cì', plainPy: 'ci' }, b: { char: '吃', tonePy: 'chī', plainPy: 'chi' } },
  { label: 'c vs ch', a: { char: '仓', tonePy: 'cāng', plainPy: 'cang' }, b: { char: '昌', tonePy: 'chāng', plainPy: 'chang' } },
  { label: 's vs sh', a: { char: '四', tonePy: 'sì', plainPy: 'si' }, b: { char: '十', tonePy: 'shí', plainPy: 'shi' } },
  { label: 's vs sh', a: { char: '桑', tonePy: 'sāng', plainPy: 'sang' }, b: { char: '商', tonePy: 'shāng', plainPy: 'shang' } }
];

const RAW_NLFH_PAIRS: RawPairItem[] = [
  { label: 'n vs l', a: { char: '南', tonePy: 'nán', plainPy: 'nan' }, b: { char: '兰', tonePy: 'lán', plainPy: 'lan' } },
  { label: 'n vs l', a: { char: '年', tonePy: 'nián', plainPy: 'nian' }, b: { char: '连', tonePy: 'lián', plainPy: 'lian' } },
  { label: 'n vs l', a: { char: '女', tonePy: 'nǚ', plainPy: 'nv' }, b: { char: '旅', tonePy: 'lǚ', plainPy: 'lv' } },
  { label: 'f vs h', a: { char: '飞', tonePy: 'fēi', plainPy: 'fei' }, b: { char: '灰', tonePy: 'huī', plainPy: 'hui' } },
  { label: 'f vs h', a: { char: '发', tonePy: 'fā', plainPy: 'fa' }, b: { char: '花', tonePy: 'huā', plainPy: 'hua' } },
  { label: 'f vs h', a: { char: '房', tonePy: 'fáng', plainPy: 'fang' }, b: { char: '黄', tonePy: 'huáng', plainPy: 'huang' } }
];

function renderItem(item: RawPhonemeItem, scheme: ShuangpinScheme): RenderedPhonemeItem {
  const encoded = encodeSyllable(item.plainPy, scheme);
  return {
    char: item.char,
    tonePy: item.tonePy,
    code: (encoded?.code || '--').toUpperCase()
  };
}

export function getClassroomSection(
  tab: 'nasal' | 'retroflex' | 'nlfh',
  scheme: ShuangpinScheme
): ClassroomSection {
  const zh = scheme.initials.zh.toUpperCase();
  const ch = scheme.initials.ch.toUpperCase();
  const sh = scheme.initials.sh.toUpperCase();

  if (tab === 'nasal') {
    const kIn = scheme.finals.in.toUpperCase();
    const kIng = scheme.finals.ing.toUpperCase();
    const kEn = scheme.finals.en.toUpperCase();
    const kEng = scheme.finals.eng.toUpperCase();
    const kAn = scheme.finals.an.toUpperCase();
    const kAng = scheme.finals.ang.toUpperCase();
    return {
      rule: `核心口诀：前鼻音 (-n) 收尾舌尖抵上牙龈；后鼻音 (-ng) 舌尖放松、舌根后抬。${scheme.name}键位：in(${kIn})/ing(${kIng}) · en(${kEn})/eng(${kEng}) · an(${kAn})/ang(${kAng})。`,
      pairs: RAW_NASAL_PAIRS.map((p) => {
        const a = renderItem(p.a, scheme);
        const b = renderItem(p.b, scheme);
        return { tip: `${p.label} (${a.code[1]} vs ${b.code[1]})`, a, b };
      })
    };
  }

  if (tab === 'retroflex') {
    return {
      rule: `核心口诀：平舌音 (z/c/s) 舌尖平伸轻抵门齿背；翘舌音 (zh→${zh} / ch→${ch} / sh→${sh}) 舌尖向硬腭前部翘起。`,
      pairs: RAW_RETROFLEX_PAIRS.map((p) => {
        const a = renderItem(p.a, scheme);
        const b = renderItem(p.b, scheme);
        return { tip: `${p.label} (${a.code[0]} vs ${b.code[0]})`, a, b };
      })
    };
  }

  return {
    rule: '核心口诀：n 捏鼻发不出声（鼻音），l 舌尖弹开气流走两侧（边音）；f 上牙轻咬下唇，h 唇齿不碰喉咙直接呼气。',
    pairs: RAW_NLFH_PAIRS.map((p) => ({
      tip: p.label,
      a: renderItem(p.a, scheme),
      b: renderItem(p.b, scheme)
    }))
  };
}

export function getQuizPool(scheme: ShuangpinScheme): QuizQuestion[] {
  const raw: Array<[RawPhonemeItem, RawPhonemeItem]> = [
    [RAW_NASAL_PAIRS[0].a, RAW_NASAL_PAIRS[0].b],
    [RAW_NASAL_PAIRS[1].a, RAW_NASAL_PAIRS[1].b],
    [RAW_NASAL_PAIRS[2].a, RAW_NASAL_PAIRS[2].b],
    [RAW_NASAL_PAIRS[4].a, RAW_NASAL_PAIRS[4].b],
    [RAW_RETROFLEX_PAIRS[4].a, RAW_RETROFLEX_PAIRS[4].b],
    [RAW_RETROFLEX_PAIRS[1].a, RAW_RETROFLEX_PAIRS[1].b],
    [RAW_NLFH_PAIRS[0].a, RAW_NLFH_PAIRS[0].b],
    [RAW_NLFH_PAIRS[3].a, RAW_NLFH_PAIRS[3].b]
  ];

  return raw.map(([a, b]) => ({
    opts: [renderItem(a, scheme), renderItem(b, scheme)]
  }));
}
