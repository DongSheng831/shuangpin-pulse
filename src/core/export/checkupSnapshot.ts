import type { SessionErrorSample } from '../ai/telemetry';
import {
  ALL_DIAG_DIMS,
  getDimensionMeta,
  type DiagDimensionKey
} from '../diagnosis/diagnoser';
import { formatLocalDateTime, getCombinedDiagStats } from '../memory/db';
import type { UserArchive } from '../memory/types';
import type { SchemeId, ShuangpinScheme } from '../schemes/types';

export interface CheckupIssue {
  key: string;
  label: string;
}

export interface CheckupSnapshot {
  scope: 'round' | 'archive';
  schemeId: SchemeId;
  schemeName: string;
  dateStr: string;
  scopeLabel: string;
  wpm: number;
  accuracy: number;
  errorCount: number;
  rounds: number;
  topIssues: CheckupIssue[];
  hasIssues: boolean;
  primaryPrescription: string;
  speedBadge: string;
}

export type BuildCheckupSnapshotInput =
  | {
      scope: 'round';
      scheme: ShuangpinScheme;
      articleTitle: string;
      modeLabel?: string;
      wpm: number;
      accuracy: number;
      errorCount: number;
      rounds?: number;
      errorSamples?: SessionErrorSample[];
      now?: number;
    }
  | {
      scope: 'archive';
      archive: UserArchive;
      scheme: ShuangpinScheme;
      now?: number;
    };

export const HEALTHY_FALLBACK_ISSUE: CheckupIssue = {
  key: 'healthy',
  label: '全维达标 · 手感丝滑'
};

export const HEALTHY_FALLBACK_PRESCRIPTION =
  '保持当前节奏，继续挑战更高手速！';

export function getSpeedBadge(wpm: number): string {
  const safe = Math.max(0, Math.round(Number.isFinite(wpm) ? wpm : 0));
  if (safe < 60) return '稳步起飞 · 夯实肌肉记忆';
  if (safe < 120) return '渐入佳境 · 节奏在线';
  if (safe < 200) return '疾风骤雨 · 键盘生风';
  return '手速超神 · 键盘冒烟';
}

export function formatPrimaryPrescription(topIssueLabel?: string): string {
  if (topIssueLabel) {
    return `针对「${topIssueLabel}」开展靶向特训！`;
  }
  return HEALTHY_FALLBACK_PRESCRIPTION;
}

/**
 * Single Source of Truth for both checkup report views and the 9:16 share poster.
 */
export function buildCheckupSnapshot(
  input: BuildCheckupSnapshotInput
): CheckupSnapshot {
  const now = input.now ?? Date.now();
  const dateStr = formatLocalDateTime(now).dateDot;
  const meta = getDimensionMeta(input.scheme);
  const hitCounts = new Map<DiagDimensionKey, number>();

  let scopeLabel: string;
  let wpm: number;
  let accuracy: number;
  let errorCount: number;
  let rounds: number;

  if (input.scope === 'round') {
    for (const sample of input.errorSamples ?? []) {
      hitCounts.set(sample.rootCause, (hitCounts.get(sample.rootCause) || 0) + 1);
    }
    rounds = Math.max(1, Math.round(input.rounds ?? 1));
    scopeLabel =
      input.articleTitle.trim() || input.modeLabel?.trim() || '单轮练习';
    wpm = Math.max(0, Math.round(Number.isFinite(input.wpm) ? input.wpm : 0));
    accuracy = Math.min(
      100,
      Math.max(0, Math.round(Number.isFinite(input.accuracy) ? input.accuracy : 0))
    );
    errorCount = Math.max(
      0,
      Math.round(Number.isFinite(input.errorCount) ? input.errorCount : 0)
    );
  } else {
    const days = Object.keys(input.archive.dailyHistory || {});
    const totalSessions = days.reduce(
      (s, d) => s + (input.archive.dailyHistory[d]?.sessions || 0),
      0
    );
    const totalCorrect = days.reduce(
      (s, d) => s + (input.archive.dailyHistory[d]?.correct || 0),
      0
    );
    const totalWrong = days.reduce(
      (s, d) => s + (input.archive.dailyHistory[d]?.wrong || 0),
      0
    );
    const wpmSum = days.reduce(
      (s, d) => s + (input.archive.dailyHistory[d]?.wpmSum || 0),
      0
    );

    wpm = totalSessions > 0 ? Math.round(wpmSum / totalSessions) : 0;
    accuracy =
      totalCorrect + totalWrong > 0
        ? Math.round((totalCorrect / (totalCorrect + totalWrong)) * 100)
        : 100;
    errorCount = totalWrong;
    rounds = totalSessions;
    scopeLabel = `${days.length}个训练日汇总`;

    const combined = getCombinedDiagStats(input.archive, input.scheme.id);
    for (const dim of ALL_DIAG_DIMS) {
      const cnt = combined[dim]?.count || 0;
      if (cnt > 0) {
        hitCounts.set(dim, cnt);
      }
    }
  }

  const abnormal = ALL_DIAG_DIMS.map((key, index) => ({
    key,
    index,
    count: hitCounts.get(key) || 0
  }))
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count || a.index - b.index);

  const hasIssues = abnormal.length > 0;
  const topIssues: CheckupIssue[] = hasIssues
    ? abnormal.slice(0, 3).map((item) => ({
        key: item.key,
        label: meta[item.key].name
      }))
    : [HEALTHY_FALLBACK_ISSUE];

  const primaryPrescription = hasIssues
    ? formatPrimaryPrescription(topIssues[0].label)
    : HEALTHY_FALLBACK_PRESCRIPTION;

  return {
    scope: input.scope,
    schemeId: input.scheme.id,
    schemeName: input.scheme.name,
    dateStr,
    scopeLabel,
    wpm,
    accuracy,
    errorCount,
    rounds,
    topIssues,
    hasIssues,
    primaryPrescription,
    speedBadge: getSpeedBadge(wpm)
  };
}
