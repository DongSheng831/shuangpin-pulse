import type { MentorDiagnosisCardData } from '../ai/mentorRouter';
import type { DiagnosisTelemetryPayload, SessionErrorSample } from '../ai/telemetry';
import {
  ALL_DIAG_DIMS,
  getDimensionMeta,
  TOTAL_DIAG_DIMS,
  type DiagDimensionKey
} from '../diagnosis/diagnoser';
import type { CharKineticTiming, KineticsProfileType } from '../diagnosis/kinetics';
import { analyzeSessionKinetics } from '../diagnosis/kinetics';
import { formatLocalDateTime, getCombinedDiagStats } from '../memory/db';
import { getDueReviewChars } from '../memory/srs';
import type { UserArchive } from '../memory/types';
import type { TypingToken } from '../pinyin/encoder';
import type { SchemeId, ShuangpinScheme } from '../schemes/types';
import {
  buildCheckupSnapshot,
  type CheckupIssue,
  type CheckupSnapshot
} from './checkupSnapshot';

export { buildCheckupSnapshot, type CheckupIssue, type CheckupSnapshot };

export interface StuckCharItem {
  char: string;
  pinyin: string;
  code: string;
  isWrong: boolean;
  kind: 'wrong' | 'slow';
  ms: number | null;
  durationLabel: string;
}

export interface SnapshotDiagItem {
  key: DiagDimensionKey;
  name: string;
  group: 'phonetic' | 'motor';
  count: number;
  sharePct: number;
  severity: 'high' | 'medium';
}

export interface RoundReportSnapshot {
  scope: 'round' | 'archive';
  reportNo: string;
  schemeId: SchemeId;
  schemeName: string;
  modeLabel: string;
  articleTitle: string;
  localDate: string;
  localTime: string;
  localDateTimeLabel: string;
  wpm: number;
  acc: number;
  totalChars: number;
  wrongCount: number;
  rounds: number;
  elapsedMs: number;
  elapsedLabel: string;
  checkup: CheckupSnapshot;
  kinetics: {
    avgStartLatencyMs: number;
    avgIntraLatencyMs: number;
    startSharePct: number;
    intraSharePct: number;
    profileType: KineticsProfileType;
    profileLabel: string;
    summary: string;
  };
  stuckChars: StuckCharItem[];
  diagnosisSummary: {
    totalDims: number;
    abnormalCount: number;
    healthyCount: number;
    totalHits: number;
    topAbnormal: SnapshotDiagItem[];
    healthyNames: string[];
  };
  prescription: {
    sourceBadge: string;
    rootCauseAnalysis: string;
    fixTips: string[];
    targetedDrillText: string;
  };
}

export function formatDurationSec(ms: number): string {
  return `${(Math.max(0, ms) / 1000).toFixed(1)}s`;
}

export function formatElapsedDuration(ms: number): string {
  const safeMs = Math.max(0, ms);
  const totalSec = safeMs / 1000;
  if (totalSec < 60) {
    return `${totalSec.toFixed(1)}s`;
  }
  const mins = Math.floor(totalSec / 60);
  const secs = Math.round(totalSec % 60);
  return `${mins}分${secs}秒`;
}

function getKineticsSummary(profileType: KineticsProfileType): string {
  if (profileType === 'hesitation') {
    return '首键检索偏慢，落键后字内双拍干脆';
  }
  if (profileType === 'motor_unfamiliar') {
    return '声母起手迅速，韵母键位衔接仍需磨合';
  }
  return '起手与字内双拍节奏均衡流畅';
}

