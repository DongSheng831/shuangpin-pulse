import {
  MOTOR_DIMS,
  PHONETIC_DIMS,
  type DiagDimensionKey
} from '../diagnosis/diagnoser';
import { getCombinedDiagStats, getTodayStr } from '../memory/db';
import { getDueReviewChars } from '../memory/srs';
import type { CharMemoryEntry, UserArchive } from '../memory/types';
import type { ShuangpinScheme } from '../schemes/types';

export type PosterTheme = 'orange' | 'ink';

export interface DiagnosticPersona {
  headlineLine1: string;
  headlineLine2: string;
  encouragementLine1: string;
  encouragementLine2: string;
  badge: string;
}

export interface PosterStubbornChar {
  char: string;
  entry: CharMemoryEntry;
}

export interface PosterHighlightKey {
  letter: string;
  sub: string;
}

export interface PosterMetrics {
  dateLabel: string;
  overallAcc: number;
  avgWpm: number;
  totalChars: number;
  pCount: number;
  mCount: number;
  pPct: number;
  mPct: number;
  hasDiag: boolean;
  stubbornTop3: PosterStubbornChar[];
  highlightKey: PosterHighlightKey;
}

export function buildDiagnosticPersona(
  archive: UserArchive,
  scheme: ShuangpinScheme
): DiagnosticPersona {
  const days = Object.keys(archive.dailyHistory);
  const totalChars = days.reduce(
    (s, d) => s + (archive.dailyHistory[d]?.chars || 0),
    0
  );
  const totalCorrect = days.reduce(
    (s, d) => s + (archive.dailyHistory[d]?.correct || 0),
    0
  );
  const totalWrong = days.reduce(
    (s, d) => s + (archive.dailyHistory[d]?.wrong || 0),
    0
  );
  const overallAcc =
    totalCorrect + totalWrong > 0
      ? Math.round((totalCorrect / (totalCorrect + totalWrong)) * 100)
      : 100;

  const combined = getCombinedDiagStats(archive, scheme.id);
  const pCount = PHONETIC_DIMS.reduce((s, k) => s + (combined[k]?.count || 0), 0);
  const mCount = MOTOR_DIMS.reduce((s, k) => s + (combined[k]?.count || 0), 0);
  const totalDiag = pCount + mCount;

  if (totalChars === 0 && totalDiag === 0) {
    return {
      headlineLine1: '今天也要',
      headlineLine2: '元气开打双拼！',
      encouragementLine1: '刚来双拼诊所报到，',
      encouragementLine2: '先打一篇短文测测你的手感吧！',
      badge: 'NEW CHALLENGER'
    };
  }

  if ((overallAcc >= 96 && totalDiag <= 2) || totalDiag === 0) {
    return {
      headlineLine1: '零误盲打王',
      headlineLine2: '今天闪亮登场！',
      encouragementLine1: '手速与音准双双在线，',
      encouragementLine2: '继续保持这份丝滑盲打节奏！',
      badge: 'FLOW MASTER'
    };
  }

  const ranked = (Object.keys(combined) as DiagDimensionKey[]).sort(
    (a, b) => (combined[b]?.count || 0) - (combined[a]?.count || 0)
  );
  const top1 = ranked[0];
  const pPct = Math.round((pCount / totalDiag) * 100);
  const mPct = 100 - pPct;

  if (pPct >= 60) {
    if (top1 === 'nasal') {
      return {
        headlineLine1: '嘴比手诚实',
        headlineLine2: '稳住前后鼻！',
        encouragementLine1: '前后鼻音偶尔打架，',
        encouragementLine2: '勇敢多敲两遍就很酷！',
        badge: 'NASAL CHECK'
      };
    }
    if (top1 === 'retroflex') {
      return {
        headlineLine1: '平翘舌随缘',
        headlineLine2: '舌尖在热身！',
        encouragementLine1: '平翘舌声母偶尔串门，',
        encouragementLine2: '听两遍发音课堂立刻找回手感！',
        badge: 'RETROFLEX'
      };
    }
    return {
      headlineLine1: '南北音迷航',
      headlineLine2: '辨音再冲一把！',
      encouragementLine1: 'n/l 与 f/h 正在磨合期，',
      encouragementLine2: '先定准声母再落键就稳了！',
      badge: 'PHONETIC'
    };
  }

  if (mPct >= 60) {
    if (top1 === 'adjacent') {
      return {
        headlineLine1: '拼音真王者',
        headlineLine2: '指尖偶手滑！',
        encouragementLine1: '手速已经起飞啦，',
        encouragementLine2: '放慢半拍稳住指尖就是满级！',
        badge: 'MOTOR SLIP'
      };
    }
    if (top1 === 'transpose') {
      return {
        headlineLine1: '指尖微抢跑',
        headlineLine2: '手感正觉醒！',
        encouragementLine1: '脑子已经先一步想到韵母，',
        encouragementLine2: '左手先落键就能丝滑连击！',
        badge: 'RHYTHM SYNC'
      };
    }
    if (top1 === 'fullpy') {
      return {
        headlineLine1: '全拼记忆残',
        headlineLine2: '双拼正觉醒！',
        encouragementLine1: '旧习惯还在和双拼打架，',
        encouragementLine2: '再刷两轮盲区键位就彻底通关！',
        badge: 'HABIT SHIFT'
      };
    }
    return {
      headlineLine1: '脑速已起飞',
      headlineLine2: '扫清键位盲区！',
      encouragementLine1: '拼音底子非常扎实，',
      encouragementLine2: '稳住最后两个韵母键就是满级！',
      badge: 'KEY MAPPING'
    };
  }

  return {
    headlineLine1: '音指双线冲',
    headlineLine2: '每天都在变强！',
    encouragementLine1: '语音与指法正在同步进化，',
    encouragementLine2: '多练几轮靶向特训立刻起飞！',
    badge: 'DUAL PROGRESS'
  };
}

