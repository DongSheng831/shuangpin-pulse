import { describe, expect, it } from 'vitest';
import { buildWeaknessPrompt } from '../src/core/ai/promptBuilder';
import { TOTAL_DIAG_DIMS } from '../src/core/diagnosis/diagnoser';
import {
  buildDiagnosisReportModel,
  parseExampleChip
} from '../src/core/diagnosis/reportModel';
import { createDefaultArchive } from '../src/core/memory/db';
import { getScheme } from '../src/core/schemes/registry';

describe('9-Dim Diagnosis Report Model & Copy Consistency', () => {
  it('aligns TOTAL_DIAG_DIMS to 9 and updates weakness prompt copy to 9 维', () => {
    expect(TOTAL_DIAG_DIMS).toBe(9);
    const prompt = buildWeaknessPrompt(createDefaultArchive(), getScheme('zrm'));
    expect(prompt).toContain('9 维病根诊断数据');
  });

  it('parses example chips cleanly and falls back safely for unformatted strings', () => {
    expect(parseExampleChip('清(qīng QY≠QN)')).toEqual({
      char: '清',
      detail: 'qīng QY≠QN',
      raw: '清(qīng QY≠QN)'
    });
    expect(parseExampleChip('啊')).toEqual({
      char: '啊',
      detail: '',
      raw: '啊'
    });
  });

  it('builds empty density model when total errors = 0 without fake percentages', () => {
    const zrm = getScheme('zrm');
    const archive = createDefaultArchive();
    archive.dailyHistory['2026-12-26'] = {
      sessions: 1,
      chars: 64,
      correct: 64,
      wrong: 0,
      wpmSum: 55
    };

    const model = buildDiagnosisReportModel(archive, zrm);
    expect(model.density).toBe('empty');
    expect(model.totalErrors).toBe(0);
    expect(model.topBottlenecks).toHaveLength(0);
    expect(model.primaryAction).toEqual({ label: '开始综合摸底 →', camp: 'mixed' });
    expect(model.verdict).toContain('64 字零失误练习');
    expect(model.groups[0].healthyItems).toHaveLength(3);
    expect(model.groups[1].healthyItems).toHaveLength(6);
  });

  it('builds light density model and routes primaryAction to top phonetic camp', () => {
    const now = Date.parse('2026-12-26T00:00:00.000Z');
    const zrm = getScheme('zrm');
    const archive = createDefaultArchive();
    archive.phoneticDiagStats.nasal = {
      count: 6,
      examples: ['清(qīng QY≠QN)', '民(mín MN≠MY)'],
      lastErrorAt: now,
      recentCorrectStreak: 0
    };
    archive.motorDiagStatsByScheme.zrm.scheme_map = {
      count: 2,
      examples: ['略(lüè LT≠LX)'],
      lastErrorAt: now,
      recentCorrectStreak: 0
    };

    const model = buildDiagnosisReportModel(archive, zrm, now);
    expect(model.density).toBe('light');
    expect(model.totalErrors).toBe(8);
    expect(model.phoneticPct).toBe(75);
    expect(model.motorPct).toBe(25);
    expect(model.topBottlenecks.map((b) => b.key)).toEqual(['nasal', 'scheme_map']);
    expect(model.topBottlenecks[0].severity).toBe('high');
    expect(model.primaryAction).toEqual({
      label: '直达「前后鼻音」专项营 →',
      camp: 'nasal'
    });
    expect(model.groups[0].healthyItems).toHaveLength(2);
    expect(model.groups[1].healthyItems).toHaveLength(5);
  });

  it('builds heavy density model and sorts motor bottlenecks by decayed weight', () => {
    const now = Date.parse('2026-12-26T00:00:00.000Z');
    const xiaohe = getScheme('xiaohe');
    const archive = createDefaultArchive();

    archive.phoneticDiagStats.nasal = {
      count: 3,
      examples: ['林(lín LB≠LK)'],
      lastErrorAt: now,
      recentCorrectStreak: 0
    };
    archive.motorDiagStatsByScheme.xiaohe.scheme_map = {
      count: 10,
      examples: ['快(kuài KK≠KY)'],
      lastErrorAt: now,
      recentCorrectStreak: 0
    };
    archive.motorDiagStatsByScheme.xiaohe.adjacent = {
      count: 5,
      examples: ['得(dé DE≠DR)'],
      lastErrorAt: now,
      recentCorrectStreak: 0
    };
    archive.motorDiagStatsByScheme.xiaohe.zero_initial = {
      count: 3,
      examples: ['啊(ā AA≠OA)'],
      lastErrorAt: now,
      recentCorrectStreak: 0
    };
    archive.motorDiagStatsByScheme.xiaohe.fullpy = {
      count: 2,
      examples: ['知(zhī VI≠ZI)'],
      lastErrorAt: now,
      recentCorrectStreak: 0
    };

    const model = buildDiagnosisReportModel(archive, xiaohe, now);
    expect(model.density).toBe('heavy');
    expect(model.totalErrors).toBe(23);
    expect(model.topBottlenecks.map((b) => b.key)).toEqual(['scheme_map', 'adjacent']);
    expect(model.primaryAction).toEqual({
      label: '直达「方案盲区」专项营 →',
      camp: 'scheme_keys'
    });
    expect(model.groups[1].activeItems).toHaveLength(4);
    expect(model.groups[1].healthyItems).toHaveLength(2);
  });
});