export function buildStuckCharsList(
  wrongChars: string[],
  charTimings: CharKineticTiming[],
  slowFallback: CharKineticTiming[] = [],
  tokens: TypingToken[] = []
): StuckCharItem[] {
  const sourceTimings = charTimings.length > 0 ? charTimings : slowFallback;
  const maxMsByChar = new Map<string, number>();
  const codeByChar = new Map<string, string>();
  const pinyinByChar = new Map<string, string>();

  for (const item of sourceTimings) {
    const prev = maxMsByChar.get(item.char) ?? 0;
    if (item.ms > prev) {
      maxMsByChar.set(item.char, item.ms);
    }
    if (item.code && !codeByChar.has(item.char)) {
      codeByChar.set(item.char, item.code.toUpperCase());
    }
  }

  for (const tok of tokens) {
    if (!tok.isHan) continue;
    if (!pinyinByChar.has(tok.char)) {
      pinyinByChar.set(tok.char, tok.tonePinyin || tok.pinyin || '');
    }
    if (tok.code && !codeByChar.has(tok.char)) {
      codeByChar.set(tok.char, tok.code.toUpperCase());
    }
  }

  const wrongSet = new Set<string>();
  const wrongItems: StuckCharItem[] = [];
  for (const ch of wrongChars) {
    if (!ch || wrongSet.has(ch)) continue;
    wrongSet.add(ch);
    const ms = maxMsByChar.get(ch) ?? null;
    wrongItems.push({
      char: ch,
      pinyin: pinyinByChar.get(ch) || '',
      code: codeByChar.get(ch) || '',
      isWrong: true,
      kind: 'wrong',
      ms,
      durationLabel: ms !== null ? formatDurationSec(ms) : '—'
    });
  }
  wrongItems.sort((a, b) => (b.ms ?? -1) - (a.ms ?? -1));

  const slowThresholdMs = wrongItems.length === 0 ? 650 : 750;
  const slowCandidates = Array.from(maxMsByChar.entries())
    .filter(([ch, ms]) => !wrongSet.has(ch) && ms >= slowThresholdMs)
    .sort((a, b) => b[1] - a[1])
    .slice(0, Math.max(0, Math.min(4, 8 - wrongItems.length)))
    .map(([char, ms]) => ({
      char,
      pinyin: pinyinByChar.get(char) || '',
      code: codeByChar.get(char) || '',
      isWrong: false,
      kind: 'slow' as const,
      ms,
      durationLabel: formatDurationSec(ms)
    }));

  return [...wrongItems, ...slowCandidates].slice(0, 8);
}

/**
 * Single Source of Truth for both SessionReportModal and ReportPosterCard.
 */
