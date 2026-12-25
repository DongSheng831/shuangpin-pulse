import { CAMP_META, type CampCategory } from '../corpus/meta';
import { getCombinedDiagStats } from '../memory/db';
import type { UserArchive } from '../memory/types';
import type { ShuangpinScheme } from '../schemes/types';
import {
  ALL_DIAG_DIMS,
  computeDecayedWeight,
  getDimensionMeta,
  MOTOR_DIMS,
  PHONETIC_DIMS,
  TOTAL_DIAG_DIMS,
  type DiagDimensionKey,
  type DiagDimensionMeta
} from './diagnoser';
import { groupCharsByPhoneticFamily, type PhoneticFamily } from './phoneticFamilies';

export type ReportDensity = 'empty' | 'light' | 'heavy';

export interface ParsedExampleChip {
  char: string;
  detail: string;
  raw: string;
}

export interface DiagDimensionItem {
  key: DiagDimensionKey;
  name: string;
  desc: string;
  group: 'phonetic' | 'motor';
  categoryShort: string;
  count: number;
  sharePct: number;
  decayedWeight: number;
  severity: 'high' | 'medium';
  examples: ParsedExampleChip[];
  camp: CampCategory;
  actionLabel: string;
}

export interface DiagGroupSection {
  key: 'phonetic' | 'motor';
  title: string;
  scopeLabel: string;
  totalCount: number;
  totalDims: number;
  activeItems: DiagDimensionItem[];
  healthyItems: DiagDimensionMeta[];
}

export interface DiagnosisReportModel {
  totalDims: number;
  density: ReportDensity;
  totalErrors: number;
  phoneticCount: number;
  motorCount: number;
  phoneticPct: number;
  motorPct: number;
  practicedChars: number;
  verdict: string;
  topBottlenecks: DiagDimensionItem[];
  primaryAction: {
    label: string;
    camp: CampCategory;
  };
  groups: [DiagGroupSection, DiagGroupSection];
  phoneticFamilies: Array<{ family: PhoneticFamily; matchedChars: string[] }>;
}

export function parseExampleChip(raw: string): ParsedExampleChip {
  const trimmed = raw.trim();
  const match = trimmed.match(/^(.+?)\(([^()]+)\)$/);
  if (match) {
    return {
      char: match[1].trim(),
      detail: match[2].trim(),
      raw: trimmed
    };
  }
  return {
    char: trimmed,
    detail: '',
    raw: trimmed
  };
}

function getCampLabel(camp: CampCategory): string {
  return CAMP_META.find((c) => c.id === camp)?.label || '综合摸底';
}

/**
 * Builds the three-tier view model for ProfileModal without mutating UserArchive.
 */