function pickHighlightKey(
  archive: UserArchive,
  scheme: ShuangpinScheme
): PosterHighlightKey {
  const keyStats = archive.keyStatsByScheme[scheme.id] || {};
  let worstKey = '';
  let worstScore = Infinity;

  for (const [k, st] of Object.entries(keyStats)) {
    if (!st || st.count < 2) continue;
    const acc = st.ok / Math.max(1, st.ok + st.err);
    const avgMs = st.totalMs / st.count;
    const score = acc * 100 - avgMs / 80;
    if (score < worstScore) {
      worstScore = score;
      worstKey = k;
    }
  }

  const targetKey = worstKey || scheme.finals.ing || 'y';
  const rawSub = scheme.keyLabels[targetKey]?.sub || 'ing';
  const cleanSub = rawSub.split(/\s+/)[0] || 'ing';

  return {
    letter: targetKey.toUpperCase(),
    sub: cleanSub.toUpperCase()
  };
}

export function computePosterMetrics(
  archive: UserArchive,
  scheme: ShuangpinScheme
): PosterMetrics {
  const days = Object.keys(archive.dailyHistory);
  const totalSessions = days.reduce(
    (s, d) => s + (archive.dailyHistory[d]?.sessions || 0),
    0
  );
  const totalChars = days.reduce(
    (s, d) => s + (archive.dailyHistory[d]?.chars || 0),
    0
  );
  const totalCorrect = days.reduce(
    (s, d) => s + (archive.dailyHistory[d]?.correct || 0),
    0
  );
  const totalWrong = days.reduce(
    (s, d) => s + (archive.dailyHistory[d]?.wrong || 0),
    0
  );
  const wpmSum = days.reduce(
    (s, d) => s + (archive.dailyHistory[d]?.wpmSum || 0),
    0
  );
  const avgWpm = totalSessions > 0 ? Math.round(wpmSum / totalSessions) : 0;
  const overallAcc =
    totalCorrect + totalWrong > 0
      ? Math.round((totalCorrect / (totalCorrect + totalWrong)) * 100)
      : 100;

  const combined = getCombinedDiagStats(archive, scheme.id);
  const pCount = PHONETIC_DIMS.reduce((s, k) => s + (combined[k]?.count || 0), 0);
  const mCount = MOTOR_DIMS.reduce((s, k) => s + (combined[k]?.count || 0), 0);
  const totalDiag = pCount + mCount;

  const pPct = totalDiag > 0 ? Math.round((pCount / totalDiag) * 100) : 50;
  const mPct = totalDiag > 0 ? 100 - pPct : 50;

  const dateLabel = getTodayStr().replace(/-/g, '.');
  const stubbornTop3 = getDueReviewChars(archive.charMemory, Date.now(), 3).map(
    ({ char, entry }) => ({ char, entry })
  );

  return {
    dateLabel,
    overallAcc,
    avgWpm,
    totalChars,
    pCount,
    mCount,
    pPct,
    mPct,
    hasDiag: totalDiag > 0,
    stubbornTop3,
    highlightKey: pickHighlightKey(archive, scheme)
  };
}