export function buildRoundReportSnapshot(args: {
  scheme: ShuangpinScheme;
  modeLabel: string;
  articleTitle: string;
  wpm: number;
  acc: number;
  wrongCount: number;
  wrongChars: string[];
  charTimings: CharKineticTiming[];
  slowChars?: CharKineticTiming[];
  elapsedMs: number;
  tokens?: TypingToken[];
  errorSamples?: SessionErrorSample[];
  telemetry?: DiagnosisTelemetryPayload | null;
  mentorDiagnosis?: MentorDiagnosisCardData | null;
  now?: number;
}): RoundReportSnapshot {
  const {
    scheme,
    modeLabel,
    articleTitle,
    wpm,
    acc,
    wrongCount,
    wrongChars,
    charTimings,
    slowChars = [],
    elapsedMs,
    tokens = [],
    errorSamples = [],
    telemetry = null,
    mentorDiagnosis = null,
    now = Date.now()
  } = args;

  const dt = formatLocalDateTime(now);
  const hanTotal = tokens.filter((t) => t.isHan).length;
  const totalChars = hanTotal > 0 ? hanTotal : charTimings.length;

  const kineticsData =
    telemetry?.kinetics ?? analyzeSessionKinetics(charTimings);
  const avgStart = kineticsData.avgStartLatencyMs;
  const avgIntra = kineticsData.avgIntraLatencyMs;
  const latSum = avgStart + avgIntra;
  const startSharePct = latSum > 0 ? Math.round((avgStart / latSum) * 100) : 50;
  const intraSharePct = latSum > 0 ? 100 - startSharePct : 50;

  const stuckChars = buildStuckCharsList(
    wrongChars,
    charTimings,
    slowChars,
    tokens
  );

  const meta = getDimensionMeta(scheme);
  const hitCounts = new Map<DiagDimensionKey, number>();
  for (const sample of errorSamples) {
    hitCounts.set(sample.rootCause, (hitCounts.get(sample.rootCause) || 0) + 1);
  }
  const totalHits = Array.from(hitCounts.values()).reduce((s, n) => s + n, 0);

  const abnormalItems: SnapshotDiagItem[] = ALL_DIAG_DIMS.filter(
    (k) => (hitCounts.get(k) || 0) > 0
  )
    .map((k) => {
      const count = hitCounts.get(k) || 0;
      const sharePct = totalHits > 0 ? Math.round((count / totalHits) * 100) : 0;
      return {
        key: k,
        name: meta[k].name,
        group: meta[k].group,
        count,
        sharePct,
        severity: 'medium' as const
      };
    })
    .sort((a, b) => b.count - a.count)
    .map((item, idx) => ({
      ...item,
      severity: idx === 0 || item.sharePct >= 35 ? 'high' : 'medium'
    }));

  const healthyNames = ALL_DIAG_DIMS.filter(
    (k) => (hitCounts.get(k) || 0) === 0
  ).map((k) => meta[k].name);

  const defaultRootCause =
    wrongCount === 0
      ? `本轮 ${totalChars} 字零失误完成，当前${scheme.name}手感稳定流畅。`
      : `本轮累计失误 ${wrongCount} 次，建议针对上方高亮病根与卡壳字进行集中巩固。`;

  const checkup = buildCheckupSnapshot({
    scope: 'round',
    scheme,
    articleTitle,
    modeLabel,
    wpm,
    accuracy: acc,
    errorCount: wrongCount,
    rounds: 1,
    errorSamples,
    now
  });

  return {
    scope: 'round',
    reportNo: `SP-${dt.compactNo}`,
    schemeId: scheme.id,
    schemeName: scheme.name,
    modeLabel,
    articleTitle,
    localDate: checkup.dateStr,
    localTime: dt.timeStr,
    localDateTimeLabel: dt.fullLabel,
    wpm: checkup.wpm,
    acc: checkup.accuracy,
    totalChars,
    wrongCount: checkup.errorCount,
    rounds: checkup.rounds,
    elapsedMs,
    elapsedLabel: formatElapsedDuration(elapsedMs),
    checkup,
    kinetics: {
      avgStartLatencyMs: avgStart,
      avgIntraLatencyMs: avgIntra,
      startSharePct,
      intraSharePct,
      profileType: kineticsData.profileType,
      profileLabel: kineticsData.profileLabel,
      summary: getKineticsSummary(kineticsData.profileType)
    },
    stuckChars,
    diagnosisSummary: {
      totalDims: TOTAL_DIAG_DIMS,
      abnormalCount: abnormalItems.length,
      healthyCount: healthyNames.length,
      totalHits,
      topAbnormal: abnormalItems,
      healthyNames
    },
    prescription: {
      sourceBadge: mentorDiagnosis?.sourceBadge || 'L3 · 本地加强诊断引擎',
      rootCauseAnalysis: mentorDiagnosis?.rootCauseAnalysis || defaultRootCause,
      fixTips: mentorDiagnosis?.fixTips || [],
      targetedDrillText: mentorDiagnosis?.targetedDrillText || ''
    }
  };
}

/**
 * Fallback snapshot when exporting directly from ProfileModal (archive-level view).
 */