export function buildDiagnosisReportModel(
  archive: UserArchive,
  scheme: ShuangpinScheme,
  now = Date.now()
): DiagnosisReportModel {
  const combined = getCombinedDiagStats(archive, scheme.id);
  const meta = getDimensionMeta(scheme);

  const phoneticCount = PHONETIC_DIMS.reduce(
    (sum, k) => sum + (combined[k]?.count || 0),
    0
  );
  const motorCount = MOTOR_DIMS.reduce(
    (sum, k) => sum + (combined[k]?.count || 0),
    0
  );
  const totalErrors = phoneticCount + motorCount;
  const phoneticPct =
    totalErrors > 0 ? Math.round((phoneticCount / totalErrors) * 100) : 0;
  const motorPct = totalErrors > 0 ? 100 - phoneticPct : 0;

  const practicedChars = Object.values(archive.dailyHistory || {}).reduce(
    (sum, rec) => sum + (rec?.chars || 0),
    0
  );

  let verdict: string;
  if (totalErrors === 0 && practicedChars > 0) {
    verdict = `已完成 ${practicedChars} 字零失误练习，当前 ${TOTAL_DIAG_DIMS} 项语音与键位指标全部达标。`;
  } else if (totalErrors === 0) {
    verdict = `尚无错字记录，先完成 1 篇综合摸底短文即可自动生成 ${TOTAL_DIAG_DIMS} 维病根画像。`;
  } else if (phoneticPct >= 60) {
    verdict = `失误主要源于语音混淆（占 ${phoneticPct}%），建议先攻克高频混音专项营，再提手速。`;
  } else if (motorPct >= 60) {
    verdict = `普通话读音扎实，${motorPct}% 的失误来自${scheme.name}键位映射或指法误触，集中刷熟键位即可提速。`;
  } else {
    verdict = `语音混淆（${phoneticPct}%）与键位指法（${motorPct}%）并存，建议优先击穿下方榜首病根。`;
  }

  const activeAll: DiagDimensionItem[] = ALL_DIAG_DIMS.filter(
    (k) => (combined[k]?.count || 0) > 0
  )
    .map((k) => {
      const info = meta[k];
      const st = combined[k];
      const count = st?.count || 0;
      const sharePct = totalErrors > 0 ? Math.round((count / totalErrors) * 100) : 0;
      const decayedWeight = computeDecayedWeight(st, now);
      return {
        key: k,
        name: info.name,
        desc: info.desc,
        group: info.group,
        categoryShort: info.categoryShort,
        count,
        sharePct,
        decayedWeight,
        severity: 'medium' as const,
        examples: (st?.examples || []).map(parseExampleChip),
        camp: info.camp,
        actionLabel: info.actionLabel
      };
    })
    .sort((a, b) => {
      if (b.decayedWeight !== a.decayedWeight) {
        return b.decayedWeight - a.decayedWeight;
      }
      return b.count - a.count;
    })
    .map((item, idx) => ({
      ...item,
      severity: idx === 0 || item.sharePct >= 35 ? 'high' : 'medium'
    }));

  const density: ReportDensity =
    totalErrors === 0
      ? 'empty'
      : activeAll.length <= 3 && totalErrors < 18
        ? 'light'
        : 'heavy';

  const topBottlenecks = activeAll.slice(0, 2);

  let primaryAction: { label: string; camp: CampCategory } = {
    label: '开始综合摸底 →',
    camp: 'mixed'
  };
  if (totalErrors > 0 && topBottlenecks.length > 0) {
    const top1 = topBottlenecks[0];
    const top2 = topBottlenecks[1];
    if (top1.camp !== 'mixed') {
      primaryAction = {
        label: `直达「${getCampLabel(top1.camp)}」专项营 →`,
        camp: top1.camp
      };
    } else if (
      top2 &&
      top2.camp !== 'mixed' &&
      top2.count >= Math.ceil(top1.count * 0.6)
    ) {
      primaryAction = {
        label: `直达「${getCampLabel(top2.camp)}」专项营 →`,
        camp: top2.camp
      };
    } else {
      primaryAction = {
        label: '进入「综合摸底」稳固节奏 →',
        camp: 'mixed'
      };
    }
  }

  const phoneticActive = activeAll.filter((item) => item.group === 'phonetic');
  const motorActive = activeAll.filter((item) => item.group === 'motor');

  const phoneticHealthy = PHONETIC_DIMS.filter(
    (k) => (combined[k]?.count || 0) === 0
  ).map((k) => meta[k]);
  const motorHealthy = MOTOR_DIMS.filter(
    (k) => (combined[k]?.count || 0) === 0
  ).map((k) => meta[k]);

  const groups: [DiagGroupSection, DiagGroupSection] = [
    {
      key: 'phonetic',
      title: '语音基础维度',
      scopeLabel: `跨方案共享 · ${PHONETIC_DIMS.length} 项`,
      totalCount: phoneticCount,
      totalDims: PHONETIC_DIMS.length,
      activeItems: phoneticActive,
      healthyItems: phoneticHealthy
    },
    {
      key: 'motor',
      title: `${scheme.name}操作与指法维度`,
      scopeLabel: `跟随当前方案 · ${MOTOR_DIMS.length} 项`,
      totalCount: motorCount,
      totalDims: MOTOR_DIMS.length,
      activeItems: motorActive,
      healthyItems: motorHealthy
    }
  ];

  const wrongChars = Object.entries(archive.charMemory || {})
    .filter(([, m]) => m.err >= 1)
    .map(([ch]) => ch);
  const phoneticFamilies = groupCharsByPhoneticFamily(wrongChars).slice(0, 4);

  return {
    totalDims: TOTAL_DIAG_DIMS,
    density,
    totalErrors,
    phoneticCount,
    motorCount,
    phoneticPct,
    motorPct,
    practicedChars,
    verdict,
    topBottlenecks,
    primaryAction,
    groups,
    phoneticFamilies
  };
}