export function buildArchiveReportSnapshot(
  archive: UserArchive,
  scheme: ShuangpinScheme,
  now = Date.now()
): RoundReportSnapshot {
  const dt = formatLocalDateTime(now);
  const checkup = buildCheckupSnapshot({
    scope: 'archive',
    archive,
    scheme,
    now
  });
  const days = Object.keys(archive.dailyHistory);
  const totalSessions = checkup.rounds;
  const totalChars = days.reduce(
    (s, d) => s + (archive.dailyHistory[d]?.chars || 0),
    0
  );

  const combined = getCombinedDiagStats(archive, scheme.id);
  const meta = getDimensionMeta(scheme);
  const totalHits = ALL_DIAG_DIMS.reduce(
    (s, k) => s + (combined[k]?.count || 0),
    0
  );

  const abnormalItems: SnapshotDiagItem[] = ALL_DIAG_DIMS.filter(
    (k) => (combined[k]?.count || 0) > 0
  )
    .map((k) => {
      const count = combined[k]?.count || 0;
      const sharePct = totalHits > 0 ? Math.round((count / totalHits) * 100) : 0;
      return {
        key: k,
        name: meta[k].name,
        group: meta[k].group,
        count,
        sharePct,
        severity: 'medium' as const
      };
    })
    .sort((a, b) => b.count - a.count)
    .map((item, idx) => ({
      ...item,
      severity: idx === 0 || item.sharePct >= 35 ? 'high' : 'medium'
    }));

  const healthyNames = ALL_DIAG_DIMS.filter(
    (k) => (combined[k]?.count || 0) === 0
  ).map((k) => meta[k].name);

  const dueChars = getDueReviewChars(archive.charMemory, now, 6);
  const stuckChars: StuckCharItem[] = dueChars.map(({ char, entry }) => ({
    char,
    pinyin: entry.lastPy || '',
    code: (entry.lastCode || '').toUpperCase(),
    isWrong: true,
    kind: 'wrong',
    ms: null,
    durationLabel: entry.err >= 2 ? `错${entry.err}次` : '曾错'
  }));

  const keyStats = Object.values(archive.keyStatsByScheme[scheme.id] || {});
  const totalKeyCount = keyStats.reduce((s, st) => s + (st?.count || 0), 0);
  const totalKeyMs = keyStats.reduce((s, st) => s + (st?.totalMs || 0), 0);
  const avgKeyMs = totalKeyCount > 0 ? Math.round(totalKeyMs / totalKeyCount) : 220;
  const avgStart = Math.round(avgKeyMs * 1.15);
  const avgIntra = Math.max(80, Math.round(avgKeyMs * 0.85));
  const latSum = avgStart + avgIntra;
  const startSharePct = latSum > 0 ? Math.round((avgStart / latSum) * 100) : 55;

  const topName = abnormalItems[0]?.name;
  const rootCauseAnalysis =
    totalHits === 0
      ? `累计完成 ${totalChars} 字练习，当前 ${TOTAL_DIAG_DIMS} 项语音与键位指标全部达标。`
      : `累计完成 ${totalSessions} 轮练习（共 ${totalChars} 字），${checkup.primaryPrescription}`;

  return {
    scope: 'archive',
    reportNo: `SP-${dt.compactNo}`,
    schemeId: scheme.id,
    schemeName: scheme.name,
    modeLabel: '累计体检档案',
    articleTitle: checkup.scopeLabel,
    localDate: checkup.dateStr,
    localTime: dt.timeStr,
    localDateTimeLabel: dt.fullLabel,
    wpm: checkup.wpm,
    acc: checkup.accuracy,
    totalChars,
    wrongCount: checkup.errorCount,
    rounds: checkup.rounds,
    elapsedMs: 0,
    elapsedLabel: `${totalSessions} 轮`,
    checkup,
    kinetics: {
      avgStartLatencyMs: avgStart,
      avgIntraLatencyMs: avgIntra,
      startSharePct,
      intraSharePct: 100 - startSharePct,
      profileType: 'balanced',
      profileLabel: '长期档案均值',
      summary: '基于历史全部练习键位耗时统计'
    },
    stuckChars,
    diagnosisSummary: {
      totalDims: TOTAL_DIAG_DIMS,
      abnormalCount: abnormalItems.length,
      healthyCount: healthyNames.length,
      totalHits,
      topAbnormal: abnormalItems,
      healthyNames
    },
    prescription: {
      sourceBadge: '本地 9 维档案汇总',
      rootCauseAnalysis,
      fixTips:
        topName
          ? [`优先前往「${topName}」对应专项营巩固`, '结合「靶向特训」生成专属巩固短文']
          : ['保持当前准确率，逐步提升盲打节奏'],
      targetedDrillText: ''
    }
  };
}
